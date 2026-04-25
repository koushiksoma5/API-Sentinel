"""
External Website Proxy — fetches real data from live websites and monitors
traffic through the Watchtower + ML + ShieldCore pipeline.
Extracts real tokens, API keys, and rate-limit information from responses.
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import httpx
import time
import asyncio
import re

from app.services.watchtower import watchtower_engine
from app.services.ml_engine import ml_engine_svc
from app.services.shieldcore import shieldcore_engine
from app.services.events import event_bus
from app.utils.logger import sync_save_log, sync_save_threat_event

router = APIRouter()


# ──────────────────────────────────────────────────
# Real-World API Targets with Known Token Patterns
# ──────────────────────────────────────────────────

EXTERNAL_TARGETS = {
    "github": {
        "name": "GitHub API",
        "icon": "github",
        "desc": "Real REST API with rate limiting, OAuth tokens, and user data",
        "urls": [
            {"url": "https://api.github.com", "desc": "API Root", "token_source": "header:X-RateLimit-Limit"},
            {"url": "https://api.github.com/rate_limit", "desc": "Rate Limit Status", "token_source": "header:X-RateLimit-Remaining"},
            {"url": "https://api.github.com/users/octocat", "desc": "User: Octocat", "token_source": "header:X-RateLimit-Used"},
            {"url": "https://api.github.com/repos/facebook/react", "desc": "Repo: React", "token_source": "header:X-RateLimit-Limit"},
            {"url": "https://api.github.com/repos/tiangolo/fastapi", "desc": "Repo: FastAPI", "token_source": "header:X-RateLimit-Limit"},
            {"url": "https://api.github.com/users/torvalds", "desc": "User: Torvalds", "token_source": "header:X-RateLimit-Used"},
            {"url": "https://api.github.com/repos/microsoft/vscode", "desc": "Repo: VS Code", "token_source": "header:X-RateLimit-Limit"},
            {"url": "https://api.github.com/users/octocat/repos", "desc": "User Repos", "token_source": "header:X-RateLimit-Used"},
        ]
    },
    "google": {
        "name": "Google APIs",
        "icon": "google",
        "desc": "Google's public API discovery service and search",
        "urls": [
            {"url": "https://www.googleapis.com/discovery/v1/apis", "desc": "API Directory", "token_source": "body"},
            {"url": "https://www.googleapis.com/customsearch/v1?q=test&key=demo", "desc": "Custom Search (demo)", "token_source": "param:key"},
            {"url": "https://www.google.com", "desc": "Homepage", "token_source": "cookie"},
            {"url": "https://www.google.com/search?q=api+security", "desc": "Search: API Security", "token_source": "cookie"},
        ]
    },
    "jsonplaceholder": {
        "name": "JSONPlaceholder",
        "icon": "json",
        "desc": "Free REST API for testing — posts, users, comments, todos",
        "urls": [
            {"url": "https://jsonplaceholder.typicode.com/posts", "desc": "All Posts (100)", "token_source": "none"},
            {"url": "https://jsonplaceholder.typicode.com/posts/1", "desc": "Single Post", "token_source": "none"},
            {"url": "https://jsonplaceholder.typicode.com/users", "desc": "All Users (10)", "token_source": "none"},
            {"url": "https://jsonplaceholder.typicode.com/users/1", "desc": "Single User", "token_source": "none"},
            {"url": "https://jsonplaceholder.typicode.com/comments?postId=1", "desc": "Post Comments", "token_source": "none"},
            {"url": "https://jsonplaceholder.typicode.com/todos", "desc": "All Todos (200)", "token_source": "none"},
            {"url": "https://jsonplaceholder.typicode.com/albums", "desc": "All Albums", "token_source": "none"},
        ]
    },
    "httpbin": {
        "name": "HTTPBin",
        "icon": "http",
        "desc": "Echo service — shows headers, IP, tokens from real requests",
        "urls": [
            {"url": "https://httpbin.org/get", "desc": "GET Echo (full headers)", "token_source": "body:headers"},
            {"url": "https://httpbin.org/ip", "desc": "Your Real IP", "token_source": "body:origin"},
            {"url": "https://httpbin.org/headers", "desc": "Request Headers", "token_source": "body:headers"},
            {"url": "https://httpbin.org/user-agent", "desc": "User Agent", "token_source": "body:user-agent"},
            {"url": "https://httpbin.org/response-headers?X-Token=abc123", "desc": "Custom Token Header", "token_source": "header:X-Token"},
        ]
    },
    "restcountries": {
        "name": "REST Countries",
        "icon": "globe",
        "desc": "Real country data API — population, currencies, languages",
        "urls": [
            {"url": "https://restcountries.com/v3.1/name/india", "desc": "India", "token_source": "none"},
            {"url": "https://restcountries.com/v3.1/name/united%20states", "desc": "United States", "token_source": "none"},
            {"url": "https://restcountries.com/v3.1/name/japan", "desc": "Japan", "token_source": "none"},
            {"url": "https://restcountries.com/v3.1/alpha/GB", "desc": "UK (by code)", "token_source": "none"},
        ]
    },
    "coinapi": {
        "name": "Public Crypto API",
        "icon": "coin",
        "desc": "Real-time cryptocurrency data — requires no API key",
        "urls": [
            {"url": "https://api.coingecko.com/api/v3/ping", "desc": "API Status", "token_source": "none"},
            {"url": "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd", "desc": "Bitcoin Price", "token_source": "none"},
            {"url": "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd", "desc": "Ethereum Price", "token_source": "none"},
            {"url": "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&per_page=5", "desc": "Top 5 Coins", "token_source": "none"},
        ]
    }
}


class ProxyRequest(BaseModel):
    url: str
    method: str = "GET"
    token_label: Optional[str] = None


def extract_real_tokens(response, url: str) -> dict:
    """Extract real tokens, API keys, and rate-limit data from response."""
    tokens_found = {}

    # Rate-limit headers (GitHub, many APIs)
    rate_headers = {
        "X-RateLimit-Limit": "Rate Limit (max requests)",
        "X-RateLimit-Remaining": "Remaining Requests",
        "X-RateLimit-Used": "Requests Used",
        "X-RateLimit-Reset": "Reset Timestamp",
        "Retry-After": "Retry After (seconds)",
        "RateLimit-Limit": "Rate Limit",
        "RateLimit-Remaining": "Remaining",
    }
    for header, label in rate_headers.items():
        val = response.headers.get(header)
        if val:
            tokens_found[f"rate:{header}"] = {"label": label, "value": val, "type": "rate_limit"}

    # Auth-related headers
    auth_headers = ["WWW-Authenticate", "Authorization", "X-OAuth-Scopes", "X-Accepted-OAuth-Scopes"]
    for h in auth_headers:
        val = response.headers.get(h)
        if val:
            tokens_found[f"auth:{h}"] = {"label": h, "value": val[:100], "type": "auth_token"}

    # Session/tracking tokens from cookies
    cookies = response.headers.get_list("set-cookie") if hasattr(response.headers, 'get_list') else []
    for cookie in cookies:
        name_match = re.match(r"^([^=]+)=", cookie)
        if name_match:
            name = name_match.group(1).strip()
            tokens_found[f"cookie:{name}"] = {
                "label": f"Cookie: {name}",
                "value": cookie[:80] + "..." if len(cookie) > 80 else cookie,
                "type": "session_token"
            }

    # Server identification
    server = response.headers.get("server")
    if server:
        tokens_found["server"] = {"label": "Server", "value": server, "type": "server_info"}

    # Content type
    ct = response.headers.get("content-type")
    if ct:
        tokens_found["content-type"] = {"label": "Content-Type", "value": ct, "type": "metadata"}

    # ETag (cache token)
    etag = response.headers.get("etag")
    if etag:
        tokens_found["etag"] = {"label": "ETag (Cache Token)", "value": etag, "type": "cache_token"}

    # Request ID tokens
    for h in ["X-Request-Id", "X-Correlation-Id", "X-GitHub-Request-Id", "CF-Ray", "X-Cloud-Trace-Context"]:
        val = response.headers.get(h)
        if val:
            tokens_found[f"request_id:{h}"] = {"label": h, "value": val, "type": "request_id"}

    # API keys in URL
    key_match = re.search(r'[?&](key|api_key|apikey|token|access_token)=([^&]+)', url, re.IGNORECASE)
    if key_match:
        tokens_found["url_key"] = {"label": f"URL Param: {key_match.group(1)}", "value": key_match.group(2), "type": "api_key"}

    return tokens_found


@router.get("/targets")
def list_targets():
    """List all external targets."""
    return {"targets": EXTERNAL_TARGETS}


@router.post("/fetch")
async def proxy_fetch(req: ProxyRequest):
    """
    Fetch real data from an external URL and analyze it.
    Extracts real tokens, rate-limit data, and runs detection.
    """
    url = req.url.strip()
    if not url.startswith(("http://", "https://")):
        raise HTTPException(400, "URL must start with http:// or https://")

    # Derive a token label from the URL domain
    from urllib.parse import urlparse
    domain = urlparse(url).netloc.replace("www.", "").split(".")[0]
    token = req.token_label or f"{domain}-client"
    ip_address = "external-proxy"

    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            response = await client.get(
                url,
                headers={
                    "User-Agent": "WatchtowerSecurityBot/2.0 (API Abuse Detection Research)",
                    "Accept": "application/json, text/html, */*"
                }
            )
        elapsed_ms = round((time.time() - start) * 1000, 2)

        # Extract real tokens from response
        real_tokens = extract_real_tokens(response, url)

        # Parse response body
        try:
            body = response.json()
            if isinstance(body, list) and len(body) > 20:
                body = body[:20]  # Limit large arrays
        except Exception:
            text = response.text[:3000]
            body = {"html_preview": text[:800] + "..." if len(text) > 800 else text}

        result_data = {
            "url": url,
            "domain": urlparse(url).netloc,
            "status_code": response.status_code,
            "response_time_ms": elapsed_ms,
            "content_length": len(response.content),
            "real_tokens": real_tokens,
            "headers": {k: v for k, v in list(response.headers.items())[:15]},
            "body": body,
        }

    except httpx.TimeoutException:
        raise HTTPException(504, f"Timeout fetching {url}")
    except httpx.RequestError as e:
        raise HTTPException(502, f"Error: {str(e)}")

    # Log to database
    log_data = {
        "token": token,
        "ip_address": ip_address,
        "endpoint": url[:200],
        "method": "GET",
        "response_time": elapsed_ms,
        "status_code": response.status_code,
    }
    sync_save_log(log_data)

    # Run through detection pipeline
    rule_result = watchtower_engine.analyze_request(token, ip_address, url[:200])

    identifier = f"token:{token}"
    req_freq = watchtower_engine.redis.zcard(f"wt:rate:{identifier}") or 1
    unique_ips = watchtower_engine.redis.zcard(f"wt:ips:{identifier}") or 1
    unique_endpoints = watchtower_engine.redis.zcard(f"wt:endpoints:{identifier}") or 1

    ml_features = {
        "req_freq": req_freq,
        "unique_ips": unique_ips,
        "resp_time": elapsed_ms,
        "endpoint_div": unique_endpoints,
    }
    ml_result = ml_engine_svc.predict_anomaly(ml_features)

    # Aggregate detection
    final_result = None
    if rule_result["flagged"] and ml_result["flagged"]:
        sev = {"none": 0, "low": 1, "medium": 2, "high": 3}
        final_result = rule_result if sev[rule_result["severity"]] >= sev[ml_result["severity"]] else ml_result
    elif rule_result["flagged"]:
        final_result = rule_result
    elif ml_result["flagged"]:
        final_result = ml_result

    detection = {"flagged": False, "action": "ALLOWED"}

    if final_result:
        shieldcore_engine.execute_defense(token, final_result)
        severity = final_result.get("severity", "none")
        action_taken = "BLOCKED" if severity == "high" else "THROTTLED" if severity == "medium" else "LOGGED"
        event_type = "TOKEN_BLOCKED" if severity == "high" else "TOKEN_THROTTLED" if severity == "medium" else "THREAT_DETECTED"

        threat_data = {
            "token": token,
            "ip_address": ip_address,
            "rule": final_result.get("rule", "UNKNOWN"),
            "severity": severity,
            "reason": final_result.get("reason", ""),
            "action_taken": action_taken,
            "anomaly_score": ml_result.get("score") if ml_result.get("flagged") else None,
        }
        sync_save_threat_event(threat_data)
        event_bus.publish_event(event_type, {**threat_data, "endpoint": url[:200]})

        detection = {
            "flagged": True,
            "action": action_taken,
            "rule": final_result.get("rule"),
            "severity": severity,
            "reason": final_result.get("reason"),
        }

    return {
        "external_response": result_data,
        "detection": detection,
        "pipeline": {
            "watchtower": {"flagged": rule_result["flagged"], "rule": rule_result.get("rule"), "severity": rule_result.get("severity")},
            "ml_engine": {"flagged": ml_result["flagged"], "score": ml_result.get("score")},
            "request_frequency": req_freq,
            "unique_endpoints_scanned": unique_endpoints,
        }
    }


RECENT_SCANS = []
SCAN_STATS = {"scan_count": 0, "flagged": 0, "tokens_found": 0}

@router.post("/auto-scan")
async def auto_scan():
    """
    High-throughput continuous monitoring.
    Selects 15 random URLs and fetches them concurrently using asyncio.gather.
    Results are immediately published to Redis PubSub.
    """
    global SCAN_STATS
    from app.services.events import event_bus
    import random
    
    all_urls = []
    for key, site in EXTERNAL_TARGETS.items():
        for u in site["urls"]:
            all_urls.append(u["url"])
            
    # Scale up concurrency to 15 targets per cycle
    selected = random.sample(all_urls, min(15, len(all_urls)))

    async def fetch_and_publish(url):
        try:
            req = ProxyRequest(url=url)
            result = await proxy_fetch(req)
            result["ts"] = time.strftime("%I:%M:%S %p")
            
            # Sub-millisecond stream to WebSockets via Redis PubSub
            event_bus.publish("LIVE_SCAN_RESULT", result)
            
            return result
        except Exception:
            return None

    # Execute all requests concurrently
    results = await asyncio.gather(*[fetch_and_publish(url) for url in selected])
    
    valid_results = [r for r in results if r]
    flagged = sum(1 for r in valid_results if r.get("detection", {}).get("flagged"))
    tokens_found = sum(len(r.get("external_response", {}).get("real_tokens", {})) for r in valid_results)
    
    SCAN_STATS["scan_count"] += 1
    SCAN_STATS["flagged"] += flagged
    SCAN_STATS["tokens_found"] += tokens_found
    
    return {"scan_count": len(valid_results), "flagged": flagged, "tokens_found": tokens_found}

@router.get("/recent-scans")
def get_recent_scans():
    """Returns the most recent scans from the autonomous background loop."""
    return {
        "results": RECENT_SCANS,
        "stats": SCAN_STATS
    }


@router.get("/token-intelligence")
def token_intelligence():
    """
    Return per-token analytics: request frequency, unique endpoints,
    whether flagged/blocked, and risk score.
    """
    from app.database import SessionLocal
    from app.models.threat_event import ThreatEvent
    from app.models.api_log import APILog
    from sqlalchemy import func, desc

    db = SessionLocal()
    try:
        # Get all tokens that have been used
        token_rows = (
            db.query(APILog.token, func.count(APILog.id).label("req_count"))
            .group_by(APILog.token)
            .order_by(desc("req_count"))
            .limit(20)
            .all()
        )
        token_data = []
        for row in token_rows:
            token_name = row[0]
            req_count = row[1]

            # Count threats for this token
            threat_count = (
                db.query(func.count(ThreatEvent.id))
                .filter(ThreatEvent.token == token_name)
                .scalar()
            )
            # Most severe action
            latest_threat = (
                db.query(ThreatEvent)
                .filter(ThreatEvent.token == token_name)
                .order_by(desc(ThreatEvent.timestamp))
                .first()
            )
            # Unique endpoints
            endpoint_count = (
                db.query(func.count(func.distinct(APILog.endpoint)))
                .filter(APILog.token == token_name)
                .scalar()
            )
            # Risk score (higher = more suspicious)
            risk = min(100, int((threat_count / max(req_count, 1)) * 100 + min(threat_count * 10, 50)))

            status = "ALLOWED"
            if latest_threat:
                status = latest_threat.action_taken or "LOGGED"

            token_data.append({
                "token": token_name,
                "requests": req_count,
                "threats": threat_count,
                "endpoints": endpoint_count,
                "status": status,
                "risk_score": risk,
                "last_rule": latest_threat.rule if latest_threat else None,
                "last_severity": latest_threat.severity if latest_threat else None,
            })
        return {"tokens": token_data}
    finally:
        db.close()
