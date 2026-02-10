package tracks

import (
	"context"
)

func (s *Service) GetRoutePath(ctx context.Context, id string) (*RoutePathResponse, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	smoothPoints := s.smoothPath(track.Points)

	path := make([]Point2D, len(smoothPoints))
	for i, p := range smoothPoints {
		// Return projected coordinates (meters)
		path[i] = Point2D{X: p.X, Y: p.Y}
	}

	return &RoutePathResponse{
		Path: path,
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
