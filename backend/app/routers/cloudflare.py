import httpx
from fastapi import APIRouter, Request, HTTPException, Response

router = APIRouter()

@router.api_route("/{path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"])
async def cloudflare_reverse_proxy(request: Request, path: str):
    """
    Acts as an inline Cloudflare-style reverse proxy.
    Traffic sent to /edge/{path} will be evaluated by ShieldCore middleware.
    If it passes, it is forwarded transparently to the target URL specified in the X-Forwarded-Target header.
    """
    target_url = request.headers.get("X-Forwarded-Target")
    if not target_url:
        raise HTTPException(
            status_code=400, 
            detail="Missing X-Forwarded-Target header. The WAF needs to know where to securely forward the traffic."
        )

    # Construct the destination URL
    target_url = target_url.rstrip("/")
    destination = f"{target_url}/{path}" if path else target_url

    # Extract headers (removing Host to prevent TLS mismatch on upstream)
    headers = dict(request.headers)
    headers.pop("host", None)
    headers.pop("x-forwarded-target", None)
    
    # We forward the client's real IP if possible
    client_ip = request.client.host if request.client else ""
    if client_ip:
        headers["X-Forwarded-For"] = client_ip

    body = await request.body() if request.method in ["POST", "PUT", "PATCH"] else None

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            req = client.build_request(
                method=request.method,
                url=destination,
                headers=headers,
                params=request.query_params,
                content=body
            )
            response = await client.send(req)
            
            # Filter out hop-by-hop headers from the response to prevent protocol errors
            excluded_headers = ["content-encoding", "content-length", "transfer-encoding", "connection"]
            resp_headers = {k: v for k, v in response.headers.items() if k.lower() not in excluded_headers}
            
            return Response(
                content=response.content,
                status_code=response.status_code,
                headers=resp_headers
            )
    except httpx.ConnectTimeout:
        raise HTTPException(status_code=504, detail="Upstream timeout. The WAF could not establish a connection.")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Bad Gateway: Unable to route through WAF to upstream server: {str(e)}")
