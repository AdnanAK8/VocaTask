import os
import logging
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, Header, status
from app.core.config import settings
from app.core.database import DatabaseUnavailableError
from app.schemas.task import Task, TaskCreate, TaskUpdate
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

@router.get("", response_model=List[Task])
def list_tasks(
    status: Optional[str] = Query(None, pattern="^(pending|completed)$"),
    authorization: Optional[str] = Header(None),
):
    """Get all tasks belonging strictly to the authenticated user."""
    user_id = extract_user_id(authorization)
    return task_store.get_tasks(status=status, user_id=user_id)

@router.post("", response_model=Task, status_code=status.HTTP_201_CREATED)
def create_task(
    task_in: TaskCreate,
    authorization: Optional[str] = Header(None),
):
    """Save a confirmed task owned by the authenticated user."""
    try:
        user_id = extract_user_id(authorization)
        return task_store.create_task(task_in, user_id=user_id)
    except (DatabaseUnavailableError, HTTPException):
        raise
    except Exception as e:
        logger.error("Error creating task (%s)", type(e).__name__)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create task.")

@router.get("/{task_id}", response_model=Task)
def get_single_task(
    task_id: str,
    authorization: Optional[str] = Header(None),
):
    """Retrieve details of a single task owned by the authenticated user."""
    user_id = extract_user_id(authorization)
    task = task_store.get_task(task_id, user_id=user_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return task

@router.patch("/{task_id}", response_model=Task)
def update_task_details(
    task_id: str,
    updates: TaskUpdate,
    authorization: Optional[str] = Header(None),
):
    """Update task details for a task owned by the authenticated user."""
    user_id = extract_user_id(authorization)
    task = task_store.update_task(task_id, updates, user_id=user_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return task

@router.patch("/{task_id}/toggle", response_model=Task)
def toggle_task_status(
    task_id: str,
    authorization: Optional[str] = Header(None),
):
    """Toggle task status between pending and completed for the authenticated user."""
    user_id = extract_user_id(authorization)
    task = task_store.toggle_task_status(task_id, user_id=user_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return task

@router.delete("/{task_id}")
def delete_task(
    task_id: str,
    authorization: Optional[str] = Header(None),
):
    """Delete a task owned by the authenticated user."""
    user_id = extract_user_id(authorization)
    success = task_store.delete_task(task_id, user_id=user_id)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return {"message": "Task successfully deleted", "id": task_id}
