#!/bin/bash

# Bunsible Development Script
# Run both backend and frontend with a single command

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project directories
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"

# PID files
BACKEND_PID_FILE="/tmp/bunsible-backend.pid"
FRONTEND_PID_FILE="/tmp/bunsible-frontend.pid"

print_banner() {
    echo -e "${BLUE}"
    echo "  ____                  _ _     _      "
    echo " | __ ) _   _ _ __  ___(_) |__ | | ___ "
    echo " |  _ \| | | | '_ \/ __| | '_ \| |/ _ \\"
    echo " | |_) | |_| | | | \__ \ | |_) | |  __/"
    echo " |____/ \__,_|_| |_|___/_|_.__/|_|\___|"
    echo -e "${NC}"
    echo -e "${GREEN}Ansible Dashboard - Development Server${NC}"
    echo ""
}

check_requirements() {
    echo -e "${YELLOW}Checking requirements...${NC}"

    # Check Python
    if ! command -v python3 &> /dev/null; then
        echo -e "${RED}Error: Python 3 is not installed${NC}"
        exit 1
    fi
    echo -e "  ${GREEN}✓${NC} Python $(python3 --version | cut -d' ' -f2)"

    # Check Node.js
    if ! command -v node &> /dev/null; then
        echo -e "${RED}Error: Node.js is not installed${NC}"
        exit 1
    fi
    echo -e "  ${GREEN}✓${NC} Node.js $(node --version)"

    # Check npm
    if ! command -v npm &> /dev/null; then
        echo -e "${RED}Error: npm is not installed${NC}"
        exit 1
    fi
    echo -e "  ${GREEN}✓${NC} npm $(npm --version)"

    echo ""
}

setup_backend() {
    echo -e "${YELLOW}Setting up backend...${NC}"
    cd "$BACKEND_DIR"

    # Create virtual environment if it doesn't exist or is incomplete
    if [ ! -f "venv/bin/pip" ]; then
        echo -e "  Creating virtual environment..."
        python3 -m venv venv
    fi

    # Activate and install dependencies
    source venv/bin/activate

    # Check if dependencies are installed
    if ! python -c "import fastapi" 2>/dev/null; then
        echo -e "  Installing dependencies..."
        pip install -q -r requirements.txt
    fi

    echo -e "  ${GREEN}✓${NC} Backend ready"
}

setup_frontend() {
    echo -e "${YELLOW}Setting up frontend...${NC}"
    cd "$FRONTEND_DIR"

    # Install dependencies if node_modules doesn't exist
    if [ ! -d "node_modules" ]; then
        echo -e "  Installing dependencies..."
        npm install --silent
    fi

    echo -e "  ${GREEN}✓${NC} Frontend ready"
}

start_backend() {
    echo -e "${YELLOW}Starting backend on port 8000...${NC}"
    cd "$BACKEND_DIR"
    source venv/bin/activate

    # Kill existing backend if running
    if [ -f "$BACKEND_PID_FILE" ]; then
        kill $(cat "$BACKEND_PID_FILE") 2>/dev/null || true
        rm -f "$BACKEND_PID_FILE"
    fi

    # Start backend
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 &
    echo $! > "$BACKEND_PID_FILE"

    echo -e "  ${GREEN}✓${NC} Backend started (PID: $(cat $BACKEND_PID_FILE))"
}

start_frontend() {
    echo -e "${YELLOW}Starting frontend on port 5173...${NC}"
    cd "$FRONTEND_DIR"

    # Kill existing frontend if running
    if [ -f "$FRONTEND_PID_FILE" ]; then
        kill $(cat "$FRONTEND_PID_FILE") 2>/dev/null || true
        rm -f "$FRONTEND_PID_FILE"
    fi

    # Start frontend
    npm run dev &
    echo $! > "$FRONTEND_PID_FILE"

    echo -e "  ${GREEN}✓${NC} Frontend started (PID: $(cat $FRONTEND_PID_FILE))"
}

