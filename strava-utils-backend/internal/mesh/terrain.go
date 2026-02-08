package mesh

import (
	"github.com/adimail/strava-utils-backend/internal/spatial"
)

type TerrainMesh struct {
	Vertices []float32 `json:"vertices"`
	Indices  []uint32  `json:"indices"`
}

type TerrainOptions struct {
	Resolution           int     `json:"resolution"`
	BaseThickness        float64 `json:"baseThickness"`
	VerticalExaggeration float64 `json:"verticalExaggeration"`
}

type Generator struct{}

func NewGenerator() *Generator {
	return &Generator{}
}

func (g *Generator) GenerateTerrain(grid []float64, res int, bbox spatial.BoundingBox, proj *spatial.ProjectionSystem, opts TerrainOptions) *TerrainMesh {
	v := make([]float32, 0)
	i := make([]uint32, 0)

	tL_X, tL_Y, _ := proj.ToCartesian(bbox.MaxLat, bbox.MinLon, 0)
	tR_X, _, _ := proj.ToCartesian(bbox.MaxLat, bbox.MaxLon, 0)
	_, bL_Y, _ := proj.ToCartesian(bbox.MinLat, bbox.MinLon, 0)

	wM := tR_X - tL_X
	hM := bL_Y - tL_Y
	sX := wM / float64(res-1)
	sZ := hM / float64(res-1)

	for r := 0; r < res; r++ {
		for c := 0; c < res; c++ {
			x := tL_X + float64(c)*sX
			z := -tL_Y + float64(r)*sZ
			y := grid[r*res+c] * opts.VerticalExaggeration
			v = append(v, float32(x), float32(y), float32(z))
		}
	}
	return &TerrainMesh{Vertices: v, Indices: i}
}
