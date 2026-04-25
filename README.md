# 🛡️ API Shield: Intelligent API Abuse Prevention System  

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)
![Celery](https://img.shields.io/badge/Celery-37814A?style=for-the-badge&logo=celery&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)

API Shield is an autonomous, real-time API abuse prevention system. Powered by a dual-agent architecture, it uses FastAPI, Celery, Redis, and ML to instantly identify and mitigate malicious traffic streams. Includes a live React WebSocket dashboard to monitor global threat metrics safely.

## ✨ Key Features

- **⚡ Real-Time Threat Detection**: Processes live API request traffic with sub-millisecond latencies.
- **🤖 Dual-Agent Architecture**:
  - **Watchtower (Detection Component):** Analyzes incoming traffic streams, identifies rate-limit breaches, and spots suspicious patterns via ML-assisted anomaly detection.
  - **ShieldCore (Defense Component):** Instantly triggers and enforces automated defensive actions (e.g., temporary IP bans, token revocation, tarpitting) the moment Watchtower flags an anomaly.
- **📊 Real-Time Operations Dashboard**: A React-based, fully responsive dashboard that connects via secure WebSockets to stream live global API threat metrics, active bans, and traffic trends.
- **⚙️ Asynchronous Event Processing**: Uses Celery and Redis to decouple heavy ML processing and mitigations from the main API gateway, ensuring high performance.
- **☁️ Cloud-Native Deployment**: Shipped with Docker Compose for local environments and a `render.yaml` Blueprint for 1-click cloud deployment on Render.

## 🏗️ System Architecture

1. **Frontend (React Dashboard):** Built dynamically with Chart.js to monitor active blocks, live traffic rate, and the overall system security score.
2. **Backend (Python / FastAPI):** Serves as an orchestrator and WebSocket host to pipe real-time intelligence into the frontend. 
3. **Background Workers (Celery):** Offloads heavy pattern-matching and ML evaluation rules.
4. **Message Broker (Redis):** Handles ultra-fast Pub/Sub capabilities, dispatching event streams between the backend, workers, and dashboard.
5. **Cold Storage (PostgreSQL):** Persists threat logs, historical anomaly records, and API token reputation scores.

## 🛠️ Technology Stack

- **Frontend:** React, HTML5, CSS3, WebSockets
- **Backend Edge:** Python, FastAPI, WebSockets
- **Task Queue & Broker:** Celery, Redis
- **Database:** PostgreSQL
- **Infrastructure:** Docker, Docker Compose, Nginx

## 🚀 Getting Started (Local Development)

To run the full stack locally via Docker:

1. **Clone the repository:**
   ```bash
   git clone https://github.com/thrishith05/API-Abuse-Detection.git
   cd API-Abuse-Detection
   ```

2. **Start the environment:**
   Ensure you have Docker Desktop running, then spin up the environment:
   ```bash
   docker-compose up --build
   ```

3. **Access the services:**
   - **Frontend Dashboard:** `http://localhost:3000`
   - **Backend API & Swagger Docs:** `http://localhost:8000/docs`

## ☁️ Cloud Deployment (Render)

This project includes a `render.yaml` blueprint to natively provision the entire architecture (Postgres, Redis, Backend, Worker, Frontend) to the cloud automatically.

1. Connect this GitHub repository to your [Render Dashboard](https://dashboard.render.com/).
2. Select **"Blueprint"** and deploy using the detected `render.yaml`.
3. Wait 3-5 minutes for all 5 asynchronous services to provision, connect, and go live!

For full cloud implementation details, see [DEPLOYMENT.md](./DEPLOYMENT.md).

## 🤝 Contributing
Contributions are always welcome! Feel free to open an issue or submit a pull request if you have ideas on how to improve the ML detection rules or dashboard user interface.

---
*Built to empower infrastructure with intelligent, scalable security.*
