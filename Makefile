.PHONY: help setup preflight dev prod build clean down backend-dev logs status backend logs-backend shell-backend

RED := \033[0;31m
GREEN := \033[0;32m
YELLOW := \033[1;33m
BLUE := \033[0;34m
NC := \033[0m

PROJECT_NAME := strava-utils
COMPOSE_FILE := docker-compose.yml
DATA_DIR := data
OSM_DIR := $(DATA_DIR)/osm
CACHE_DIR := $(DATA_DIR)/cache
ELEVATION_DIR := opentopodata/data
BACKEND_DIR := strava-utils-backend

help: ## Show this help message
	@echo "$(BLUE)═══════════════════════════════════════════════════════$(NC)"
	@echo "$(GREEN)  StravaMap3D - Makefile Commands$(NC)"
	@echo "$(BLUE)═══════════════════════════════════════════════════════$(NC)"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "$(YELLOW)%-15s$(NC) %s\n", $$1, $$2}'
	@echo ""
	@echo "$(BLUE)═══════════════════════════════════════════════════════$(NC)"

preflight: ## Run preflight checks to ensure everything is ready
	@echo "$(BLUE)Running preflight checks...$(NC)"
	@bash scripts/preflight.sh

setup: ## Initial project setup - create directories and prompt for data
	@echo "$(GREEN)Setting up project structure...$(NC)"
	@mkdir -p $(OSM_DIR)
	@mkdir -p $(CACHE_DIR)
	@mkdir -p $(ELEVATION_DIR)
	@mkdir -p logs
	@echo "$(GREEN)✓ Created data directories$(NC)"
	@echo ""
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(YELLOW)  Next Steps:$(NC)"
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo ""
	@echo "  1. Download OSM data (PBF format):"
	@echo "     $(BLUE)→$(NC) https://download.geofabrik.de/"
	@echo "     $(BLUE)→$(NC) Place .osm.pbf files in: $(GREEN)$(OSM_DIR)/$(NC)"
	@echo ""
	@echo "  2. Download elevation data (SRTM HGT format):"
	@echo "     $(BLUE)→$(NC) https://dwtkns.com/srtm30m/"
	@echo "     $(BLUE)→$(NC) Place .hgt files in: $(GREEN)$(ELEVATION_DIR)/$(NC)"
	@echo ""
	@echo "  3. Install dependencies:"
	@echo "     $(BLUE)→$(NC) Run: $(GREEN)bun install$(NC)"
	@echo ""
	@echo "  4. Run preflight checks:"
	@echo "     $(BLUE)→$(NC) Run: $(GREEN)make preflight$(NC)"
	@echo ""
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"

build: ## Build all Docker images
	@echo "$(GREEN)Building Docker images...$(NC)"
	docker-compose -f $(COMPOSE_FILE) --profile prod build
	@echo "$(GREEN)✓ Build complete$(NC)"

backend: ## [LOCAL] Run Go backend binary directly on your machine
	@echo "$(GREEN)Running Geometry Engine locally (native binary)...$(NC)"
	@cd $(BACKEND_DIR) && \
		ELEVATION_API_URL=http://localhost:5000 \
		TILE_SERVER_URL=http://localhost:8080 \
		REDIS_URL=localhost:6379 \
		GIN_MODE=debug \
		go run cmd/server/main.go

dev: preflight ## Start development environment (all backend services)
	@echo "$(GREEN)Starting development environment...$(NC)"
	@echo "$(YELLOW)Starting backend services (PostgreSQL, Tegola, OpenTopoData)...$(NC)"
	docker-compose -f $(COMPOSE_FILE) --profile dev up -d osm-db tegola opentopodata
	@echo ""
	@echo "$(GREEN)✓ Backend services started$(NC)"
	@echo ""
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(YELLOW)  Waiting for services to be ready...$(NC)"
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@sleep 5
	@echo ""
	@if [ -z "$$(docker exec osm-postgres psql -U osm -d osm -tAc \"SELECT count(*) FROM planet_osm_line;\" 2>/dev/null)" ]; then \
		echo "$(YELLOW)⚠ OSM data not imported yet!$(NC)"; \
		echo ""; \
		echo "  Import OSM data with:"; \
		echo "  $(GREEN)make import-osm$(NC)"; \
		echo ""; \
	else \
		echo "$(GREEN)✓ OSM data is already imported$(NC)"; \
		echo ""; \
	fi
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(BLUE)  Services Running:$(NC)"
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo ""
	@echo "  $(GREEN)PostgreSQL:$(NC)       localhost:5433"
	@echo "  $(GREEN)Tile Server:$(NC)      localhost:8080"
	@echo "  $(GREEN)Elevation API:$(NC)    localhost:5000"
	@echo ""
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(BLUE)  Start Frontend:$(NC)"
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo ""
	@echo "  Run in a new terminal:"
	@echo "  $(GREEN)bun run dev$(NC)"
	@echo ""
	@echo "  Frontend will be available at: $(GREEN)http://localhost:3000$(NC)"
	@echo ""
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo ""
	@echo "View logs: $(GREEN)make logs$(NC)"
	@echo "Stop services: $(GREEN)make down$(NC)"
	@echo ""

dev-all: preflight ## Start development environment (all backend services)
	@echo "$(GREEN)Starting development environment...$(NC)"
	@echo "$(YELLOW)Starting backend services (PostgreSQL, Tegola, OpenTopoData)...$(NC)"
	docker-compose -f $(COMPOSE_FILE) --profile dev up -d osm-db tegola opentopodata geometry-engine
	@echo ""
	@echo "$(GREEN)✓ Backend services started$(NC)"
	@echo ""
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(YELLOW)  Waiting for services to be ready...$(NC)"
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@sleep 5
	@echo ""
	@if [ -z "$$(docker exec osm-postgres psql -U osm -d osm -tAc \"SELECT count(*) FROM planet_osm_line;\" 2>/dev/null)" ]; then \
		echo "$(YELLOW)⚠ OSM data not imported yet!$(NC)"; \
		echo ""; \
		echo "  Import OSM data with:"; \
		echo "  $(GREEN)make import-osm$(NC)"; \
		echo ""; \
	else \
		echo "$(GREEN)✓ OSM data is already imported$(NC)"; \
		echo ""; \
	fi
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(BLUE)  Services Running:$(NC)"
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo ""
	@echo "  $(GREEN)PostgreSQL:$(NC)       localhost:5433"
	@echo "  $(GREEN)Tile Server:$(NC)      localhost:8080"
	@echo "  $(GREEN)Elevation API:$(NC)    localhost:5000"
	@echo ""
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(BLUE)  Start Frontend:$(NC)"
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo ""
	@echo "  Run in a new terminal:"
	@echo "  $(GREEN)bun run dev$(NC)"
	@echo ""
	@echo "  Frontend will be available at: $(GREEN)http://localhost:3000$(NC)"
	@echo ""
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo ""
	@echo "View logs: $(GREEN)make logs$(NC)"
	@echo "Stop services: $(GREEN)make down$(NC)"
	@echo ""

prod: preflight build ## Start production environment (all services including frontend)
	@echo "$(GREEN)Starting production environment...$(NC)"
	docker-compose -f $(COMPOSE_FILE) --profile prod up -d
	@echo ""
	@echo "$(GREEN)✓ All services started in production mode$(NC)"
	@echo ""
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(YELLOW)  Waiting for services to be ready...$(NC)"
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@sleep 5
	@echo ""
	@if [ -z "$$(docker exec osm-postgres psql -U osm -d osm -tAc \"SELECT count(*) FROM planet_osm_line;\" 2>/dev/null)" ]; then \
		echo "$(YELLOW)⚠ OSM data not imported yet!$(NC)"; \
		echo ""; \
		echo "  Import OSM data with:"; \
		echo "  $(GREEN)make import-osm$(NC)"; \
		echo ""; \
	else \
		echo "$(GREEN)✓ OSM data is already imported$(NC)"; \
		echo ""; \
	fi
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(BLUE)  Production Services:$(NC)"
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo ""
	@echo "  $(GREEN)Application:$(NC)      http://localhost:3000"
	@echo "  $(GREEN)Tile Server:$(NC)      http://localhost:8080"
	@echo "  $(GREEN)Elevation API:$(NC)    http://localhost:5000"
	@echo "  $(GREEN)PostgreSQL:$(NC)       localhost:5433"
	@echo ""
	@echo "$(YELLOW)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"

import-osm: ## Import OSM data from .osm.pbf files
	@echo "$(GREEN)Importing OSM data...$(NC)"
	@if [ -z "$$(ls -A $(OSM_DIR)/*.osm.pbf 2>/dev/null)" ]; then \
		echo "$(RED)✗ No .osm.pbf files found in $(OSM_DIR)/$(NC)"; \
		echo ""; \
		echo "  Download OSM data from: https://download.geofabrik.de/"; \
		exit 1; \
	fi
	@echo "$(YELLOW)Waiting for PostgreSQL to be ready...$(NC)"
	@until docker exec osm-postgres pg_isready -U osm -d osm > /dev/null 2>&1; do \
		printf "."; \
		sleep 2; \
	done
	@echo ""
	@echo "$(GREEN)✓ PostgreSQL is ready$(NC)"
	@echo ""
	@bash services/tile-server/scripts/import-osm.sh
	@echo ""
	@echo "$(GREEN)✓ OSM import complete$(NC)"

down: ## Stop all services
	@echo "$(YELLOW)Stopping all services...$(NC)"
	docker-compose -f $(COMPOSE_FILE) --profile dev --profile prod down
	@echo "$(GREEN)✓ Services stopped$(NC)"

clean: down ## Stop services and remove volumes (WARNING: deletes database)
	@echo "$(RED)WARNING: This will delete all PostgreSQL data!$(NC)"
	@read -p "Are you sure? (y/N): " confirm && [ "$$confirm" = "y" ] || exit 1
	@echo "$(YELLOW)Removing volumes...$(NC)"
	docker-compose -f $(COMPOSE_FILE) down -v
	@echo "$(GREEN)✓ Volumes removed$(NC)"

logs: ## Show logs from all services
	docker-compose -f $(COMPOSE_FILE) logs -f

logs-db: ## Show PostgreSQL logs
	docker-compose -f $(COMPOSE_FILE) logs -f osm-db

logs-tiles: ## Show Tegola logs
	docker-compose -f $(COMPOSE_FILE) logs -f tegola

logs-elevation: ## Show OpenTopoData logs
	docker-compose -f $(COMPOSE_FILE) logs -f opentopodata

logs-backend: ## Show Geometry Engine logs
	docker-compose -f $(COMPOSE_FILE) logs -f geometry-engine

logs-frontend: ## Show frontend logs (production only)
	docker-compose -f $(COMPOSE_FILE) logs -f frontend

status: ## Show status of all services
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(BLUE)  Service Status$(NC)"
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@docker-compose -f $(COMPOSE_FILE) ps
	@echo ""
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo "$(BLUE)  Health Checks$(NC)"
	@echo "$(BLUE)━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━$(NC)"
	@echo ""
	@printf "  PostgreSQL:      "
	@if docker exec osm-postgres pg_isready -U osm -d osm > /dev/null 2>&1; then \
		echo "$(GREEN)✓ Running$(NC)"; \
	else \
		echo "$(RED)✗ Not Running$(NC)"; \
	fi
	@printf "  Tile Server:     "
	@if curl -sf http://localhost:8080/capabilities > /dev/null 2>&1; then \
		echo "$(GREEN)✓ Running$(NC)"; \
	else \
		echo "$(RED)✗ Not Running$(NC)"; \
	fi
	@printf "  Elevation API:   "
	@if curl -sf http://localhost:5000/health > /dev/null 2>&1; then \
		echo "$(GREEN)✓ Running$(NC)"; \
	else \
		echo "$(RED)✗ Not Running$(NC)"; \
	fi
	@echo ""

restart: down ## Restart all services
	@echo "$(YELLOW)Restarting services...$(NC)"
	@$(MAKE) dev

restart-prod: down ## Restart all services in production mode
	@echo "$(YELLOW)Restarting services in production mode...$(NC)"
	@$(MAKE) prod

shell-db: ## Open PostgreSQL shell
	docker exec -it osm-postgres psql -U osm -d osm

shell-backend: ## Open shell in Geometry Engine container
	docker exec -it geometry-engine sh

shell-frontend: ## Open shell in frontend container (production only)
	docker exec -it strava-utils-ui sh

install: ## Install Node.js dependencies
	@echo "$(GREEN)Installing dependencies...$(NC)"
	bun install
	@echo "$(GREEN)✓ Dependencies installed$(NC)"

dev-full: install setup ## Full development setup (install deps, create dirs, start services)
	@$(MAKE) dev-all

first-run: ## Complete first-time setup and start
	@echo "$(GREEN)═══════════════════════════════════════════════════════$(NC)"
	@echo "$(GREEN)  Welcome to StravaMap3D!$(NC)"
	@echo "$(GREEN)═══════════════════════════════════════════════════════$(NC)"
	@echo ""
	@$(MAKE) install
	@$(MAKE) setup
	@echo ""
	@echo "$(YELLOW)Please add your data files:$(NC)"
	@echo "  - OSM files (.osm.pbf) → $(GREEN)$(OSM_DIR)/$(NC)"
	@echo "  - Elevation files (.hgt) → $(GREEN)$(ELEVATION_DIR)/$(NC)"
	@echo ""
	@read -p "Press Enter once you've added your data files..."
	@$(MAKE) preflight
	@$(MAKE) dev
