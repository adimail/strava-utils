package export

import (
	"encoding/binary"
	"io"
	"github.com/adimail/strava-utils-backend/internal/tracks"
)

func ExportSTL(w io.Writer, track *tracks.TrackData, elevations []float64) error {
	header := make([]byte, 80)
	if _, err := w.Write(header); err != nil {
		return err
	}

	res := track.Resolution
	numTriangles := uint32((res - 1) * (res - 1) * 2)
	if err := binary.Write(w, binary.LittleEndian, numTriangles); err != nil {
		return err
	}

	for y := 0; y < res-1; y++ {
		for x := 0; x < res-1; x++ {
			i1 := y*res + x
			i2 := y*res + (x + 1)
			i3 := (y+1)*res + x
			i4 := (y+1)*res + (x + 1)

			writeTriangle(w, i1, i2, i3, track, elevations)
			writeTriangle(w, i2, i4, i3, track, elevations)
		}
	}
	return nil
}

func writeTriangle(w io.Writer, i1, i2, i3 int, t *tracks.TrackData, elevs []float64) {
	binary.Write(w, binary.LittleEndian, [3]float32{0, 0, 0}) // Normal

	for _, idx := range []int{i1, i2, i3} {
		ix := idx % t.Resolution
		iy := idx / t.Resolution
		vx := float32(float64(ix)) // Scale logic would go here for real world dimensions
		vy := float32(float64(iy))
		vz := float32(elevs[idx])
		binary.Write(w, binary.LittleEndian, vx)
		binary.Write(w, binary.LittleEndian, vy)
		binary.Write(w, binary.LittleEndian, vz)
	}
	binary.Write(w, binary.LittleEndian, uint16(0))
}
