from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.utils.security import extract_token, verify_token, create_access_token

router = APIRouter()


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/login")
def login(request: LoginRequest):
    """Authenticate and receive a JWT token."""
    if request.username == "admin" and request.password == "admin":
        token = create_access_token(data={"sub": request.username})
        return {"access_token": token, "token_type": "bearer"}
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Incorrect username or password",
        headers={"WWW-Authenticate": "Bearer"},
    )


@router.get("/protected")
def protected_route(token: str = Depends(extract_token)):
    """Protected route requiring valid JWT."""
    if not token:
        raise HTTPException(status_code=401, detail="Token missing")
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return {"message": "Authenticated", "user": payload.get("sub")}
