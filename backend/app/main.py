import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
import asyncio

from app.routers import api, dashboard, external_proxy
from app.config import settings
from app.database import engine, Base
from app.utils.security import extract_token
from app.utils.logger import async_save_log
from app.services.shieldcore import shieldcore_engine
from app.worker import analyze_traffic_task
from app.models.threat_event import ThreatEvent  # Register model
from fastapi import HTTPException


# Create tables (including the new threat_events table)
Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.PROJECT_NAME)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# API Logging Middleware & Defense Checks
@app.middleware("http")
async def api_logging_middleware(request: Request, call_next):
    start_time = time.time()
    token = extract_token(request) or "anonymous"
    client_ip = request.client.host if request.client else "unknown"
    endpoint = request.url.path
    method = request.method

    # Defense Engine: is request allowed?
    is_allowed, reason = shieldcore_engine.is_request_allowed(token)
    
    if not is_allowed:
        from fastapi.responses import JSONResponse
        response = JSONResponse(status_code=403, content={"detail": reason})
        process_time = (time.time() - start_time) * 1000
        status_code = 403
    else:
        response = await call_next(request)
        process_time = (time.time() - start_time) * 1000  # in ms
        status_code = response.status_code

        # Fallback if token was injected down the line
        extracted = extract_token(request)
        if extracted:
            token = extracted

    # Log and Analyze API and Edge Reverse Proxy requests
    if endpoint.startswith("/api/") or endpoint.startswith("/edge/"):
        log_data = {
            "token": token,
            "ip_address": client_ip,
            "endpoint": endpoint,
            "method": method,
            "response_time": process_time,
            "status_code": status_code
        }

        # Non-blocking async DB write
        asyncio.create_task(async_save_log(log_data))

        # Watchtower + ML Engine: Analyze request asynchronously via Celery
        # We want to conditionally track blocked traffic so the UI lights up with alerts
        analyze_traffic_task.delay(log_data)

    return response


from app.routers.cloudflare import router as cloudflare_router
from app.routers.simulator import router as simulator_router

app.include_router(api.router, prefix="/api", tags=["API"])
app.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
app.include_router(external_proxy.router, prefix="/proxy", tags=["External Proxy"])
app.include_router(cloudflare_router, prefix="/edge", tags=["Cloudflare WAF Base Setup"])
app.include_router(simulator_router, tags=["Simulation"])


@app.get("/")
def root():
    return {"message": "Welcome to Intelligent API Abuse Prevention Architecture"}


@app.get("/health")
def health():
    return {"status": "healthy", "service": settings.PROJECT_NAME}


@app.on_event("startup")
async def start_autonomous_scanner():
    """
    Fully autonomous backend monitoring loop.
    Constantly scans external APIs in the background without needing frontend keep-alive.
    """
    from app.routers.external_proxy import auto_scan
    async def scanner_loop():
        while True:
            try:
                await auto_scan()
            except Exception as e:
                print(f"Autonomous scanner error: {e}")
            await asyncio.sleep(1)  # Scan every 1 second automatically
            
    asyncio.create_task(scanner_loop())
