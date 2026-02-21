package tracks

import (
	"time"

	"github.com/adimail/strava-utils-backend/internal/geometry"
)

type ProcessingStatus string

const (
	StatusPending    ProcessingStatus = "pending"
	StatusProcessing ProcessingStatus = "processing"
	StatusReady      ProcessingStatus = "ready"
	StatusError      ProcessingStatus = "error"
)

type Dimensions struct {
	Width  float64 `json:"width"`
	Height float64 `json:"height"`
}

type TopographerSettings struct {
	Resolution           int     `json:"resolution"`
	Exaggeration         float64 `json:"exaggeration"`
	VerticalExaggeration float64 `json:"verticalExaggeration"`
	RouteWidth           float64 `json:"routeWidth"`
	RouteHeight          float64 `json:"routeHeight"`
	BuildingsHeight      float64 `json:"buildingsHeight"`
	WaterHeight          float64 `json:"waterHeight"`
}

type TextLabel struct {
	ID            string     `json:"id"`
	Text          string     `json:"text"`
	Position      [3]float64 `json:"position"`
	Rotation      [4]float64 `json:"rotation"`
	Size          float64    `json:"size"`
	Height        float64    `json:"height"`
	LocalRotation float64    `json:"localRotation"`
	Sink          float64    `json:"sink"`
}

type TrackMetadata struct {
	TrackID     string              `json:"trackId"`
	Name        string              `json:"name"`
	Stats       geometry.TrackStats `json:"stats"`
	BBox        geometry.BBox       `json:"bbox"`
	Dimensions  Dimensions          `json:"dimensions"`
	PointCount  int                 `json:"pointCount"`
	CreatedAt   time.Time           `json:"createdAt"`
	Status      ProcessingStatus    `json:"status"`
	ProgressPct int                 `json:"progressPct"`
	Labels      []TextLabel         `json:"labels"`
	Settings    TopographerSettings `json:"settings"`
}

type TrackData struct {
	Metadata   TrackMetadata             `json:"metadata"`
	Points     []TrackPoint              `json:"points"`
	Projection geometry.ProjectionSystem `json:"projection"`
}

type TrackPoint struct {
	Lat float64 `json:"lat"`
	Lon float64 `json:"lon"`
	Ele float64 `json:"ele"`
	X   float64 `json:"x"`
	Y   float64 `json:"y"`
}

type TerrainChunk struct {
	GridIndices []int     `json:"gridIndices"`
	Elevations  []float64 `json:"elevations"`
}

type TerrainGridResponse struct {
	Elevations []float64 `json:"elevations"`
	Resolution int       `json:"resolution"`
}

type Point2D struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}

type RoutePathResponse struct {
	Path []Point2D `json:"path"`
}

type TrackListResponse struct {
	Tracks []TrackListItem `json:"tracks"`
	Total  int             `json:"total"`
}

type TrackListItem struct {
	TrackID    string    `json:"trackId"`
	Name       string    `json:"name"`
	UploadedAt time.Time `json:"uploadedAt"`
}

type ProcessingTask struct {
	TrackID   string           `json:"trackId"`
	Status    ProcessingStatus `json:"status"`
	UpdatedAt time.Time        `json:"updatedAt"`
	Error     string           `json:"error,omitempty"`
}
