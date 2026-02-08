package geometry

// Mesh represents a 3D geometry
type Mesh struct {
	Vertices []float32 `json:"vertices"`
	Indices  []uint32  `json:"indices"`
}

// GenerateGridMesh creates a flat grid mesh
func GenerateGridMesh(resolution int, width, height float64) *Mesh {
	vertices := make([]float32, 0, resolution*resolution*3)
	indices := make([]uint32, 0, (resolution-1)*(resolution-1)*6)

	stepX := width / float64(resolution-1)
	stepY := height / float64(resolution-1)

	// Generate vertices
	for y := 0; y < resolution; y++ {
		for x := 0; x < resolution; x++ {
			vertices = append(vertices, float32(float64(x)*stepX))
			vertices = append(vertices, float32(float64(y)*stepY))
			vertices = append(vertices, 0) // Z is 0 initially
		}
	}

	// Generate indices
	for y := 0; y < resolution-1; y++ {
		for x := 0; x < resolution-1; x++ {
			i1 := uint32(y*resolution + x)
			i2 := uint32(y*resolution + x + 1)
			i3 := uint32((y+1)*resolution + x)
			i4 := uint32((y+1)*resolution + x + 1)

			// Triangle 1
			indices = append(indices, i1, i3, i2)
			// Triangle 2
			indices = append(indices, i2, i3, i4)
		}
	}

	return &Mesh{Vertices: vertices, Indices: indices}
}
