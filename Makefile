# Bunsible - Ansible Dashboard
# Simple Makefile for common commands

.PHONY: dev start stop restart backend frontend install clean help

# Default target
dev: start

# Start both backend and frontend
start:
	@./dev.sh start

# Stop all services
stop:
	@./dev.sh stop

# Restart all services
restart:
	@./dev.sh restart

# Start only backend
backend:
	@./dev.sh backend

# Start only frontend
frontend:
	@./dev.sh frontend

# Check status
status:
	@./dev.sh status

# Install all dependencies
install:
	@echo "Installing backend dependencies..."
	@cd backend && python3 -m venv venv && ./venv/bin/pip install -r requirements.txt
	@echo "Installing frontend dependencies..."
	@cd frontend && npm install
	@echo "Done!"

# Clean up
clean:
	@echo "Cleaning up..."
	@./dev.sh stop 2>/dev/null || true
	@rm -rf backend/venv
	@rm -rf frontend/node_modules
	@rm -f backend/*.db
	@rm -rf backend/__pycache__
	@rm -rf backend/app/__pycache__
	@rm -rf backend/app/**/__pycache__
	@echo "Done!"

# Docker commands
docker-up:
	docker-compose up -d --build

docker-down:
	docker-compose down

docker-logs:
	docker-compose logs -f

# Show help
help:
	@echo "Bunsible - Ansible Dashboard"
	@echo ""
	@echo "Usage: make [target]"
	@echo ""
	@echo "Development:"
	@echo "  make dev       - Start both backend and frontend (default)"
	@echo "  make start     - Same as 'make dev'"
	@echo "  make stop      - Stop all services"
	@echo "  make restart   - Restart all services"
	@echo "  make backend   - Start only backend"
	@echo "  make frontend  - Start only frontend"
	@echo "  make status    - Show running services"
	@echo ""
	@echo "Setup:"
	@echo "  make install   - Install all dependencies"
	@echo "  make clean     - Remove venv, node_modules, and db"
	@echo ""
	@echo "Docker:"
	@echo "  make docker-up   - Start with Docker Compose"
	@echo "  make docker-down - Stop Docker containers"
	@echo "  make docker-logs - View Docker logs"
