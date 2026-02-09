package clients

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"time"
)

type ElevationClient struct {
	BaseURL string
	Dataset string
	HTTP    *http.Client
}

func NewElevationClient() *ElevationClient {
	url := os.Getenv("ELEVATION_API_URL")
	if url == "" {
		url = "http://opentopodata:5000"
	}
	dataset := os.Getenv("ELEVATION_DATASET")
	if dataset == "" {
		dataset = "srtm-india"
	}
	return &ElevationClient{
		BaseURL: url,
		Dataset: dataset,
		HTTP: &http.Client{
			Timeout: 30 * time.Second,
			Transport: &http.Transport{
				MaxIdleConns:        100,
				MaxIdleConnsPerHost: 100,
			},
		},
	}
}

type ElevationRequest struct {
	Locations string `json:"locations"`
}

type ElevationResponse struct {
	Results []struct {
		Elevation *float64 `json:"elevation"`
	} `json:"results"`
	Error string `json:"error,omitempty"`
}

func (c *ElevationClient) HealthCheck(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, "GET", c.BaseURL+"/health", nil)
	if err != nil {
		return err
	}
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 400 {
		return fmt.Errorf("unhealthy status: %d", resp.StatusCode)
	}
	return nil
}

func (c *ElevationClient) GetElevations(ctx context.Context, points [][2]float64) ([]float64, error) {
	if len(points) == 0 {
		return []float64{}, nil
	}

	maxRetries := 3
	var elevs []float64
	var err error

	for i := 0; i < maxRetries; i++ {
		elevs, err = c.doGetElevations(ctx, points)
		if err == nil {
			return elevs, nil
		}

		// Don't retry on client errors (4xx) except maybe 429
		if errStr := err.Error(); len(errStr) >= 9 && errStr[:9] == "api error" {
			// If it's a 400/404/etc, failing 3 times won't help. Return immediately.
			return nil, err
		}

		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(time.Duration(1<<i) * 500 * time.Millisecond):
		}
	}
	return nil, fmt.Errorf("failed after %d retries: %w", maxRetries, err)
}

func (c *ElevationClient) doGetElevations(ctx context.Context, points [][2]float64) ([]float64, error) {
	locs := bytes.NewBuffer(make([]byte, 0, len(points)*20))
	for i, p := range points {
		if math.IsNaN(p[0]) || math.IsNaN(p[1]) || math.IsInf(p[0], 0) || math.IsInf(p[1], 0) {
			return nil, fmt.Errorf("invalid coordinate at index %d: %v", i, p)
		}
		if i > 0 {
			locs.WriteString("|")
		}
		fmt.Fprintf(locs, "%f,%f", p[0], p[1])
	}

	payload := ElevationRequest{Locations: locs.String()}
	bodyBytes, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("marshal error: %w", err)
	}

	url := fmt.Sprintf("%s/v1/%s", c.BaseURL, c.Dataset)
	req, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewReader(bodyBytes))
	if err != nil {
		return nil, fmt.Errorf("req create error: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.HTTP.Do(req)
	if err != nil {
		return nil, fmt.Errorf("http do error: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("api error %d: %s", resp.StatusCode, string(body))
	}

	var res ElevationResponse
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return nil, fmt.Errorf("decode error: %w", err)
	}

	if res.Error != "" {
		return nil, fmt.Errorf("api returned error: %s", res.Error)
	}

	if len(res.Results) != len(points) {
		// If mismatch, try to handle gracefully or error
		return nil, fmt.Errorf("mismatch: requested %d, got %d", len(points), len(res.Results))
	}

	elevs := make([]float64, len(res.Results))
	for i, r := range res.Results {
		if r.Elevation != nil {
			elevs[i] = *r.Elevation
		} else {
			elevs[i] = 0 // Default to sea level if null
		}
	}
	return elevs, nil
}
