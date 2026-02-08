package api

import (
	"context"
	"time"

	"github.com/gin-gonic/gin"
)

func (h *TracksHandler) HealthCheck(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
	defer cancel()

	status := gin.H{
		"status":   "healthy",
		"services": gin.H{},
	}
	statusCode := 200

	// Check Redis
	if err := h.service.CheckStorageHealth(ctx); err != nil {
		status["services"].(gin.H)["redis"] = "down"
		status["status"] = "degraded"
		statusCode = 503
	} else {
		status["services"].(gin.H)["redis"] = "ok"
	}

	// Check Elevation Service
	if err := h.service.CheckElevationHealth(ctx); err != nil {
		status["services"].(gin.H)["elevation"] = "down"
		status["status"] = "degraded"
		statusCode = 503
	} else {
		status["services"].(gin.H)["elevation"] = "ok"
	}

	// Check Tile Service
	if err := h.service.CheckTilesHealth(ctx); err != nil {
		status["services"].(gin.H)["tiles"] = "down"
		status["status"] = "degraded"
		statusCode = 503
	} else {
		status["services"].(gin.H)["tiles"] = "ok"
	}

	c.JSON(statusCode, status)
}
