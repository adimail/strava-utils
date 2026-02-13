package geometry

import (
	"fmt"
	"math"
)

type TrackStats struct {
	DistanceKm    float64 `json:"distanceKm"`
	ElevationGain float64 `json:"elevationGain"`
	ElevationLoss float64 `json:"elevationLoss"`
	MinEle        float64 `json:"minEle"`
	MaxEle        float64 `json:"maxEle"`
	MovingTimeSec float64 `json:"movingTimeSec"`
	AvgPace       string  `json:"avgPace"`
	HasTimeData   bool    `json:"hasTimeData"`
}

func CalculateDetailedStats(points []GPXPoint) TrackStats {
	var dist, gain, loss float64
	minEle, maxEle := math.MaxFloat64, -math.MaxFloat64
	var movingTime float64
	hasTime := true

	for i := 0; i < len(points); i++ {
		p := points[i]
		if p.Ele < minEle {
			minEle = p.Ele
		}
		if p.Ele > maxEle {
			maxEle = p.Ele
		}

		if i > 0 {
			prev := points[i-1]
			d := haversine(prev.Lat, prev.Lon, p.Lat, p.Lon)
			dist += d

			eDiff := p.Ele - prev.Ele
			if eDiff > 0 {
				gain += eDiff
			} else {
				loss += math.Abs(eDiff)
			}

			if !p.Time.IsZero() && !prev.Time.IsZero() {
				dt := p.Time.Sub(prev.Time).Seconds()
				if dt > 0 && dt < 30 && d > 0.5 {
					movingTime += dt
				}
			} else {
				hasTime = false
			}
		}
	}

	if len(points) == 0 {
		minEle, maxEle = 0, 0
	}

	distKm := dist / 1000.0
	paceStr := "--:--"
	if hasTime && movingTime > 0 && distKm > 0 {
		secPerKm := movingTime / distKm
		paceStr = fmt.Sprintf("%d:%02d", int(secPerKm)/60, int(secPerKm)%60)
	}

	return TrackStats{
		DistanceKm:    distKm,
		ElevationGain: gain,
		ElevationLoss: loss,
		MinEle:        minEle,
		MaxEle:        maxEle,
		MovingTimeSec: movingTime,
		AvgPace:       paceStr,
		HasTimeData:   hasTime,
	}
}

func haversine(lat1, lon1, lat2, lon2 float64) float64 {
	const R = 6371000
	phi1, phi2 := lat1*math.Pi/180, lat2*math.Pi/180
	dphi := (lat2 - lat1) * math.Pi / 180
	dlambda := (lon2 - lon1) * math.Pi / 180
	a := math.Sin(dphi/2)*math.Sin(dphi/2) + math.Cos(phi1)*math.Cos(phi2)*math.Sin(dlambda/2)*math.Sin(dlambda/2)
	return 2 * R * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}
