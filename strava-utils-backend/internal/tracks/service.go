package tracks

import (
	"context"

	"github.com/adimail/strava-utils-backend/internal/clients"
	"github.com/adimail/strava-utils-backend/internal/geometry"
	"github.com/adimail/strava-utils-backend/internal/utils"
)

type Service struct {
	storage   *Storage
	elevation *clients.ElevationClient
	tiles     *clients.TileClient
}

func NewService(s *Storage, e *clients.ElevationClient) *Service {
	return &Service{
		storage:   s,
		elevation: e,
		tiles:     clients.NewTileClient(),
	}
}

func (s *Service) ProcessGPX(ctx context.Context, content []byte) (*TrackData, error) {
	id := utils.GenerateTrackID(content)

	existing, err := s.storage.GetTrack(ctx, id)
	if err == nil {
		return existing, nil
	}

	rawPoints, err := geometry.ParseGPX(content)
	if err != nil {
		return nil, err
	}

	bbox := geometry.NewBBox()
	var points []TrackPoint
	var statsPoints [][3]float64

	for _, p := range rawPoints {
		bbox.Extend(p.Lat, p.Lon)
		points = append(points, TrackPoint{
			Lat: p.Lat,
			Lon: p.Lon,
			Ele: p.Ele,
		})
	}

	_, clon := bbox.Center()
	proj := geometry.NewProjectionSystem(clon)

	for i := range points {
		x, y := proj.Forward(points[i].Lat, points[i].Lon)
		points[i].X = x
		points[i].Y = y
		statsPoints = append(statsPoints, [3]float64{x, y, points[i].Ele})
	}

	stats := geometry.CalculateStats(statsPoints)

	track := &TrackData{
		ID:         id,
		Points:     points,
		BBox:       *bbox,
		Projection: *proj,
		Resolution: 128, // Default
		Stats:      stats,
	}

	if err := s.storage.SaveTrack(ctx, track); err != nil {
		return nil, err
	}

	return track, nil
}

func (s *Service) GetTrack(ctx context.Context, id string) (*TrackData, error) {
	return s.storage.GetTrack(ctx, id)
}

func (s *Service) DeleteTrack(ctx context.Context, id string) error {
	return s.storage.DeleteTrack(ctx, id)
}
