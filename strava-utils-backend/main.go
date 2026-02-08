package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"github.com/adimail/strava-utils-backend/internal/api"
	"github.com/adimail/strava-utils-backend/internal/clients"
	"github.com/adimail/strava-utils-backend/internal/tracks"
	"syscall"
	"time"
)

func main() {
	// Initialize Clients
	redisClient := clients.NewRedisClient()
	elevationClient := clients.NewElevationClient()

	// Initialize Service Layer
	storage := tracks.NewStorage(redisClient)
	service := tracks.NewService(storage, elevationClient)

	// Initialize API Layer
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

	// Start Server
	go func() {
		log.Printf("Server starting on port %s", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("listen: %s\n", err)
		}
	}()

	// Graceful Shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutting down server...")

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := srv.Shutdown(ctx); err != nil {
		log.Fatal("Server Shutdown:", err)
	}
	log.Println("Server exiting")
}
