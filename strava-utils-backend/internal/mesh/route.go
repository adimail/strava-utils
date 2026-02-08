package mesh

import (
	"github.com/adimail/strava-utils-backend/internal/spatial"
)

type RouteOptions struct {
	RouteWidth           float64
	RouteHeight          float64
	VerticalExaggeration float64
}

func GenerateRoute(pts []spatial.TrackPoint, grid []float64, proj *spatial.ProjectionSystem, bbox spatial.BoundingBox, opts RouteOptions) *TerrainMesh {
	return &TerrainMesh{}
}
