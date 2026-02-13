# Complete Backend API Documentation

## Base URL
```
All requests: /api/v1
```

---

## API Endpoints

### 1. Upload GPX Track

**Endpoint:** `POST /api/v1/tracks`

**Purpose:** Upload GPX file, parse it, calculate statistics, generate bounding box, and return track metadata

**Request:**
```
Content-Type: multipart/form-data

Body:
  file: <gpx_file.gpx> (binary)
```

**Backend Processing:**
1. Parse GPX XML
2. Extract all track points (lat, lon, elevation, time)
3. Calculate statistics (distance, elevation gain/loss, pace, time)
4. Compute bounding box with padding
5. Generate unique trackId from SHA256 hash of GPX content
6. Store everything in Redis cache with 1-hour TTL
7. Return metadata immediately

**Response (200 OK):**
```json
{
  "trackId": "a3f2b8c9d1e4f5a6",
  "name": "Morning Run in Pune",
  "stats": {
    "distanceKm": 10.5,
    "elevationGain": 340.2,
    "elevationLoss": 315.8,
    "minEle": 450.0,
    "maxEle": 790.2,
    "movingTimeSec": 3245,
    "avgPace": "5:10",
    "hasTimeData": true
  },
  "bbox": {
    "minLat": 19.7234,
    "maxLat": 19.7856,
    "minLon": 73.4512,
    "maxLon": 73.5234,
    "centerLat": 19.7545,
    "centerLon": 73.4873
  },
  "pointCount": 1234,
  "createdAt": "2026-02-08T14:30:00Z"
}
```

**Frontend Actions:**
1. Store `trackId` in Zustand state
2. Display track statistics in InfoDrawer
3. Store `bbox` for terrain generation
4. Create empty flat terrain mesh immediately (instant visual feedback)
5. Begin fetching elevation chunks

**Error Responses:**
- `400 Bad Request` - No file uploaded or invalid GPX format
- `500 Internal Server Error` - Processing failed

---

### 2. Get Elevation Chunk

**Endpoint:** `GET /api/v1/tracks/{trackId}/terrain/chunk/{chunkIndex}`

**Purpose:** Get elevation data for a specific chunk of the terrain grid (100 points per chunk)

**Request:**
```
Method: GET
Path Parameters:
  trackId: string (track identifier)
  chunkIndex: integer (0, 1, 2, ... up to totalChunks-1)

Query Parameters:
  res: integer (optional, default: 128)
       Grid resolution (64, 128, 256, or 512)
```

**Example:**
```
GET /api/v1/tracks/a3f2b8c9d1e4f5a6/terrain/chunk/0?res=128
```

**Backend Processing:**
1. Retrieve track data from Redis cache using trackId
2. Generate Cartesian grid based on bbox and resolution
3. Calculate which 100 grid points belong to this chunk
4. Convert grid positions to lat/lon coordinates
5. Fetch elevations from OpenTopoData API (parallel requests)
6. Transform coordinates using UTM projection
7. Return elevation values with corresponding grid indices

**Response (200 OK):**
```json
{
  "gridIndices": [0, 1, 2, 3, ..., 99],
  "elevations": [450.2, 451.3, 452.0, 453.5, ...]
}
```

**Frontend Actions:**
1. Receive 100 elevation values
2. Update terrain mesh vertices at specified grid indices
3. Trigger mesh geometry update (position attribute)
4. Compute vertex normals for lighting
5. Request next chunk (chunkIndex + 1)
6. User sees terrain gradually filling in row by row

**Error Responses:**
- `404 Not Found` - Track not found (expired or invalid trackId)
- `400 Bad Request` - Invalid chunk index or resolution
- `500 Internal Server Error` - Elevation fetch failed

**Notes:**
- Chunk size is fixed at 100 points on backend
- Total chunks = (resolution × resolution) / 100
- For 128×128 grid: 164 total chunks
- For 256×256 grid: 656 total chunks

---

### 3. Get Route Geometry

**Endpoint:** `GET /api/v1/tracks/{trackId}/route`

**Purpose:** Get the 3D route path as a mesh (vertices and triangle indices)

**Request:**
```
Method: GET
Path Parameters:
  trackId: string (track identifier)

Query Parameters:
  resolution: integer (optional, default: 128)
              Must match terrain resolution for proper draping
```

**Example:**
```
GET /api/v1/tracks/a3f2b8c9d1e4f5a6/route?resolution=128
```

**Backend Processing:**
1. Retrieve track data and elevation grid from cache
2. Convert GPX track points to Cartesian coordinates
3. Drape route onto terrain using bilinear interpolation
4. Smooth path using Catmull-Rom spline
5. Generate flat ribbon geometry (just positions, no extrusion)
6. Return vertex positions and triangle indices

**Response (200 OK):**
```json
{
  "vertices": [1.23, 45.67, 89.01, 2.34, 46.78, 90.12, ...],
  "indices": [0, 1, 2, 2, 1, 3, 3, 1, 4, ...],
  "vertexCount": 4800,
  "triangleCount": 1600
}
```

