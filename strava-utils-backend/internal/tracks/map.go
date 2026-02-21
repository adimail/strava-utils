package tracks

import (
	"context"
	"fmt"
	"log/slog"
	"math"
	"sort"
	"strings"
	"sync"

	"github.com/adimail/strava-utils-backend/internal/geometry"
	"github.com/paulmach/orb"
	"github.com/paulmach/orb/clip"
	"github.com/paulmach/orb/encoding/mvt"
	"golang.org/x/sync/errgroup"
)

type MapConfig struct {
	Zoom       int
	Resolution int
	Layers     []string
}

type LayerData struct {
	Polygons [][][]float32 `json:"polygons"`
	Lines    [][]float32   `json:"lines"`
}

type MapFeatures struct {
	Roads     LayerData `json:"roads"`
	Water     LayerData `json:"water"`
	Buildings LayerData `json:"buildings"`
	Landuse   LayerData `json:"landuse"`
}

func (s *Service) GetMapFeatures(ctx context.Context, id string, config MapConfig) (*MapFeatures, error) {
	sort.Strings(config.Layers)
	cacheKey := fmt.Sprintf("map:v3:clipped:%s:%d:%d:%s", id, config.Resolution, config.Zoom, strings.Join(config.Layers, ","))

	var cached MapFeatures
	if err := s.storage.GetJSON(ctx, cacheKey, &cached); err == nil {
		return &cached, nil
	}

	res, err, _ := s.flight.Do(cacheKey, func() (interface{}, error) {
		track, err := s.storage.GetTrack(ctx, id)
		if err != nil {
			return nil, err
		}

		zoom := config.Zoom
		minX, maxX, minY, maxY := track.Metadata.BBox.GetTileRange(zoom)

		tLX, tLY := track.Projection.Forward(track.Metadata.BBox.MaxLat, track.Metadata.BBox.MinLon)
		tRX, bLY := track.Projection.Forward(track.Metadata.BBox.MinLat, track.Metadata.BBox.MaxLon)

		clipBounds := orb.Bound{
			Min: orb.Point{tLX, bLY},
			Max: orb.Point{tRX, tLY},
		}

		layerSet := make(map[string]bool)
		for _, l := range config.Layers {
			layerSet[l] = true
		}

		var mu sync.Mutex
		geoms := make(map[string][]orb.Geometry)

		g, gCtx := errgroup.WithContext(ctx)
		g.SetLimit(15)

		for x := minX; x <= maxX; x++ {
			for y := minY; y <= maxY; y++ {
				tx, ty := x, y
				g.Go(func() error {
					data, err := s.tiles.FetchTile(gCtx, zoom, tx, ty, "maharashtra")
					if err != nil {
						return nil
					}
					layers, err := mvt.Unmarshal(data)
					if err != nil {
						return nil
					}
					mu.Lock()
					defer mu.Unlock()
					for _, l := range layers {
						name := l.Name
						key := ""
						if name == "transportation" || name == "roads" {
							key = "roads"
						} else if name == "water" || name == "waterway" {
							key = "water"
						} else if name == "building" || name == "buildings" {
							key = "buildings"
						} else if name == "landuse" || name == "landcover" {
							key = "landuse"
						}

						if key != "" && layerSet[key] {
							for _, f := range l.Features {
								projected := projectTileFeature(f.Geometry, zoom, tx, ty, track.Projection)
								clipped := clip.Geometry(clipBounds, projected)
								if clipped != nil {
									geoms[key] = append(geoms[key], clipped)
								}
							}
						}
					}
					return nil
				})
			}
		}
		_ = g.Wait()

		features := &MapFeatures{
			Roads:     extractGeometry(geoms["roads"]),
			Water:     extractGeometry(geoms["water"]),
			Buildings: extractGeometry(geoms["buildings"]),
			Landuse:   extractGeometry(geoms["landuse"]),
		}

		if err := s.storage.SaveJSON(ctx, cacheKey, features); err != nil {
			slog.Warn("failed to cache map features", "err", err)
		}

		return features, nil
	})

	if err != nil {
		return nil, err
	}
	return res.(*MapFeatures), nil
}

func extractGeometry(geoms []orb.Geometry) LayerData {
	var data LayerData
	data.Polygons = make([][][]float32, 0)
	data.Lines = make([][]float32, 0)

	for _, g := range geoms {
		switch geom := g.(type) {
		case orb.Polygon:
			var poly [][]float32
			for _, ring := range geom {
				var r []float32
				for _, pt := range ring {
					r = append(r, float32(pt[0]), float32(pt[1]))
				}
				if len(r) > 0 {
					poly = append(poly, r)
				}
			}
			if len(poly) > 0 {
				data.Polygons = append(data.Polygons, poly)
			}
		case orb.MultiPolygon:
			for _, p := range geom {
				var poly [][]float32
				for _, ring := range p {
					var r []float32
					for _, pt := range ring {
						r = append(r, float32(pt[0]), float32(pt[1]))
					}
					if len(r) > 0 {
						poly = append(poly, r)
					}
				}
				if len(poly) > 0 {
					data.Polygons = append(data.Polygons, poly)
				}
			}
		case orb.LineString:
			var r []float32
			for _, pt := range geom {
				r = append(r, float32(pt[0]), float32(pt[1]))
			}
			if len(r) > 0 {
				data.Lines = append(data.Lines, r)
			}
		case orb.MultiLineString:
			for _, ls := range geom {
				var r []float32
				for _, pt := range ls {
					r = append(r, float32(pt[0]), float32(pt[1]))
				}
				if len(r) > 0 {
					data.Lines = append(data.Lines, r)
				}
			}
		}
	}
	return data
}

func projectTileFeature(geom orb.Geometry, z, x, y int, proj geometry.ProjectionSystem) orb.Geometry {
	transform := func(p orb.Point) orb.Point {
		fx, fy := p[0]/4096.0, p[1]/4096.0
		n := math.Pow(2.0, float64(z))
		lon := (float64(x)+fx)/n*360.0 - 180.0
		lat := math.Atan(math.Sinh(math.Pi*(1-2*(float64(y)+fy)/n))) * 180.0 / math.Pi
		px, py := proj.Forward(lat, lon)
		return orb.Point{px, py}
	}
	switch g := geom.(type) {
	case orb.Point:
		return transform(g)
	case orb.LineString:
		ls := make(orb.LineString, len(g))
		for i, p := range g {
			ls[i] = transform(p)
		}
		return ls
	case orb.MultiLineString:
		mls := make(orb.MultiLineString, len(g))
		for i, ls := range g {
			nls := make(orb.LineString, len(ls))
			for j, p := range ls {
				nls[j] = transform(p)
			}
			mls[i] = nls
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
			for j, ring := range poly {
				nr := make(orb.Ring, len(ring))
				for k, p := range ring {
					nr[k] = transform(p)
				}
				np[j] = nr
			}
			mp[i] = np
		}
		return mp
	default:
		return geom
	}
}
