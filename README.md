<p align="center">
  <img src="logo.png" alt="Bunsible Logo" width="150" />
</p>

# Bunsible | Ansible Dashboard

[![en](https://img.shields.io/badge/lang-English-blue.svg)](README.md)
[![id](https://img.shields.io/badge/lang-Indonesia-red.svg)](README.id.md)

### Compatibility

![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white)
![Ubuntu](https://img.shields.io/badge/Ubuntu-E95420?style=flat&logo=ubuntu&logoColor=white)
![Debian](https://img.shields.io/badge/Debian-A81D33?style=flat&logo=debian&logoColor=white)
![CentOS](https://img.shields.io/badge/CentOS-262577?style=flat&logo=centos&logoColor=white)
![Rocky Linux](https://img.shields.io/badge/Rocky_Linux-10B981?style=flat&logo=rockylinux&logoColor=white)
![macOS](https://img.shields.io/badge/macOS-000000?style=flat&logo=apple&logoColor=white)
![Windows WSL](https://img.shields.io/badge/Windows_WSL-0078D6?style=flat&logo=windows&logoColor=white)

### Requirements

![Python](https://img.shields.io/badge/Python_3.8+-3776AB?style=flat&logo=python&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js_18+-339933?style=flat&logo=nodedotjs&logoColor=white)
![Ansible](https://img.shields.io/badge/Ansible-EE0000?style=flat&logo=ansible&logoColor=white)

---

A comprehensive web-based dashboard for managing Ansible automation. This project provides a complete solution for inventory management, playbook execution, job scheduling, and real-time monitoring.

## Features

- **Dashboard**: Overview of jobs, inventories, playbooks, and schedules with statistics and charts
- **Inventory Management**: Create, edit, and manage hosts and groups with variables support
- **Playbook Management**: Create and edit playbooks with syntax highlighting and validation
- **Playbook Templates**: 13 pre-built templates (Node.js, PHP, Nginx, Redis, MySQL, PostgreSQL, Docker, Laravel, etc.) with configurable variables
- **Variables/Secrets Management**: Store variables, passwords, API keys, and SSH keys with Fernet (AES-128) encryption at rest
- **Host Facts Viewer**: Gather and view Ansible facts from hosts with searchable tree view
- **Job Execution**: Run playbooks with real-time output streaming via WebSocket
- **Job Scheduling**: Schedule playbooks using cron expressions
- **Telegram Notifications**: Get notified on job start, success, or failure via Telegram Bot
- **Cloudflare Tunnel Controller**: Manage Cloudflare Tunnels and ingress rules to expose local services
- **User Management**: Role-based access control (Admin, Operator, Viewer)
- **Audit Logs**: Track all user activities (login, CRUD operations, job runs)
- **Authentication**: JWT-based authentication with local user database
- **Mobile Friendly**: Responsive design that works on mobile devices

## Tech Stack

### Backend
- **FastAPI** - Modern Python web framework
- **SQLite** - Lightweight database with SQLAlchemy ORM
- **ansible-runner** - Official library for running Ansible playbooks
- **APScheduler** - Job scheduling

### Frontend
- **React 18** with TypeScript
- **Vite** (compatible with Bun)
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - UI components
- **Zustand** - State management
- **Recharts** - Charts and graphs

---

## Quick Start (1 Command!)

```bash
# Clone the repository
git clone <repository-url>
cd ansible-dashboard

# Run everything with one command
./dev.sh

# Or use make
make dev
```

That's it! The script will:
- Check requirements (Python, Node.js)
- Create virtual environment & install backend dependencies
- Install frontend dependencies
- Start backend on http://localhost:8000
- Start frontend on http://localhost:5173

**Default login:** `admin` / `admin123`

### Available Commands

| Command | Description |
|---------|-------------|
| `./dev.sh` or `make dev` | Start both backend and frontend |
| `./dev.sh stop` or `make stop` | Stop all services |
| `./dev.sh restart` or `make restart` | Restart all services |
| `./dev.sh backend` or `make backend` | Start only backend |
| `./dev.sh frontend` or `make frontend` | Start only frontend |
| `./dev.sh status` or `make status` | Check running services |
| `make install` | Install all dependencies |
| `make clean` | Remove venv, node_modules, database |

### Docker Deploy (Production)

```bash
cp .env.example .env
docker-compose up -d --build

# Or use make
make docker-up
```

Access at http://localhost (nginx proxy)

---

## Deployment Options

### 1. Docker Compose (Recommended for Production)

```bash
# 1. Clone repository
git clone <repository-url>
cd ansible-dashboard

# 2. Configure environment
cp .env.example .env
nano .env  # Set SECRET_KEY

# 3. Build and start
docker-compose up -d --build

# 4. View logs
docker-compose logs -f

# 5. Stop
docker-compose down
```

**Access**: http://localhost (nginx proxy)

### 2. Manual Setup (Development)

#### Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend

```bash
cd frontend

# Using npm
npm install
npm run dev

# Or using Bun
bun install
bun run dev
```

**Access**: http://localhost:5173 (dev server proxies API to :8000)

### 3. Production Manual Deploy

#### Backend (with Gunicorn)

```bash
cd backend
pip install gunicorn

# Run with workers
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8000
```

#### Frontend (Static Build)

```bash
cd frontend
npm run build

# Serve dist/ folder with nginx or any static server
```

#### Nginx Configuration

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend
    location / {
        root /path/to/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # API Proxy
    location /api {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
}
```

### 4. Systemd Service (Linux)

Create `/etc/systemd/system/bunsible.service`:

```ini
[Unit]
Description=Bunsible Backend
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/ansible-dashboard/backend
Environment=PATH=/opt/ansible-dashboard/backend/venv/bin
ExecStart=/opt/ansible-dashboard/backend/venv/bin/gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker -b 127.0.0.1:8000
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable bunsible
sudo systemctl start bunsible
```

---

## Project Structure

```
ansible-dashboard/
├── backend/
│   ├── app/
│   │   ├── api/           # API routes (auth, jobs, inventories, etc.)
│   │   ├── models/        # SQLAlchemy models
│   │   ├── schemas/       # Pydantic schemas
│   │   ├── services/      # Business logic (job executor, scheduler, audit)
│   │   ├── utils/         # Utilities (auth, file manager)
│   │   ├── config.py      # Configuration
│   │   ├── database.py    # Database setup
│   │   └── main.py        # FastAPI app
│   ├── ansible_data/      # Ansible files storage
│   │   ├── playbooks/     # Playbook YAML files
│   │   ├── inventories/   # Inventory files
│   │   └── roles/         # Ansible roles
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/    # React components
│   │   │   ├── layout/    # Sidebar, Header
│   │   │   └── ui/        # shadcn/ui components
│   │   ├── pages/         # Page components
│   │   ├── services/      # API client
│   │   ├── stores/        # Zustand stores
│   │   └── types/         # TypeScript types
│   └── package.json
├── docker-compose.yml
├── Dockerfile.backend
├── Dockerfile.frontend
└── nginx.conf
```

---

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login and get token |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/me` | Update current user |
| GET | `/api/auth/users` | List all users (admin) |
| PUT | `/api/auth/users/{id}` | Update user (admin) |
| DELETE | `/api/auth/users/{id}` | Delete user (admin) |

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard/stats` | Get dashboard statistics |
| GET | `/api/dashboard/job-history` | Get job history for charts |

### Inventories
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/inventories` | List inventories |
| POST | `/api/inventories` | Create inventory |
| GET | `/api/inventories/{id}` | Get inventory |
| PUT | `/api/inventories/{id}` | Update inventory |
| DELETE | `/api/inventories/{id}` | Delete inventory |
| GET | `/api/inventories/{id}/export` | Export as YAML |
| GET | `/api/inventories/{id}/hosts` | List hosts |
| POST | `/api/inventories/{id}/hosts` | Add host |
| GET | `/api/inventories/{id}/groups` | List groups |
| POST | `/api/inventories/{id}/groups` | Add group |
| GET | `/api/inventories/{id}/hosts/{host_id}/facts` | Get host facts |
| POST | `/api/inventories/{id}/hosts/{host_id}/facts/refresh` | Refresh host facts |
| POST | `/api/inventories/{id}/facts/refresh-all` | Refresh all hosts facts |
| GET | `/api/inventories/{id}/facts/status` | Get facts status |

### Playbooks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/playbooks` | List playbooks |
| POST | `/api/playbooks` | Create playbook |
| GET | `/api/playbooks/templates` | List available templates |
| GET | `/api/playbooks/templates/{id}` | Get template details |
| GET | `/api/playbooks/{id}` | Get playbook |
| PUT | `/api/playbooks/{id}` | Update playbook |
| DELETE | `/api/playbooks/{id}` | Delete playbook |
| POST | `/api/playbooks/{id}/validate` | Validate syntax |

### Variables
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/variables` | List variables (masked) |
| POST | `/api/variables` | Create variable |
| GET | `/api/variables/{id}` | Get variable (masked) |
| GET | `/api/variables/{id}/decrypt` | Get decrypted value (admin) |
| PUT | `/api/variables/{id}` | Update variable |
| DELETE | `/api/variables/{id}` | Delete variable |

### Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/notifications/settings` | Get notification settings |
| PUT | `/api/notifications/settings` | Update notification settings |
| POST | `/api/notifications/test-telegram` | Test Telegram connection |
| GET | `/api/notifications/history` | Get notification history |

### Jobs
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/jobs` | List jobs |
| POST | `/api/jobs` | Run playbook |
| GET | `/api/jobs/{id}` | Get job details |
| GET | `/api/jobs/{id}/logs` | Get job logs |
| POST | `/api/jobs/{id}/cancel` | Cancel job |
| POST | `/api/jobs/{id}/rerun` | Rerun job |
| DELETE | `/api/jobs/{id}` | Delete job (admin) |

### Schedules
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/schedules` | List schedules |
| POST | `/api/schedules` | Create schedule |
| GET | `/api/schedules/{id}` | Get schedule |
| PUT | `/api/schedules/{id}` | Update schedule |
| DELETE | `/api/schedules/{id}` | Delete schedule |
| POST | `/api/schedules/{id}/toggle` | Toggle active |

### Audit Logs (Admin Only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/audit-logs` | List audit logs |
| GET | `/api/audit-logs/{id}` | Get log details |
| GET | `/api/audit-logs/stats` | Get statistics |
| GET | `/api/audit-logs/actions` | List actions |
| GET | `/api/audit-logs/resource-types` | List resource types |

### Cloudflare Tunnels
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/cloudflare/status` | Check cloudflared installation |
| GET | `/api/cloudflare/tunnels` | List tunnels |
| POST | `/api/cloudflare/tunnels` | Create tunnel (admin) |
| GET | `/api/cloudflare/tunnels/{id}` | Get tunnel details |
| DELETE | `/api/cloudflare/tunnels/{id}` | Delete tunnel (admin) |
| POST | `/api/cloudflare/tunnels/{id}/start` | Start tunnel |
| POST | `/api/cloudflare/tunnels/{id}/stop` | Stop tunnel |
| POST | `/api/cloudflare/tunnels/{id}/restart` | Restart tunnel |
| GET | `/api/cloudflare/tunnels/{id}/ingress` | List ingress rules |
| POST | `/api/cloudflare/tunnels/{id}/ingress` | Add ingress rule |
| PUT | `/api/cloudflare/tunnels/{id}/ingress/{rule_id}` | Update ingress rule |
| DELETE | `/api/cloudflare/tunnels/{id}/ingress/{rule_id}` | Delete ingress rule |
| GET | `/api/cloudflare/tunnels/{id}/config` | Get config YAML |
| POST | `/api/cloudflare/tunnels/{id}/config/apply` | Apply config & restart |
| POST | `/api/cloudflare/tunnels/{id}/sync` | Sync to Cloudflare API |
| GET | `/api/cloudflare/api-config` | Get API config (admin) |
| POST | `/api/cloudflare/api-config` | Set API credentials (admin) |

### WebSocket
| Endpoint | Description |
|----------|-------------|
| `WS /api/ws/jobs/{id}` | Real-time job output |
| `WS /api/ws/all-jobs` | Monitor all running jobs |

---

## User Roles

| Role | Permissions |
|------|-------------|
| **Admin** | Full access: user management, audit logs, all CRUD operations |
| **Operator** | Manage inventories, playbooks, run jobs, schedules |
| **Viewer** | Read-only access to view resources and job history |

**Note**: First registered user automatically becomes admin.

---

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `SECRET_KEY` | JWT secret key | `dev-secret-key` |
| `DATABASE_URL` | Database URL | `sqlite:///./ansible_dashboard.db` |
| `DEBUG` | Enable debug mode | `false` |
| `ANSIBLE_DATA_DIR` | Ansible files directory | `./ansible_data` |

### Generate Secret Key

For production, generate a secure secret key using one of these methods:

```bash
# Using Python
python3 -c "import secrets; print(secrets.token_hex(32))"

# Using OpenSSL
openssl rand -hex 32
```

### .env Example

```env
SECRET_KEY=your-generated-secret-key-here
DATABASE_URL=sqlite:///./ansible_dashboard.db
DEBUG=false
```

### Default Credentials

After first run, a default admin user is created:
- **Username**: `admin`
- **Password**: `admin123`

> **Important**: Change the default password after first login!

---

## Troubleshooting

### Common Issues

**1. Port already in use**
```bash
# Find process using port
lsof -i :8000
# Kill it
kill -9 <PID>
```

**2. Permission denied for Ansible**
```bash
# Ensure ansible is installed
pip install ansible ansible-runner

# Check SSH keys
ssh-keygen -t rsa -b 4096
```

**3. Database locked (SQLite)**
```bash
# Stop all processes and restart
docker-compose restart
```

**4. WebSocket not connecting**
- Check nginx websocket proxy config
- Ensure backend is running on correct port

---

## Performance Benchmark

API response times tested with 10 requests per endpoint:

| Endpoint | Avg (ms) | Min (ms) | Max (ms) |
|----------|----------|----------|----------|
| GET /auth/me | 3.58 | 2.81 | 4.12 |
| GET /dashboard/stats | 7.40 | 6.78 | 8.56 |
| GET /dashboard/job-history | 3.89 | 3.40 | 4.51 |
| GET /inventories | 3.86 | 3.53 | 4.39 |
| GET /playbooks | 3.68 | 3.28 | 4.45 |
| GET /jobs | 3.88 | 3.41 | 4.77 |
| GET /schedules | 3.74 | 3.30 | 5.20 |
| GET /audit-logs | 4.29 | 3.26 | 4.91 |

**Login**: ~223ms (bcrypt password hashing)

### Run Benchmark

```bash
# Simple benchmark with curl
time curl -s -X POST http://localhost:8000/api/auth/login \
  -d "username=admin&password=admin123" > /dev/null

# Or use the included benchmark script
python3 scripts/benchmark.py
```

---

## Roadmap

- [x] Dashboard with statistics
- [x] Inventory management
- [x] Playbook management
- [x] Job execution with real-time logs
- [x] Job scheduling (cron)
- [x] User authentication & RBAC
- [x] Audit logs
- [x] Mobile responsive
- [x] Telegram Notifications
- [x] Playbook Templates with configurable variables
- [x] Variables/Secrets Management (Fernet AES-128 encryption)
- [x] Host Facts Viewer (Ansible setup module)
- [x] Cloudflare Tunnel Controller (manage tunnels & ingress rules)
- [ ] API Tokens
- [ ] Multi-tenancy

---

## License

MIT License

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.
