package tracks

import (
	"context"
	"encoding/json"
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
		ttl:   time.Hour,
	}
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
