import logging
from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Header, status
from starlette.concurrency import run_in_threadpool
from app.core.config import settings
from app.core.database import DatabaseUnavailableError
from app.schemas.task import Task, TaskCreate, TaskStats, TaskUpdate
from app.services import task_store, auth_store

logger = logging.getLogger("tasks_api")
router = APIRouter(prefix="/tasks", tags=["Tasks"])


def extract_user_id(authorization: Optional[str] = Header(None)) -> str:
    """
    Extract and verify user_id strictly from verified Authorization Bearer JWT.
    Enforces user isolation, prevents IDOR, and eliminates unverified header spoofing.
    """
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in to manage your tasks."
        )

    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization format. Expected 'Bearer <token>'."
        )

    token = authorization.split("Bearer ", 1)[1].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token cannot be empty."
        )

    payload = auth_store.decode_access_token(token)
    if payload and payload.get("sub"):
        return str(payload["sub"])

    # Development/testing fallback tokens: strictly disabled in production
    if not settings.is_production:
        if token.startswith("test_token_"):
            return token.replace("test_token_", "test_user_")
        if token.startswith("local_token_"):
            return token.replace("local_token_", "local_user_")
        if token.startswith("mock_token_"):
            return token.replace("mock_token_", "mock_user_")

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication session."
    )


CurrentUserId = Annotated[str, Depends(extract_user_id)]


@router.get("", response_model=List[Task])
async def list_tasks(
    user_id: CurrentUserId,
    status_filter: Optional[str] = Query(None, alias="status", pattern="^(pending|completed)$"),
    category: Optional[str] = Query(None, pattern="^(work|study|personal|health|finance|general)$"),
    priority: Optional[str] = Query(None, pattern="^(low|medium|high)$"),
    q: Optional[str] = Query(None, max_length=120, description="Search title, description, or transcript"),
):
    """Get tasks belonging strictly to the authenticated user with optional filtering."""
    return await run_in_threadpool(
        task_store.get_tasks,
        status=status_filter,
        user_id=user_id,
        category=category,
        priority=priority,
        search=q,
    )


@router.get("/stats", response_model=TaskStats)
async def get_task_summary(user_id: CurrentUserId):
    """Return task count summary for the authenticated user."""
    return await run_in_threadpool(task_store.get_task_stats, user_id=user_id)


@router.post("", response_model=Task, status_code=status.HTTP_201_CREATED)
async def create_task(
    task_in: TaskCreate,
    user_id: CurrentUserId,
):
    """Save a confirmed task owned by the authenticated user."""
    try:
        return await run_in_threadpool(task_store.create_task, task_in, user_id=user_id)
    except (DatabaseUnavailableError, HTTPException):
        raise
    except Exception as e:
        logger.error("Error creating task (%s)", type(e).__name__)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create task.")


@router.get("/{task_id}", response_model=Task)
async def get_single_task(
    task_id: str,
    user_id: CurrentUserId,
):
    """Retrieve details of a single task owned by the authenticated user."""
    task = await run_in_threadpool(task_store.get_task, task_id, user_id=user_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return task


@router.patch("/{task_id}", response_model=Task)
async def update_task_details(
    task_id: str,
    updates: TaskUpdate,
    user_id: CurrentUserId,
):
    """Update task details for a task owned by the authenticated user."""
    task = await run_in_threadpool(task_store.update_task, task_id, updates, user_id=user_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return task


@router.patch("/{task_id}/toggle", response_model=Task)
async def toggle_task_status(
    task_id: str,
    user_id: CurrentUserId,
):
    """Toggle task status between pending and completed for the authenticated user."""
    task = await run_in_threadpool(task_store.toggle_task_status, task_id, user_id=user_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return task


@router.delete("/{task_id}")
async def delete_task(
    task_id: str,
    user_id: CurrentUserId,
):
    """Delete a task owned by the authenticated user."""
    success = await run_in_threadpool(task_store.delete_task, task_id, user_id=user_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return {"message": "Task successfully deleted", "id": task_id}
