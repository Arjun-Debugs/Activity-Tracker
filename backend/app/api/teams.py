from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.database import get_db
from app.core.deps import get_current_user, require_role
from app.models.models import Team, User, UserRole
from app.schemas.schemas import TeamCreate, TeamUpdate, TeamRead, UserRead

router = APIRouter(prefix="/api/teams", tags=["teams"])


class AddMemberPayload(BaseModel):
    user_id: str


@router.get("", response_model=list[TeamRead])
async def list_teams(
    db: AsyncSession = Depends(get_db),
    _=Depends(get_current_user),
):
    result = await db.execute(select(Team))
    return result.scalars().all()


@router.post("", response_model=TeamRead, status_code=status.HTTP_201_CREATED)
async def create_team(
    payload: TeamCreate,
    _=Depends(require_role([UserRole.admin])),
    db: AsyncSession = Depends(get_db),
):
    team = Team(name=payload.name)
    db.add(team)
    await db.commit()
    await db.refresh(team)
    return team


@router.get("/{team_id}", response_model=TeamRead)
async def get_team(
    team_id: str,
    _=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Team).where(Team.id == str(team_id)))
    team = result.scalars().first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    return team


@router.put("/{team_id}", response_model=TeamRead)
async def update_team(
    team_id: str,
    payload: TeamUpdate,
    _=Depends(require_role([UserRole.admin])),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Team).where(Team.id == str(team_id)))
    team = result.scalars().first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    if payload.name:
        team.name = payload.name
    await db.commit()
    await db.refresh(team)
    return team


@router.delete("/{team_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_team(
    team_id: str,
    _=Depends(require_role([UserRole.admin])),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Team).where(Team.id == str(team_id)))
    team = result.scalars().first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    # Disassociate users
    members_res = await db.execute(select(User).where(User.team_id == str(team_id)))
    for member in members_res.scalars().all():
        member.team_id = None
    await db.delete(team)
    await db.commit()


@router.get("/{team_id}/members", response_model=list[UserRead])
async def get_team_members(
    team_id: str,
    _=Depends(require_role([UserRole.admin, UserRole.manager])),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.team_id == str(team_id)))
    return result.scalars().all()


@router.post("/{team_id}/members", response_model=UserRead)
async def add_team_member(
    team_id: str,
    payload: AddMemberPayload,
    _=Depends(require_role([UserRole.admin])),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == str(payload.user_id)))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.team_id = str(team_id)
    await db.commit()
    await db.refresh(user)
    return user


@router.delete("/{team_id}/members/{user_id}", response_model=UserRead)
async def remove_team_member(
    team_id: str,
    user_id: str,
    _=Depends(require_role([UserRole.admin])),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == str(user_id)))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if str(user.team_id) == str(team_id):
        user.team_id = None
        await db.commit()
        await db.refresh(user)
    return user

