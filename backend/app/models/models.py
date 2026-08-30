import uuid
import enum
from datetime import datetime
from sqlalchemy import (
    Column, String, Boolean, ForeignKey, DateTime, Enum as SAEnum,
    Text, Date, Table, UniqueConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base


def new_uuid() -> str:
    """Generate a new UUID as a plain string."""
    return str(uuid.uuid4())


class UserRole(str, enum.Enum):
    employee = "employee"
    manager = "manager"
    admin = "admin"


class ActivityType(str, enum.Enum):
    call = "call"
    meeting = "meeting"
    discussion = "discussion"


class Priority(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"


class TaskStatus(str, enum.Enum):
    todo = "todo"
    in_progress = "in_progress"
    blocked = "blocked"
    done = "done"


class NotificationType(str, enum.Enum):
    assigned = "assigned"
    due_soon = "due_soon"
    overdue = "overdue"
    status_change = "status_change"


# Association tables
activity_participants = Table(
    "activity_participants",
    Base.metadata,
    Column("activity_id", String(36), ForeignKey("activities.id", ondelete="CASCADE"), primary_key=True),
    Column("user_id", String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
)

action_item_assignees = Table(
    "action_item_assignees",
    Base.metadata,
    Column("action_item_id", String(36), ForeignKey("action_items.id", ondelete="CASCADE"), primary_key=True),
    Column("user_id", String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
)


class Team(Base):
    __tablename__ = "teams"
    id = Column(String(36), primary_key=True, default=new_uuid)
    name = Column(String(100), unique=True, nullable=False)
    members = relationship("User", back_populates="team", foreign_keys="User.team_id")


class User(Base):
    __tablename__ = "users"
    id = Column(String(36), primary_key=True, default=new_uuid)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(SAEnum(UserRole), nullable=False, default=UserRole.employee)
    team_id = Column(String(36), ForeignKey("teams.id"), nullable=True)
    manager_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    team = relationship("Team", back_populates="members", foreign_keys=[team_id])
    manager = relationship("User", remote_side="User.id", foreign_keys=[manager_id])
    created_activities = relationship("Activity", back_populates="creator", foreign_keys="Activity.created_by")
    participated_activities = relationship("Activity", secondary=activity_participants, back_populates="participants")
    assigned_tasks = relationship("ActionItem", back_populates="assignee", foreign_keys="ActionItem.assigned_to")
    created_tasks = relationship("ActionItem", back_populates="assigner", foreign_keys="ActionItem.assigned_by")
    notifications = relationship("Notification", back_populates="user")
    comments = relationship("TaskComment", back_populates="user")
    created_clients = relationship("Client", back_populates="creator")


class Client(Base):
    __tablename__ = "clients"
    id = Column(String(36), primary_key=True, default=new_uuid)
    name = Column(String(200), nullable=False)
    industry = Column(String(100), nullable=True)
    is_internal = Column(Boolean, default=False, nullable=False)
    primary_contact_name = Column(String(100), nullable=True)
    primary_contact_email = Column(String(255), nullable=True)
    created_by = Column(String(36), ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    creator = relationship("User", back_populates="created_clients")
    activities = relationship("Activity", back_populates="client")


class Activity(Base):
    __tablename__ = "activities"
    id = Column(String(36), primary_key=True, default=new_uuid)
    type = Column(SAEnum(ActivityType), nullable=False)
    title = Column(String(300), nullable=False)
    description = Column(Text, nullable=True)
    activity_date = Column(Date, nullable=False)
    created_by = Column(String(36), ForeignKey("users.id"), nullable=False)
    client_id = Column(String(36), ForeignKey("clients.id"), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    creator = relationship("User", back_populates="created_activities", foreign_keys=[created_by])
    client = relationship("Client", back_populates="activities")
    participants = relationship("User", secondary=activity_participants, back_populates="participated_activities")
    action_items = relationship("ActionItem", back_populates="activity", cascade="all, delete-orphan")


class ActionItem(Base):
    __tablename__ = "action_items"
    id = Column(String(36), primary_key=True, default=new_uuid)
    activity_id = Column(String(36), ForeignKey("activities.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(300), nullable=False)
    description = Column(Text, nullable=True)
    assigned_to = Column(String(36), ForeignKey("users.id"), nullable=True, index=True)
    assigned_by = Column(String(36), ForeignKey("users.id"), nullable=False)
    due_date = Column(Date, nullable=True)
    due_time = Column(String(10), nullable=True)
    priority = Column(SAEnum(Priority), nullable=False, default=Priority.medium)
    status = Column(SAEnum(TaskStatus), nullable=False, default=TaskStatus.todo, index=True)
    blocked_reason = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    activity = relationship("Activity", back_populates="action_items")
    assignee = relationship("User", back_populates="assigned_tasks", foreign_keys=[assigned_to])
    assignees = relationship("User", secondary=action_item_assignees, backref="assigned_action_items")
    assigner = relationship("User", back_populates="created_tasks", foreign_keys=[assigned_by])
    comments = relationship("TaskComment", back_populates="action_item", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="related_action_item")


class TaskComment(Base):
    __tablename__ = "task_comments"
    id = Column(String(36), primary_key=True, default=new_uuid)
    action_item_id = Column(String(36), ForeignKey("action_items.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    comment = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    action_item = relationship("ActionItem", back_populates="comments")
    user = relationship("User", back_populates="comments")


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    message = Column(Text, nullable=False)
    type = Column(SAEnum(NotificationType), nullable=False)
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    related_action_item_id = Column(String(36), ForeignKey("action_items.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="notifications")
    related_action_item = relationship("ActionItem", back_populates="notifications")


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id = Column(String(36), primary_key=True, default=new_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    token_hash = Column(String(512), nullable=False, unique=True, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
