package tracks

import (
	"context"
	"log/slog"
	"time"

	"github.com/go-redis/redis/v8"
)

type WorkerPool struct {
	service *Service
	storage *Storage
	stop    chan struct{}
}

func NewWorkerPool(s *Service, st *Storage) *WorkerPool {
	return &WorkerPool{
		service: s,
		storage: st,
		stop:    make(chan struct{}),
	}
}

func (w *WorkerPool) Start(concurrency int) {
	for i := 0; i < concurrency; i++ {
		go w.worker()
	}
	slog.Info("Worker pool started", "concurrency", concurrency)
}

func (w *WorkerPool) Stop() {
	close(w.stop)
}

func (w *WorkerPool) worker() {
	for {
		select {
		case <-w.stop:
			return
		default:
			ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
			id, err := w.storage.DequeueTask(ctx)
			if err != nil {
				cancel()
				if err != redis.Nil {
					slog.Error("Worker dequeue error", "err", err)
				}
				time.Sleep(2 * time.Second)
				continue
			}

			slog.Info("Processing track task", "trackId", id)
			if err := w.service.RunTask(ctx, id); err != nil {
				slog.Error("Task processing failed", "trackId", id, "err", err)
			}
			cancel()
		}
	}
}
