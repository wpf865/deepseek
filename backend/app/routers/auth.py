from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import User
from ..schemas import RegisterIn, LoginIn, TokenOut, UserOut, ApiKeyIn
from ..security import hash_password, verify_password, create_token

router = APIRouter()


@router.post("/register", response_model=TokenOut)
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    if len(payload.username) < 3 or len(payload.password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="用户名至少3位，密码至少6位",
        )
    exists = db.query(User).filter(User.username == payload.username).first()
    if exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="用户名已被注册"
        )
    user = User(
        username=payload.username,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_token(user.id, user.username)
    return TokenOut(token=token, username=user.username)


@router.post("/login", response_model=TokenOut)
def login(payload: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="用户名或密码错误"
        )
    token = create_token(user.id, user.username)
    return TokenOut(token=token, username=user.username)


@router.get("/me", response_model=UserOut)
def me(current: User = Depends(get_current_user)):
    return UserOut(
        id=current.id,
        username=current.username,
        has_api_key=bool(current.api_key),
        created_at=current.created_at,
    )


@router.put("/api-key", response_model=UserOut)
def update_api_key(
    payload: ApiKeyIn,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current.api_key = payload.api_key.strip() or None
    db.add(current)
    db.commit()
    db.refresh(current)
    return UserOut(
        id=current.id,
        username=current.username,
        has_api_key=bool(current.api_key),
        created_at=current.created_at,
    )