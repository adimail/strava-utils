package api

import (
	"github.com/gin-gonic/gin"
)

func SetupRouter(h *TracksHandler) *gin.Engine {
	r := gin.New()

	r.Use(gin.Recovery())
	r.Use(CORSMiddleware())
	r.Use(LoggerMiddleware())

	v1 := r.Group("/api/v1/")
	{
		v1.GET("/tracks", h.ListTracks)
		v1.POST("/tracks", h.UploadTrack)
		v1.GET("/tracks/:id/terrain/chunk/:index", h.GetTerrainChunk)
		v1.GET("/tracks/:id/route", h.GetRoute)
		v1.GET("/tracks/:id/map", h.GetMapFeatures)
		v1.DELETE("/tracks/:id", h.DeleteTrack)
		v1.GET("/health", h.HealthCheck)
	}

	return r
}
