package spatial

import "math"

func ComputeBoundingBox(points []TrackPoint, paddingPercent float64) BoundingBox {
	if len(points) == 0 {
		return BoundingBox{}
	}

	minLat, maxLat := points[0].Lat, points[0].Lat
	minLon, maxLon := points[0].Lon, points[0].Lon

	for _, p := range points {
		minLat = math.Min(minLat, p.Lat)
		maxLat = math.Max(maxLat, p.Lat)
		minLon = math.Min(minLon, p.Lon)
		maxLon = math.Max(maxLon, p.Lon)
	}

	latSpan := maxLat - minLat
	lonSpan := maxLon - minLon

	minLat -= latSpan * paddingPercent
	maxLat += latSpan * paddingPercent
	minLon -= lonSpan * paddingPercent
	maxLon += lonSpan * paddingPercent

	return BoundingBox{
		MinLat:    minLat,
		MaxLat:    maxLat,
		MinLon:    minLon,
		MaxLon:    maxLon,
		CenterLat: (minLat + maxLat) / 2,
		CenterLon: (minLon + maxLon) / 2,
	}
}
