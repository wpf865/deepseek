from fastapi import APIRouter, Depends

from ..config import settings
from ..deps import get_current_user
from ..models import User
from ..schemas import ModelOut

router = APIRouter()

MODEL_LABELS = {
    "glm-4.6": "GLM-4.6 (深度推理 Pro)",
    "glm-4-plus": "GLM-4-Plus (v4 Pro)",
    "glm-4-flash": "GLM-4-Flash (极速版)",
    "glm-4-air": "GLM-4-Air (轻量版)",
}


def build_models() -> list[ModelOut]:
    return [
        ModelOut(
            id=m,
            name=MODEL_LABELS.get(m, m),
            description="智谱 OpenAI 兼容模型" if m != settings.REASONER_MODEL else "支持深度思考推理",
        )
        for m in settings.LLM_MODELS
    ]


@router.get("/models", response_model=list[ModelOut])
def list_models():
    return build_models()


@router.get("/balance")
def get_balance(current: User = Depends(get_current_user)):
    return {
        "available": bool(current.api_key or settings.LLM_API_KEY),
        "total": "已接入智谱GLM",
        "currency": "",
    }