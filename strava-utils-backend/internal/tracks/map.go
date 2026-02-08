package tracks

import (
	"context"
	"fmt"
	"log/slog"
	"math"
	"sync"

	"github.com/adimail/strava-utils-backend/internal/geometry"
	"github.com/paulmach/orb"
	"github.com/paulmach/orb/encoding/mvt"
	"github.com/paulmach/orb/simplify"
	"golang.org/x/sync/errgroup"
)

type MapConfig struct {
	Zoom                 int
	Resolution           int
	VerticalExaggeration float64
	Layers               []string
}

type MapFeatures struct {
	Roads     geometry.Mesh `json:"roads"`
	Water     geometry.Mesh `json:"water"`
	Buildings geometry.Mesh `json:"buildings"`
}

func (s *Service) GetMapFeatures(ctx context.Context, id string, config MapConfig) (*MapFeatures, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	if config.Resolution <= 0 {
		config.Resolution = 128
	}
	grid, err := s.GetFullTerrainGrid(ctx, id, config.Resolution)
	if err != nil {
		return nil, fmt.Errorf("failed to get terrain for features: %w", err)
	}

	zoom := config.Zoom
	minX, maxX, minY, maxY := track.BBox.GetTileRange(zoom)

	layerMap := make(map[string]bool)
	for _, l := range config.Layers {
		layerMap[l] = true
	}
	fetchAll := layerMap["all"] || len(config.Layers) == 0

	var mu sync.Mutex
	var roadGeoms, waterGeoms, buildingGeoms []orb.Geometry

	g, gCtx := errgroup.WithContext(ctx)
	g.SetLimit(10)

	for x := minX; x <= maxX; x++ {
		for y := minY; y <= maxY; y++ {
			tx, ty := x, y
			g.Go(func() error {
				data, err := s.tiles.FetchTile(gCtx, zoom, tx, ty, "all")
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
						if fetchAll || layerMap["transportation"] || layerMap["roads"] {
							for _, f := range l.Features {
								roadGeoms = append(roadGeoms, projectTileFeature(f.Geometry, zoom, tx, ty, track.Projection))
							}
						}
					case "water":
						if fetchAll || layerMap["water"] {
							for _, f := range l.Features {
								waterGeoms = append(waterGeoms, projectTileFeature(f.Geometry, zoom, tx, ty, track.Projection))
							}
						}
					case "building":
						if fetchAll || layerMap["building"] || layerMap["buildings"] {
							for _, f := range l.Features {
								buildingGeoms = append(buildingGeoms, projectTileFeature(f.Geometry, zoom, tx, ty, track.Projection))
							}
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

	// Calculate bounds in local Cartesian space
	pTopLeftX, pTopLeftY := track.Projection.Forward(track.BBox.MaxLat, track.BBox.MinLon)
	pTopRightX, _ := track.Projection.Forward(track.BBox.MaxLat, track.BBox.MaxLon)
	_, pBottomLeftY := track.Projection.Forward(track.BBox.MinLat, track.BBox.MinLon)

	width := math.Abs(pTopRightX - pTopLeftX)
	height := math.Abs(pBottomLeftY - pTopLeftY)

	originX := pTopLeftX
	originY := pTopLeftY

	getZ := func(px, py float64) float32 {
		nx := (px - originX) / width
		ny := (originY - py) / height // Inverted Y for grid lookup

		if nx < 0 || nx > 1 || ny < 0 || ny > 1 {
			return 0
		}

		res := float64(config.Resolution - 1)
		gx := nx * res
		gy := ny * res

		ix, iy := int(gx), int(gy)
		if ix >= config.Resolution {
			ix = config.Resolution - 1
		}
		if iy >= config.Resolution {
			iy = config.Resolution - 1
		}

		idx := iy*config.Resolution + ix
		if idx < len(grid) {
			return float32(grid[idx]*config.VerticalExaggeration) + 1.0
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

func projectTileFeature(geom orb.Geometry, z, x, y int, proj geometry.ProjectionSystem) orb.Geometry {
	transform := func(p orb.Point) orb.Point {
		tileExtent := 4096.0
		fx := p[0] / tileExtent
		fy := p[1] / tileExtent

		gx := float64(x) + fx
		gy := float64(y) + fy

		n := math.Pow(2.0, float64(z))
		lon := gx/n*360.0 - 180.0
		latRad := math.Atan(math.Sinh(math.Pi * (1 - 2*gy/n)))
		lat := latRad * 180.0 / math.Pi

		px, py := proj.Forward(lat, lon)
		return orb.Point{px, py}
	}

	switch g := geom.(type) {
	case orb.Point:
		return transform(g)
	case orb.MultiPoint:
		pts := make(orb.MultiPoint, len(g))
		for i, p := range g {
			pts[i] = transform(p)
		}
		return pts
	case orb.LineString:
		ls := make(orb.LineString, len(g))
		for i, p := range g {
			ls[i] = transform(p)
		}
		return ls
	case orb.MultiLineString:
		mls := make(orb.MultiLineString, len(g))
		for i, l := range g {
			nl := make(orb.LineString, len(l))
			for j, p := range l {
				nl[j] = transform(p)
			}
			mls[i] = nl
		}
		return mls
	case orb.Polygon:
		poly := make(orb.Polygon, len(g))
		for i, r := range g {
			nr := make(orb.Ring, len(r))
			for j, p := range r {
				nr[j] = transform(p)
			}
			poly[i] = nr
		}
		return poly
	case orb.MultiPolygon:
		mp := make(orb.MultiPolygon, len(g))
		for i, poly := range g {
			np := make(orb.Polygon, len(poly))
			for j, r := range poly {
				nr := make(orb.Ring, len(r))
				for k, p := range r {
					nr[k] = transform(p)
				}
				np[j] = nr
			}
			mp[i] = np
		}
		return mp
	case orb.Collection:
		c := make(orb.Collection, len(g))
		for i, child := range g {
			c[i] = projectTileFeature(child, z, x, y, proj)
		}
		return c
	}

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
				z := getZ(p[0], p[1])
				if z != 0 {
					valid = true
				}
				// Swizzle: X=x, Y=ele, Z=-y
				vertices = append(vertices, float32(p[0]), z, float32(-p[1]))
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
