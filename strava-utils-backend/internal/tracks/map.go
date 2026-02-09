package tracks

import (
	"context"
	"math"
	"sync"

	"github.com/adimail/strava-utils-backend/internal/geometry"
	"github.com/paulmach/orb"
	"github.com/paulmach/orb/encoding/mvt"
	"github.com/paulmach/orb/simplify"
	"golang.org/x/sync/errgroup"
)

type MapConfig struct {
	Zoom       int
	Resolution int
	Layers     []string
}

type FeatureMesh struct {
	Vertices []float32  `json:"vertices"`
	Segments [][]uint32 `json:"segments"`
	Count    int        `json:"count"`
}

type MapFeatures struct {
	Roads     FeatureMesh `json:"roads"`
	Water     FeatureMesh `json:"water"`
	Buildings FeatureMesh `json:"buildings"`
	Landuse   FeatureMesh `json:"landuse"`
}

func (s *Service) GetMapFeatures(ctx context.Context, id string, config MapConfig) (*MapFeatures, error) {
	track, err := s.storage.GetTrack(ctx, id)
	if err != nil {
		return nil, err
	}

	zoom := config.Zoom
	minX, maxX, minY, maxY := track.Metadata.BBox.GetTileRange(zoom)

	layerSet := make(map[string]bool)
	for _, l := range config.Layers {
		layerSet[l] = true
	}

	var mu sync.Mutex
	geoms := make(map[string][]orb.Geometry)

	g, gCtx := errgroup.WithContext(ctx)
	g.SetLimit(10)

	for x := minX; x <= maxX; x++ {
		for y := minY; y <= maxY; y++ {
			tx, ty := x, y
			g.Go(func() error {
				data, err := s.tiles.FetchTile(gCtx, zoom, tx, ty, "all")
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
					key := l.Name
					if key == "transportation" {
						key = "roads"
					}
					if layerSet[key] {
						for _, f := range l.Features {
							geoms[key] = append(geoms[key], projectTileFeature(f.Geometry, zoom, tx, ty, track.Projection))
						}
					}
				}
				return nil
			})
		}
	}
	g.Wait()

	getZ := func(px, py float64, layer string) float32 {
		z := track.Metadata.Stats.MinEle
		switch layer {
		case "roads":
			z += 2.0
		case "water":
			z += 0.5
		case "buildings":
			z += 5.0
		}
		return float32(z)
	}

	return &MapFeatures{
		Roads:     buildFeatureMesh(geoms["roads"], "roads", getZ),
		Water:     buildFeatureMesh(geoms["water"], "water", getZ),
		Buildings: buildFeatureMesh(geoms["buildings"], "buildings", getZ),
		Landuse:   buildFeatureMesh(geoms["landuse"], "landuse", getZ),
	}, nil
}

func buildFeatureMesh(geoms []orb.Geometry, layerName string, getZ func(float64, float64, string) float32) FeatureMesh {
	vertices := []float32{}
	segments := [][]uint32{}

	s := simplify.DouglasPeucker(1.0)
	for _, g := range geoms {
		g = s.Simplify(g)
		if ls, ok := g.(orb.LineString); ok {
			base := uint32(len(vertices) / 3)
			for i, p := range ls {
				vertices = append(vertices, float32(p[0]), getZ(p[0], p[1], layerName), float32(-p[1]))
				if i > 0 {
					segments = append(segments, []uint32{base + uint32(i-1), base + uint32(i)})
				}
			}
		}
	}
	return FeatureMesh{Vertices: vertices, Segments: segments, Count: len(segments)}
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
	default:
		return geom
	}
}
