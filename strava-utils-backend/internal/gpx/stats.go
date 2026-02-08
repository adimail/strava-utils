package gpx

import (
	"fmt"
	"math"

	"github.com/adimail/strava-utils-backend/internal/spatial"
)

type Statistics struct {
	DistanceKm    float64 `json:"distanceKm"`
	ElevationGain float64 `json:"elevationGain"`
	ElevationLoss float64 `json:"elevationLoss"`
	MinEle        float64 `json:"minEle"`
	MaxEle        float64 `json:"maxEle"`
	MovingTimeSec float64 `json:"movingTimeSec"`
	AvgPace       string  `json:"avgPace"`
	HasTimeData   bool    `json:"hasTimeData"`
}

func ComputeStatistics(points []spatial.TrackPoint) Statistics {
	if len(points) == 0 {
		return Statistics{}
	}

	var dist, gain, loss, move float64
	minE, maxE := math.MaxFloat64, -math.MaxFloat64
	hasTime := points[0].Time != nil

	for i := 0; i < len(points); i++ {
		p := points[i]
		minE = math.Min(minE, p.Ele)
		maxE = math.Max(maxE, p.Ele)

		if i > 0 {
			prev := points[i-1]
			hDist := haversine(prev.Lat, prev.Lon, p.Lat, p.Lon)
			eDiff := p.Ele - prev.Ele
			dist += math.Sqrt(hDist*hDist + eDiff*eDiff)

			if eDiff > 0 {
				gain += eDiff
			} else {
				loss += math.Abs(eDiff)
			}

			if hasTime && p.Time != nil && prev.Time != nil {
				diff := p.Time.Sub(*prev.Time).Seconds()
				if diff > 0 && diff < 30 {
					move += diff
				}
			}
		}
	}

	distKm := dist / 1000
	pace := "--:--"
	if hasTime && distKm > 0 {
		minPerKm := (move / 60) / distKm
		pace = fmt.Sprintf("%d:%02d", int(minPerKm), int((minPerKm-math.Floor(minPerKm))*60))
	}

	return Statistics{
		DistanceKm:    distKm,
		ElevationGain: gain,
		ElevationLoss: loss,
		MinEle:        minE,
		MaxEle:        maxE,
		MovingTimeSec: move,
		AvgPace:       pace,
		HasTimeData:   hasTime,
	}
}

func haversine(lat1, lon1, lat2, lon2 float64) float64 {
	const R = 6371008.8
	dLat := (lat2 - lat1) * math.Pi / 180
	dLon := (lon2 - lon1) * math.Pi / 180
	a := math.Sin(dLat/2)*math.Sin(dLat/2) + math.Cos(lat1*math.Pi/180)*math.Cos(lat2*math.Pi/180)*math.Sin(dLon/2)*math.Sin(dLon/2)
	return R * 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}
