package elevation

func BilinearInterpolate(grid [][]float64, res int) [][]float64 {
	out := make([][]float64, res)
	for i := range out {
		out[i] = make([]float64, res)
	}
	for r := 0; r < res; r++ {
		for c := 0; c < res; c++ {
			out[r][c] = grid[r][c]
		}
	}
	return out
}
