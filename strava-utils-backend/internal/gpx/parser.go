package gpx

import (
	"bytes"
	"fmt"
	"io"

	"github.com/adimail/strava-utils-backend/internal/spatial"
	"github.com/twpayne/go-gpx"
)

type ParsedTrack struct {
	Points []spatial.TrackPoint `json:"points"`
	Name   string               `json:"name"`
	Stats  Statistics           `json:"stats"`
}

func Parse(data []byte) (*ParsedTrack, error) {
	g, err := gpx.Read(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("failed to parse gpx: %w", err)
	}

	if len(g.Trk) == 0 {
		return nil, fmt.Errorf("no tracks found")
	}

	track := g.Trk[0]
	points := make([]spatial.TrackPoint, 0)

	for _, seg := range track.TrkSeg {
		for _, pt := range seg.TrkPt {
			t := pt.Time
			points = append(points, spatial.TrackPoint{
				Point: spatial.Point{
					Lat: pt.Lat,
					Lon: pt.Lon,
					Ele: pt.Ele,
				},
				Time: &t,
			})
		}
	}

	return &ParsedTrack{
		Points: points,
		Name:   track.Name,
	}, nil
}

func ParseFromReader(r io.Reader) (*ParsedTrack, error) {
	data, err := io.ReadAll(r)
	if err != nil {
		return nil, err
	}
	return Parse(data)
}
