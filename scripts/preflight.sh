#!/bin/bash
# Preflight check script for StravaMap3D
# Ensures all requirements are met before running the application

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Counters
ERRORS=0
WARNINGS=0

# Arrays to store error and warning messages
ERROR_MESSAGES=()
WARNING_MESSAGES=()

# Helper functions
print_header() {
    echo ""
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE} $1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
}

check_pass() {
    echo -e " ${GREEN}✓${NC} $1"
}

check_fail() {
    echo -e " ${RED}✗${NC} $1"
    ((ERRORS++))
    ERROR_MESSAGES+=("$1")
}

check_warn() {
    echo -e " ${YELLOW}⚠${NC} $1"
    ((WARNINGS++))
    WARNING_MESSAGES+=("$1")
}

check_info() {
    echo -e " ${BLUE}→${NC} $1"
}

# Start preflight
echo -e "${GREEN}╔═══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         StravaMap3D Preflight Check v1.0              ║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════════════════════╝${NC}"

# 1. Check System Requirements
print_header "System Requirements"

# Check Docker
if command -v docker &> /dev/null; then
    DOCKER_VERSION=$(docker --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
    check_pass "Docker installed (v$DOCKER_VERSION)"
else
    check_fail "Docker is not installed"
    check_info "Install from: https://docs.docker.com/get-docker/"
fi

# Check Docker Compose
if command -v docker-compose &> /dev/null; then
    COMPOSE_VERSION=$(docker-compose --version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
    check_pass "Docker Compose installed (v$COMPOSE_VERSION)"
elif docker compose version &> /dev/null 2>&1; then
    COMPOSE_VERSION=$(docker compose version | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
    check_pass "Docker Compose (plugin) installed (v$COMPOSE_VERSION)"
else
    check_fail "Docker Compose is not installed"
fi

# Check if Docker daemon is running
if docker info &> /dev/null; then
    check_pass "Docker daemon is running"
else
    check_fail "Docker daemon is not running"
    check_info "Start Docker Desktop or run: sudo systemctl start docker"
fi

# Check Bun
if command -v bun &> /dev/null; then
    BUN_VERSION=$(bun --version)
    check_pass "Bun installed (v$BUN_VERSION)"
else
    check_fail "Bun is not installed"
    check_info "Install from: https://bun.sh"
fi

# 2. Check Project Structure
print_header "Project Structure"

# Check required files
required_files=(
    "docker-compose.yml"
    "Dockerfile"
    "nginx.conf"
    "package.json"
    "rsbuild.config.ts"
    "services/tile-server/config.toml"
    "services/tile-server/scripts/import-osm.sh"
    "opentopodata/config.yaml"
)

for file in "${required_files[@]}"; do
    if [ -f "$file" ]; then
        check_pass "$file exists"
    else
        check_fail "$file is missing"
        check_info "Expected location: $file"
    fi
done

# Check required directories
required_dirs=(
    "data/osm"
    "data/cache"
    "opentopodata/data"
    "src"
    "public"
)

for dir in "${required_dirs[@]}"; do
    if [ -d "$dir" ]; then
        check_pass "$dir/ directory exists"
    else
        check_fail "$dir/ directory is missing"
        check_info "Run: mkdir -p $dir"
    fi
done

# 3. Check Data Files
print_header "Data Files"

# Check OSM data
OSM_COUNT=$(find data/osm -name "*.osm.pbf" 2>/dev/null | wc -l)
if [ "$OSM_COUNT" -gt 0 ]; then
    check_pass "Found $OSM_COUNT OSM data file(s)"
    for file in data/osm/*.osm.pbf; do
        if [ -f "$file" ]; then
            SIZE=$(du -h "$file" | cut -f1)
            check_info "  $(basename "$file") ($SIZE)"
        fi
    done
else
    check_fail "No OSM data files (.osm.pbf) found in data/osm/"
    check_info "Download from: https://download.geofabrik.de/"
fi

# Check elevation data (.hgt or .tif)
HGT_COUNT=$(find opentopodata/data -type f \( -name "*.hgt" -o -name "*.tif" -o -name "*.tiff" \) 2>/dev/null | wc -l)
if [ "$HGT_COUNT" -gt 0 ]; then
    check_pass "Found $HGT_COUNT elevation data file(s)"
    COUNT=0
    while IFS= read -r file; do
        if [ $COUNT -lt 5 ]; then
            SIZE=$(du -h "$file" | cut -f1)
            check_info "  $(basename "$file") ($SIZE)"
            ((COUNT++))
        fi
    done < <(find opentopodata/data -type f \( -name "*.hgt" -o -name "*.tif" -o -name "*.tiff" \))
    if [ "$HGT_COUNT" -gt 5 ]; then
        check_info "  ... and $((HGT_COUNT - 5)) more files"
    fi
else
    check_fail "No elevation data files (.hgt or .tif) found in opentopodata/data/"
    check_info "Place SRTM .tif or .hgt files inside opentopodata/data/"
fi

# 4. Check Configuration Files
print_header "Configuration Validation"

# Check opentopodata config
if [ -f "opentopodata/config.yaml" ]; then
    if grep -q "datasets:" opentopodata/config.yaml 2>/dev/null; then
        check_pass "opentopodata/config.yaml is configured"
    else
        check_warn "opentopodata/config.yaml exists but may be invalid"
        check_info "Verify 'datasets:' section exists"
    fi
else
    check_fail "opentopodata/config.yaml is missing"
fi

# Check tegola config
if [ -f "services/tile-server/config.toml" ]; then
    if grep -q "basepath = \"/cache\"" services/tile-server/config.toml 2>/dev/null; then
        check_pass "Tegola cache path is configured correctly"
    else
        check_warn "Tegola cache path may not be configured optimally"
    fi
fi

# Check import script
if [ -f "services/tile-server/scripts/import-osm.sh" ]; then
	if grep -q "strava-utils_app-network" services/tile-server/scripts/import-osm.sh 2>/dev/null; then
		check_pass "OSM import script has correct network name"
	else
		check_fail "OSM import script has incorrect network name"
		check_info "Should be: strava-utils_app-network"
		check_info "Check services/tile-server/scripts/import-osm.sh"
	fi

    if grep -q "\-\-latlong" services/tile-server/scripts/import-osm.sh 2>/dev/null; then
        check_warn "OSM import script uses --latlong flag (SRID mismatch)"
        check_info "Remove --latlong to use SRID 3857"
    else
        check_pass "OSM import script SRID configuration is correct"
    fi
fi

# 6. Check Docker Resources
print_header "Docker Resources"

# Check available disk space
AVAILABLE_SPACE=$(df -h . | awk 'NR==2 {print $4}')
check_info "Available disk space: $AVAILABLE_SPACE"

# Warn if running containers exist
RUNNING_CONTAINERS=$(docker ps --filter "name=osm-postgres\|tegola-server\|opentopodata\|strava-utils-ui" --format "{{.Names}}" 2>/dev/null | wc -l)
if [ "$RUNNING_CONTAINERS" -gt 0 ]; then
    check_warn "$RUNNING_CONTAINERS related container(s) already running"
    docker ps --filter "name=osm-postgres\|tegola-server\|opentopodata\|strava-utils-ui" --format "table {{.Names}}\t{{.Status}}" 2>/dev/null | tail -n +2 | while read line; do
        check_info "  $line"
    done
fi

# 7. Port Availability Check
print_header "Port Availability"

check_port() {
    PORT=$1
    SERVICE=$2
    if lsof -Pi :$PORT -sTCP:LISTEN -t >/dev/null 2>&1 || netstat -tuln 2>/dev/null | grep -q ":$PORT "; then
        check_warn "Port $PORT is already in use (needed for $SERVICE)"
        PROCESS=$(lsof -Pi :$PORT -sTCP:LISTEN 2>/dev/null | tail -n 1 | awk '{print $1}')
        if [ -n "$PROCESS" ]; then
            check_info "  Used by: $PROCESS"
        fi
    else
        check_pass "Port $PORT is available ($SERVICE)"
    fi
}

check_port 5433 "PostgreSQL"
check_port 8080 "Tegola"
check_port 5000 "OpenTopoData"
check_port 3000 "Frontend"

# 8. Network Check
print_header "Docker Network"

if docker network ls 2>/dev/null | grep -q "strava-utils_app-network"; then
    check_pass "Docker network 'strava-utils_app-network' exists"
else
    check_info "Docker network will be created on first run"
fi

# 9. Summary
print_header "Summary"

echo ""
if [ $ERRORS -eq 0 ] && [ $WARNINGS -eq 0 ]; then
    echo -e "${GREEN}╔═══════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║          ✓ All checks passed! Ready to run.           ║${NC}"
    echo -e "${GREEN}╚═══════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "Start development: ${GREEN}make dev${NC}"
    echo -e "Start production:  ${GREEN}make prod${NC}"
    echo ""
    exit 0
elif [ $ERRORS -eq 0 ]; then
    echo -e "${YELLOW}╔═══════════════════════════════════════════════════════╗${NC}"
    echo -e "${YELLOW}║      ⚠ Preflight complete with $WARNINGS warning(s)          ║${NC}"
    echo -e "${YELLOW}╚═══════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "${YELLOW}Warnings found:${NC}"
    for warning in "${WARNING_MESSAGES[@]}"; do
        echo -e "  ${YELLOW}•${NC} $warning"
    done
    echo ""
    echo -e "${YELLOW}You can proceed, but some features may not work optimally.${NC}"
    echo ""
    exit 0
else
    echo -e "${RED}╔═══════════════════════════════════════════════════════╗${NC}"
    echo -e "${RED}║    ✗ Preflight failed with $ERRORS error(s), $WARNINGS warning(s)    ║${NC}"
    echo -e "${RED}╚═══════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "${RED}Errors found:${NC}"
    for error in "${ERROR_MESSAGES[@]}"; do
        echo -e "  ${RED}✗${NC} $error"
    done

    if [ $WARNINGS -gt 0 ]; then
        echo ""
        echo -e "${YELLOW}Warnings:${NC}"
        for warning in "${WARNING_MESSAGES[@]}"; do
            echo -e "  ${YELLOW}⚠${NC} $warning"
        done
    fi

    echo ""
    echo -e "${RED}Please fix the errors above before proceeding.${NC}"
    echo ""
    echo -e "For help, run: ${GREEN}make help${NC}"
    echo ""
    exit 1
fi
