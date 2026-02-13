package geometry

import (
	"math"
)

type ProjectionSystem struct {
	OriginLat float64 `json:"originLat"`
	OriginLon float64 `json:"originLon"`
	OriginAlt float64 `json:"originAlt"`
	OriginX   float64 `json:"originX"`
	OriginY   float64 `json:"originY"`
	OriginZ   float64 `json:"originZ"`
	SinLat    float64 `json:"sinLat"`
	CosLat    float64 `json:"cosLat"`
	SinLon    float64 `json:"sinLon"`
	CosLon    float64 `json:"cosLon"`
}

const (
	wgs84A = 6378137.0
	wgs84F = 1 / 298.257223563
)

func NewProjectionSystem(centerLat, centerLon float64) *ProjectionSystem {
	ps := &ProjectionSystem{
		OriginLat: centerLat,
		OriginLon: centerLon,
		OriginAlt: 0,
	}

	latRad := centerLat * math.Pi / 180
	lonRad := centerLon * math.Pi / 180

	ps.SinLat = math.Sin(latRad)
	ps.CosLat = math.Cos(latRad)
	ps.SinLon = math.Sin(lonRad)
	ps.CosLon = math.Cos(lonRad)

	ps.OriginX, ps.OriginY, ps.OriginZ = geodeticToECEF(centerLat, centerLon, 0)

	return ps
}

func (p *ProjectionSystem) Forward(lat, lon float64) (float64, float64) {
	x, y, z := geodeticToECEF(lat, lon, 0)

	dx := x - p.OriginX
	dy := y - p.OriginY
	dz := z - p.OriginZ

	east := -p.SinLon*dx + p.CosLon*dy
	north := -p.SinLat*p.CosLon*dx - p.SinLat*p.SinLon*dy + p.CosLat*dz

	return east, north
}

func (p *ProjectionSystem) Inverse(east, north float64) (float64, float64) {
	dx := -p.SinLon*east - p.SinLat*p.CosLon*north
	dy := p.CosLon*east - p.SinLat*p.SinLon*north
	dz := p.CosLat * north

	x := p.OriginX + dx
	y := p.OriginY + dy
	z := p.OriginZ + dz

	return ecefToGeodetic(x, y, z)
}

func geodeticToECEF(lat, lon, alt float64) (float64, float64, float64) {
	latRad := lat * math.Pi / 180
	lonRad := lon * math.Pi / 180

	e2 := 2*wgs84F - wgs84F*wgs84F
	sinLat := math.Sin(latRad)
	cosLat := math.Cos(latRad)
	sinLon := math.Sin(lonRad)
	cosLon := math.Cos(lonRad)

	N := wgs84A / math.Sqrt(1-e2*sinLat*sinLat)

	x := (N + alt) * cosLat * cosLon
	y := (N + alt) * cosLat * sinLon
	z := (N*(1-e2) + alt) * sinLat

	return x, y, z
}

func ecefToGeodetic(x, y, z float64) (float64, float64) {
	e2 := 2*wgs84F - wgs84F*wgs84F
	b := wgs84A * (1 - wgs84F)
	ep2 := (wgs84A*wgs84A - b*b) / (b * b)

	p := math.Sqrt(x*x + y*y)
	theta := math.Atan2(z*wgs84A, p*b)

	sinTheta := math.Sin(theta)
	cosTheta := math.Cos(theta)

	lat := math.Atan2(z+ep2*b*sinTheta*sinTheta*sinTheta, p-e2*wgs84A*cosTheta*cosTheta*cosTheta)
	lon := math.Atan2(y, x)

	return lat * 180 / math.Pi, lon * 180 / math.Pi
}
