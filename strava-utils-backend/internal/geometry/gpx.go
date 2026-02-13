package geometry

import (
	"bytes"
	"time"

	"github.com/twpayne/go-gpx"
)

type GPXPoint struct {
	Lat, Lon, Ele float64
	Time          time.Time
}

func ParseGPX(content []byte) ([]GPXPoint, error) {
	g, err := gpx.Read(bytes.NewReader(content))
	if err != nil {
		return nil, err
	}

	var points []GPXPoint
	for _, trk := range g.Trk {
		for _, seg := range trk.TrkSeg {
			for _, p := range seg.TrkPt {
				points = append(points, GPXPoint{
					Lat:  p.Lat,
					Lon:  p.Lon,
					Ele:  p.Ele,
					Time: p.Time,
				})
			}
		}
	}
	return points, nil
}
