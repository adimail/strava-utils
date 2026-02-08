package binary

import (
	"bytes"
	"encoding/binary"
)

func EncodeMesh(v []float32, i []uint32) []byte {
	b := new(bytes.Buffer)
	binary.Write(b, binary.LittleEndian, uint32(0x4D455348))
	binary.Write(b, binary.LittleEndian, uint32(len(v)))
	for _, val := range v {
		binary.Write(b, binary.LittleEndian, val)
	}
	binary.Write(b, binary.LittleEndian, uint32(len(i)))
	for _, val := range i {
		binary.Write(b, binary.LittleEndian, val)
	}
	return b.Bytes()
}
