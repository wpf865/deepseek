from datetime import datetime
from typing import Optional, List

from pydantic import BaseModel


class RegisterIn(BaseModel):
    username: str
    password: str


class LoginIn(BaseModel):
    username: str
    password: str


class TokenOut(BaseModel):
    token: str
    username: str


class UserOut(BaseModel):
    id: int
    username: str
    has_api_key: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ApiKeyIn(BaseModel):
    api_key: str


class ConversationCreate(BaseModel):
    title: Optional[str] = None


class ConversationOut(BaseModel):
    id: int
    title: str
    updated_at: datetime

    class Config:
        from_attributes = True


class MessageOut(BaseModel):
    id: int
    role: str
    content: str
    reasoning_content: Optional[str] = None
    search_context: Optional[str] = None
    model: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ChatIn(BaseModel):
    conversation_id: int
    message: str
    model: str = "deepseek-chat"
    deep_thinking: bool = False
    web_search: bool = False


class ModelOut(BaseModel):
    id: str
    name: str
    description: str