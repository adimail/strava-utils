package tracks

import (
	"context"
	"fmt"
	"log/slog"
	"sync"

	"github.com/adimail/strava-utils-backend/internal/geometry"
	"github.com/paulmach/orb"
	"github.com/paulmach/orb/encoding/mvt"
	"github.com/paulmach/orb/simplify"
	"golang.org/x/sync/errgroup"
)

type MapFeatures struct {
	Roads     geometry.Mesh `json:"roads"`
	Water     geometry.Mesh `json:"water"`
	Buildings geometry.Mesh `json:"buildings"`
}

func (s *Service) GetMapFeatures(ctx context.Context, id string) (*MapFeatures, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	grid, err := s.GetFullTerrainGrid(ctx, id, track.Resolution)
	if err != nil {
		return nil, fmt.Errorf("failed to get terrain for features: %w", err)
	}

	zoom := 14
	minX, maxX, minY, maxY := track.BBox.GetTileRange(zoom)
	layer := "all"

	var mu sync.Mutex
	var roadGeoms, waterGeoms, buildingGeoms []orb.Geometry

	g, gCtx := errgroup.WithContext(ctx)
	g.SetLimit(10)

	for x := minX; x <= maxX; x++ {
		for y := minY; y <= maxY; y++ {
			tx, ty := x, y
			g.Go(func() error {
				data, err := s.tiles.FetchTile(gCtx, zoom, tx, ty, layer)
				if err != nil {
					slog.Warn("failed to fetch tile", "z", zoom, "x", tx, "y", ty, "err", err)
					return nil
				}

				layers, err := mvt.Unmarshal(data)
				if err != nil {
					return nil
				}

				mu.Lock()
				defer mu.Unlock()

				for _, l := range layers {
					switch l.Name {
					case "transportation":
						for _, f := range l.Features {
							roadGeoms = append(roadGeoms, projectTileFeature(f.Geometry, zoom, tx, ty))
						}
					case "water":
						for _, f := range l.Features {
							waterGeoms = append(waterGeoms, projectTileFeature(f.Geometry, zoom, tx, ty))
						}
					case "building":
						for _, f := range l.Features {
							buildingGeoms = append(buildingGeoms, projectTileFeature(f.Geometry, zoom, tx, ty))
						}
					}
				}

				return nil
			})
		}
	}

	if err := g.Wait(); err != nil {
		return nil, err
	}

	pMinX, pMinY := track.Projection.Forward(track.BBox.MinLat, track.BBox.MinLon)
	pMaxX, pMaxY := track.Projection.Forward(track.BBox.MaxLat, track.BBox.MaxLon)
	width := pMaxX - pMinX
	height := pMaxY - pMinY

	getZ := func(px, py float64) float32 {
		nx := (px - pMinX) / width
		ny := (py - pMinY) / height

		if nx < 0 || nx > 1 || ny < 0 || ny > 1 {
			return 0
		}

		res := float64(track.Resolution - 1)
		gx := nx * res
		gy := ny * res

		ix, iy := int(gx), int(gy)
		if ix >= int(res) {
			ix = int(res) - 1
		}
		if iy >= int(res) {
			iy = int(res) - 1
		}

		idx := iy*track.Resolution + ix
		if idx < len(grid) {
			return float32(grid[idx]) + 1.0
		}
		return 0
	}

	features := &MapFeatures{
		Roads:     buildMeshFromOrb(roadGeoms, track, getZ, 0.5),
		Water:     buildMeshFromOrb(waterGeoms, track, getZ, 1.0),
		Buildings: buildMeshFromOrb(buildingGeoms, track, getZ, 0.5),
	}

	return features, nil
}

func projectTileFeature(geom orb.Geometry, z, x, y int) orb.Geometry {
	return geom
}

func buildMeshFromOrb(geoms []orb.Geometry, track *TrackData, getZ func(float64, float64) float32, simplifyThreshold float64) geometry.Mesh {
	var vertices []float32
	var indices []uint32

	for _, g := range geoms {
		s := simplify.DouglasPeucker(simplifyThreshold)
		g = s.Simplify(g)

		switch g.GeoJSONType() {
		case "LineString":
			ls := g.(orb.LineString)
			base := uint32(len(vertices) / 3)
			valid := false

			for _, p := range ls {
				px, py := track.Projection.Forward(p[1], p[0])
				z := getZ(px, py)
				if z != 0 {
					valid = true
				}
				vertices = append(vertices, float32(px), float32(py), z)
			}

			if valid {
				for k := 0; k < len(ls)-1; k++ {
					indices = append(indices, base+uint32(k), base+uint32(k+1))
				}
			} else {
				vertices = vertices[:base*3]
			}
		}
	}

	return geometry.Mesh{Vertices: vertices, Indices: indices}
}
