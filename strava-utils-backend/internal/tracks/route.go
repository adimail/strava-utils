package tracks

import (
	"context"
	"math"
)

type RouteConfig struct {
	Resolution           int
	VerticalExaggeration float64
	RouteHeight          float64
	RouteWidth           float64
}

type RouteGeometry struct {
	Vertices []float32 `json:"vertices"`
	Indices  []uint32  `json:"indices"`
}

func (s *Service) GetRouteGeometry(ctx context.Context, id string, config RouteConfig) (*RouteGeometry, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	var vertices []float32
	var indices []uint32

	width := config.RouteWidth
	if width <= 0 {
		width = 5.0
	}

	exag := config.VerticalExaggeration
	if exag <= 0 {
		exag = 1.0
	}

	for i := 0; i < len(track.Points)-1; i++ {
		p1 := track.Points[i]
		p2 := track.Points[i+1]

		dx := p2.X - p1.X
		dy := p2.Y - p1.Y

		dist := math.Hypot(dx, dy)
		if dist == 0 {
			continue
		}

		nx := (-dy / dist) * (width / 2)
		ny := (dx / dist) * (width / 2)

		z := float32((p1.Ele * exag) + config.RouteHeight)

		baseIdx := uint32(len(vertices) / 3)

		vertices = append(vertices, float32(p1.X+nx), float32(p1.Y+ny), z)
		vertices = append(vertices, float32(p1.X-nx), float32(p1.Y-ny), z)
		vertices = append(vertices, float32(p2.X+nx), float32(p2.Y+ny), z)
		vertices = append(vertices, float32(p2.X-nx), float32(p2.Y-ny), z)

		indices = append(indices, baseIdx, baseIdx+1, baseIdx+2)
		indices = append(indices, baseIdx+1, baseIdx+3, baseIdx+2)
	}

	return &RouteGeometry{
		Vertices: vertices,
		Indices:  indices,
	}, nil
}
