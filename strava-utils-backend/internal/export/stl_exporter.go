package export

import (
	"encoding/binary"
	"io"
	"math"

	"github.com/adimail/strava-utils-backend/internal/tracks"
)

type STLSettings struct {
	TargetSize   float64 // Maximum dimension in mm
	Exaggeration float64 // Vertical scale multiplier
	BaseHeight   float64 // Extra base thickness in mm
}

func ExportSTL(w io.Writer, track *tracks.TrackData, elevations []float64, settings STLSettings) error {
	res := track.Resolution

	// Calculate scaling factors
	minX, minY := track.Projection.Forward(track.BBox.MinLat, track.BBox.MinLon)
	maxX, maxY := track.Projection.Forward(track.BBox.MaxLat, track.BBox.MaxLon)
	width := maxX - minX
	height := maxY - minY

	maxDim := math.Max(width, height)
	scale := settings.TargetSize / maxDim

	// Find min elevation to establish base z=0
	minEle := math.MaxFloat64
	for _, e := range elevations {
		if e < minEle {
			minEle = e
		}
	}

	// Helper to transform coordinates
	transform := func(ix, iy int, z float64) (float32, float32, float32) {
		xRatio := float64(ix) / float64(res-1)
		yRatio := float64(iy) / float64(res-1)
		x := width * xRatio * scale
		y := height * yRatio * scale
		// (Elevation - min) * scale * exaggeration + base
		zTransformed := (z-minEle)*scale*settings.Exaggeration + settings.BaseHeight
		return float32(x), float32(y), float32(zTransformed)
	}

	// Calculate Triangle Count
	// Top surface: (res-1)*(res-1)*2
	// Bottom surface: (res-1)*(res-1)*2
	// Walls: 4 * (res-1) * 2
	topTris := (res - 1) * (res - 1) * 2
	bottomTris := topTris
	wallTris := 4 * (res - 1) * 2
	totalTris := uint32(topTris + bottomTris + wallTris)

	// Write Header
	header := make([]byte, 80)
	if _, err := w.Write(header); err != nil {
		return err
	}

	// Write Triangle Count
	if err := binary.Write(w, binary.LittleEndian, totalTris); err != nil {
		return err
	}

	// Write Top Surface
	for y := 0; y < res-1; y++ {
		for x := 0; x < res-1; x++ {
			i1, i2 := y*res+x, y*res+(x+1)
			i3, i4 := (y+1)*res+x, (y+1)*res+(x+1)

			v1x, v1y, v1z := transform(x, y, elevations[i1])
			v2x, v2y, v2z := transform(x+1, y, elevations[i2])
			v3x, v3y, v3z := transform(x, y+1, elevations[i3])
			v4x, v4y, v4z := transform(x+1, y+1, elevations[i4])

			// T1: i1, i3, i2
			writeFacet(w, v1x, v1y, v1z, v3x, v3y, v3z, v2x, v2y, v2z)
			// T2: i2, i3, i4
			writeFacet(w, v2x, v2y, v2z, v3x, v3y, v3z, v4x, v4y, v4z)
		}
	}

	// Write Bottom Surface (Flat at Z=0)
	for y := 0; y < res-1; y++ {
		for x := 0; x < res-1; x++ {
			v1x, v1y, _ := transform(x, y, 0)
			v2x, v2y, _ := transform(x+1, y, 0)
			v3x, v3y, _ := transform(x, y+1, 0)
			v4x, v4y, _ := transform(x+1, y+1, 0)

			// Inverted winding for bottom
			writeFacet(w, v1x, v1y, 0, v2x, v2y, 0, v3x, v3y, 0)
			writeFacet(w, v2x, v2y, 0, v4x, v4y, 0, v3x, v3y, 0)
		}
	}

	// Write Walls
	// South (y=0), North (y=res-1), West (x=0), East (x=res-1)
	for i := 0; i < res-1; i++ {
		// South Wall (y=0)
		x, y := i, 0
		v1x, v1y, v1z := transform(x, y, elevations[y*res+x])
		v2x, v2y, v2z := transform(x+1, y, elevations[y*res+x+1])
		writeFacet(w, v1x, v1y, 0, v2x, v2y, 0, v2x, v2y, v2z)
		writeFacet(w, v1x, v1y, 0, v2x, v2y, v2z, v1x, v1y, v1z)

		// North Wall (y=res-1) - Inverted winding
		x, y = i, res-1
		v1x, v1y, v1z = transform(x, y, elevations[y*res+x])
		v2x, v2y, v2z = transform(x+1, y, elevations[y*res+x+1])
		writeFacet(w, v2x, v2y, 0, v1x, v1y, 0, v1x, v1y, v1z)
		writeFacet(w, v2x, v2y, 0, v1x, v1y, v1z, v2x, v2y, v2z)

		// West Wall (x=0) - Inverted
		x, y = 0, i
		v1x, v1y, v1z = transform(x, y, elevations[y*res+x])
		v2x, v2y, v2z = transform(x, y+1, elevations[(y+1)*res+x])
		writeFacet(w, v2x, v2y, 0, v1x, v1y, 0, v1x, v1y, v1z)
		writeFacet(w, v2x, v2y, 0, v1x, v1y, v1z, v2x, v2y, v2z)

		// East Wall (x=res-1)
		x, y = res-1, i
		v1x, v1y, v1z = transform(x, y, elevations[y*res+x])
		v2x, v2y, v2z = transform(x, y+1, elevations[(y+1)*res+x])
		writeFacet(w, v1x, v1y, 0, v2x, v2y, 0, v2x, v2y, v2z)
		writeFacet(w, v1x, v1y, 0, v2x, v2y, v2z, v1x, v1y, v1z)
	}

	return nil
}

func writeFacet(w io.Writer, ax, ay, az, bx, by, bz, cx, cy, cz float32) {
	// Normal calculation ignored for brevity, using 0,0,1 or 0,0,0
	// STL readers usually recalculate normals
	binary.Write(w, binary.LittleEndian, [3]float32{0, 0, 0})
	binary.Write(w, binary.LittleEndian, ax)
	binary.Write(w, binary.LittleEndian, ay)
	binary.Write(w, binary.LittleEndian, az)
	binary.Write(w, binary.LittleEndian, bx)
	binary.Write(w, binary.LittleEndian, by)
	binary.Write(w, binary.LittleEndian, bz)
	binary.Write(w, binary.LittleEndian, cx)
	binary.Write(w, binary.LittleEndian, cy)
	binary.Write(w, binary.LittleEndian, cz)
	binary.Write(w, binary.LittleEndian, uint16(0))
}
