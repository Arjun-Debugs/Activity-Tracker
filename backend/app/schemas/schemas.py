from datetime import datetime, date
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, EmailStr, field_validator
from app.models.models import UserRole, ActivityType, Priority, TaskStatus, NotificationType


# ─── Auth ────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ─── User ────────────────────────────────────────────────────────────────────

class UserBase(BaseModel):
    name: str
    email: EmailStr
    role: UserRole = UserRole.employee
    team_id: Optional[UUID] = None
    manager_id: Optional[UUID] = None


class UserCreate(UserBase):
    password: str

    @field_validator("password")
    @classmethod
    def validate_password(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain an uppercase letter")
        if not any(c.islower() for c in v):
            raise ValueError("Password must contain a lowercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain a digit")
        return v


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    role: Optional[UserRole] = None
    team_id: Optional[UUID] = None
    manager_id: Optional[UUID] = None
    password: Optional[str] = None


class UserRead(BaseModel):
    id: UUID
    name: str
    email: str
    role: UserRole
    team_id: Optional[UUID] = None
    manager_id: Optional[UUID] = None
    is_active: bool
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class UserReadBrief(BaseModel):
    id: UUID
    name: str
    email: str
    role: UserRole

    model_config = {"from_attributes": True}


# ─── Team ────────────────────────────────────────────────────────────────────

class TeamBase(BaseModel):
    name: str


class TeamCreate(TeamBase):
    pass


class TeamUpdate(BaseModel):
    name: Optional[str] = None


class TeamRead(BaseModel):
    id: UUID
    name: str

    model_config = {"from_attributes": True}


# ─── Client ──────────────────────────────────────────────────────────────────

class ClientBase(BaseModel):
    name: str
    industry: Optional[str] = None
    is_internal: bool = False
    primary_contact_name: Optional[str] = None
    primary_contact_email: Optional[EmailStr] = None


class ClientCreate(ClientBase):
    pass


class ClientUpdate(BaseModel):
    name: Optional[str] = None
    industry: Optional[str] = None
    is_internal: Optional[bool] = None
    primary_contact_name: Optional[str] = None
    primary_contact_email: Optional[EmailStr] = None


class ClientRead(ClientBase):
    id: UUID
    created_by: UUID
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


# ─── Activity ────────────────────────────────────────────────────────────────

class ActionItemInline(BaseModel):
    title: str
    description: Optional[str] = None
    assigned_to: Optional[UUID] = None
    assignee_ids: List[UUID] = []
    due_date: Optional[date] = None
    due_time: Optional[str] = None
    priority: Priority = Priority.medium


class ActivityCreate(BaseModel):
    type: ActivityType
    title: str
    description: Optional[str] = None
    activity_date: date
    client_id: Optional[UUID] = None
    participant_ids: List[UUID] = []
    action_items: List[ActionItemInline] = []


class ActivityUpdate(BaseModel):
    type: Optional[ActivityType] = None
    title: Optional[str] = None
    description: Optional[str] = None
    activity_date: Optional[date] = None
    client_id: Optional[UUID] = None
    participant_ids: Optional[List[UUID]] = None


class ActivityRead(BaseModel):
    id: UUID
    type: ActivityType
    title: str
    description: Optional[str] = None
    activity_date: date
    created_by: UUID
    client_id: Optional[UUID] = None
    created_at: Optional[datetime] = None
    participants: List[UserReadBrief] = []

    model_config = {"from_attributes": True}


# ─── Action Item ─────────────────────────────────────────────────────────────

class ActionItemCreate(BaseModel):
    title: str
    description: Optional[str] = None
    assigned_to: Optional[UUID] = None
    assignee_ids: List[UUID] = []
    due_date: Optional[date] = None
    due_time: Optional[str] = None
    priority: Priority = Priority.medium
    blocked_reason: Optional[str] = None


class ActionItemUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    assigned_to: Optional[UUID] = None
    assignee_ids: Optional[List[UUID]] = None
    due_date: Optional[date] = None
    due_time: Optional[str] = None
    priority: Optional[Priority] = None
    blocked_reason: Optional[str] = None


class ActionItemStatusUpdate(BaseModel):
    status: TaskStatus
    blocked_reason: Optional[str] = None


class ActionItemReassign(BaseModel):
    assigned_to: Optional[UUID] = None
    assignee_ids: List[UUID] = []


class ActionItemRead(BaseModel):
    id: UUID
    activity_id: UUID
    title: str
    description: Optional[str] = None
    assigned_to: Optional[UUID] = None
    assigned_by: UUID
    due_date: Optional[date] = None
    due_time: Optional[str] = None
    priority: Priority
    status: TaskStatus
    blocked_reason: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    assignee: Optional[UserReadBrief] = None
    assignees: List[UserReadBrief] = []
    assigner: Optional[UserReadBrief] = None


    model_config = {"from_attributes": True}


# ─── Comment ─────────────────────────────────────────────────────────────────

class CommentCreate(BaseModel):
    comment: str


class CommentRead(BaseModel):
    id: UUID
    action_item_id: UUID
    user_id: UUID
    comment: str
    created_at: Optional[datetime] = None
    user: Optional[UserReadBrief] = None

    model_config = {"from_attributes": True}


# ─── Notification ────────────────────────────────────────────────────────────

class NotificationRead(BaseModel):
    id: UUID
    user_id: UUID
    message: str
    type: NotificationType
    is_read: bool
    related_action_item_id: Optional[UUID] = None
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}

