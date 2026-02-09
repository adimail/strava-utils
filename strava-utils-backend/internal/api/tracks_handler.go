package api

import (
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"

	"github.com/adimail/strava-utils-backend/internal/tracks"
	"github.com/adimail/strava-utils-backend/internal/utils"
	"github.com/gin-gonic/gin"
)

type TracksHandler struct {
	service *tracks.Service
}

func NewTracksHandler(s *tracks.Service) *TracksHandler {
	return &TracksHandler{service: s}
}

func (h *TracksHandler) ListTracks(c *gin.Context) {
	list, err := h.service.ListTracks(c.Request.Context())
	if err != nil {
		utils.SendError(c, 500, "failed to list tracks")
		return
	}
	utils.SendJSON(c, 200, list)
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

	track, err := h.service.ProcessGPX(c.Request.Context(), content, file.Filename)
	if err != nil {
		if strings.Contains(strings.ToLower(err.Error()), "invalid gpx") {
			utils.SendError(c, 400, err.Error())
			return
		}
		slog.Error("Failed to process GPX", "error", err)
		utils.SendError(c, 500, err.Error())
		return
	}
	utils.SendJSON(c, 200, track)
}

func (h *TracksHandler) GetTerrainChunk(c *gin.Context) {
	id := c.Param("id")
	index, err := strconv.Atoi(c.Param("index"))
	if err != nil || index < 0 {
		utils.SendError(c, 400, "invalid chunk index")
		return
	}

	res, err := strconv.Atoi(c.DefaultQuery("res", "128"))
	if err != nil {
		utils.SendError(c, 400, "invalid resolution")
		return
	}
	if res != 64 && res != 128 && res != 256 && res != 512 {
		utils.SendError(c, 400, "invalid resolution. must be 64, 128, 256, or 512")
		return
	}

	chunk, err := h.service.GetTerrainChunk(c.Request.Context(), id, res, index)
	if err != nil {
		if strings.Contains(err.Error(), "not found") {
			utils.SendError(c, 404, "track not found")
		} else if strings.Contains(err.Error(), "bounds") {
			utils.SendError(c, 400, err.Error())
		} else {
			utils.SendError(c, 500, err.Error())
		}
		return
	}
	utils.SendJSON(c, 200, chunk)
}

func (h *TracksHandler) GetRoute(c *gin.Context) {
	id := c.Param("id")

	resStr := c.DefaultQuery("resolution", "128")
	res, err := strconv.Atoi(resStr)
	if err != nil {
		utils.SendError(c, 400, "invalid resolution")
		return
	}
	if res != 64 && res != 128 && res != 256 && res != 512 {
		utils.SendError(c, 400, "invalid resolution. must be 64, 128, 256, or 512")
		return
	}

	route, err := h.service.GetRouteGeometry(c.Request.Context(), id, res)
	if err != nil {
		if strings.Contains(err.Error(), "not found") {
			utils.SendError(c, 404, "track not found")
			return
		}
		utils.SendError(c, 500, err.Error())
		return
	}

	utils.SendJSON(c, 200, route)
}

func (h *TracksHandler) GetMapFeatures(c *gin.Context) {
	id := c.Param("id")
	layers := c.DefaultQuery("layers", "roads,water,buildings,landuse")

	resStr := c.DefaultQuery("resolution", "128")
	res, err := strconv.Atoi(resStr)
	if err != nil {
		utils.SendError(c, 400, "invalid resolution")
		return
	}
	if res != 64 && res != 128 && res != 256 && res != 512 {
		utils.SendError(c, 400, "invalid resolution. must be 64, 128, 256, or 512")
		return
	}

	zoomStr := c.DefaultQuery("zoom", "14")
	zoom, err := strconv.Atoi(zoomStr)
	if err != nil {
		utils.SendError(c, 400, "invalid zoom")
		return
	}

	validLayers := map[string]bool{
		"roads":     true,
		"water":     true,
		"buildings": true,
		"landuse":   true,
	}

	layerList := strings.Split(layers, ",")
	for _, l := range layerList {
		if !validLayers[l] {
			utils.SendError(c, 400, "invalid layers")
			return
		}
	}

	config := tracks.MapConfig{
		Zoom:       zoom,
		Resolution: res,
		Layers:     layerList,
	}

	features, err := h.service.GetMapFeatures(c.Request.Context(), id, config)
	if err != nil {
		if strings.Contains(err.Error(), "not found") {
			utils.SendError(c, 404, "track not found")
			return
		}
		utils.SendError(c, 500, err.Error())
		return
	}

	utils.SendJSON(c, 200, features)
}

func (h *TracksHandler) DeleteTrack(c *gin.Context) {
	id := c.Param("id")

	_, err := h.service.GetTrack(c.Request.Context(), id)
	if err != nil {
		utils.SendError(c, 404, "track not found")
		return
	}

	if err := h.service.DeleteTrack(c.Request.Context(), id); err != nil {
		utils.SendError(c, 500, "failed to delete track")
		return
	}

	c.Status(204)
}
