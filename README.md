<div align="center">

# 🛡️ API Sentinel

**Autonomous API abuse prevention powered by a dual-agent architecture.**

[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactjs.org/)
[![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Celery](https://img.shields.io/badge/Celery-37814A?style=for-the-badge&logo=celery&logoColor=white)](https://docs.celeryq.dev/)

---

*A real-time API abuse prevention system that uses ML-assisted anomaly detection,*
*async Celery workers, and a live React dashboard to identify and mitigate threats automatically.*

</div>

<br/>

## 🎯 The Problem

APIs are constant targets — brute-force attacks, credential stuffing, rate-limit evasion, and automated scraping. **Traditional rate limiters use static thresholds** that sophisticated attackers easily bypass. Manual threat response is too slow for automated attacks, and there's no visibility into live attack patterns.

## 💡 The Solution

API Sentinel deploys **two cooperating agents**:

| Agent | Role |
|:------|:-----|
| **🔭 Watchtower** | Analyzes incoming traffic, identifies rate-limit breaches, detects suspicious patterns via ML-assisted anomaly detection |
| **🛡️ ShieldCore** | Triggers automated defenses — IP bans, token revocation, tarpitting — when Watchtower flags anomalies |

Backed by Celery workers for async ML processing, Redis for real-time state, and PostgreSQL for persistence. A React dashboard streams live metrics via WebSocket.

---

## ✨ Key Features

<table>
<tr>
<td width="50%" valign="top">

### 🔍 Detection & Defense
- **Real-time threat detection** with low latency
- **Dual-agent architecture** (Watchtower + ShieldCore)
- **ML-assisted anomaly detection** via scikit-learn
- **Automated defense** — IP bans, token revocation, tarpitting

</td>
<td width="50%" valign="top">

### 📊 Monitoring & Deployment
- **Live React dashboard** with WebSocket streaming
- **Async event processing** — Celery + Redis pipeline
- **Docker Compose** for local deployment
- **Render blueprint** for one-click cloud deploy

</td>
</tr>
</table>

---

## 🏗️ Architecture

```mermaid
graph TB
    subgraph Client["🖥️ Dashboard — React"]
        Dashboard[Real-Time Threat Dashboard]
        WS_Client[WebSocket Client]
    end

    subgraph Gateway["🌐 API Gateway"]
        Nginx[Nginx Reverse Proxy]
    end

    subgraph Backend["⚙️ Backend — FastAPI"]
        Main[FastAPI App]
        Routers[API Routers]
        Services[Business Logic]
        Models[SQLAlchemy Models]
    end

    subgraph Workers["🔧 Async Workers"]
        Celery[Celery Worker]
        Watchtower[🔭 Watchtower Agent]
        ShieldCore[🛡️ ShieldCore Agent]
    end

    subgraph Infra["💾 Infrastructure"]
        Redis[(Redis)]
        Postgres[(PostgreSQL)]
    end

    Dashboard --> WS_Client
    WS_Client --> Nginx
    Nginx --> Main
    Main --> Routers
    Routers --> Services
    Services --> Models
    Models --> Postgres
    Main --> Redis
    Main --> Celery
    Celery --> Watchtower
    Celery --> ShieldCore
    Watchtower --> Redis
    ShieldCore --> Redis
    ShieldCore --> Postgres
```

## 🔄 Threat Detection Flow

```mermaid
sequenceDiagram
    participant C as 🌐 API Client
    participant N as 📡 Nginx
    participant F as ⚙️ FastAPI
    participant R as 🔴 Redis
    participant W as 🔧 Celery Worker
    participant DB as 💾 PostgreSQL
    participant D as 🖥️ Dashboard

    C->>N: API Request
    N->>F: Forward Request
    F->>R: Log Request Metadata
    F->>W: Queue Analysis Task

    W->>W: 🔭 Watchtower Analyzes Traffic
    alt ⚠️ Threat Detected
        W->>R: Flag IP / Token
        W->>W: 🛡️ ShieldCore Activates
        W->>DB: Store Ban Record
        W->>R: Publish Threat Event
    end

    R-->>F: Stream Updates
    F-->>D: WebSocket Push (Live Metrics)
    D->>D: Update Dashboard
```

---

## 🧰 Tech Stack

| Layer | Technology | Purpose |
|:------|:-----------|:--------|
| **Frontend** | React, WebSocket | Real-time threat dashboard |
| **Backend** | FastAPI, Uvicorn | Async API server |
| **Task Queue** | Celery | Async ML processing |
| **Cache/Broker** | Redis | Real-time state + message broker |
| **Database** | PostgreSQL, SQLAlchemy, Alembic | Persistence + migrations |
| **ML** | scikit-learn, pandas, NumPy | Anomaly detection |
| **Auth** | python-jose (JWT), passlib | Authentication |
| **Deploy** | Docker, Docker Compose, Nginx, Render | Container orchestration |

---

## 📂 Project Structure

```
API-Sentinel/
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI entry point
│   │   ├── worker.py              # Celery worker (Watchtower + ShieldCore)
│   │   ├── config.py              # Configuration
│   │   ├── database.py            # SQLAlchemy connection
│   │   ├── models/                # Database models
│   │   ├── routers/               # API route handlers
│   │   ├── services/              # Business logic
│   │   └── utils/                 # Utilities
│   ├── Dockerfile
│   ├── requirements.txt
│   └── test_traffic.py            # Traffic simulation tests
├── frontend/                      # React dashboard
├── nginx/                         # Nginx config
├── docker-compose.yml             # Full stack orchestration
├── render.yaml                    # Render cloud blueprint
├── test_cloudflare_edge.sh
└── test_db.py
```

---

## ⚡ Quick Start

### Option 1: Docker (Recommended)

```bash
git clone https://github.com/koushiksoma5/API-Sentinel.git
cd API-Sentinel

# Create .env file (see below)
docker-compose up --build
```

### Option 2: Manual Setup

```bash
# Backend
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload

# Celery Worker (separate terminal)
cd backend
celery -A app.worker worker --loglevel=info

# Frontend (separate terminal)
cd frontend
npm install && npm start
```

### Environment Variables

```env
# Database
POSTGRES_USER=your_db_user
POSTGRES_PASSWORD=your_db_password
POSTGRES_DB=api_sentinel

# Redis
REDIS_URL=redis://localhost:6379

# JWT
SECRET_KEY=your_jwt_secret

# App
DATABASE_URL=postgresql://user:password@localhost:5432/api_sentinel
```

### Deployment

| Platform | Config | Command |
|:---------|:-------|:--------|
| **Docker** | `docker-compose.yml` | `docker-compose up --build` |
| **Render** | `render.yaml` | Push to GitHub → auto-deploy |

---

## 📝 Limitations & Future Work

| Current Limitations | Planned Improvements |
|:-------------------|:--------------------|
| ML uses basic anomaly detection (not trained on real attack data) | Train on real API abuse datasets |
| Dashboard is read-only (no manual ban/unban) | Add manual override controls |
| No alerting (email/webhook) | Implement webhook/email alerts |
| Single-node architecture | Horizontal scaling with Redis Cluster |
| — | Geographic IP analysis |
| — | API key-based auth for monitored services |

---

<div align="center">

**Built with ❤️ by [Koushik Soma](https://github.com/koushiksoma5)**

</div>
