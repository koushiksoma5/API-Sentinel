# Deploying API Shield to the Cloud

This guide will walk you through deploying the fully autonomous, real-time API Abuse Prevention System to **Render**, a modern cloud hosting platform.

With the included `render.yaml` Blueprint, Render will automatically provision and configure all 5 components of the architecture (Postgres, Redis, Backend, Worker, Frontend) globally.

## Prerequisites
1. A GitHub account.
2. A [Render.com](https://render.com) account (free tier works perfectly).

## 🚀 Deployment Steps

1. **Push to GitHub**
   Commit all the code in this directory and push it to a new repository on your GitHub account. It can be public or private.

2. **Connect to Render**
   - Log in to your Render Dashboard.
   - Click the **"New"** button and select **"Blueprint"**.
   - Connect your GitHub account and select the repository you just created.

3. **Deploy the Blueprint**
   - Render will automatically detect the `render.yaml` file in the root directory.
   - It will show a plan to create 5 services:
     - `apishield-db` (PostgreSQL)
     - `apishield-redis` (Redis)
     - `apishield-backend` (FastAPI Web Service)
     - `apishield-worker` (Celery Background Worker)
     - `apishield-dashboard` (React Static Site)
   - Click **"Apply"** or **"Approve"**.

4. **Wait for Provisioning**
   - Render will now securely link the databases, build the Python environment, connect the Redis pub/sub channels, and compile your React app.
   - This process takes roughly 3 to 5 minutes.

5. **Access Your Dashboard**
   Once the `apishield-dashboard` service shows as "Live", click the provided URL (e.g., `https://apishield-dashboard.onrender.com`).
   
   The React frontend will load, automatically detect the secure `wss://` WebSocket connection to your backend, and begin streaming real-time global API threat data instantly!

---

## Architecture Note
This deployment uses Render's **Native Managed Databases** for PostgreSQL and Redis. This ensures that your API Threat Logs and Token Data are persistent and backed up, unlike local Docker containers. The Celery worker will securely authenticate with the managed Redis instance to stream sub-millisecond data to the dashboard.
