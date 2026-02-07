#!/bin/bash
set -e

echo "Waiting for PostgreSQL to be ready..."
until docker exec osm-postgres pg_isready -U osm -d osm; do
  sleep 2
done

echo "Importing OSM data..."
docker run --rm \
  --network strava-utils_default \
  -v $(pwd)/data/osm:/data \
  iboates/osm2pgsql:latest \
  -c -d osm -U osm -H osm-db -P 5432 \
  --hstore \
  --slim \
  --drop \
  --latlong \
  -C 2048 \
  /data/maharashtra-latest.osm.pbf

echo "Import complete!"
