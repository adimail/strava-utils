package export

import (
	"encoding/binary"
	"io"
)

// Helper to write binary data
func WriteFloat32(w io.Writer, f float32) error {
	return binary.Write(w, binary.LittleEndian, f)
}

func WriteUint32(w io.Writer, i uint32) error {
	return binary.Write(w, binary.LittleEndian, i)
}
