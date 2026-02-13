package geometry

import (
	"math"
)

type BBox struct {
	MinLat    float64 `json:"minLat"`
	MaxLat    float64 `json:"maxLat"`
	MinLon    float64 `json:"minLon"`
	MaxLon    float64 `json:"maxLon"`
	CenterLat float64 `json:"centerLat"`
	CenterLon float64 `json:"centerLon"`
}

func NewBBox() *BBox {
	return &BBox{
		MinLat: 90, MaxLat: -90,
		MinLon: 180, MaxLon: -180,
	}
}

func (b *BBox) Extend(lat, lon float64) {
	b.MinLat = math.Min(b.MinLat, lat)
	b.MaxLat = math.Max(b.MaxLat, lat)
	b.MinLon = math.Min(b.MinLon, lon)
	b.MaxLon = math.Max(b.MaxLon, lon)
}

func (b *BBox) AddPadding(paddingPercent float64) {
	latSpan := b.MaxLat - b.MinLat
	lonSpan := b.MaxLon - b.MinLon

	b.MinLat -= latSpan * paddingPercent
	b.MaxLat += latSpan * paddingPercent
	b.MinLon -= lonSpan * paddingPercent
	b.MaxLon += lonSpan * paddingPercent

	b.CenterLat = (b.MinLat + b.MaxLat) / 2
	b.CenterLon = (b.MinLon + b.MaxLon) / 2
}

func (b *BBox) Center() (float64, float64) {
	return (b.MinLat + b.MaxLat) / 2, (b.MinLon + b.MaxLon) / 2
}

func (b *BBox) GetTileRange(z int) (minX, maxX, minY, maxY int) {
	minX = lonToTileX(b.MinLon, z)
	maxX = lonToTileX(b.MaxLon, z)
	minY = latToTileY(b.MaxLat, z)
	maxY = latToTileY(b.MinLat, z)

	if minX > maxX {
		minX, maxX = maxX, minX
	}
	if minY > maxY {
		minY, maxY = maxY, minY
	}
	return
}

func lonToTileX(lon float64, z int) int {
	return int(math.Floor((lon + 180.0) / 360.0 * math.Pow(2.0, float64(z))))
}

func latToTileY(lat float64, z int) int {
	return int(math.Floor((1.0 - math.Log(math.Tan(lat*math.Pi/180.0)+1.0/math.Cos(lat*math.Pi/180.0))/math.Pi) / 2.0 * math.Pow(2.0, float64(z))))
}

func TileToLonLat(z, x, y int) (float64, float64) {
	n := math.Pow(2.0, float64(z))
	lon := float64(x)/n*360.0 - 180.0
	latRad := math.Atan(math.Sinh(math.Pi * (1 - 2*float64(y)/n)))
	lat := latRad * 180.0 / math.Pi
	return lat, lon
}
