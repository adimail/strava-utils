package clients

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"
)

type TileClient struct {
	BaseURL string
	HTTP    *http.Client
}

func NewTileClient() *TileClient {
	url := os.Getenv("TILE_SERVER_URL")
	if url == "" {
		url = "http://tegola:8080"
	}
	return &TileClient{
		BaseURL: url,
		HTTP:    &http.Client{Timeout: 5 * time.Second},
	}
}

func (c *TileClient) HealthCheck(ctx context.Context) error {
	// Assuming tegola has a capabilities endpoint or just check root
	req, err := http.NewRequestWithContext(ctx, "GET", c.BaseURL+"/capabilities", nil)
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

func (c *TileClient) FetchTile(ctx context.Context, z, x, y int, layer string) ([]byte, error) {
	url := fmt.Sprintf("%s/maps/%s/%d/%d/%d.pbf", c.BaseURL, layer, z, x, y)

	req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
	if err != nil {
		return nil, err
	}

	resp, err := c.HTTP.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("tile fetch failed: %d", resp.StatusCode)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, err
	}
	return body, nil
}
