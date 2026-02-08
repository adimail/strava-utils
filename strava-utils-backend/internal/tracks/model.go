package tracks

import (
	"github.com/adimail/strava-utils-backend/internal/geometry"
)

type TrackPoint struct {
	Lat float64 `json:"lat"`
	Lon float64 `json:"lon"`
	Ele float64 `json:"ele"`
	X   float64 `json:"x"`
	Y   float64 `json:"y"`
}

type ProjectedBounds struct {
	MinX float64 `json:"minX"`
	MinY float64 `json:"minY"`
	MaxX float64 `json:"maxX"`
	MaxY float64 `json:"maxY"`
}

type TrackData struct {
	ID              string                    `json:"id"`
	Points          []TrackPoint              `json:"points"`
	BBox            geometry.BBox             `json:"bbox"`
	Projection      geometry.ProjectionSystem `json:"projection"`
	Stats           geometry.TrackStats       `json:"stats"`
	Resolution      int                       `json:"resolution"`
	ProjectedBounds ProjectedBounds           `json:"projectedBounds"`
}

type TerrainChunk struct {
	ChunkIndex  int       `json:"chunkIndex"`
	TotalChunks int       `json:"totalChunks"`
	GridIndices []int     `json:"gridIndices"`
	Elevations  []float64 `json:"elevations"`
}
