package stl

import (
	"bytes"
	"encoding/binary"
	"math"
)

func ExportBinary(v []float32, i []uint32) []byte {
	b := new(bytes.Buffer)
	b.Write(make([]byte, 80))
	binary.Write(b, binary.LittleEndian, uint32(len(i)/3))
	for idx := 0; idx < len(i); idx += 3 {
		v1 := v[i[idx]*3 : i[idx]*3+3]
		v2 := v[i[idx+1]*3 : i[idx+1]*3+3]
		v3 := v[i[idx+2]*3 : i[idx+2]*3+3]
		n := calcNormal(v1, v2, v3)
		binary.Write(b, binary.LittleEndian, n)
		binary.Write(b, binary.LittleEndian, v1)
		binary.Write(b, binary.LittleEndian, v2)
		binary.Write(b, binary.LittleEndian, v3)
		binary.Write(b, binary.LittleEndian, uint16(0))
	}
	return b.Bytes()
}

func calcNormal(v1, v2, v3 []float32) [3]float32 {
	ux, uy, uz := v2[0]-v1[0], v2[1]-v1[1], v2[2]-v1[2]
	vx, vy, vz := v3[0]-v1[0], v3[1]-v1[1], v3[2]-v1[2]
	nx, ny, nz := uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx
	l := float32(math.Sqrt(float64(nx*nx + ny*ny + nz*nz)))
	if l == 0 {
		return [3]float32{0, 0, 0}
	}
	return [3]float32{nx / l, ny / l, nz / l}
}
