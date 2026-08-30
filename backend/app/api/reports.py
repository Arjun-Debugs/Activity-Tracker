from datetime import date, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_, case
from sqlalchemy.orm import selectinload

from app.db.database import get_db
from app.core.deps import require_role
from app.models.models import ActionItem, Activity, User, Team, Client, UserRole, TaskStatus

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/org-health")
async def org_health(
    current_user: User = Depends(require_role([UserRole.manager, UserRole.admin])),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    
    # Tasks stats
    tasks_query = select(
        func.count(ActionItem.id).label("total"),
        func.sum(case((ActionItem.status == TaskStatus.done, 1), else_=0)).label("done"),
        func.sum(case((ActionItem.status != TaskStatus.done, 1), else_=0)).label("open"),
        func.sum(case((and_(ActionItem.due_date < today, ActionItem.status != TaskStatus.done), 1), else_=0)).label("overdue"),
    )
    if current_user.role == UserRole.manager:
        user_ids_res = await db.execute(select(User.id).where(User.team_id == str(current_user.team_id)))
        team_uids = [str(r[0]) for r in user_ids_res.all()]
        tasks_query = tasks_query.where(ActionItem.assigned_to.in_(team_uids))
    
    tasks_res = await db.execute(tasks_query)
    task_row = tasks_res.one()
    total_tasks = task_row.total or 0
    done_tasks = task_row.done or 0
    open_tasks = task_row.open or 0
    overdue_tasks = task_row.overdue or 0
    completion_rate = round((done_tasks / total_tasks * 100), 1) if total_tasks > 0 else 0.0

    # Activities count
    act_query = select(func.count(Activity.id))
    if current_user.role == UserRole.manager:
        act_query = act_query.where(Activity.created_by.in_(team_uids))
    act_res = await db.execute(act_query)
    total_activities = act_res.scalar() or 0

    # Teams count & users count
    team_count_res = await db.execute(select(func.count(Team.id)))
    user_count_res = await db.execute(select(func.count(User.id)).where(User.is_active == True))

    return {
        "total_tasks": total_tasks,
        "done_tasks": done_tasks,
        "open_tasks": open_tasks,
        "overdue_tasks": overdue_tasks,
        "completion_rate": completion_rate,
        "total_activities": total_activities,
        "total_teams": team_count_res.scalar() or 0,
        "active_users": user_count_res.scalar() or 0,
    }


@router.get("/team-summary")
async def team_summary(
    team_id: Optional[str] = None,
    current_user: User = Depends(require_role([UserRole.manager, UserRole.admin])),
    db: AsyncSession = Depends(get_db),
):
    q = select(
        User.id,
        User.name,
        func.count(ActionItem.id).label("total"),
        func.sum(case((ActionItem.status == TaskStatus.done, 1), else_=0)).label("done"),
        func.sum(case((ActionItem.status == TaskStatus.todo, 1), else_=0)).label("todo"),
        func.sum(case((ActionItem.status == TaskStatus.in_progress, 1), else_=0)).label("in_progress"),
        func.sum(case((ActionItem.status == TaskStatus.blocked, 1), else_=0)).label("blocked"),
    ).join(ActionItem, ActionItem.assigned_to == User.id, isouter=True).group_by(User.id, User.name)

    if current_user.role == UserRole.manager:
        q = q.where(User.team_id == current_user.team_id)
    elif team_id:
        q = q.where(User.team_id == team_id)

    result = await db.execute(q)
    rows = result.all()
    return [
        {
            "user_id": str(r.id),
            "name": r.name,
            "total": r.total or 0,
            "done": r.done or 0,
            "todo": r.todo or 0,
            "in_progress": r.in_progress or 0,
            "blocked": r.blocked or 0,
            "completion_rate": round((r.done or 0) / max(r.total or 0, 1) * 100, 1),
        }
        for r in rows
    ]


@router.get("/team-comparison")
async def team_comparison(
    current_user: User = Depends(require_role([UserRole.admin, UserRole.manager])),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    teams_res = await db.execute(select(Team))
    teams = teams_res.scalars().all()

    comparison = []
    for t in teams:
        users_res = await db.execute(select(User.id).where(User.team_id == t.id))
        user_ids = [r[0] for r in users_res.all()]
        if not user_ids:
            comparison.append({
                "team_id": str(t.id),
                "team_name": t.name,
                "member_count": 0,
                "total_tasks": 0,
                "done_tasks": 0,
                "open_tasks": 0,
                "overdue_tasks": 0,
                "completion_rate": 0.0,
                "overdue_rate": 0.0,
            })
            continue

        stats_res = await db.execute(
            select(
                func.count(ActionItem.id).label("total"),
                func.sum(case((ActionItem.status == TaskStatus.done, 1), else_=0)).label("done"),
                func.sum(case((ActionItem.status != TaskStatus.done, 1), else_=0)).label("open"),
                func.sum(case((and_(ActionItem.due_date < today, ActionItem.status != TaskStatus.done), 1), else_=0)).label("overdue"),
            ).where(ActionItem.assigned_to.in_(user_ids))
        )
        row = stats_res.one()
        tot = row.total or 0
        done = row.done or 0
        open_count = row.open or 0
        overdue = row.overdue or 0
        comp_rate = round((done / tot * 100), 1) if tot > 0 else 0.0
        overdue_rate = round((overdue / max(open_count + done, 1) * 100), 1) if tot > 0 else 0.0

        comparison.append({
            "team_id": str(t.id),
            "team_name": t.name,
            "member_count": len(user_ids),
            "total_tasks": tot,
            "done_tasks": done,
            "open_tasks": open_count,
            "overdue_tasks": overdue,
            "completion_rate": comp_rate,
            "overdue_rate": overdue_rate,
        })

    return comparison


@router.get("/workload-distribution")
async def workload_distribution(
    current_user: User = Depends(require_role([UserRole.admin, UserRole.manager])),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    q = select(User).options(selectinload(User.team)).where(User.is_active == True)
    if current_user.role == UserRole.manager:
        q = q.where(User.team_id == current_user.team_id)

    users_res = await db.execute(q)
    users = users_res.scalars().all()

    workload = []
    for u in users:
        stats_res = await db.execute(
            select(
                func.count(ActionItem.id).label("total"),
                func.sum(case((ActionItem.status == TaskStatus.done, 1), else_=0)).label("done"),
                func.sum(case((ActionItem.status != TaskStatus.done, 1), else_=0)).label("open"),
                func.sum(case((and_(ActionItem.due_date < today, ActionItem.status != TaskStatus.done), 1), else_=0)).label("overdue"),
            ).where(ActionItem.assigned_to == u.id)
        )
        row = stats_res.one()
        workload.append({
            "user_id": str(u.id),
            "name": u.name,
            "role": u.role,
            "team_name": u.team.name if u.team else "No Team",
            "total_tasks": row.total or 0,
            "open_tasks": row.open or 0,
            "done_tasks": row.done or 0,
            "overdue_tasks": row.overdue or 0,
            "status": "Overloaded" if (row.open or 0) >= 5 else ("Healthy" if (row.open or 0) > 0 else "Available"),
        })

    # Sort by open tasks descending
    workload.sort(key=lambda x: x["open_tasks"], reverse=True)
    return workload


@router.get("/client-health")
async def client_health(
    current_user: User = Depends(require_role([UserRole.admin, UserRole.manager])),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    clients_res = await db.execute(select(Client))
    clients = clients_res.scalars().all()

    health = []
    for c in clients:
        acts_res = await db.execute(
            select(
                func.count(Activity.id).label("total"),
                func.max(Activity.activity_date).label("last_date"),
            ).where(Activity.client_id == c.id)
        )
        row = acts_res.one()
        last_date = row.last_date
        days_since = (today - last_date).days if last_date else 999
        is_stale = days_since >= 30

        health.append({
            "client_id": str(c.id),
            "name": c.name,
            "industry": c.industry or "General",
            "is_internal": c.is_internal,
            "total_activities": row.total or 0,
            "last_activity_date": str(last_date) if last_date else None,
            "days_since_activity": days_since if last_date else None,
            "is_stale": is_stale,
        })

    health.sort(key=lambda x: (x["is_stale"], x["total_activities"]), reverse=True)
    return health


@router.get("/overdue")
async def overdue_trend(
    days: int = Query(30, ge=7, le=90),
    current_user: User = Depends(require_role([UserRole.manager, UserRole.admin])),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    q = select(
        ActionItem.due_date,
        func.count(ActionItem.id).label("count"),
    ).where(
        and_(
            ActionItem.due_date >= today - timedelta(days=days),
            ActionItem.due_date < today,
            ActionItem.status != TaskStatus.done,
        )
    ).group_by(ActionItem.due_date).order_by(ActionItem.due_date)

    if current_user.role == UserRole.manager:
        result_team = await db.execute(select(User.id).where(User.team_id == current_user.team_id))
        team_ids = [r[0] for r in result_team.all()]
        q = q.where(ActionItem.assigned_to.in_(team_ids))

    result = await db.execute(q)
    return [{"date": str(r.due_date), "count": r.count} for r in result.all()]


@router.get("/activity-volume")
async def activity_volume(
    days: int = Query(30, ge=7, le=90),
    current_user: User = Depends(require_role([UserRole.manager, UserRole.admin])),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    q = select(
        Activity.activity_date,
        Activity.type,
        func.count(Activity.id).label("count"),
    ).where(
        Activity.activity_date >= today - timedelta(days=days)
    ).group_by(Activity.activity_date, Activity.type).order_by(Activity.activity_date)

    if current_user.role == UserRole.manager:
        result_team = await db.execute(select(User.id).where(User.team_id == current_user.team_id))
        team_ids = [r[0] for r in result_team.all()]
        q = q.where(Activity.created_by.in_(team_ids))

    result = await db.execute(q)
    return [{"date": str(r.activity_date), "type": r.type, "count": r.count} for r in result.all()]
