package api

import (
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"

	"github.com/adimail/strava-utils-backend/internal/export"
	"github.com/adimail/strava-utils-backend/internal/tracks"
	"github.com/adimail/strava-utils-backend/internal/utils"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type TracksHandler struct {
	service *tracks.Service
}

func NewTracksHandler(s *tracks.Service) *TracksHandler {
	return &TracksHandler{service: s}
}

func (h *TracksHandler) UploadTrack(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 50<<20)

	file, err := c.FormFile("file")
	if err != nil {
		utils.SendError(c, 400, "file is required")
		return
	}
	f, err := file.Open()
	if err != nil {
		utils.SendError(c, 400, "failed to open file")
		return
	}
	defer f.Close()
	content, err := io.ReadAll(f)
	if err != nil {
		utils.SendError(c, 500, "failed to read file")
		return
	}

	track, err := h.service.ProcessGPX(c.Request.Context(), content)
	if err != nil {
		slog.Error("Failed to process GPX", "error", err)
		utils.SendError(c, 500, err.Error())
		return
	}
	utils.SendJSON(c, 200, track)
}

func (h *TracksHandler) GetTerrainChunk(c *gin.Context) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		utils.SendError(c, 400, "invalid track id format")
		return
	}

	var req struct {
		Resolution int `json:"resolution"`
		ChunkSize  int `json:"chunkSize"`
		ChunkIndex int `json:"chunkIndex"`
	}

	if err := c.BindJSON(&req); err != nil {
		req.ChunkIndex, _ = strconv.Atoi(c.Query("index"))
	}

	if req.Resolution < 16 || req.Resolution > 4096 {
		req.Resolution = 128
	}
	if req.ChunkSize <= 0 {
		req.ChunkSize = 100
	}
	if req.ChunkIndex < 0 {
		utils.SendError(c, 400, "chunk index cannot be negative")
		return
	}

	chunk, err := h.service.GetTerrainChunk(c.Request.Context(), id, req.Resolution, req.ChunkSize, req.ChunkIndex)
	if err != nil {
		slog.Error("Failed to get chunk", "track_id", id, "error", err)
		utils.SendError(c, 500, err.Error())
		return
	}
	utils.SendJSON(c, 200, chunk)
}

func (h *TracksHandler) GetRoute(c *gin.Context) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		utils.SendError(c, 400, "invalid track id format")
		return
	}

	resolution, _ := strconv.Atoi(c.DefaultQuery("resolution", "128"))
	verticalExaggeration, _ := strconv.ParseFloat(c.DefaultQuery("verticalExaggeration", "1.0"), 64)
	routeHeight, _ := strconv.ParseFloat(c.DefaultQuery("routeHeight", "2.0"), 64)
	routeWidth, _ := strconv.ParseFloat(c.DefaultQuery("routeWidth", "5.0"), 64)

	config := tracks.RouteConfig{
		Resolution:           resolution,
		VerticalExaggeration: verticalExaggeration,
		RouteHeight:          routeHeight,
		RouteWidth:           routeWidth,
	}

	route, err := h.service.GetRouteGeometry(c.Request.Context(), id, config)
	if err != nil {
		utils.SendError(c, 404, "track not found")
		return
	}
	utils.SendJSON(c, 200, route)
}

func (h *TracksHandler) GetMapFeatures(c *gin.Context) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		utils.SendError(c, 400, "invalid track id format")
		return
	}

	zoom, _ := strconv.Atoi(c.DefaultQuery("zoom", "14"))
	resolution, _ := strconv.Atoi(c.DefaultQuery("resolution", "128"))
	verticalExaggeration, _ := strconv.ParseFloat(c.DefaultQuery("verticalExaggeration", "1.0"), 64)
	layers := c.DefaultQuery("layers", "all")

	config := tracks.MapConfig{
		Zoom:                 zoom,
		Resolution:           resolution,
		VerticalExaggeration: verticalExaggeration,
		Layers:               strings.Split(layers, ","),
	}

	features, err := h.service.GetMapFeatures(c.Request.Context(), id, config)
	if err != nil {
		slog.Error("Failed to get map features", "track_id", id, "error", err)
		utils.SendError(c, 500, err.Error())
		return
	}
	utils.SendJSON(c, 200, features)
}

func (h *TracksHandler) ExportSTL(c *gin.Context) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		utils.SendError(c, 400, "invalid track id format")
		return
	}

	resolutionStr := c.DefaultQuery("resolution", "128")
	exagStr := c.DefaultQuery("verticalExaggeration", "1.0")
	includeRouteStr := c.DefaultQuery("includeRoute", "true")
	includeBaseStr := c.DefaultQuery("includeBase", "true")

	resolution, _ := strconv.Atoi(resolutionStr)
	exaggeration, _ := strconv.ParseFloat(exagStr, 64)
	includeRoute, _ := strconv.ParseBool(includeRouteStr)
	includeBase, _ := strconv.ParseBool(includeBaseStr)

	if resolution < 64 {
		resolution = 64
	}

	track, err := h.service.GetTrack(c.Request.Context(), id)
	if err != nil {
		utils.SendError(c, 404, "track not found")
		return
	}

	grid, err := h.service.GetFullTerrainGrid(c.Request.Context(), id, resolution)
	if err != nil {
		utils.SendError(c, 500, "failed to generate terrain")
		return
	}

	c.Header("Content-Type", "application/sla")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=terrain_%s.stl", id))

	settings := export.STLSettings{
		Resolution:   resolution,
		Exaggeration: exaggeration,
		IncludeRoute: includeRoute,
		IncludeBase:  includeBase,
		BaseHeight:   5.0,
		TargetSize:   100.0,
	}

	if err := export.ExportSTL(c.Writer, track, grid, settings); err != nil {
		slog.Error("Failed to write STL", "error", err)
	}
}

func (h *TracksHandler) DeleteTrack(c *gin.Context) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		utils.SendError(c, 400, "invalid track id format")
		return
	}
	if err := h.service.DeleteTrack(c.Request.Context(), id); err != nil {
		utils.SendError(c, 500, "failed to delete track")
		return
	}
	c.Status(204)
}
