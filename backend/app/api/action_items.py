from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, insert, delete
from sqlalchemy.orm import selectinload

from app.db.database import get_db
from app.core.deps import get_current_user
from app.models.models import ActionItem, User, UserRole, Notification, NotificationType, TaskStatus, action_item_assignees
from app.schemas.schemas import (
    ActionItemCreate, ActionItemUpdate, ActionItemRead,
    ActionItemStatusUpdate, ActionItemReassign,
    CommentCreate, CommentRead
)
from app.models.models import TaskComment

router = APIRouter(prefix="/api/action-items", tags=["action-items"])


async def get_action_item_or_404(action_item_id: str, db: AsyncSession) -> ActionItem:
    result = await db.execute(
        select(ActionItem).where(ActionItem.id == str(action_item_id))
        .options(
            selectinload(ActionItem.assignee),
            selectinload(ActionItem.assignees),
            selectinload(ActionItem.assigner)
        )
    )

    ai = result.scalars().first()
    if not ai:
        raise HTTPException(status_code=404, detail="Action item not found")
    return ai


@router.get("", response_model=list[ActionItemRead])
async def list_action_items(
    assigned_to_me: bool = False,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    overdue: bool = False,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(ActionItem).options(
        selectinload(ActionItem.assignee),
        selectinload(ActionItem.assignees),
        selectinload(ActionItem.assigner)
    )

    if current_user.role == UserRole.employee or assigned_to_me:
        q = q.where(
            or_(
                ActionItem.assigned_to == str(current_user.id),
                ActionItem.assignees.any(User.id == str(current_user.id))
            )
        )
    elif current_user.role == UserRole.manager:
        # Can see team's tasks
        result = await db.execute(select(User.id).where(User.team_id == str(current_user.team_id)))
        team_ids = [str(r[0]) for r in result.all()]
        q = q.where(
            or_(
                ActionItem.assigned_to.in_(team_ids),
                ActionItem.assignees.any(User.id.in_(team_ids))
            )
        )

    if status:
        q = q.where(ActionItem.status == status)
    if priority:
        q = q.where(ActionItem.priority == priority)
    if overdue:
        q = q.where(and_(ActionItem.due_date < date.today(), ActionItem.status != TaskStatus.done))

    q = q.order_by(ActionItem.due_date.asc().nulls_last()).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(q)
    return result.scalars().all()


@router.get("/{action_item_id}", response_model=ActionItemRead)
async def get_action_item(
    action_item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await get_action_item_or_404(action_item_id, db)


@router.put("/{action_item_id}", response_model=ActionItemRead)
async def update_action_item(
    action_item_id: str,
    payload: ActionItemUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ai = await get_action_item_or_404(action_item_id, db)
    if current_user.role == UserRole.employee and str(ai.assigned_by) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Forbidden")

    update_data = payload.model_dump(exclude_none=True)
    assignee_ids = update_data.pop("assignee_ids", None)

    for field, value in update_data.items():
        setattr(ai, field, value)

    if assignee_ids is not None:
        # Update many-to-many assignees
        await db.execute(
            delete(action_item_assignees).where(action_item_assignees.c.action_item_id == str(action_item_id))
        )
        if assignee_ids:
            unique_ids = list(set(str(uid) for uid in assignee_ids))
            rows = [{"action_item_id": str(ai.id), "user_id": uid} for uid in unique_ids]
            await db.execute(insert(action_item_assignees), rows)
            # update primary assigned_to
            ai.assigned_to = unique_ids[0]

    await db.commit()
    # Re-query with relationships to avoid MissingGreenlet in async context
    result = await db.execute(
        select(ActionItem).where(ActionItem.id == str(action_item_id))
        .options(
            selectinload(ActionItem.assignee),
            selectinload(ActionItem.assignees),
            selectinload(ActionItem.assigner)
        )
    )
    return result.scalars().first()


@router.patch("/{action_item_id}/status", response_model=ActionItemRead)
async def update_status(
    action_item_id: str,
    payload: ActionItemStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ai = await get_action_item_or_404(action_item_id, db)
    
    is_assignee = str(ai.assigned_to) == str(current_user.id) or any(str(u.id) == str(current_user.id) for u in ai.assignees)
    if not is_assignee and current_user.role == UserRole.employee:
        raise HTTPException(status_code=403, detail="Can only update status of your own tasks")
    
    old_status = ai.status
    ai.status = payload.status
    if payload.blocked_reason is not None:
        ai.blocked_reason = payload.blocked_reason
    elif payload.status != TaskStatus.blocked:
        ai.blocked_reason = None

    # Notify assigner
    if str(ai.assigned_by) != str(current_user.id):
        notif_msg = f"Task '{ai.title}' status changed from {old_status} to {payload.status}"
        if payload.status == TaskStatus.blocked and payload.blocked_reason:
            notif_msg += f" (Reason: {payload.blocked_reason})"
        notif = Notification(
            user_id=str(ai.assigned_by),
            message=notif_msg,
            type=NotificationType.status_change,
            related_action_item_id=str(ai.id),
        )
        db.add(notif)


    await db.commit()
    # Re-query with relationships to avoid MissingGreenlet in async context
    result = await db.execute(
        select(ActionItem).where(ActionItem.id == str(action_item_id))
        .options(
            selectinload(ActionItem.assignee),
            selectinload(ActionItem.assignees),
            selectinload(ActionItem.assigner)
        )
    )
    return result.scalars().first()


@router.patch("/{action_item_id}/reassign", response_model=ActionItemRead)
async def reassign_action_item(
    action_item_id: str,
    payload: ActionItemReassign,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ai = await get_action_item_or_404(action_item_id, db)

    # Permission check
    if current_user.role == UserRole.employee:
        if str(ai.assigned_by) != str(current_user.id):
            raise HTTPException(status_code=403, detail="Only the task creator can reassign")

    # Collect target assignee IDs
    target_ids = []
    if payload.assignee_ids:
        target_ids = [str(uid) for uid in payload.assignee_ids]
    elif payload.assigned_to:
        target_ids = [str(payload.assigned_to)]

    if current_user.role == UserRole.manager and target_ids:
        # Can reassign within team
        result = await db.execute(select(User.id).where(User.team_id == str(current_user.team_id)))
        team_ids = [str(r[0]) for r in result.all()]
        for tid in target_ids:
            if tid not in team_ids:
                raise HTTPException(status_code=403, detail="Can only reassign within your team")

    if target_ids:
        ai.assigned_to = target_ids[0]
        # Replace in action_item_assignees
        await db.execute(
            delete(action_item_assignees).where(action_item_assignees.c.action_item_id == str(action_item_id))
        )
        rows = [{"action_item_id": str(ai.id), "user_id": uid} for uid in set(target_ids)]
        await db.execute(insert(action_item_assignees), rows)

        # Notify all new assignees
        for uid in set(target_ids):
            notif = Notification(
                user_id=uid,
                message=f"You have been assigned task: {ai.title}",
                type=NotificationType.assigned,
                related_action_item_id=str(ai.id),
            )
            db.add(notif)

    await db.commit()
    # Re-query with relationships to avoid MissingGreenlet in async context
    result = await db.execute(
        select(ActionItem).where(ActionItem.id == str(action_item_id))
        .options(
            selectinload(ActionItem.assignee),
            selectinload(ActionItem.assignees),
            selectinload(ActionItem.assigner)
        )
    )
    return result.scalars().first()


# Comments
@router.get("/{action_item_id}/comments", response_model=list[CommentRead])
async def get_comments(
    action_item_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TaskComment)
        .where(TaskComment.action_item_id == str(action_item_id))
        .options(selectinload(TaskComment.user))
        .order_by(TaskComment.created_at.asc())
    )
    return result.scalars().all()


@router.post("/{action_item_id}/comments", response_model=CommentRead, status_code=status.HTTP_201_CREATED)
async def add_comment(
    action_item_id: str,
    payload: CommentCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify action item exists
    await get_action_item_or_404(action_item_id, db)
    comment = TaskComment(
        action_item_id=str(action_item_id),
        user_id=str(current_user.id),
        comment=payload.comment,
    )
    db.add(comment)
    await db.commit()
    # Note: Do not call db.refresh(comment) to prevent MissingGreenlet in async session
    result = await db.execute(
        select(TaskComment).where(TaskComment.id == comment.id).options(selectinload(TaskComment.user))
    )
    return result.scalars().first()
