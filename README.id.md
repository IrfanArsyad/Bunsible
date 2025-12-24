<p align="center">
  <img src="logo.png" alt="Bunsible Logo" width="150" />
</p>

# Bunsible | Ansible Dashboard

[![en](https://img.shields.io/badge/lang-English-blue.svg)](README.md)
[![id](https://img.shields.io/badge/lang-Indonesia-red.svg)](README.id.md)

### Kompatibilitas

![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white)
![Ubuntu](https://img.shields.io/badge/Ubuntu-E95420?style=flat&logo=ubuntu&logoColor=white)
![Debian](https://img.shields.io/badge/Debian-A81D33?style=flat&logo=debian&logoColor=white)
![CentOS](https://img.shields.io/badge/CentOS-262577?style=flat&logo=centos&logoColor=white)
![Rocky Linux](https://img.shields.io/badge/Rocky_Linux-10B981?style=flat&logo=rockylinux&logoColor=white)
![macOS](https://img.shields.io/badge/macOS-000000?style=flat&logo=apple&logoColor=white)
![Windows WSL](https://img.shields.io/badge/Windows_WSL-0078D6?style=flat&logo=windows&logoColor=white)

### Kebutuhan Sistem

![Python](https://img.shields.io/badge/Python_3.8+-3776AB?style=flat&logo=python&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js_18+-339933?style=flat&logo=nodedotjs&logoColor=white)
![Ansible](https://img.shields.io/badge/Ansible-EE0000?style=flat&logo=ansible&logoColor=white)

---

Dashboard berbasis web untuk mengelola otomasi Ansible. Project ini menyediakan solusi lengkap untuk manajemen inventory, eksekusi playbook, penjadwalan job, dan monitoring real-time.

## Fitur

- **Dashboard**: Ringkasan jobs, inventories, playbooks, dan schedules dengan statistik dan grafik
- **Manajemen Inventory**: Buat, edit, dan kelola hosts serta groups dengan dukungan variables
- **Manajemen Playbook**: Buat dan edit playbooks dengan syntax highlighting dan validasi
- **Template Playbook**: 13 template siap pakai (Node.js, PHP, Nginx, Redis, MySQL, PostgreSQL, Docker, Laravel, dll.) dengan variabel yang dapat dikonfigurasi
- **Manajemen Variables/Secrets**: Simpan variabel, password, API key, dan SSH key dengan enkripsi Fernet (AES-128)
- **Host Facts Viewer**: Kumpulkan dan lihat Ansible facts dari host dengan tree view yang dapat dicari
- **Eksekusi Job**: Jalankan playbooks dengan streaming output real-time via WebSocket
- **Penjadwalan Job**: Jadwalkan playbooks menggunakan cron expression
- **Notifikasi Telegram**: Dapatkan notifikasi saat job dimulai, sukses, atau gagal via Telegram Bot
- **Cloudflare Tunnel Controller**: Kelola Cloudflare Tunnels dan ingress rules untuk mengekspos layanan lokal
- **Manajemen User**: Role-based access control (Admin, Operator, Viewer)
- **Audit Logs**: Lacak semua aktivitas user (login, operasi CRUD, job runs)
- **Autentikasi**: JWT-based authentication dengan database user lokal
- **Mobile Friendly**: Desain responsif yang berfungsi di perangkat mobile

## Tech Stack

### Backend
- **FastAPI** - Framework web Python modern
- **SQLite** - Database ringan dengan SQLAlchemy ORM
- **ansible-runner** - Library resmi untuk menjalankan Ansible playbooks
- **APScheduler** - Penjadwalan job

### Frontend
- **React 18** dengan TypeScript
- **Vite** (kompatibel dengan Bun)
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Komponen UI
- **Zustand** - State management
- **Recharts** - Grafik dan chart

---

## Mulai Cepat (1 Perintah!)

```bash
# Clone repository
git clone <repository-url>
cd ansible-dashboard

# Jalankan semuanya dengan satu perintah
./dev.sh

# Atau pakai make
make dev
```

Selesai! Script akan otomatis:
- Cek requirements (Python, Node.js)
- Buat virtual environment & install dependencies backend
- Install dependencies frontend
- Jalankan backend di http://localhost:8000
- Jalankan frontend di http://localhost:5173

**Login default:** `admin` / `admin123`

### Perintah yang Tersedia

| Perintah | Deskripsi |
|----------|-----------|
| `./dev.sh` atau `make dev` | Jalankan backend dan frontend |
| `./dev.sh stop` atau `make stop` | Hentikan semua service |
| `./dev.sh restart` atau `make restart` | Restart semua service |
| `./dev.sh backend` atau `make backend` | Jalankan backend saja |
| `./dev.sh frontend` atau `make frontend` | Jalankan frontend saja |
| `./dev.sh status` atau `make status` | Cek status service |
| `make install` | Install semua dependencies |
| `make clean` | Hapus venv, node_modules, database |

### Deploy Docker (Production)

```bash
cp .env.example .env
docker-compose up -d --build

# Atau pakai make
make docker-up
```

Akses di http://localhost (nginx proxy)

---

## Opsi Deployment

### 1. Docker Compose (Direkomendasikan untuk Production)

```bash
# 1. Clone repository
git clone <repository-url>
cd ansible-dashboard

# 2. Konfigurasi environment
cp .env.example .env
nano .env  # Set SECRET_KEY

# 3. Build dan jalankan
docker-compose up -d --build

# 4. Lihat logs
docker-compose logs -f

# 5. Stop
docker-compose down
```

**Akses**: http://localhost (nginx proxy)

### 2. Setup Manual (Development)

#### Backend

```bash
cd backend

# Buat virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Jalankan server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend

```bash
cd frontend

# Menggunakan npm
npm install
npm run dev

# Atau menggunakan Bun
bun install
bun run dev
```

**Akses**: http://localhost:5173 (dev server proxy API ke :8000)

### 3. Deploy Manual Production

#### Backend (dengan Gunicorn)

```bash
cd backend
pip install gunicorn

# Jalankan dengan workers
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8000
```

#### Frontend (Static Build)

```bash
cd frontend
npm run build

# Sajikan folder dist/ dengan nginx atau static server lainnya
```

#### Konfigurasi Nginx

```nginx
server {
    listen 80;
    server_name domain-anda.com;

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

Buat `/etc/systemd/system/bunsible.service`:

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

## Struktur Project

```
ansible-dashboard/
├── backend/
│   ├── app/
│   │   ├── api/           # Route API (auth, jobs, inventories, dll.)
│   │   ├── models/        # Model SQLAlchemy
│   │   ├── schemas/       # Schema Pydantic
│   │   ├── services/      # Business logic (job executor, scheduler, audit)
│   │   ├── utils/         # Utilities (auth, file manager)
│   │   ├── config.py      # Konfigurasi
│   │   ├── database.py    # Setup database
│   │   └── main.py        # Aplikasi FastAPI
│   ├── ansible_data/      # Penyimpanan file Ansible
│   │   ├── playbooks/     # File YAML Playbook
│   │   ├── inventories/   # File Inventory
│   │   └── roles/         # Ansible roles
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/    # Komponen React
│   │   │   ├── layout/    # Sidebar, Header
│   │   │   └── ui/        # Komponen shadcn/ui
│   │   ├── pages/         # Komponen halaman
│   │   ├── services/      # API client
│   │   ├── stores/        # Zustand stores
│   │   └── types/         # Tipe TypeScript
│   └── package.json
├── docker-compose.yml
├── Dockerfile.backend
├── Dockerfile.frontend
└── nginx.conf
```

---

## API Endpoints

### Autentikasi
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | `/api/auth/register` | Daftar user baru (Admin only) |
| POST | `/api/auth/login` | Login dan dapatkan token |
| GET | `/api/auth/me` | Dapatkan user saat ini |
| PUT | `/api/auth/me` | Update user saat ini |
| GET | `/api/auth/users` | Daftar semua user (admin) |
| PUT | `/api/auth/users/{id}` | Update user (admin) |
| DELETE | `/api/auth/users/{id}` | Hapus user (admin) |

### Dashboard
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/dashboard/stats` | Dapatkan statistik dashboard |
| GET | `/api/dashboard/job-history` | Dapatkan riwayat job untuk grafik |

### Inventories
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/inventories` | Daftar inventories |
| POST | `/api/inventories` | Buat inventory |
| GET | `/api/inventories/{id}` | Dapatkan inventory |
| PUT | `/api/inventories/{id}` | Update inventory |
| DELETE | `/api/inventories/{id}` | Hapus inventory |
| GET | `/api/inventories/{id}/export` | Export sebagai YAML |
| GET | `/api/inventories/{id}/hosts` | Daftar hosts |
| POST | `/api/inventories/{id}/hosts` | Tambah host |
| GET | `/api/inventories/{id}/groups` | Daftar groups |
| POST | `/api/inventories/{id}/groups` | Tambah group |

### Playbooks
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/playbooks` | Daftar playbooks |
| POST | `/api/playbooks` | Buat playbook |
| GET | `/api/playbooks/templates` | Daftar template tersedia |
| GET | `/api/playbooks/templates/{id}` | Detail template |
| GET | `/api/playbooks/{id}` | Dapatkan playbook |
| PUT | `/api/playbooks/{id}` | Update playbook |
| DELETE | `/api/playbooks/{id}` | Hapus playbook |
| POST | `/api/playbooks/{id}/validate` | Validasi syntax |

### Notifikasi
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/notifications/settings` | Dapatkan pengaturan notifikasi |
| PUT | `/api/notifications/settings` | Update pengaturan notifikasi |
| POST | `/api/notifications/test-telegram` | Test koneksi Telegram |
| GET | `/api/notifications/history` | Riwayat notifikasi |

### Jobs
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/jobs` | Daftar jobs |
| POST | `/api/jobs` | Jalankan playbook |
| GET | `/api/jobs/{id}` | Dapatkan detail job |
| GET | `/api/jobs/{id}/logs` | Dapatkan log job |
| POST | `/api/jobs/{id}/cancel` | Batalkan job |
| POST | `/api/jobs/{id}/rerun` | Jalankan ulang job |
| DELETE | `/api/jobs/{id}` | Hapus job (admin) |

### Schedules
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/schedules` | Daftar schedules |
| POST | `/api/schedules` | Buat schedule |
| GET | `/api/schedules/{id}` | Dapatkan schedule |
| PUT | `/api/schedules/{id}` | Update schedule |
| DELETE | `/api/schedules/{id}` | Hapus schedule |
| POST | `/api/schedules/{id}/toggle` | Toggle aktif |

### Audit Logs (Admin Only)
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/audit-logs` | Daftar audit logs |
| GET | `/api/audit-logs/{id}` | Dapatkan detail log |
| GET | `/api/audit-logs/stats` | Dapatkan statistik |
| GET | `/api/audit-logs/actions` | Daftar actions |
| GET | `/api/audit-logs/resource-types` | Daftar resource types |

### Cloudflare Tunnels
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/cloudflare/status` | Cek instalasi cloudflared |
| GET | `/api/cloudflare/tunnels` | Daftar tunnels |
| POST | `/api/cloudflare/tunnels` | Buat tunnel (admin) |
| GET | `/api/cloudflare/tunnels/{id}` | Detail tunnel |
| DELETE | `/api/cloudflare/tunnels/{id}` | Hapus tunnel (admin) |
| POST | `/api/cloudflare/tunnels/{id}/start` | Jalankan tunnel |
| POST | `/api/cloudflare/tunnels/{id}/stop` | Hentikan tunnel |
| POST | `/api/cloudflare/tunnels/{id}/restart` | Restart tunnel |
| GET | `/api/cloudflare/tunnels/{id}/ingress` | Daftar ingress rules |
| POST | `/api/cloudflare/tunnels/{id}/ingress` | Tambah ingress rule |
| PUT | `/api/cloudflare/tunnels/{id}/ingress/{rule_id}` | Update ingress rule |
| DELETE | `/api/cloudflare/tunnels/{id}/ingress/{rule_id}` | Hapus ingress rule |
| GET | `/api/cloudflare/tunnels/{id}/config` | Dapatkan config YAML |
| POST | `/api/cloudflare/tunnels/{id}/config/apply` | Terapkan config & restart |
| POST | `/api/cloudflare/tunnels/{id}/sync` | Sync ke Cloudflare API |
| GET | `/api/cloudflare/api-config` | Dapatkan API config (admin) |
| POST | `/api/cloudflare/api-config` | Set kredensial API (admin) |

### WebSocket
| Endpoint | Deskripsi |
|----------|-----------|
| `WS /api/ws/jobs/{id}` | Output job real-time |
| `WS /api/ws/all-jobs` | Monitor semua job yang berjalan |

---

## Role User

| Role | Izin |
|------|------|
| **Admin** | Akses penuh: manajemen user, audit logs, semua operasi CRUD |
| **Operator** | Kelola inventories, playbooks, jalankan jobs, schedules |
| **Viewer** | Akses read-only untuk melihat resource dan riwayat job |

---

## Konfigurasi

### Environment Variables

| Variable | Deskripsi | Default |
|----------|-----------|---------|
| `SECRET_KEY` | JWT secret key | `dev-secret-key` |
| `DATABASE_URL` | URL Database | `sqlite:///./ansible_dashboard.db` |
| `DEBUG` | Aktifkan mode debug | `false` |
| `ANSIBLE_DATA_DIR` | Direktori file Ansible | `./ansible_data` |

### Generate Secret Key

Untuk production, generate secret key yang aman menggunakan salah satu cara berikut:

```bash
# Menggunakan Python
python3 -c "import secrets; print(secrets.token_hex(32))"

# Menggunakan OpenSSL
openssl rand -hex 32
```

### Contoh .env

```env
SECRET_KEY=secret-key-hasil-generate-anda
DATABASE_URL=sqlite:///./ansible_dashboard.db
DEBUG=false
```

### Kredensial Default

Setelah pertama kali dijalankan, user admin default akan dibuat:
- **Username**: `admin`
- **Password**: `admin123`

> **Penting**: Ubah password default setelah login pertama!

---

## Troubleshooting

### Masalah Umum

**1. Port sudah digunakan**
```bash
# Cari proses yang menggunakan port
lsof -i :8000
# Matikan prosesnya
kill -9 <PID>
```

**2. Permission denied untuk Ansible**
```bash
# Pastikan ansible terinstall
pip install ansible ansible-runner

# Cek SSH keys
ssh-keygen -t rsa -b 4096
```

**3. Database locked (SQLite)**
```bash
# Stop semua proses dan restart
docker-compose restart
```

**4. WebSocket tidak terkoneksi**
- Cek konfigurasi websocket proxy nginx
- Pastikan backend berjalan di port yang benar

---

## Benchmark Performa

Waktu respons API diuji dengan 10 request per endpoint:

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

### Jalankan Benchmark

```bash
# Benchmark sederhana dengan curl
time curl -s -X POST http://localhost:8000/api/auth/login \
  -d "username=admin&password=admin123" > /dev/null

# Atau gunakan script benchmark yang disertakan
python3 scripts/benchmark.py
```

---

## Roadmap

- [x] Dashboard dengan statistik
- [x] Manajemen inventory
- [x] Manajemen playbook
- [x] Eksekusi job dengan log real-time
- [x] Penjadwalan job (cron)
- [x] Autentikasi user & RBAC
- [x] Audit logs
- [x] Mobile responsive
- [x] Notifikasi Telegram
- [x] Template Playbook dengan variabel yang dapat dikonfigurasi
- [x] Manajemen Variables/Secrets (enkripsi Fernet AES-128)
- [x] Host Facts Viewer (Ansible setup module)
- [x] Cloudflare Tunnel Controller (kelola tunnels & ingress rules)
- [ ] API Tokens
- [ ] Multi-tenancy

---

## Lisensi

MIT License

## Kontribusi

Kontribusi sangat diterima! Silakan buka issue atau kirim pull request.
