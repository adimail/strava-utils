package spatial

import (
	"math"

	"github.com/paulmach/orb"
)

type ProjectionSystem struct {
	UTMZone      int
	CenterMeters orb.Point
	Hemisphere   string
}

func NewProjection(centerLat, centerLon float64) *ProjectionSystem {
	zone := int((centerLon+180)/6) + 1
	hemi := "north"
	if centerLat < 0 {
		hemi = "south"
	}

	cX, cY := latLonToUTM(centerLat, centerLon, zone, hemi)

	return &ProjectionSystem{
		UTMZone:      zone,
		CenterMeters: orb.Point{cX, cY},
		Hemisphere:   hemi,
	}
}

func (p *ProjectionSystem) ToCartesian(lat, lon, ele float64) (x, y, z float64) {
	uX, uY := latLonToUTM(lat, lon, p.UTMZone, p.Hemisphere)
	return uX - p.CenterMeters[0], uY - p.CenterMeters[1], ele
}

func (p *ProjectionSystem) ToGeographic(x, y float64) (lat, lon float64) {
	uX := x + p.CenterMeters[0]
	uY := y + p.CenterMeters[1]
	return utmToLatLon(uX, uY, p.UTMZone, p.Hemisphere)
}

func latLonToUTM(lat, lon float64, zone int, hemi string) (x, y float64) {
	latRad := lat * math.Pi / 180
	lonRad := lon * math.Pi / 180
	lonOrigin := float64((zone-1)*6 - 180 + 3)
	lonOriginRad := lonOrigin * math.Pi / 180

	const a = 6378137.0
	const f = 1 / 298.257223563
	const k0 = 0.9996

	e2 := f * (2 - f)
	n := f / (2 - f)
	n2 := n * n
	n3 := n * n2
	n4 := n * n3

	A := a / (1 + n) * (1 + n2/4 + n4/64)
	alpha := [4]float64{
		0,
		1.0/2.0*n - 2.0/3.0*n2 + 5.0/16.0*n3,
		13.0/48.0*n2 - 3.0/5.0*n3,
		61.0 / 240.0 * n3,
	}

	t := math.Sinh(math.Atanh(math.Sin(latRad)) - 2*math.Sqrt(e2)/(1+e2)*math.Atanh(math.Sqrt(e2)*math.Sin(latRad)))
	xi := math.Atan(t / math.Cos(lonRad-lonOriginRad))
	eta := math.Atanh(math.Sin(lonRad-lonOriginRad) / math.Sqrt(1+t*t))

	x = k0 * A * (eta + alpha[1]*math.Cos(2*xi)*math.Sinh(2*eta) + alpha[2]*math.Cos(4*xi)*math.Sinh(4*eta) + alpha[3]*math.Cos(6*xi)*math.Sinh(6*eta))
	y = k0 * A * (xi + alpha[1]*math.Sin(2*xi)*math.Cosh(2*eta) + alpha[2]*math.Sin(4*xi)*math.Cosh(4*eta) + alpha[3]*math.Sin(6*xi)*math.Cosh(6*eta))

	x = x + 500000
	if hemi == "south" {
		y = y + 10000000
	}

	return x, y
}

func utmToLatLon(x, y float64, zone int, hemi string) (lat, lon float64) {
	x -= 500000
	if hemi == "south" {
		y -= 10000000
	}

	const a = 6378137.0
	const f = 1 / 298.257223563
	const k0 = 0.9996

	n := f / (2 - f)
	n2 := n * n
	n3 := n * n2
	n4 := n * n3
	A := a / (1 + n) * (1 + n2/4 + n4/64)

	beta := [4]float64{
		0,
		1.0/2.0*n - 2.0/3.0*n2 + 37.0/96.0*n3,
		1.0/48.0*n2 + 1.0/15.0*n3,
		17.0 / 480.0 * n3,
	}

	xi := y / (k0 * A)
	eta := x / (k0 * A)

	xiPrime := xi - (beta[1]*math.Sin(2*xi)*math.Cosh(2*eta) + beta[2]*math.Sin(4*xi)*math.Cosh(4*eta) + beta[3]*math.Sin(6*xi)*math.Cosh(6*eta))
	etaPrime := eta - (beta[1]*math.Cos(2*xi)*math.Sinh(2*eta) + beta[2]*math.Cos(4*xi)*math.Sinh(4*eta) + beta[3]*math.Cos(6*xi)*math.Sinh(6*eta))

	chi := math.Asin(math.Sin(xiPrime) / math.Cosh(etaPrime))
	latRad := chi + (2*n-2.0/3.0*n2-2*n3)*math.Sin(2*chi) + (7.0/3.0*n2-8.0/5.0*n3)*math.Sin(4*chi) + (56.0/15.0*n3)*math.Sin(6*chi)

	lonOrigin := float64((zone-1)*6 - 180 + 3)
	lonRad := lonOrigin*math.Pi/180 + math.Atan(math.Sinh(etaPrime)/math.Cos(xiPrime))

	return latRad * 180 / math.Pi, lonRad * 180 / math.Pi
}
