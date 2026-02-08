package tracks

import (
	"context"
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

		// Calculate perpendicular vector for width
		dx := p2.X - p1.X
		dy := p2.Y - p1.Y
		// normalize and rotate 90 degrees
		l := 1.0 // math.Sqrt(dx*dx + dy*dy)
		nx := -dy / l * width
		ny := dx / l * width

		// Add 4 vertices for the segment (quad)
		z := float32(p1.Ele + 2.0) // Lift slightly above terrain

		baseIdx := uint32(len(vertices) / 3)

		// v1
		vertices = append(vertices, float32(p1.X-nx), float32(p1.Y-ny), z)
		// v2
		vertices = append(vertices, float32(p1.X+nx), float32(p1.Y+ny), z)
		// v3
		vertices = append(vertices, float32(p2.X-nx), float32(p2.Y-ny), z)
		// v4
		vertices = append(vertices, float32(p2.X+nx), float32(p2.Y+ny), z)

		indices = append(indices, baseIdx, baseIdx+1, baseIdx+2)
		indices = append(indices, baseIdx+1, baseIdx+3, baseIdx+2)
	}

	return &RouteGeometry{
		Vertices: vertices,
		Indices:  indices,
	}, nil
}
