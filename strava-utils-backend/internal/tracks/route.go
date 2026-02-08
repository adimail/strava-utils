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

		// Calculate 2D normals in the projection plane
		nx := (-dy / dist) * (width / 2)
		ny := (dx / dist) * (width / 2)

		// Calculate elevation (Y in 3D)
		ele1 := (p1.Ele * exag) + config.RouteHeight
		ele2 := (p2.Ele * exag) + config.RouteHeight

		// Swizzle coordinates to match Frontend/Three.js
		// Backend X -> Frontend X
		// Backend Y -> Frontend -Z (North is negative Z)
		// Elevation -> Frontend Y (Up)

		v1x, v1y, v1z := float32(p1.X+nx), float32(ele1), float32(-(p1.Y + ny))
		v2x, v2y, v2z := float32(p1.X-nx), float32(ele1), float32(-(p1.Y - ny))
		v3x, v3y, v3z := float32(p2.X+nx), float32(ele2), float32(-(p2.Y + ny))
		v4x, v4y, v4z := float32(p2.X-nx), float32(ele2), float32(-(p2.Y - ny))

		baseIdx := uint32(len(vertices) / 3)

		vertices = append(vertices, v1x, v1y, v1z)
		vertices = append(vertices, v2x, v2y, v2z)
		vertices = append(vertices, v3x, v3y, v3z)
		vertices = append(vertices, v4x, v4y, v4z)

		// Triangle 1
		indices = append(indices, baseIdx, baseIdx+1, baseIdx+2)
		// Triangle 2
		indices = append(indices, baseIdx+1, baseIdx+3, baseIdx+2)
	}

	return &RouteGeometry{
		Vertices: vertices,
		Indices:  indices,
	}, nil
}
