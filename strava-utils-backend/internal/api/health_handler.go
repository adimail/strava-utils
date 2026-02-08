package api

import "github.com/gin-gonic/gin"

func (h *TracksHandler) HealthCheck(c *gin.Context) {
	c.JSON(200, gin.H{
		"status": "healthy",
		"services": gin.H{
			"elevation": "ok",
			"tiles":     "ok",
			"cache":     "ok",
		},
		"version": "1.0.0",
	})
}
