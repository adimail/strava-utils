package mapdata

import (
	"fmt"
	"io"
	"math"
	"net/http"
	"time"

	"github.com/paulmach/orb/encoding/mvt"
)

type TileClient struct {
	baseURL string
	client  *http.Client
}

func NewTileClient(baseURL string) *TileClient {
	return &TileClient{
		baseURL: baseURL,
		client:  &http.Client{Timeout: 5 * time.Second},
	}
}

func (tc *TileClient) Ping() error {
	resp, err := tc.client.Get(tc.baseURL + "/capabilities")
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("tile server returned status %d", resp.StatusCode)
	}
	return nil
}

func (tc *TileClient) FetchTile(z, x, y int) (mvt.Layers, error) {
	url := fmt.Sprintf("%s/maps/maharashtra/%d/%d/%d.pbf", tc.baseURL, z, x, y)
	resp, err := tc.client.Get(url)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	data, _ := io.ReadAll(resp.Body)
	return mvt.Unmarshal(data)
}

func LatLngToTile(lat, lon float64, zoom int) (x, y int) {
	n := math.Exp2(float64(zoom))
	x = int((lon + 180.0) / 360.0 * n)
	latRad := lat * math.Pi / 180.0
	y = int((1.0 - math.Log(math.Tan(latRad)+(1.0/math.Cos(latRad)))/math.Pi) / 2.0 * n)
	return x, y
}