**Frontend Actions:**
1. Create THREE.BufferGeometry
2. Set position attribute from vertices array
3. Set index from indices array
4. Apply vertical exaggeration (user setting)
5. Apply route height offset (user setting)
6. Apply route width by extruding geometry (frontend logic)
7. Compute vertex normals
8. Apply yellow material with emissive properties
9. Add to scene

**Error Responses:**
- `404 Not Found` - Track not found
- `400 Bad Request` - Invalid resolution
- `500 Internal Server Error` - Route generation failed

**Notes:**
- Route ribbon extrusion (height/width) handled on frontend
- Backend provides base path draped on terrain
- Frontend applies user settings for appearance

---

### 4. Get Map Features

**Endpoint:** `GET /api/v1/tracks/{trackId}/map`

**Purpose:** Get map overlays (roads, water, buildings) draped onto 3D terrain

**Request:**
```
Method: GET
Path Parameters:
  trackId: string (track identifier)

Query Parameters:
  layers: string (optional, default: "roads,water,buildings,landuse")
          Comma-separated list of layers to include
  resolution: integer (optional, default: 128)
              Must match terrain resolution
```

**Example:**
```
GET /api/v1/tracks/a3f2b8c9d1e4f5a6/map?layers=roads,water&resolution=128
```

**Backend Processing:**
1. Retrieve track bbox and elevation grid from cache
2. Calculate required vector tiles based on bbox
3. Fetch 20-30 tiles from Tegola in parallel
4. Parse MVT (Mapbox Vector Tile) binary format
5. Extract requested layer features (roads, water, etc.)
6. Convert tile coordinates to world coordinates
7. Drape each feature onto terrain elevation using interpolation
8. Apply layer-specific height offsets (roads: +1.5m, water: +0.8m, buildings: +3m)
9. Return as flat vertex arrays with line segments

**Response (200 OK):**
```json
{
  "roads": {
    "vertices": [1.2, 3.4, 5.6, 7.8, 9.0, 1.2, ...],
    "segments": [[0, 1], [2, 3], [4, 5], ...],
    "count": 1234
  },
  "water": {
    "vertices": [7.8, 9.0, 1.2, 3.4, 5.6, 7.8, ...],
    "segments": [[0, 1], [2, 3], ...],
    "count": 567
  },
  "buildings": {
    "vertices": [3.4, 5.6, 7.8, 9.0, 1.2, 3.4, ...],
    "segments": [[0, 1], [2, 3], ...],
    "count": 89
  },
  "landuse": {
    "vertices": [2.3, 4.5, 6.7, 8.9, 0.1, 2.3, ...],
    "segments": [[0, 1], [2, 3], ...],
    "count": 456
  }
}
```

**Frontend Actions:**
1. For each layer (roads, water, buildings, landuse):
   - Create THREE.BufferGeometry
   - Set position attribute from vertices
   - Create LineSegments (not Mesh)
   - Apply layer-specific material (color, opacity from user settings)
   - Apply vertical exaggeration (user setting)
   - Add to scene
2. Show/hide layers based on user toggles

**Error Responses:**
- `404 Not Found` - Track not found
- `400 Bad Request` - Invalid layers or resolution
- `500 Internal Server Error` - Tile fetch or processing failed

**Notes:**
- Backend handles all tile fetching and binary parsing
- Backend drapes features onto terrain
- Frontend only creates line geometries and applies styling
- User can toggle layer visibility on frontend without re-fetching

---

### 5. Get Track List

**Endpoint:** `GET /api/v1/tracks`

**Purpose:** List all tracks currently in cache (uploaded within last hour)

**Request:**
```
Method: GET
```

**Backend Processing:**
1. Query Redis for all keys matching "track:*"
2. Retrieve metadata for each track
3. Sort by upload time (most recent first)
4. Return list with basic info

**Response (200 OK):**
```json
{
  "tracks": [
    {
      "trackId": "a3f2b8c9d1e4f5a6",
      "name": "Morning Run",
      "uploadedAt": "2026-02-08T14:30:00Z"
    },
    {
      "trackId": "b4e3c2d1a0f9e8d7",
      "name": "Evening Ride",
      "uploadedAt": "2026-02-08T13:15:00Z"
    }
  ],
  "total": 2
}
```

**Frontend Actions:**
1. Display list of recent tracks
2. Allow user to reload a track by trackId
3. Show when tracks will expire (1 hour from upload)

**Error Responses:**
- `500 Internal Server Error` - Cache read failed

**Notes:**
- Only shows tracks from last hour (Redis TTL)
- Useful for users who accidentally refresh page

---

### 6. Delete Track

**Endpoint:** `DELETE /api/v1/tracks/{trackId}`

**Purpose:** Remove track data from cache before TTL expires

**Request:**
```
Method: DELETE
Path Parameters:
  trackId: string (track identifier)
```

