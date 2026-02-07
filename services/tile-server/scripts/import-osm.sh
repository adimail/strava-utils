#!/bin/bash
set -e

DB_CONTAINER="osm-postgres"
NETWORK="strava-utils_app-network"
DATA_DIR="./data/osm"

echo "Waiting for PostgreSQL to be ready..."
until docker exec $DB_CONTAINER pg_isready -U osm -d osm; do
  echo "  Waiting for PostgreSQL..."
  sleep 2
done

echo "Enabling PostGIS extensions..."
docker exec $DB_CONTAINER psql -U osm -d osm -c "CREATE EXTENSION IF NOT EXISTS hstore;"
docker exec $DB_CONTAINER psql -U osm -d osm -c "CREATE EXTENSION IF NOT EXISTS postgis;"

echo "Importing OSM data..."

# Check if any .osm.pbf files exist
if ! ls $DATA_DIR/*.osm.pbf 1> /dev/null 2>&1; then
    echo "ERROR: No .osm.pbf files found in $DATA_DIR"
    exit 1
fi

# Import first file (create schema)
first_file=true
for pbf_file in $DATA_DIR/*.osm.pbf; do
  if [ -f "$pbf_file" ]; then
    filename=$(basename "$pbf_file")
    echo "Processing $filename..."

    if [ "$first_file" = true ]; then
      # First file: create tables (-c flag)
      docker run --rm \
        --network $NETWORK \
        -v $(pwd)/data/osm:/data \
        -e PGPASSWORD=osm \
        iboates/osm2pgsql:latest \
        -c \
        -d osm -U osm -H osm-db -P 5432 \
        --hstore \
        --slim \
        -C 2048 \
        /data/$filename
      first_file=false
    else
      # Subsequent files: append (-a flag)
      docker run --rm \
        --network $NETWORK \
        -v $(pwd)/data/osm:/data \
        -e PGPASSWORD=osm \
        iboates/osm2pgsql:latest \
        -a \
        -d osm -U osm -H osm-db -P 5432 \
        --hstore \
        --slim \
        -C 2048 \
        /data/$filename
    fi
    echo "  ✓ Completed $filename"
  fi
done

echo "✓ All OSM imports complete!"
