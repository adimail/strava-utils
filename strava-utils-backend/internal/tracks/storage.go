package tracks

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"time"

	"github.com/go-redis/redis/v8"
)

type Storage struct {
	redis *redis.Client
	ttl   time.Duration
}

func NewStorage(client *redis.Client) *Storage {
	return &Storage{
		redis: client,
		ttl:   24 * time.Hour,
	}
}

func (s *Storage) Ping(ctx context.Context) error {
	return s.redis.Ping(ctx).Err()
}

func (s *Storage) SaveTrack(ctx context.Context, track *TrackData) error {
	data, err := json.Marshal(track)
	if err != nil {
		return err
	}
	return s.redis.Set(ctx, "track:"+track.ID, data, s.ttl).Err()
}

func (s *Storage) GetTrack(ctx context.Context, id string) (*TrackData, error) {
	data, err := s.redis.Get(ctx, "track:"+id).Bytes()
	if err != nil {
		if err == redis.Nil {
			return nil, fmt.Errorf("track not found")
		}
		return nil, err
	}
	var track TrackData
	if err := json.Unmarshal(data, &track); err != nil {
		return nil, err
	}
	return &track, nil
}

func (s *Storage) DeleteTrack(ctx context.Context, id string) error {
	return s.redis.Del(ctx, "track:"+id).Err()
}

// SaveElevationGrid stores float array as binary to save space
func (s *Storage) SaveElevationGrid(ctx context.Context, key string, grid []float64) error {
	buf := new(bytes.Buffer)
	if err := binary.Write(buf, binary.LittleEndian, grid); err != nil {
		return err
	}
	return s.redis.Set(ctx, key, buf.Bytes(), s.ttl).Err()
}

func (s *Storage) GetElevationGrid(ctx context.Context, key string) ([]float64, error) {
	data, err := s.redis.Get(ctx, key).Bytes()
	if err != nil {
		return nil, err
	}

	grid := make([]float64, len(data)/8)
	buf := bytes.NewReader(data)
	if err := binary.Read(buf, binary.LittleEndian, &grid); err != nil {
		return nil, err
	}
	return grid, nil
}
