package main

import (
	"context"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/adimail/strava-utils-backend/internal/api"
	"github.com/adimail/strava-utils-backend/internal/elevation"
	"github.com/adimail/strava-utils-backend/internal/mesh"
	"github.com/gin-gonic/gin"
)

type Config struct {
	ElevationAPIURL string
	TileServerURL   string
	RedisURL        string
}

func main() {
	cfg := loadConfig()
	eP := elevation.NewProvider(cfg.ElevationAPIURL)
	mG := mesh.NewGenerator()

	r := gin.New()
	r.Use(api.CORS(), api.Logger(), api.ErrorHandler())
	api.RegisterRoutes(r, eP, mG, cfg.RedisURL, cfg.TileServerURL)

	srv := &http.Server{Addr: ":8090", Handler: r}
	go srv.ListenAndServe()

	q := make(chan os.Signal, 1)
	signal.Notify(q, syscall.SIGINT, syscall.SIGTERM)
	<-q

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	srv.Shutdown(ctx)
}

func loadConfig() *Config {
	return &Config{
		ElevationAPIURL: getEnv("ELEVATION_API_URL", "http://localhost:5000"),
		TileServerURL:   getEnv("TILE_SERVER_URL", "http://localhost:8080"),
		RedisURL:        getEnv("REDIS_URL", "localhost:6379"),
	}
}

func getEnv(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}
