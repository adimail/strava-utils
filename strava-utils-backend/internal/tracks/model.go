package tracks

import (
	"time"

	"github.com/adimail/strava-utils-backend/internal/geometry"
)

type TrackMetadata struct {
	TrackID    string              `json:"trackId"`
	Name       string              `json:"name"`
	Stats      geometry.TrackStats `json:"stats"`
	BBox       geometry.BBox       `json:"bbox"`
	PointCount int                 `json:"pointCount"`
	CreatedAt  time.Time           `json:"createdAt"`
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

type RouteGeometry struct {
	Vertices      []float32 `json:"vertices"`
	Indices       []uint32  `json:"indices"`
	VertexCount   int       `json:"vertexCount"`
	TriangleCount int       `json:"triangleCount"`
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
