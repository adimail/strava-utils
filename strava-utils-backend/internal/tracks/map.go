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

type FeatureMesh struct {
	Vertices []float32 `json:"vertices"`
	Count    int       `json:"count"`
}

type MapFeatures struct {
	Roads     *FeatureMesh `json:"roads"`
	Water     *FeatureMesh `json:"water"`
	Buildings *FeatureMesh `json:"buildings"`
	Landuse   *FeatureMesh `json:"landuse"`
}

func (s *Service) GetMapFeatures(ctx context.Context, id string, config MapConfig) (*MapFeatures, error) {
	sort.Strings(config.Layers)
	cacheKey := fmt.Sprintf("map:v2:clipped:%s:%d:%d:%s", id, config.Resolution, config.Zoom, strings.Join(config.Layers, ","))

	var cached MapFeatures
	if err := s.storage.GetJSON(ctx, cacheKey, &cached); err == nil {
		return &cached, nil
	}

	res, err, _ := s.flight.Do(cacheKey, func() (interface{}, error) {
		track, err := s.storage.GetTrack(ctx, id)
		if err != nil {
			return nil, err
		}

		grid, err := s.GetFullTerrainGrid(ctx, id, config.Resolution)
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

		drape := func(x, y float64, offset float64) float32 {
			res := config.Resolution
			width := math.Abs(tRX - tLX)
			height := math.Abs(bLY - tLY)

			gx := (x - tLX) / (width / float64(res-1))
			gy := (tLY - y) / (height / float64(res-1))

			col0 := int(math.Floor(gx))
			row0 := int(math.Floor(gy))

			if col0 < 0 || col0 >= res-1 || row0 < 0 || row0 >= res-1 {
				return float32(track.Metadata.Stats.MinEle + offset)
			}

			tx := gx - float64(col0)
			ty := gy - float64(row0)

			h00 := grid[row0*res+col0]
			h10 := grid[row0*res+col0+1]
			h01 := grid[(row0+1)*res+col0]
			h11 := grid[(row0+1)*res+col0+1]

			rawH := (1-tx)*(1-ty)*h00 + tx*(1-ty)*h10 + (1-tx)*ty*h01 + tx*ty*h11
			return float32(rawH + offset)
		}

		features := &MapFeatures{
			Roads:     flattenToLineSegments(geoms["roads"], 1.5, drape),
			Water:     flattenToLineSegments(geoms["water"], 0.5, drape),
			Buildings: flattenToLineSegments(geoms["buildings"], 3.0, drape),
			Landuse:   flattenToLineSegments(geoms["landuse"], 0.2, drape),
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

func flattenToLineSegments(geoms []orb.Geometry, offset float64, drape func(x, y float64, off float64) float32) *FeatureMesh {
	var vertices []float32
	addSegment := func(p1, p2 orb.Point) {
		z1 := drape(p1.X(), p1.Y(), offset)
		z2 := drape(p2.X(), p2.Y(), offset)
		vertices = append(vertices, float32(p1.X()), z1, float32(-p1.Y()))
		vertices = append(vertices, float32(p2.X()), z2, float32(-p2.Y()))
	}
	for _, g := range geoms {
		switch geom := g.(type) {
		case orb.LineString:
			for i := 0; i < len(geom)-1; i++ {
				addSegment(geom[i], geom[i+1])
			}
		case orb.MultiLineString:
			for _, ls := range geom {
				for i := 0; i < len(ls)-1; i++ {
					addSegment(ls[i], ls[i+1])
				}
			}
		case orb.Polygon:
			for _, ring := range geom {
				for i := 0; i < len(ring)-1; i++ {
					addSegment(ring[i], ring[i+1])
				}
			}
		case orb.MultiPolygon:
			for _, poly := range geom {
				for _, ring := range poly {
					for i := 0; i < len(ring)-1; i++ {
						addSegment(ring[i], ring[i+1])
					}
				}
			}
		}
	}
	if len(vertices) == 0 {
		return &FeatureMesh{Vertices: []float32{}, Count: 0}
	}
	return &FeatureMesh{Vertices: vertices, Count: len(vertices) / 3}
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
