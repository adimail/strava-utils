package tracks

import (
	"context"
	"fmt"
	"math"
)

// GetTerrainChunk fetches the full grid (cached) and slices it.
// It avoids recomputing projection logic every call.
func (s *Service) GetTerrainChunk(ctx context.Context, id string, resolution, chunkSize, chunkIdx int) (*TerrainChunk, error) {
	// 1. Fetch Full Grid (Coalesced & Cached)
	grid, err := s.GetFullTerrainGrid(ctx, id, resolution)
	if err != nil {
		return nil, err
	}

	totalPoints := resolution * resolution
	totalChunks := int(math.Ceil(float64(totalPoints) / float64(chunkSize)))

	if chunkIdx >= totalChunks {
		return nil, fmt.Errorf("chunk index out of bounds")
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
		ChunkIndex:  chunkIdx,
		TotalChunks: totalChunks,
		GridIndices: indices,
		Elevations:  elevSubset,
	}, nil
}
