package tracks

import (
	"context"
	"math"
)

type RouteGeometry struct {
	Vertices []float32 `json:"vertices"`
	Indices  []uint32  `json:"indices"`
}

func (s *Service) GetRouteGeometry(ctx context.Context, id string) (*RouteGeometry, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	var vertices []float32
	var indices []uint32
	width := 5.0 // meters

	for i := 0; i < len(track.Points)-1; i++ {
		p1 := track.Points[i]
		p2 := track.Points[i+1]

		// Calculate direction vector
		dx := p2.X - p1.X
		dy := p2.Y - p1.Y

		dist := math.Hypot(dx, dy)
		if dist == 0 {
			continue
		}

		// Normalize and rotate 90 degrees for perpendicular vector
		// (-dy, dx)
		nx := (-dy / dist) * (width / 2)
		ny := (dx / dist) * (width / 2)

		z := float32(p1.Ele + 2.0) // Lift slightly

		baseIdx := uint32(len(vertices) / 3)

		// Quad vertices around the segment
		// V1: P1 Left
		vertices = append(vertices, float32(p1.X+nx), float32(p1.Y+ny), z)
		// V2: P1 Right
		vertices = append(vertices, float32(p1.X-nx), float32(p1.Y-ny), z)
		// V3: P2 Left
		vertices = append(vertices, float32(p2.X+nx), float32(p2.Y+ny), z)
		// V4: P2 Right
		vertices = append(vertices, float32(p2.X-nx), float32(p2.Y-ny), z)

		// Two triangles
		indices = append(indices, baseIdx, baseIdx+1, baseIdx+2)
		indices = append(indices, baseIdx+1, baseIdx+3, baseIdx+2)
	}

	return &RouteGeometry{
		Vertices: vertices,
		Indices:  indices,
	}, nil
}
