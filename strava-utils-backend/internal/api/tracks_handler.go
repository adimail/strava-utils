package api

import (
	"io"
	"github.com/adimail/strava-utils-backend/internal/export"
	"github.com/adimail/strava-utils-backend/internal/tracks"
	"github.com/adimail/strava-utils-backend/internal/utils"
	"strconv"

	"github.com/gin-gonic/gin"
)

type TracksHandler struct {
	service *tracks.Service
}

func NewTracksHandler(s *tracks.Service) *TracksHandler {
	return &TracksHandler{service: s}
}

func (h *TracksHandler) UploadTrack(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		utils.SendError(c, 400, "file is required")
		return
	}
	f, _ := file.Open()
	defer f.Close()
	content, _ := io.ReadAll(f)

	track, err := h.service.ProcessGPX(c.Request.Context(), content)
	if err != nil {
		utils.SendError(c, 500, err.Error())
		return
	}
	utils.SendJSON(c, 200, track)
}

func (h *TracksHandler) GetTerrainChunk(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		Resolution int `json:"resolution"`
		ChunkSize  int `json:"chunkSize"`
		ChunkIndex int `json:"chunkIndex"`
	}

	if err := c.BindJSON(&req); err != nil {
		// Fallback for query params if needed, but prefer JSON body
		req.ChunkIndex, _ = strconv.Atoi(c.Query("index"))
		req.Resolution = 128
		req.ChunkSize = 100
	}

	if req.Resolution == 0 {
		req.Resolution = 128
	}
	if req.ChunkSize == 0 {
		req.ChunkSize = 100
	}

	chunk, err := h.service.GetTerrainChunk(c.Request.Context(), id, req.Resolution, req.ChunkSize, req.ChunkIndex)
	if err != nil {
		utils.SendError(c, 500, err.Error())
		return
	}
	utils.SendJSON(c, 200, chunk)
}

func (h *TracksHandler) GetRoute(c *gin.Context) {
	id := c.Param("id")
	route, err := h.service.GetRouteGeometry(c.Request.Context(), id)
	if err != nil {
		utils.SendError(c, 404, "track not found")
		return
	}
	utils.SendJSON(c, 200, route)
}

func (h *TracksHandler) GetMapFeatures(c *gin.Context) {
	id := c.Param("id")
	features, err := h.service.GetMapFeatures(c.Request.Context(), id)
	if err != nil {
		utils.SendError(c, 500, err.Error())
		return
	}
	utils.SendJSON(c, 200, features)
}

func (h *TracksHandler) ExportSTL(c *gin.Context) {
	id := c.Param("id")

	// 1. Get Track Metadata
	track, err := h.service.GetTrack(c.Request.Context(), id)
	if err != nil {
		utils.SendError(c, 404, "track not found")
		return
	}

	// 2. Fetch ALL elevations (this might take a moment)
	elevations, err := h.service.GetAllElevations(c.Request.Context(), track)
	if err != nil {
		utils.SendError(c, 500, "failed to fetch terrain data for export")
		return
	}

	c.Header("Content-Type", "application/sla")
	c.Header("Content-Disposition", "attachment; filename=terrain.stl")

	if err := export.ExportSTL(c.Writer, track, elevations); err != nil {
		// Cannot send JSON error after writing stream, log it
		return
	}
}

func (h *TracksHandler) DeleteTrack(c *gin.Context) {
	id := c.Param("id")
	h.service.DeleteTrack(c.Request.Context(), id)
	c.Status(204)
}
