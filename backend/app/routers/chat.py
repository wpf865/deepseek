import json
from datetime import datetime

import httpx
from duckduckgo_search import DDGS
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..deps import get_current_user
from ..models import Conversation, Message, User
from ..schemas import ChatIn

router = APIRouter()


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def web_search(query: str) -> list[dict]:
    results = []
    try:
        with DDGS() as ddgs:
            for r in ddgs.text(query, max_results=5):
                results.append(
                    {
                        "title": r.get("title", ""),
                        "url": r.get("href", ""),
                        "body": r.get("body", ""),
                    }
                )
    except Exception:
        pass
    return results


def build_system_prompt(search_results: list[dict]) -> str:
    lines = ["你是一个乐于助人的AI助手。"]
    if search_results:
        lines.append("以下是联网检索到的最新资料，请基于资料回答并标注引用来源编号：")
        for i, item in enumerate(search_results, 1):
            lines.append(f"[{i}] {item['title']} - {item['body']} ({item['url']})")
    return "\n".join(lines)


@router.post("/stream")
def stream_chat(
    payload: ChatIn,
    current: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = (
        db.query(Conversation)
        .filter(
            Conversation.id == payload.conversation_id,
            Conversation.user_id == current.id,
        )
        .first()
    )
    if not conversation:
        raise HTTPException(status_code=404, detail="会话不存在")

    model = settings.REASONER_MODEL if payload.deep_thinking else payload.model

    search_results = []
    if payload.web_search:
        search_results = web_search(payload.message)

    history = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    messages = [{"role": "system", "content": build_system_prompt(search_results)}]
    for m in history:
        messages.append({"role": m.role, "content": m.content})
    messages.append({"role": "user", "content": payload.message})

    user_msg = Message(
        conversation_id=conversation.id,
        role="user",
        content=payload.message,
        model=model,
    )
    db.add(user_msg)
    if not history:
        conversation.title = payload.message[:20]
    db.commit()

    api_key = current.api_key or settings.LLM_API_KEY
    url = f"{settings.LLM_BASE_URL}/chat/completions"
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    body = {"model": model, "messages": messages, "stream": True}
    search_json = json.dumps(search_results, ensure_ascii=False) if search_results else None
    conversation_id = conversation.id

    async def event_stream():
        from ..database import SessionLocal

        full_content = ""
        full_reasoning = ""
        try:
            if search_results:
                yield sse("search", {"results": search_results})
            async with httpx.AsyncClient(timeout=httpx.Timeout(180.0, connect=15.0)) as client:
                async with client.stream("POST", url, headers=headers, json=body) as resp:
                    if resp.status_code != 200:
                        err_text = await resp.aread()
                        yield sse(
                            "error",
                            {"detail": f"上游模型接口错误({resp.status_code}): {err_text.decode(errors='ignore')[:300]}"},
                        )
                        return
                    async for line in resp.aiter_lines():
                        if not line or not line.startswith("data:"):
                            continue
                        data = line[5:].strip()
                        if data == "[DONE]":
                            break
                        try:
                            chunk = json.loads(data)
                        except json.JSONDecodeError:
                            continue
                        delta = chunk.get("choices", [{}])[0].get("delta", {})
                        reasoning = delta.get("reasoning_content") or delta.get("reasoning")
                        token = delta.get("content")
                        if reasoning:
                            full_reasoning += reasoning
                            yield sse("reasoning", {"content": reasoning})
                        if token:
                            full_content += token
                            yield sse("token", {"content": token})
            yield sse("done", {"content": full_content})
        except httpx.ConnectError:
            yield sse("error", {"detail": "无法连接AI模型服务，请检查网络"})
            return
        except Exception as exc:
            yield sse("error", {"detail": f"流式输出异常: {exc}"})
            return

        writable = SessionLocal()
        try:
            assistant_msg = Message(
                conversation_id=conversation_id,
                role="assistant",
                content=full_content,
                reasoning_content=full_reasoning or None,
                search_context=search_json,
                model=model,
            )
            writable.add(assistant_msg)
            conv = writable.query(Conversation).get(conversation_id)
            if conv:
                conv.updated_at = datetime.utcnow()
            writable.commit()
        finally:
            writable.close()

    return StreamingResponse(event_stream(), media_type="text/event-stream")