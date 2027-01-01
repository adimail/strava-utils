# Topographer

Turn a ride, run or hike into a 3D model of the land you crossed. Print it, share it or animate it.

Drop in a GPX, TCX, FIT, KML or GeoJSON file. The app fetches elevation and map data for the area and builds the model in your browser. There is no server to run, no account and no data to download first.

## Run it

You need [Bun](https://bun.sh/docs/installation).

```bash
bun install
bun run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `bun run build` | Production build in `dist/`, ready for any static host |
| `bun run preview` | Serve that build locally |
| `bun run test` | Engine tests |
| `bun run typecheck` | TypeScript |

## Deploy

Every push to `master` builds the app and publishes it to GitHub Pages. In the repository settings, set **Pages > Source** to **GitHub Actions** once. To host it under a sub-path elsewhere, build with `BASE_PATH=/your/path`.

## Exports

| Group | Formats |
| --- | --- |
| 3D print | 3MF with one coloured part per layer, STL, zip of aligned STL parts |
| Images | Poster, story, square, 4K wallpaper, transparent cut-out |
| Video | Route flyover (16:9 and 9:16), turntable loop |
| 3D software | GLB, OBJ, PLY, 16-bit heightmap |
| Laser and vector | Contour, route line and elevation profile SVG |
| Route data | GPX, GeoJSON, KML, CSV |

Models are in millimetres, watertight and flat on the bed.

## Shortcuts

`Space` plays the flyover, `1` to `4` change the view, `E` opens exports, `F` goes full screen, and `Ctrl`/`⌘` `Z` undoes.

## How it works

| Folder | Role |
| --- | --- |
| `src/engine` | Parsing, elevation, map features, meshing and exporters. No DOM; runs in a web worker |
| `src/editor` | Viewer, panels, image and video capture |
| `src/library` | Home and about pages |
| `src/app` | Storage, import, formatting |

One model coordinate is one millimetre of the finished print. Height, base and raise are applied in the vertex shader, so those sliders need no rebuild. Exports apply the same formula on the CPU, in `bakeHeight`.

## Data and privacy

Activities are stored in the browser (IndexedDB) and never uploaded. Elevation and map tiles are fetched for the area around the route, so the tile hosts can see which region is being viewed.

- Elevation: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), by Mapzen
- Map: [OpenStreetMap](https://www.openstreetmap.org/copyright) through [OpenFreeMap](https://openfreemap.org)

To use other tile hosts, set these before building. Map tiles must follow the [OpenMapTiles](https://openmaptiles.org/schema/) schema.

```bash
PUBLIC_TERRAIN_TILES_URL=https://example.com/terrarium/{z}/{x}/{y}.png
PUBLIC_VECTOR_TILES_URL=https://example.com/tiles/{z}/{x}/{y}.pbf
```
