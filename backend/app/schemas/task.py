import re
from datetime import date
from typing import Optional, Literal
from pydantic import BaseModel, Field, field_validator

PriorityType = Literal["low", "medium", "high"]
CategoryType = Literal["work", "study", "personal", "health", "finance", "general"]
StatusType = Literal["pending", "completed"]

_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def _validate_iso_date(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not _DATE_RE.match(cleaned):
        raise ValueError("scheduled_date must be in YYYY-MM-DD format.")
    date.fromisoformat(cleaned)
    return cleaned


def _validate_24h_time(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not _TIME_RE.match(cleaned):
        raise ValueError("scheduled_time must be in HH:MM 24-hour format.")
    return cleaned


class ExtractedTask(BaseModel):
    title: str = Field(description="Actionable title of the extracted task")
    description: Optional[str] = Field(default=None, description="Additional context or notes")
    scheduled_date: Optional[str] = Field(default=None, description="Resolved date in YYYY-MM-DD format")
    scheduled_time: Optional[str] = Field(default=None, description="Resolved time in HH:MM (24-hour) format")
    priority: PriorityType = Field(default="medium", description="Priority level: low, medium, or high")
    category: CategoryType = Field(default="general", description="Category: work, study, personal, health, finance, general")
    reminder_required: bool = Field(default=True, description="Whether to schedule a reminder notification")
    original_transcript: str = Field(default="", description="The original transcribed speech input")
    language: str = Field(default="auto", description="Detected language code (e.g., en, hi, pa, hinglish)")
    confidence: float = Field(default=1.0, ge=0.0, le=1.0, description="Confidence score 0.0 to 1.0")


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=300, description="Actionable task title")
    description: Optional[str] = Field(default=None, max_length=2000)
    scheduled_date: Optional[str] = None
    scheduled_time: Optional[str] = None
    priority: PriorityType = "medium"
    category: CategoryType = "general"
    reminder_required: bool = True
    original_transcript: Optional[str] = Field(default=None, max_length=2000)
    language: Optional[str] = Field(default=None, max_length=32)
    user_id: Optional[str] = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("title cannot be empty.")
        return cleaned

    @field_validator("scheduled_date")
    @classmethod
    def validate_scheduled_date(cls, v: Optional[str]) -> Optional[str]:
        return _validate_iso_date(v)

    @field_validator("scheduled_time")
    @classmethod
    def validate_scheduled_time(cls, v: Optional[str]) -> Optional[str]:
        return _validate_24h_time(v)


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=300)
    description: Optional[str] = Field(default=None, max_length=2000)
    scheduled_date: Optional[str] = None
    scheduled_time: Optional[str] = None
    priority: Optional[PriorityType] = None
    category: Optional[CategoryType] = None
    status: Optional[StatusType] = None
    reminder_required: Optional[bool] = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("title cannot be empty.")
        return cleaned

    @field_validator("scheduled_date")
    @classmethod
    def validate_scheduled_date(cls, v: Optional[str]) -> Optional[str]:
        return _validate_iso_date(v)

    @field_validator("scheduled_time")
    @classmethod
    def validate_scheduled_time(cls, v: Optional[str]) -> Optional[str]:
        return _validate_24h_time(v)


class Task(TaskCreate):
    id: str
    status: StatusType = "pending"
    created_at: str


class TaskStats(BaseModel):
    total: int
    pending: int
    completed: int
    overdue: int
    due_today: int
    high_priority: int


class TextProcessRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000, description="Raw text of task in any language (Hindi, Punjabi, English, Hinglish, etc.)")
    user_timezone: Optional[str] = Field(default="Asia/Kolkata", description="User's IANA timezone")
