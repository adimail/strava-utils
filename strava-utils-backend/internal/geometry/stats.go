package geometry

import "math"

type TrackStats struct {
	Distance float64 `json:"distance"`
	Ascent   float64 `json:"ascent"`
	Descent  float64 `json:"descent"`
}

func CalculateStats(points [][3]float64) TrackStats {
	var dist, asc, desc float64
	for i := 1; i < len(points); i++ {
		dx := points[i][0] - points[i-1][0]
		dy := points[i][1] - points[i-1][1]
		d := math.Sqrt(dx*dx + dy*dy)
		dist += d

		eleDiff := points[i][2] - points[i-1][2]
		if eleDiff > 0 {
			asc += eleDiff
		} else {
			desc += math.Abs(eleDiff)
		}
	}
	return TrackStats{Distance: dist, Ascent: asc, Descent: desc}
}
