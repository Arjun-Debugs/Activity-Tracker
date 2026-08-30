"""APScheduler background jobs for notification triggers."""
from datetime import date, datetime, timedelta, timezone
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.database import AsyncSessionLocal
from app.models.models import ActionItem, Notification, NotificationType, TaskStatus


async def check_due_and_overdue():
    """Notify assignees of tasks due within 24h and overdue tasks."""
    async with AsyncSessionLocal() as db:
        today = date.today()
        tomorrow = today + timedelta(days=1)

        # Due soon (due today or tomorrow, not done)
        result = await db.execute(
            select(ActionItem).where(
                and_(
                    ActionItem.due_date.between(today, tomorrow),
                    ActionItem.status != TaskStatus.done,
                )
            )
        )
        for ai in result.scalars().all():
            # Check if already notified today
            existing = await db.execute(
                select(Notification).where(
                    Notification.related_action_item_id == ai.id,
                    Notification.type == NotificationType.due_soon,
                    Notification.created_at >= datetime.now(timezone.utc) - timedelta(hours=20),
                )
            )
            if not existing.scalars().first():
                db.add(Notification(
                    user_id=ai.assigned_to,
                    message=f"Task '{ai.title}' is due {'today' if ai.due_date == today else 'tomorrow'}",
                    type=NotificationType.due_soon,
                    related_action_item_id=ai.id,
                ))

        # Overdue
        result2 = await db.execute(
            select(ActionItem).where(
                and_(
                    ActionItem.due_date < today,
                    ActionItem.status != TaskStatus.done,
                )
            )
        )
        for ai in result2.scalars().all():
            existing = await db.execute(
                select(Notification).where(
                    Notification.related_action_item_id == ai.id,
                    Notification.type == NotificationType.overdue,
                    Notification.created_at >= datetime.now(timezone.utc) - timedelta(hours=20),
                )
            )
            if not existing.scalars().first():
                db.add(Notification(
                    user_id=ai.assigned_to,
                    message=f"Task '{ai.title}' is overdue (was due {ai.due_date})",
                    type=NotificationType.overdue,
                    related_action_item_id=ai.id,
                ))

        await db.commit()


def create_scheduler() -> AsyncIOScheduler:
    scheduler = AsyncIOScheduler()
    scheduler.add_job(check_due_and_overdue, "cron", hour=8, minute=0, id="daily_due_check")
    return scheduler
