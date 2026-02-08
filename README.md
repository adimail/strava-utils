# StravaMap3D - 3D GPX Track Visualizer

A full-stack application to visualize your GPX tracks from services like Strava in an interactive 3D terrain model, complete with map data and STL export for 3D printing.



## Features

- **GPX Parsing**: Upload `.gpx` files to visualize your activities.
- **3D Terrain Generation**: Procedurally generates a 3D mesh from real-world elevation data (SRTM).
- **Vector Map Tiles**: Overlays roads, water, and buildings from OpenStreetMap data.
- **Interactive Viewer**: Pan, zoom, and rotate the 3D model with smooth camera controls.
- **STL Export**: Download your personalized 3D terrain model for 3D printing.

## Tech Stack

-   **Frontend**: React, Three.js (with React Three Fiber), Zustand, Rsbuild
-   **Backend Services**:
    -   **Elevation API**: OpenTopoData (Python/Flask)
    -   **Vector Tiles**: Tegola (Go)
    -   **Database**: PostGIS / PostgreSQL
-   **DevOps**: Docker, Docker Compose, Nginx, Makefile

## Getting Started

This project is managed with Docker and a `Makefile` to simplify setup and execution.

### 1. Prerequisites

-   [Docker](https://docs.docker.com/get-docker/) & Docker Compose
-   [Bun](https://bun.sh/docs/installation)

### 2. Clone the Repository

Clone the project and its submodule (`opentopodata`).

```bash
git clone --recurse-submodules https://github.com/adimail/strava-utils.git
cd strava-utils
```

### 3. Initial Setup

Run the `setup` command to create the necessary data directories.

```bash
make setup
```

### 4. Add Data Files

This is a required manual step. You need to provide the elevation and map data.

-   **Elevation Data (`.hgt`)**:
    -   Download SRTM 30-meter resolution data from a source like [dwtkns.com/srtm30m](https://dwtkns.com/srtm30m/).
    -   Place the `.hgt` files into the `opentopodata/data/` directory.

-   **Map Data (`.osm.pbf`)**:
    -   Download an OpenStreetMap extract in `.osm.pbf` format from [Geofabrik](https://download.geofabrik.de/).
    -   Place the `.osm.pbf` file(s) into the `data/osm/` directory.

### 5. Install Dependencies

Install the frontend Node.js dependencies using Bun.

```bash
bun install
```

### 6. Run Preflight Check

Verify that all requirements, data files, and configurations are correctly set up.

```bash
make preflight
```

### 7. Launch the Application

You can run the project in two modes:

#### Development Mode (Recommended)

This mode runs backend services in Docker and the frontend locally with hot-reloading.

```bash
# 1. Start all backend services
make dev

# 2. Wait for services to start, then import your OSM data
#    This only needs to be done once.
make import-osm

# 3. In a NEW terminal, start the frontend development server
bun run dev
```

The application will be available at `http://localhost:3000`.

#### Production Mode

This mode builds the optimized frontend and runs all services, including the UI, inside Docker containers.

```bash
# 1. Build and start all services
make prod

# 2. Import OSM data (if you haven't already)
make import-osm
```

The application will be available at `http://localhost:3000`.

## Available Commands

This project uses a `Makefile` to provide simple commands for common operations like starting, stopping, and cleaning the environment.

**Run `make help` to see a full list of available commands and their descriptions.**

```bash
make help
```
