package geometry

import (
	"math"
)

type ProjectionSystem struct {
	CentralLon float64 `json:"centralLon"`
	UTMZone    int     `json:"utmZone"`
}

func NewProjectionSystem(lon float64) *ProjectionSystem {
	// Clamp lon to -180, 180 to avoid issues
	if lon < -180 {
		lon = -180
	} else if lon > 180 {
		lon = 180
	}

	zone := int(math.Floor((lon+180)/6)) + 1
	if zone > 60 {
		zone = 60
	}
	if zone < 1 {
		zone = 1
	}

	return &ProjectionSystem{
		CentralLon: float64((zone-1)*6 - 180 + 3),
		UTMZone:    zone,
	}
}

func (p *ProjectionSystem) Forward(lat, lon float64) (float64, float64) {
	const (
		a  = 6378137.0
		f  = 1 / 298.257223563
		k0 = 0.9996
	)

	// Clamp lat to avoid poles singularity
	if lat > 89.5 {
		lat = 89.5
	}
	if lat < -89.5 {
		lat = -89.5
	}

	phi := lat * math.Pi / 180
	lambda := lon * math.Pi / 180
	lambda0 := p.CentralLon * math.Pi / 180

	e2 := 2*f - f*f
	n := f / (2 - f)
	n2 := n * n
	n3 := n * n2
	n4 := n * n3

	A := a / (1 + n) * (1 + 1/4.0*n2 + 1/64.0*n4)
	alpha := [4]float64{
		1/2.0*n - 2/3.0*n2 + 5/16.0*n3,
		13/48.0*n2 - 3/5.0*n3,
		61 / 240.0 * n3,
		0,
	}

	t := math.Sinh(math.Atanh(math.Sin(phi)) - 2*math.Sqrt(e2)/(1+e2)*math.Atanh(math.Sqrt(e2)*math.Sin(phi)))
	xiPrime := math.Atan(t / math.Cos(lambda-lambda0))
	etaPrime := math.Atanh(math.Sin(lambda-lambda0) / math.Sqrt(1+t*t))

	x := k0 * A * (etaPrime + alpha[0]*math.Cos(2*xiPrime)*math.Sinh(2*etaPrime) + alpha[1]*math.Cos(4*xiPrime)*math.Sinh(4*etaPrime) + alpha[2]*math.Cos(6*xiPrime)*math.Sinh(6*etaPrime))
	y := k0 * A * (xiPrime + alpha[0]*math.Sin(2*xiPrime)*math.Cosh(2*etaPrime) + alpha[1]*math.Sin(4*xiPrime)*math.Cosh(4*etaPrime) + alpha[2]*math.Sin(6*xiPrime)*math.Cosh(6*etaPrime))

	return x + 500000, y
}

func (p *ProjectionSystem) Inverse(x, y float64) (float64, float64) {
	const (
		a  = 6378137.0
		f  = 1 / 298.257223563
		k0 = 0.9996
	)

	x -= 500000
	lambda0 := p.CentralLon * math.Pi / 180
	e2 := 2*f - f*f
	n := f / (2 - f)
	n2 := n * n
	n3 := n * n2
	n4 := n * n3

	A := a / (1 + n) * (1 + 1/4.0*n2 + 1/64.0*n4)
	beta := [4]float64{
		1/2.0*n - 2/3.0*n2 + 37/96.0*n3,
		1/48.0*n2 + 1/15.0*n3,
		17 / 480.0 * n3,
		0,
	}

	xi := y / (k0 * A)
	eta := x / (k0 * A)

	xiPrime := xi - (beta[0]*math.Sin(2*xi)*math.Cosh(2*eta) + beta[1]*math.Sin(4*xi)*math.Cosh(4*eta) + beta[2]*math.Sin(6*xi)*math.Cosh(6*eta))
	etaPrime := eta - (beta[0]*math.Cos(2*xi)*math.Sinh(2*eta) + beta[1]*math.Cos(4*xi)*math.Sinh(4*eta) + beta[2]*math.Cos(6*xi)*math.Sinh(6*eta))

	// Safety clamp for Asin
	sinChiVal := math.Sin(xiPrime) / math.Cosh(etaPrime)
	if sinChiVal > 1.0 {
		sinChiVal = 1.0
	}
	if sinChiVal < -1.0 {
		sinChiVal = -1.0
	}

	chi := math.Asin(sinChiVal)
	lat := chi + (2*e2-e2*e2/3)*math.Sin(2*chi) + (5*e2*e2/3)*math.Sin(4*chi)
	lon := lambda0 + math.Atan(math.Sinh(etaPrime)/math.Cos(xiPrime))

	return lat * 180 / math.Pi, lon * 180 / math.Pi
}
