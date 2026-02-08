package tracks

import (
	"context"
	"fmt"
	"log/slog"
	"math"

	"github.com/adimail/strava-utils-backend/internal/clients"
	"github.com/adimail/strava-utils-backend/internal/geometry"
	"github.com/google/uuid"
	"golang.org/x/sync/errgroup"
	"golang.org/x/sync/singleflight"
)

type Service struct {
	storage   *Storage
	elevation *clients.ElevationClient
	tiles     *clients.TileClient
	flight    singleflight.Group
}

func NewService(s *Storage, e *clients.ElevationClient) *Service {
	return &Service{
		storage:   s,
		elevation: e,
		tiles:     clients.NewTileClient(),
	}
}

func (s *Service) CheckStorageHealth(ctx context.Context) error {
	return s.storage.Ping(ctx)
}

func (s *Service) CheckElevationHealth(ctx context.Context) error {
	return s.elevation.HealthCheck(ctx)
}

func (s *Service) CheckTilesHealth(ctx context.Context) error {
	return s.tiles.HealthCheck(ctx)
}

func (s *Service) ProcessGPX(ctx context.Context, content []byte) (*TrackData, error) {
	rawPoints, err := geometry.ParseGPX(content)
	if err != nil {
		return nil, fmt.Errorf("invalid gpx: %w", err)
	}

	if len(rawPoints) == 0 {
		return nil, fmt.Errorf("no track points found")
	}

	id := uuid.New().String()

	bbox := geometry.NewBBox()
	for _, p := range rawPoints {
		bbox.Extend(p.Lat, p.Lon)
	}
	bbox.AddPadding(0.1)

	cLat, cLon := bbox.Center()
	proj := geometry.NewProjectionSystem(cLat, cLon)

	var points []TrackPoint
	var statsPoints [][3]float64

	for _, p := range rawPoints {
		x, y := proj.Forward(p.Lat, p.Lon)
		points = append(points, TrackPoint{
			Lat: p.Lat,
			Lon: p.Lon,
			Ele: p.Ele,
			X:   x,
			Y:   y,
		})
		statsPoints = append(statsPoints, [3]float64{x, y, p.Ele})
	}

	minX, minY := proj.Forward(bbox.MinLat, bbox.MinLon)
	maxX, maxY := proj.Forward(bbox.MaxLat, bbox.MaxLon)

	track := &TrackData{
		ID:         id,
		Points:     points,
		BBox:       *bbox,
		Projection: *proj,
		Resolution: 128,
		Stats:      geometry.CalculateStats(statsPoints),
		ProjectedBounds: ProjectedBounds{
			MinX: minX, MinY: minY, MaxX: maxX, MaxY: maxY,
		},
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

func (s *Service) GetFullTerrainGrid(ctx context.Context, id string, resolution int) ([]float64, error) {
	cacheKey := fmt.Sprintf("grid:%s:%d", id, resolution)

	cached, err := s.storage.GetElevationGrid(ctx, cacheKey)
	if err == nil && len(cached) == resolution*resolution {
		return cached, nil
	}

	res, err, _ := s.flight.Do(cacheKey, func() (interface{}, error) {
		track, err := s.storage.GetTrack(ctx, id)
		if err != nil {
			return nil, err
		}

		grid, err := s.computeElevationGrid(ctx, track, resolution)
		if err != nil {
			return nil, err
		}

		if err := s.storage.SaveElevationGrid(ctx, cacheKey, grid); err != nil {
			slog.Warn("failed to cache grid", "err", err)
		}
		return grid, nil
	})

	if err != nil {
		return nil, err
	}
	return res.([]float64), nil
}

func (s *Service) computeElevationGrid(ctx context.Context, track *TrackData, resolution int) ([]float64, error) {
	// Frontend logic:
	// topLeft = (maxLat, minLon)
	// topRight = (maxLat, maxLon)
	// bottomLeft = (minLat, minLon)
	// Grid Origin is Top-Left (North-West)
	// Z axis in 3D is -Y in projection

	topLeftX, topLeftY := track.Projection.Forward(track.BBox.MaxLat, track.BBox.MinLon)
	topRightX, _ := track.Projection.Forward(track.BBox.MaxLat, track.BBox.MaxLon)
	_, bottomLeftY := track.Projection.Forward(track.BBox.MinLat, track.BBox.MinLon)

	widthMeters := math.Abs(topRightX - topLeftX)
	heightMeters := math.Abs(bottomLeftY - topLeftY)

	gridOriginX := topLeftX
	gridOriginY := topLeftY

	stepX := widthMeters / float64(resolution-1)
	stepY := heightMeters / float64(resolution-1)

	totalPoints := resolution * resolution
	locations := make([][2]float64, totalPoints)

	for i := 0; i < totalPoints; i++ {
		row := i / resolution
		col := i % resolution

		// Cartesian X
		x := gridOriginX + float64(col)*stepX
		// Cartesian Y (Projection Y is North, so we subtract stepY to go South)
		y := gridOriginY - float64(row)*stepY

		lat, lon := track.Projection.Inverse(x, y)
		locations[i] = [2]float64{lat, lon}
	}

	batchSize := 100
	numBatches := (totalPoints + batchSize - 1) / batchSize
	elevations := make([]float64, totalPoints)

	g, gCtx := errgroup.WithContext(ctx)
	g.SetLimit(5)

	for b := 0; b < numBatches; b++ {
		start := b * batchSize
		end := start + batchSize
		if end > totalPoints {
			end = totalPoints
		}

		bStart, bEnd := start, end

		g.Go(func() error {
			batchLocs := locations[bStart:bEnd]
			batchElevs, err := s.elevation.GetElevations(gCtx, batchLocs)
			if err != nil {
				return err
			}
			copy(elevations[bStart:], batchElevs)
			return nil
		})
	}

	if err := g.Wait(); err != nil {
		return nil, fmt.Errorf("failed to fetch elevations: %w", err)
	}

	return elevations, nil
}
