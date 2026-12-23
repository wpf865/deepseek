import httpx
from fastapi import APIRouter, Depends, HTTPException

from ..config import settings
from ..deps import get_current_user
from ..models import User
from ..schemas import ModelOut

router = APIRouter()

MODELS = [
    ModelOut(
        id="deepseek-chat",
        name="DeepSeek-V3.2",
        description="通用对话模型，速度快",
    ),
    ModelOut(
        id="deepseek-reasoner",
        name="DeepSeek-R1",
        description="深度推理模型（开启深度思考时自动使用）",
    ),
]


@router.get("/models", response_model=list[ModelOut])
def list_models():
    return MODELS


@router.get("/balance")
def get_balance(current: User = Depends(get_current_user)):
    if not current.api_key:
        raise HTTPException(status_code=400, detail="尚未设置 API Key")
    try:
        resp = httpx.get(
            f"{settings.DEEPSEEK_BASE_URL}/user/balance",
            headers={"Authorization": f"Bearer {current.api_key}"},
            timeout=10.0,
        )
        data = resp.json()
        infos = data.get("balance_infos", {})
        return {
            "available": data.get("is_available", False),
            "total": infos.get("total_balance", "0"),
            "currency": infos.get("currency", "CNY"),
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"查询余额失败: {exc}")