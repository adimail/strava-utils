package mapdata

import (
	"github.com/adimail/strava-utils-backend/internal/spatial"
	"github.com/paulmach/orb"
	"github.com/paulmach/orb/encoding/mvt"
)

type DrapedFeature struct {
	Type     string
	Vertices []orb.Point
}

func DrapeFeatures(layers mvt.Layers, grid []float64, proj *spatial.ProjectionSystem, res int) []DrapedFeature {
	return []DrapedFeature{}
}
