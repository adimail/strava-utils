package tracks

import (
	"context"
	"fmt"
	"math"
)

func (s *Service) GetTerrainChunk(ctx context.Context, id string, resolution, chunkIdx int) (*TerrainChunk, error) {
	grid, err := s.GetFullTerrainGrid(ctx, id, resolution)
	if err != nil {
		return nil, err
	}

	const chunkSize = 100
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
