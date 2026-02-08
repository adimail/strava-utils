package elevation

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"strings"
	"time"

	"github.com/adimail/strava-utils-backend/internal/spatial"
)

type Provider struct {
	baseURL    string
	httpClient *http.Client
}

type ElevationRequest struct {
	Locations     string `json:"locations"`
	Interpolation string `json:"interpolation"`
}

type ElevationResponse struct {
	Results []struct {
		Elevation float64 `json:"elevation"`
	} `json:"results"`
}

func NewProvider(baseURL string) *Provider {
	return &Provider{
		baseURL:    baseURL,
		httpClient: &http.Client{Timeout: 5 * time.Second},
	}
}

func (p *Provider) Ping() error {
	resp, err := p.httpClient.Get(p.baseURL + "/health")
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("elevation api returned status %d", resp.StatusCode)
	}
	return nil
}

func (p *Provider) FetchBatch(coords []spatial.Point) ([]float64, error) {
	var parts []string
	for _, c := range coords {
		parts = append(parts, fmt.Sprintf("%.6f,%.6f", c.Lat, c.Lon))
	}

	reqBody := ElevationRequest{
		Locations:     strings.Join(parts, "|"),
		Interpolation: "cubic",
	}

	data, _ := json.Marshal(reqBody)
	resp, err := p.httpClient.Post(p.baseURL+"/v1/srtm-india", "application/json", bytes.NewBuffer(data))
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var apiResp ElevationResponse
	json.NewDecoder(resp.Body).Decode(&apiResp)

	res := make([]float64, len(apiResp.Results))
	for i, r := range apiResp.Results {
		res[i] = r.Elevation
	}
	return res, nil
}

func (p *Provider) FetchWithRetry(coords []spatial.Point, max int) ([]float64, error) {
	var err error
	for i := 0; i < max; i++ {
		res, err := p.FetchBatch(coords)
		if err == nil {
			return res, nil
		}
		time.Sleep(time.Duration(math.Pow(2, float64(i))) * time.Second)
	}
	return nil, err
}