**Example:**
```
DELETE /api/v1/tracks/a3f2b8c9d1e4f5a6
```

**Backend Processing:**
1. Delete key "track:{trackId}" from Redis
2. Free up cache memory

**Response (204 No Content)**

**Frontend Actions:**
1. Clear current track from Zustand state
2. Reset terrain mesh
3. Show "Track deleted" notification
4. Return to home screen or upload view

**Error Responses:**
- `404 Not Found` - Track already deleted or doesn't exist

---

### 7. Health Check

**Endpoint:** `GET /api/v1/health`

**Purpose:** Verify backend and all dependent services are operational

**Request:**
```
Method: GET
```

**Backend Processing:**
1. Check Redis connection (ping)
2. Check OpenTopoData reachability (HTTP GET /health)
3. Check Tegola reachability (HTTP GET /capabilities)
4. Return overall health status

**Response (200 OK):**
```json
{
  "status": "healthy",
  "services": {
    "elevation": "ok",
    "tiles": "ok",
    "cache": "ok"
  }
}
```

**Response if degraded (200 OK but with warnings):**
```json
{
  "status": "degraded",
  "services": {
    "elevation": "error",
    "tiles": "ok",
    "cache": "ok"
  }
}
```

**Frontend Actions:**
1. Call on app startup
2. Display status indicator in UI
3. Show warning if services are degraded
4. Disable upload if backend is unhealthy

**Error Responses:**
- `500 Internal Server Error` - Backend crashed

---

## Complete Data Flow

### Initial Upload
```
1. User selects GPX file
2. POST /api/v1/tracks
3. Backend: Parse → Cache → Return metadata (200ms)
4. Frontend: Store trackId → Show stats → Render empty mesh
```

### Progressive Terrain Loading
```
5. Frontend calculates totalChunks = (128 × 128) / 100 = 164
6. Loop chunkIndex from 0 to 163:
   - GET /api/v1/tracks/{id}/terrain/chunk/{chunkIndex}?res=128
   - Backend: Fetch 100 elevations → Return (200ms)
   - Frontend: Update mesh vertices → Re-render
7. User watches terrain fill in over ~30 seconds
```

### Route Display
```
8. GET /api/v1/tracks/{id}/route?resolution=128
9. Backend: Generate route → Return vertices/indices (50ms)
10. Frontend: Apply height/width → Create mesh → Add to scene
```

### Map Overlays
```
11. GET /api/v1/tracks/{id}/map?layers=roads,water&resolution=128
12. Backend: Fetch tiles → Parse → Drape → Return (1-2s)
13. Frontend: Create line geometries → Apply materials → Add to scene
```

---

## API Summary Table

| Endpoint | Method | Purpose | Data Returned | Response Time |
|----------|--------|---------|---------------|---------------|
| `/tracks` | POST | Upload GPX | trackId, stats, bbox | ~200ms |
| `/tracks/{id}/terrain/chunk/{index}` | GET | Get 100 elevations | gridIndices, elevations | ~200ms |
| `/tracks/{id}/route` | GET | Get route path | vertices, indices | ~50ms |
| `/tracks/{id}/map` | GET | Get map features | roads, water, buildings (vertices) | ~1-2s |
| `/tracks` | GET | List tracks | track list | ~10ms |
| `/tracks/{id}` | DELETE | Delete track | - | ~10ms |
| `/health` | GET | Check services | status | ~10ms |

---

## What Backend Does NOT Do

1. **Route Extrusion** - Frontend applies height/width to route ribbon
2. **Vertical Exaggeration** - Frontend scales Y coordinates
3. **STL Export** - Frontend generates STL from Three.js meshes
4. **Material/Styling** - Frontend applies colors, opacity, emissive
5. **Camera Control** - Frontend manages 3D camera
6. **User Settings** - Frontend stores exaggeration, resolution, colors
7. **Mesh Updates** - Frontend updates BufferGeometry attributes

---

## What Frontend Does

1. **Rendering** - All Three.js rendering and animation
2. **User Settings** - Manage exaggeration, height, width, colors
3. **Progressive Updates** - Orchestrate chunk fetching loop
4. **Geometry Manipulation** - Apply user settings to received geometry
5. **STL Export** - Generate STL from scene objects
6. **UI State** - Drawers, panels, loading indicators
7. **Route Styling** - Apply ribbon height/width/material
8. **Map Styling** - Apply layer colors/opacity/visibility

---

## Error Handling

All endpoints return consistent error format:

```json
{
  "error": "Track not found or expired"
}
```

**HTTP Status Codes:**
- `200 OK` - Success
- `204 No Content` - Success (no body)
- `400 Bad Request` - Invalid input
- `404 Not Found` - Resource doesn't exist
- `500 Internal Server Error` - Backend failure

**Common Errors:**
- Track expired (1 hour TTL) → 404
- Invalid GPX format → 400
- Elevation service down → 500
- Tile service down → 500
- Redis connection failed → 500

