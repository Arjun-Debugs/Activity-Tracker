from datetime import date
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, insert, delete
from sqlalchemy.orm import selectinload

from app.db.database import get_db
from app.core.deps import get_current_user
from app.models.models import (
    Activity, ActionItem, User, UserRole, activity_participants,
    action_item_assignees, Notification, NotificationType
)
from app.schemas.schemas import ActivityCreate, ActivityUpdate, ActivityRead, ActionItemRead, ActionItemCreate

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.get("", response_model=list[ActivityRead])
async def list_activities(
    scope: str = Query("mine", pattern="^(mine|team|all)$"),
    type: Optional[str] = None,
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    client_id: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Activity).options(selectinload(Activity.participants))

    if scope == "mine":
        q = q.where(
            Activity.created_by == current_user.id
        )
    elif scope == "team":
        if current_user.role not in [UserRole.manager, UserRole.admin]:
            raise HTTPException(status_code=403, detail="Forbidden")
        if current_user.role == UserRole.manager:
            result = await db.execute(
                select(User.id).where(User.team_id == current_user.team_id)
            )
            team_ids = [r[0] for r in result.all()]
            q = q.where(Activity.created_by.in_(team_ids))
    elif scope == "all":
        if current_user.role != UserRole.admin:
            raise HTTPException(status_code=403, detail="Forbidden")

    if type:
        q = q.where(Activity.type == type)
    if date_from:
        q = q.where(Activity.activity_date >= date_from)
    if date_to:
        q = q.where(Activity.activity_date <= date_to)
    if client_id:
        q = q.where(Activity.client_id == str(client_id))

    q = q.order_by(Activity.activity_date.desc()).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=ActivityRead, status_code=status.HTTP_201_CREATED)
async def create_activity(
    payload: ActivityCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    activity = Activity(
        type=payload.type,
        title=payload.title,
        description=payload.description,
        activity_date=payload.activity_date,
        created_by=str(current_user.id),
        client_id=str(payload.client_id) if payload.client_id else None,
    )
    db.add(activity)
    await db.flush()

    # Add participants
    participant_ids = list(set(str(pid) for pid in payload.participant_ids))
    if participant_ids:
        rows = [{"activity_id": str(activity.id), "user_id": pid} for pid in participant_ids]
        await db.execute(insert(activity_participants), rows)

    # Create inline action items and notify assignees
    for ai_data in payload.action_items:
        primary_assignee = str(ai_data.assignee_ids[0]) if ai_data.assignee_ids else (str(ai_data.assigned_to) if ai_data.assigned_to else str(current_user.id))
        ai = ActionItem(
            activity_id=str(activity.id),
            title=ai_data.title,
            description=ai_data.description,
            assigned_to=primary_assignee,
            assigned_by=str(current_user.id),
            due_date=ai_data.due_date,
            due_time=ai_data.due_time,
            priority=ai_data.priority,
        )
        db.add(ai)
        await db.flush()

        # Add to action_item_assignees
        target_ids = [str(uid) for uid in ai_data.assignee_ids] if ai_data.assignee_ids else [primary_assignee]
        target_ids = list(set(target_ids))
        ai_rows = [{"action_item_id": str(ai.id), "user_id": uid} for uid in target_ids]
        await db.execute(insert(action_item_assignees), ai_rows)

        for uid in target_ids:
            notif = Notification(
                user_id=uid,
                message=f"You have been assigned a task: {ai_data.title}",
                type=NotificationType.assigned,
                related_action_item_id=ai.id,
            )
            db.add(notif)

    await db.commit()
    result = await db.execute(
        select(Activity).where(Activity.id == activity.id).options(selectinload(Activity.participants))
    )
    return result.scalars().first()


@router.get("/{activity_id}", response_model=ActivityRead)
async def get_activity(
    activity_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Activity).where(Activity.id == activity_id).options(selectinload(Activity.participants))
    )
    activity = result.scalars().first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")
    return activity


@router.put("/{activity_id}", response_model=ActivityRead)
async def update_activity(
    activity_id: str,
    payload: ActivityUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Activity).where(Activity.id == activity_id).options(selectinload(Activity.participants))
    )
    activity = result.scalars().first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")
    
    is_participant = any(str(p.id) == str(current_user.id) for p in activity.participants)
    if str(activity.created_by) != str(current_user.id) and not is_participant and current_user.role == UserRole.employee:
        raise HTTPException(status_code=403, detail="Forbidden")

    update_data = payload.model_dump(exclude_none=True)
    participant_ids = update_data.pop("participant_ids", None)

    for field, value in update_data.items():
        setattr(activity, field, value)

    # Update participants if provided
    if participant_ids is not None:
        await db.execute(
            delete(activity_participants).where(activity_participants.c.activity_id == str(activity_id))
        )
        if participant_ids:
            unique_ids = list(set(str(pid) for pid in participant_ids))
            rows = [{"activity_id": str(activity.id), "user_id": pid} for pid in unique_ids]
            await db.execute(insert(activity_participants), rows)

    await db.commit()
    result2 = await db.execute(
        select(Activity).where(Activity.id == activity_id).options(selectinload(Activity.participants))
    )
    return result2.scalars().first()


@router.get("/{activity_id}/action-items", response_model=list[ActionItemRead])
async def get_activity_action_items(
    activity_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ActionItem)
        .where(ActionItem.activity_id == activity_id)
        .options(
            selectinload(ActionItem.assignee),
            selectinload(ActionItem.assignees),
            selectinload(ActionItem.assigner)
        )
    )
    return result.scalars().all()


@router.post("/{activity_id}/action-items", response_model=ActionItemRead, status_code=status.HTTP_201_CREATED)
async def create_action_item(
    activity_id: str,
    payload: ActionItemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Activity).where(Activity.id == activity_id).options(selectinload(Activity.participants))
    )
    activity = result.scalars().first()
    if not activity:
        raise HTTPException(status_code=404, detail="Activity not found")

    # Section 3: Any participant on an activity (or creator or manager/admin) can add action items
    is_creator = str(activity.created_by) == str(current_user.id)
    is_participant = any(str(p.id) == str(current_user.id) for p in activity.participants)
    if not (is_creator or is_participant or current_user.role in [UserRole.admin, UserRole.manager]):
        raise HTTPException(status_code=403, detail="You must be a participant on this activity to add action items")

    primary_assignee = str(payload.assignee_ids[0]) if payload.assignee_ids else (str(payload.assigned_to) if payload.assigned_to else str(current_user.id))

    ai = ActionItem(
        activity_id=str(activity_id),
        title=payload.title,
        description=payload.description,
        assigned_to=primary_assignee,
        assigned_by=str(current_user.id),
        due_date=payload.due_date,
        due_time=payload.due_time,
        priority=payload.priority,
    )
    db.add(ai)
    await db.flush()

    target_ids = [str(uid) for uid in payload.assignee_ids] if payload.assignee_ids else [primary_assignee]
    target_ids = list(set(target_ids))
    ai_rows = [{"action_item_id": str(ai.id), "user_id": uid} for uid in target_ids]
    await db.execute(insert(action_item_assignees), ai_rows)

    for uid in target_ids:
        notif = Notification(
            user_id=uid,
            message=f"You have been assigned a task: {payload.title}",
            type=NotificationType.assigned,
            related_action_item_id=ai.id,
        )
        db.add(notif)

    await db.commit()
    result2 = await db.execute(
        select(ActionItem).where(ActionItem.id == ai.id)
        .options(
            selectinload(ActionItem.assignee),
            selectinload(ActionItem.assignees),
            selectinload(ActionItem.assigner)
        )
    )
    return result2.scalars().first()
