package clients

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"time"
)

type ElevationClient struct {
	BaseURL string
	HTTP    *http.Client
}

func NewElevationClient() *ElevationClient {
	url := os.Getenv("ELEVATION_API_URL")
	if url == "" {
		url = "http://opentopodata:5000"
	}
	return &ElevationClient{
		BaseURL: url,
		HTTP:    &http.Client{Timeout: 10 * time.Second},
	}
}

type ElevationRequest struct {
	Locations string `json:"locations"`
}

type ElevationResponse struct {
	Results []struct {
		Elevation float64 `json:"elevation"`
	} `json:"results"`
}

func (c *ElevationClient) GetElevations(ctx context.Context, points [][2]float64) ([]float64, error) {
	if len(points) == 0 {
		return []float64{}, nil
	}

	locs := ""
	for i, p := range points {
		locs += fmt.Sprintf("%f,%f", p[0], p[1])
		if i < len(points)-1 {
			locs += "|"
		}
	}

	// Use 'test-dataset' as default, or 'mapzen' if available.
	// In production, this should be configurable via env.
	body, _ := json.Marshal(ElevationRequest{Locations: locs})
	req, _ := http.NewRequestWithContext(ctx, "POST", c.BaseURL+"/v1/test-dataset", bytes.NewBuffer(body))
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.HTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var res ElevationResponse
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return nil, err
	}

	elevs := make([]float64, len(res.Results))
	for i, r := range res.Results {
		elevs[i] = r.Elevation
	}
	return elevs, nil
}
