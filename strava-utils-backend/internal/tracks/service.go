package tracks

import (
	"context"
	"fmt"
	"log/slog"
	"math"
	"sync"
	"time"

	"github.com/adimail/strava-utils-backend/internal/clients"
	"github.com/adimail/strava-utils-backend/internal/geometry"
	"github.com/adimail/strava-utils-backend/internal/utils"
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

func (s *Service) ProcessGPX(ctx context.Context, content []byte, filename string) (*TrackMetadata, error) {
	rawPoints, err := geometry.ParseGPX(content)
	if err != nil {
		return nil, fmt.Errorf("invalid gpx: %w", err)
	}
	if len(rawPoints) == 0 {
		return nil, fmt.Errorf("no track points found")
	}

	id := utils.ComputeHash(content)
	bbox := geometry.NewBBox()
	for _, p := range rawPoints {
		bbox.Extend(p.Lat, p.Lon)
	}
	bbox.AddPadding(0.1)

	cLat, cLon := bbox.Center()
	proj := geometry.NewProjectionSystem(cLat, cLon)

	var points []TrackPoint
	for _, p := range rawPoints {
		x, y := proj.Forward(p.Lat, p.Lon)
		points = append(points, TrackPoint{
			Lat: p.Lat, Lon: p.Lon, Ele: p.Ele,
			X: x, Y: y,
		})
	}

	topLeftX, topLeftY := proj.Forward(bbox.MaxLat, bbox.MinLon)
	topRightX, _ := proj.Forward(bbox.MaxLat, bbox.MaxLon)
	_, bottomLeftY := proj.Forward(bbox.MinLat, bbox.MinLon)

	widthMeters := math.Abs(topRightX - topLeftX)
	heightMeters := math.Abs(bottomLeftY - topLeftY)

	meta := TrackMetadata{
		TrackID:    id,
		Name:       filename,
		Stats:      geometry.CalculateDetailedStats(rawPoints),
		BBox:       *bbox,
		Dimensions: Dimensions{Width: widthMeters, Height: heightMeters},
		PointCount: len(points),
		CreatedAt:  time.Now().UTC(),
		Status:     StatusPending,
		Labels:     []TextLabel{},
		Settings: TopographerSettings{
			Resolution:           128,
			Exaggeration:         20.0,
			VerticalExaggeration: 1.0,
			RouteWidth:           20.0,
			RouteHeight:          5.0,
			BuildingsHeight:      15.0,
			WaterHeight:          2.0,
		},
	}

	track := &TrackData{
		Metadata:   meta,
		Points:     points,
		Projection: *proj,
	}

	if err := s.storage.SaveTrack(ctx, track); err != nil {
		return nil, err
	}

	if err := s.storage.EnqueueTask(ctx, id); err != nil {
		slog.Error("failed to enqueue task", "trackId", id, "err", err)
	}

	return &meta, nil
}

func (s *Service) UpdateTrackLabels(ctx context.Context, id string, labels []TextLabel) (*TrackMetadata, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	if len(labels) > 100 {
		return nil, fmt.Errorf("too many labels")
	}

	track.Metadata.Labels = labels
	if err := s.storage.SaveTrack(ctx, track); err != nil {
		return nil, err
	}

	return &track.Metadata, nil
}

func (s *Service) UpdateTrackSettings(ctx context.Context, id string, settings TopographerSettings) (*TrackMetadata, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	track.Metadata.Settings = settings
	if err := s.storage.SaveTrack(ctx, track); err != nil {
		return nil, err
	}

	return &track.Metadata, nil
}

func (s *Service) RunTask(ctx context.Context, trackID string) error {
	task, err := s.storage.GetTask(ctx, trackID)
	if err != nil {
		return err
	}

	task.Status = StatusProcessing
	task.UpdatedAt = time.Now().UTC()
	s.storage.UpdateTask(ctx, *task)

	_, err = s.GetFullTerrainGrid(ctx, trackID, 128)

	track, getErr := s.storage.GetTrack(ctx, trackID)
	if getErr != nil {
		return getErr
	}

	if err != nil {
		track.Metadata.Status = StatusError
		task.Status = StatusError
		task.Error = err.Error()
	} else {
		track.Metadata.Status = StatusReady
		track.Metadata.ProgressPct = 100
		task.Status = StatusReady
	}

	task.UpdatedAt = time.Now().UTC()
	s.storage.UpdateTask(ctx, *task)
	return s.storage.SaveTrack(ctx, track)
}

func (s *Service) ListTracks(ctx context.Context) (*TrackListResponse, error) {
	return s.storage.ListTracks(ctx)
}

func (s *Service) GetTrack(ctx context.Context, id string) (*TrackData, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	if track.Metadata.Status == StatusProcessing || track.Metadata.Status == StatusPending {
		task, err := s.storage.GetTask(ctx, id)
		if err == nil {
			track.Metadata.Status = task.Status
		}
	}

	return track, nil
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
	topLeftX, topLeftY := track.Projection.Forward(track.Metadata.BBox.MaxLat, track.Metadata.BBox.MinLon)
	topRightX, _ := track.Projection.Forward(track.Metadata.BBox.MaxLat, track.Metadata.BBox.MaxLon)
	_, bottomLeftY := track.Projection.Forward(track.Metadata.BBox.MinLat, track.Metadata.BBox.MinLon)

	widthMeters := math.Abs(topRightX - topLeftX)
	heightMeters := math.Abs(bottomLeftY - topLeftY)

	stepX := widthMeters / float64(resolution-1)
	stepY := heightMeters / float64(resolution-1)

	totalPoints := resolution * resolution
	locations := make([][2]float64, totalPoints)

	for i := 0; i < totalPoints; i++ {
		row, col := i/resolution, i%resolution
		x := topLeftX + float64(col)*stepX
		y := topLeftY - float64(row)*stepY
		lat, lon := track.Projection.Inverse(x, y)
		locations[i] = [2]float64{lat, lon}
	}

	batchSize := 1000
	numBatches := (totalPoints + batchSize - 1) / batchSize
	elevations := make([]float64, totalPoints)

	g, gCtx := errgroup.WithContext(ctx)
	g.SetLimit(5)

	var completed int
	var mu sync.Mutex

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

			mu.Lock()
			completed += (bEnd - bStart)
			pct := int((float64(completed) / float64(totalPoints)) * 99)
			if pct > track.Metadata.ProgressPct {
				track.Metadata.ProgressPct = pct
				s.storage.SaveTrack(ctx, track)
			}
			mu.Unlock()

			return nil
		})
	}

	if err := g.Wait(); err != nil {
		return nil, fmt.Errorf("failed to fetch elevations: %w", err)
	}
	return elevations, nil
}

func (s *Service) GetTerrainChunk(ctx context.Context, id string, resolution, chunkIdx int) (*TerrainChunk, error) {
	grid, err := s.GetFullTerrainGrid(ctx, id, resolution)
	if err != nil {
		return nil, err
	}

	const chunkSize = 10000
	totalPoints := resolution * resolution
	totalChunks := int(math.Ceil(float64(totalPoints) / float64(chunkSize)))

	if chunkIdx >= totalChunks {
		return nil, fmt.Errorf("chunk index %d out of bounds (max %d)", chunkIdx, totalChunks-1)
	}

	start := chunkIdx * chunkSize
	end := start + chunkSize
	if end > totalPoints {
		end = totalPoints
	}

	indices := make([]int, end-start)
	elevSubset := make([]float64, end-start)

	for i := 0; i < len(indices); i++ {
		indices[i] = start + i
		elevSubset[i] = grid[start+i]
	}

	return &TerrainChunk{
		GridIndices: indices,
		Elevations:  elevSubset,
	}, nil
}
