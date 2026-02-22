package api

import (
	"fmt"
	"io"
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
		utils.SendError(c, 500, "failed to list tracks", err)
		return
	}
	utils.SendJSON(c, 200, list)
}

func (h *TracksHandler) GetTrack(c *gin.Context) {
	id := c.Param("id")
	track, err := h.service.GetTrack(c.Request.Context(), id)
	if err != nil {
		utils.SendError(c, 404, "track not found", err)
		return
	}
	utils.SendJSON(c, 200, track.Metadata)
}

func (h *TracksHandler) UploadTrack(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 50<<20)

	file, err := c.FormFile("file")
	if err != nil {
		utils.SendError(c, 400, "file is required", err)
		return
	}
	f, err := file.Open()
	if err != nil {
		utils.SendError(c, 400, "failed to open file", err)
		return
	}
	defer f.Close()
	content, err := io.ReadAll(f)
	if err != nil {
		utils.SendError(c, 500, "failed to read file", err)
		return
	}

	track, err := h.service.ProcessGPX(c.Request.Context(), content, file.Filename)
	if err != nil {
		if strings.Contains(strings.ToLower(err.Error()), "invalid gpx") {
			utils.SendError(c, 400, err.Error(), err)
			return
		}
		utils.SendError(c, 500, err.Error(), err)
		return
	}
	utils.SendJSON(c, 200, track)
}

func (h *TracksHandler) UpdateLabels(c *gin.Context) {
	id := c.Param("id")
	var req []tracks.TextLabel
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.SendError(c, 400, "invalid labels format", err)
		return
	}

	meta, err := h.service.UpdateTrackLabels(c.Request.Context(), id, req)
	if err != nil {
		utils.SendError(c, 500, "failed to update labels", err)
		return
	}

	utils.SendJSON(c, 200, meta)
}

func (h *TracksHandler) UpdateSettings(c *gin.Context) {
	id := c.Param("id")
	var req tracks.TopographerSettings
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.SendError(c, 400, "invalid settings format", err)
		return
	}

	meta, err := h.service.UpdateTrackSettings(c.Request.Context(), id, req)
	if err != nil {
		utils.SendError(c, 500, "failed to update settings", err)
		return
	}

	utils.SendJSON(c, 200, meta)
}

func (h *TracksHandler) GetTerrainChunk(c *gin.Context) {
	id := c.Param("id")
	index, err := strconv.Atoi(c.Param("index"))
	if err != nil || index < 0 {
		utils.SendError(c, 400, "invalid chunk index", err)
		return
	}

	res, err := strconv.Atoi(c.DefaultQuery("res", "128"))
	if err != nil {
		utils.SendError(c, 400, "invalid resolution", err)
		return
	}
	if res != 64 && res != 128 && res != 256 && res != 512 {
		utils.SendError(c, 400, "invalid resolution. must be 64, 128, 256, or 512", fmt.Errorf("unsupported resolution: %d", res))
		return
	}

	chunk, err := h.service.GetTerrainChunk(c.Request.Context(), id, res, index)
	if err != nil {
		if strings.Contains(err.Error(), "not found") {
			utils.SendError(c, 404, "track not found", err)
		} else if strings.Contains(err.Error(), "bounds") {
			utils.SendError(c, 400, err.Error(), err)
		} else {
			utils.SendError(c, 500, err.Error(), err)
		}
		return
	}
	utils.SendJSON(c, 200, chunk)
}

func (h *TracksHandler) GetRoute(c *gin.Context) {
	id := c.Param("id")

	path, err := h.service.GetRoutePath(c.Request.Context(), id)
	if err != nil {
		if strings.Contains(err.Error(), "not found") {
			utils.SendError(c, 404, "track not found", err)
			return
		}
		utils.SendError(c, 500, err.Error(), err)
		return
	}

	utils.SendJSON(c, 200, path)
}

func (h *TracksHandler) GetMapFeatures(c *gin.Context) {
	id := c.Param("id")
	layers := c.DefaultQuery("layers", "roads,water,buildings,landuse")

	resStr := c.DefaultQuery("resolution", "128")
	res, err := strconv.Atoi(resStr)
	if err != nil {
		utils.SendError(c, 400, "invalid resolution", err)
		return
	}
	if res != 64 && res != 128 && res != 256 && res != 512 {
		utils.SendError(c, 400, "invalid resolution. must be 64, 128, 256, or 512", fmt.Errorf("unsupported resolution: %d", res))
		return
	}

	zoomStr := c.DefaultQuery("zoom", "14")
	zoom, err := strconv.Atoi(zoomStr)
	if err != nil {
		utils.SendError(c, 400, "invalid zoom", err)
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
			utils.SendError(c, 400, "invalid layers", fmt.Errorf("unsupported layer: %s", l))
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
			utils.SendError(c, 404, "track not found", err)
			return
		}
		utils.SendError(c, 500, err.Error(), err)
		return
	}

	utils.SendJSON(c, 200, features)
}

func (h *TracksHandler) DeleteTrack(c *gin.Context) {
	id := c.Param("id")

	_, err := h.service.GetTrack(c.Request.Context(), id)
	if err != nil {
		utils.SendError(c, 404, "track not found", err)
		return
	}

	if err := h.service.DeleteTrack(c.Request.Context(), id); err != nil {
		utils.SendError(c, 500, "failed to delete track", err)
		return
	}

	c.Status(204)
}
