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

	if err := h.service.CheckStorageHealth(ctx); err != nil {
		status["services"].(gin.H)["cache"] = "down"
		status["status"] = "degraded"
	} else {
		status["services"].(gin.H)["cache"] = "ok"
	}

	if err := h.service.CheckElevationHealth(ctx); err != nil {
		status["services"].(gin.H)["elevation"] = "down"
		status["status"] = "degraded"
	} else {
		status["services"].(gin.H)["elevation"] = "ok"
	}

	if err := h.service.CheckTilesHealth(ctx); err != nil {
		status["services"].(gin.H)["tiles"] = "down"
		status["status"] = "degraded"
	} else {
		status["services"].(gin.H)["tiles"] = "ok"
	}

	c.JSON(200, status)
}
