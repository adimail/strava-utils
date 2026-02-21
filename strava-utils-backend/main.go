package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/adimail/strava-utils-backend/internal/api"
	"github.com/adimail/strava-utils-backend/internal/clients"
	"github.com/adimail/strava-utils-backend/internal/tracks"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	slog.SetDefault(logger)

	redisClient := clients.NewRedisClient()
	elevationClient := clients.NewElevationClient()

	storage := tracks.NewStorage(redisClient)
	service := tracks.NewService(storage, elevationClient)

	workerPool := tracks.NewWorkerPool(service, storage)
	workerPool.Start(2)

	handler := api.NewTracksHandler(service)
	router := api.SetupRouter(handler)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8090"
	}

	srv := &http.Server{
		Addr:    ":" + port,
		Handler: router,
	}

	go func() {
		slog.Info("Server starting", "port", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			slog.Error("Listen failed", "error", err)
			os.Exit(1)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	slog.Info("Shutting down server...")

	workerPool.Stop()

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		slog.Error("Server forced to shutdown", "error", err)
	}
	slog.Info("Server exited")
}
