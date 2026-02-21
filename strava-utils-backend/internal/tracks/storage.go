package tracks

import (
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"sort"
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
	return s.redis.Set(ctx, "track:"+track.Metadata.TrackID, data, s.ttl).Err()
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

func (s *Storage) ListTracks(ctx context.Context) (*TrackListResponse, error) {
	keys, err := s.redis.Keys(ctx, "track:*").Result()
	if err != nil {
		return nil, err
	}
	var list []TrackListItem
	for _, k := range keys {
		data, err := s.redis.Get(ctx, k).Bytes()
		if err != nil {
			continue
		}
		var t TrackData
		if err := json.Unmarshal(data, &t); err == nil {
			list = append(list, TrackListItem{
				TrackID:    t.Metadata.TrackID,
				Name:       t.Metadata.Name,
				UploadedAt: t.Metadata.CreatedAt,
			})
		}
	}
	sort.Slice(list, func(i, j int) bool {
		return list[i].UploadedAt.After(list[j].UploadedAt)
	})
	return &TrackListResponse{Tracks: list, Total: len(list)}, nil
}

func (s *Storage) DeleteTrack(ctx context.Context, id string) error {
	s.redis.Del(ctx, "task:"+id)
	s.redis.LRem(ctx, "task_queue", 0, id)
	return s.redis.Del(ctx, "track:"+id).Err()
}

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
	if err := binary.Read(bytes.NewReader(data), binary.LittleEndian, &grid); err != nil {
		return nil, err
	}
	return grid, nil
}

func (s *Storage) SaveJSON(ctx context.Context, key string, data interface{}) error {
	bytes, err := json.Marshal(data)
	if err != nil {
		return err
	}
	return s.redis.Set(ctx, key, bytes, s.ttl).Err()
}

func (s *Storage) GetJSON(ctx context.Context, key string, target interface{}) error {
	bytes, err := s.redis.Get(ctx, key).Bytes()
	if err != nil {
		return err
	}
	return json.Unmarshal(bytes, target)
}

func (s *Storage) EnqueueTask(ctx context.Context, trackID string) error {
	task := ProcessingTask{
		TrackID:   trackID,
		Status:    StatusPending,
		UpdatedAt: time.Now().UTC(),
	}
	data, _ := json.Marshal(task)
	s.redis.Set(ctx, "task:"+trackID, data, s.ttl)
	return s.redis.LPush(ctx, "task_queue", trackID).Err()
}

func (s *Storage) DequeueTask(ctx context.Context) (string, error) {
	return s.redis.RPop(ctx, "task_queue").Result()
}

func (s *Storage) UpdateTask(ctx context.Context, task ProcessingTask) error {
	data, _ := json.Marshal(task)
	return s.redis.Set(ctx, "task:"+task.TrackID, data, s.ttl).Err()
}

func (s *Storage) GetTask(ctx context.Context, trackID string) (*ProcessingTask, error) {
	data, err := s.redis.Get(ctx, "task:"+trackID).Bytes()
	if err != nil {
		return nil, err
	}
	var task ProcessingTask
	json.Unmarshal(data, &task)
	return &task, nil
}
