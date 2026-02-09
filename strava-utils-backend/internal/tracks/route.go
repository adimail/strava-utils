package tracks

import (
	"context"
	"math"
)

func (s *Service) GetRouteGeometry(ctx context.Context, id string, resolution int) (*RouteGeometry, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	smoothPoints := s.smoothPath(track.Points)
	const ribbonWidth = 4.0

	var vertices []float32
	var indices []uint32

	for i := 0; i < len(smoothPoints); i++ {
		p := smoothPoints[i]

		var dx, dy float64
		if i < len(smoothPoints)-1 {
			dx = smoothPoints[i+1].X - p.X
			dy = smoothPoints[i+1].Y - p.Y
		} else {
			dx = p.X - smoothPoints[i-1].X
			dy = p.Y - smoothPoints[i-1].Y
		}

		dist := math.Sqrt(dx*dx + dy*dy)
		if dist < 0.0001 {
			dist = 1.0
		}
		nx, ny := -dy/dist, dx/dist

		p1x, p1y := p.X+nx*ribbonWidth, p.Y+ny*ribbonWidth
		p2x, p2y := p.X-nx*ribbonWidth, p.Y-ny*ribbonWidth

		vertices = append(vertices, float32(p1x), float32(p.Ele+1.0), float32(-p1y))
		vertices = append(vertices, float32(p2x), float32(p.Ele+1.0), float32(-p2y))

		if i < len(smoothPoints)-1 {
			base := uint32(i * 2)
			indices = append(indices, base, base+1, base+2)
			indices = append(indices, base+1, base+3, base+2)
		}
	}

	return &RouteGeometry{
		Vertices:      vertices,
		Indices:       indices,
		VertexCount:   len(vertices) / 3,
		TriangleCount: len(indices) / 3,
	}, nil
}

func (s *Service) smoothPath(points []TrackPoint) []TrackPoint {
	if len(points) < 4 {
		return points
	}
	var res []TrackPoint
	for i := 0; i < len(points)-1; i++ {
		p0 := points[max(0, i-1)]
		p1 := points[i]
		p2 := points[i+1]
		p3 := points[min(len(points)-1, i+2)]
		for t := 0.0; t < 1.0; t += 0.5 {
			res = append(res, TrackPoint{
				X:   catmullRom(p0.X, p1.X, p2.X, p3.X, t),
				Y:   catmullRom(p0.Y, p1.Y, p2.Y, p3.Y, t),
				Ele: catmullRom(p0.Ele, p1.Ele, p2.Ele, p3.Ele, t),
			})
		}
	}
	res = append(res, points[len(points)-1])
	return res
}

func catmullRom(p0, p1, p2, p3, t float64) float64 {
	return 0.5 * ((2 * p1) + (-p0+p2)*t + (2*p0-5*p1+4*p2-p3)*t*t + (-p0+3*p1-3*p2+p3)*t*t*t)
}

func max(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}