stop_all() {
    echo -e "${YELLOW}Stopping all services...${NC}"

    if [ -f "$BACKEND_PID_FILE" ]; then
        kill $(cat "$BACKEND_PID_FILE") 2>/dev/null || true
        rm -f "$BACKEND_PID_FILE"
        echo -e "  ${GREEN}✓${NC} Backend stopped"
    fi

    if [ -f "$FRONTEND_PID_FILE" ]; then
        kill $(cat "$FRONTEND_PID_FILE") 2>/dev/null || true
        rm -f "$FRONTEND_PID_FILE"
        echo -e "  ${GREEN}✓${NC} Frontend stopped"
    fi

    # Also kill by port just in case
    pkill -f "uvicorn app.main:app" 2>/dev/null || true
    pkill -f "vite" 2>/dev/null || true
}

show_help() {
    echo "Usage: ./dev.sh [command]"
    echo ""
    echo "Commands:"
    echo "  start     Start both backend and frontend (default)"
    echo "  stop      Stop all services"
    echo "  restart   Restart all services"
    echo "  backend   Start only backend"
    echo "  frontend  Start only frontend"
    echo "  status    Show running services"
    echo "  help      Show this help message"
    echo ""
    echo "Examples:"
    echo "  ./dev.sh          # Start everything"
    echo "  ./dev.sh start    # Same as above"
    echo "  ./dev.sh stop     # Stop everything"
}

show_status() {
    echo -e "${YELLOW}Service Status:${NC}"

    if [ -f "$BACKEND_PID_FILE" ] && kill -0 $(cat "$BACKEND_PID_FILE") 2>/dev/null; then
        echo -e "  ${GREEN}●${NC} Backend running (PID: $(cat $BACKEND_PID_FILE))"
    else
        echo -e "  ${RED}○${NC} Backend not running"
    fi

    if [ -f "$FRONTEND_PID_FILE" ] && kill -0 $(cat "$FRONTEND_PID_FILE") 2>/dev/null; then
        echo -e "  ${GREEN}●${NC} Frontend running (PID: $(cat $FRONTEND_PID_FILE))"
    else
        echo -e "  ${RED}○${NC} Frontend not running"
    fi
}

cleanup() {
    echo ""
    echo -e "${YELLOW}Shutting down...${NC}"
    stop_all
    exit 0
}

# Main
case "${1:-start}" in
    start)
        print_banner
        check_requirements
        setup_backend
        setup_frontend
        echo ""
        start_backend
        start_frontend
        echo ""
        echo -e "${GREEN}==========================================${NC}"
        echo -e "${GREEN}  Bunsible is running!${NC}"
        echo -e "${GREEN}==========================================${NC}"
        echo ""
        echo -e "  Frontend: ${BLUE}http://localhost:5173${NC}"
        echo -e "  Backend:  ${BLUE}http://localhost:8000${NC}"
        echo -e "  API Docs: ${BLUE}http://localhost:8000/docs${NC}"
        echo ""
        echo -e "  Default login: ${YELLOW}admin${NC} / ${YELLOW}admin123${NC}"
        echo ""
        echo -e "  Press ${RED}Ctrl+C${NC} to stop all services"
        echo ""

        # Trap Ctrl+C
        trap cleanup SIGINT SIGTERM

        # Wait for processes
        wait
        ;;
    stop)
        stop_all
        echo -e "${GREEN}All services stopped${NC}"
        ;;
    restart)
        stop_all
        sleep 2
        exec "$0" start
        ;;
    backend)
        print_banner
        check_requirements
        setup_backend
        start_backend
        echo ""
        echo -e "  Backend: ${BLUE}http://localhost:8000${NC}"
        echo -e "  API Docs: ${BLUE}http://localhost:8000/docs${NC}"
        trap cleanup SIGINT SIGTERM
        wait
        ;;
    frontend)
        print_banner
        setup_frontend
        start_frontend
        echo ""
        echo -e "  Frontend: ${BLUE}http://localhost:5173${NC}"
        trap cleanup SIGINT SIGTERM
        wait
        ;;
    status)
        show_status
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        echo -e "${RED}Unknown command: $1${NC}"
        show_help
        exit 1
        ;;
esac
