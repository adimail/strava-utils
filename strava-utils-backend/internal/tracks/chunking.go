package tracks

import (
	"context"
	"math"
)

func (s *Service) GetTerrainChunk(ctx context.Context, id string, resolution, chunkSize, chunkIdx int) (*TerrainChunk, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	totalPoints := resolution * resolution
	totalChunks := int(math.Ceil(float64(totalPoints) / float64(chunkSize)))

	start := chunkIdx * chunkSize
	end := start + chunkSize
	if end > totalPoints {
		end = totalPoints
	}

	minX, minY := track.Projection.Forward(track.BBox.MinLat, track.BBox.MinLon)
	maxX, maxY := track.Projection.Forward(track.BBox.MaxLat, track.BBox.MaxLon)

	stepX := (maxX - minX) / float64(resolution-1)
	stepY := (maxY - minY) / float64(resolution-1)

	var locations [][2]float64
	var indices []int

	for i := start; i < end; i++ {
		ix := i % resolution
		iy := i / resolution

		curX := minX + float64(ix)*stepX
		curY := minY + float64(iy)*stepY

		lat, lon := track.Projection.Inverse(curX, curY)
		locations = append(locations, [2]float64{lat, lon})
		indices = append(indices, i)
	}

	elevations, err := s.elevation.GetElevations(ctx, locations)
	if err != nil {
		return nil, err
	}

	return &TerrainChunk{
		ChunkIndex:  chunkIdx,
		TotalChunks: totalChunks,
		GridIndices: indices,
		Elevations:  elevations,
	}, nil
}

// GetAllElevations fetches the complete grid for export purposes
func (s *Service) GetAllElevations(ctx context.Context, track *TrackData) ([]float64, error) {
	res := track.Resolution
	totalPoints := res * res
	chunkSize := 100 // Batch size for API calls

	allElevations := make([]float64, totalPoints)

	// In a real high-perf scenario, we would parallelize this with a worker pool.
	// For now, sequential fetching to avoid rate limits on the demo server.
	for i := 0; i < totalPoints; i += chunkSize {
		end := i + chunkSize
		if end > totalPoints {
			end = totalPoints
		}

		// Re-use logic from GetTerrainChunk essentially, but internal
		minX, minY := track.Projection.Forward(track.BBox.MinLat, track.BBox.MinLon)
		maxX, maxY := track.Projection.Forward(track.BBox.MaxLat, track.BBox.MaxLon)
		stepX := (maxX - minX) / float64(res-1)
		stepY := (maxY - minY) / float64(res-1)

		var locations [][2]float64
		for j := i; j < end; j++ {
			ix := j % res
			iy := j / res
			curX := minX + float64(ix)*stepX
			curY := minY + float64(iy)*stepY
			lat, lon := track.Projection.Inverse(curX, curY)
			locations = append(locations, [2]float64{lat, lon})
		}

		elevs, err := s.elevation.GetElevations(ctx, locations)
		if err != nil {
			return nil, err
		}

		copy(allElevations[i:], elevs)
	}

	return allElevations, nil
}
