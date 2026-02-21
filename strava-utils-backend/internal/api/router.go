package api

import (
	"context"
	"time"

	"github.com/gin-gonic/gin"
)

func SetupRouter(h *TracksHandler) *gin.Engine {
	r := gin.New()

	r.Use(gin.Recovery())
	r.Use(CORSMiddleware())
	r.Use(LoggerMiddleware())

	v1 := r.Group("")
	{
		v1.GET("/tracks", h.ListTracks)
		v1.GET("/tracks/:id", h.GetTrack)
		v1.POST("/tracks", h.UploadTrack)
		v1.PUT("/tracks/:id/labels", h.UpdateLabels)
		v1.PUT("/tracks/:id/settings", h.UpdateSettings)
		v1.GET("/tracks/:id/terrain/chunk/:index", h.GetTerrainChunk)
		v1.GET("/tracks/:id/route", h.GetRoute)
		v1.GET("/tracks/:id/map", h.GetMapFeatures)
		v1.DELETE("/tracks/:id", h.DeleteTrack)
		v1.GET("/health", h.HealthCheck)
	}

	return r
}

func (h *TracksHandler) HealthCheck(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
	defer cancel()

	status := gin.H{
		"status":   "healthy",
		"services": gin.H{},
	}

	if err := h.service.CheckStorageHealth(ctx); err != nil {
		c.Error(err)
		status["services"].(gin.H)["cache"] = "down"
		status["status"] = "degraded"
	} else {
		status["services"].(gin.H)["cache"] = "ok"
	}

	if err := h.service.CheckElevationHealth(ctx); err != nil {
		c.Error(err)
		status["services"].(gin.H)["elevation"] = "down"
		status["status"] = "degraded"
	} else {
		status["services"].(gin.H)["elevation"] = "ok"
	}

	if err := h.service.CheckTilesHealth(ctx); err != nil {
		c.Error(err)
		status["services"].(gin.H)["tiles"] = "down"
		status["status"] = "degraded"
	} else {
		status["services"].(gin.H)["tiles"] = "ok"
	}

	c.JSON(200, status)
}
