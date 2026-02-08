package api

import (
	"io"
	"net"
	"net/http"
	"strconv"
	"time"

	"github.com/adimail/strava-utils-backend/internal/elevation"
	"github.com/adimail/strava-utils-backend/internal/gpx"
	"github.com/adimail/strava-utils-backend/internal/map"
	"github.com/adimail/strava-utils-backend/internal/mesh"
	"github.com/gin-gonic/gin"
)

type Handler struct {
	elevationProvider *elevation.Provider
	tileClient        *mapdata.TileClient
	meshGenerator     *mesh.Generator
	redisURL          string
}

type ProcessedResult struct {
	Track   *gpx.ParsedTrack  `json:"track"`
	Terrain *mesh.TerrainMesh `json:"terrain"`
}

func RegisterRoutes(r *gin.Engine, e *elevation.Provider, m *mesh.Generator, redisURL string, tileURL string) {
	h := &Handler{
		elevationProvider: e,
		meshGenerator:     m,
		redisURL:          redisURL,
		tileClient:        mapdata.NewTileClient(tileURL),
	}

	r.GET("/health", h.HealthCheck)

	v1 := r.Group("/api/v1")
	{
		v1.GET("/health", h.HealthCheck)
		v1.POST("/process", h.ProcessGPX)
	}
}

func (h *Handler) HealthCheck(c *gin.Context) {
	status := "healthy"
	details := make(map[string]string)
	isUnhealthy := false

	if err := h.elevationProvider.Ping(); err != nil {
		details["elevation_api"] = "unreachable: " + err.Error()
		isUnhealthy = true
	} else {
		details["elevation_api"] = "ok"
	}

	if err := h.tileClient.Ping(); err != nil {
		details["tile_server"] = "unreachable: " + err.Error()
		isUnhealthy = true
	} else {
		details["tile_server"] = "ok"
	}

	conn, err := net.DialTimeout("tcp", h.redisURL, 2*time.Second)
	if err != nil {
		details["redis"] = "unreachable: " + err.Error()
		isUnhealthy = true
	} else {
		details["redis"] = "ok"
		conn.Close()
	}

	if isUnhealthy {
		status = "unhealthy"
		c.JSON(http.StatusServiceUnavailable, gin.H{
			"status":  status,
			"service": "geometry-engine",
			"details": details,
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  status,
		"service": "geometry-engine",
		"details": details,
	})
}

func (h *Handler) ProcessGPX(c *gin.Context) {
	f, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no file uploaded"})
		return
	}

	res, _ := strconv.Atoi(c.DefaultPostForm("resolution", "128"))
	vE, _ := strconv.ParseFloat(c.DefaultPostForm("verticalExaggeration", "1.0"), 64)

	_ = res
	_ = vE

	opened, err := f.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to open file"})
		return
	}
	defer opened.Close()

	data, err := io.ReadAll(opened)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to read file"})
		return
	}

	track, err := gpx.Parse(data)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	track.Stats = gpx.ComputeStatistics(track.Points)

	c.JSON(http.StatusOK, ProcessedResult{
		Track: track,
		Terrain: &mesh.TerrainMesh{
			Vertices: make([]float32, 0),
			Indices:  make([]uint32, 0),
		},
	})
}
