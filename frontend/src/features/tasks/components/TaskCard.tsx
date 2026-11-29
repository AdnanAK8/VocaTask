import React, { useState, useMemo } from 'react';
import { Check, Trash2, Calendar, Clock, AlertCircle, Bell, BellOff, Pencil, Mic } from 'lucide-react';
import type { Task } from '../types/task';

interface TaskCardProps {
  task: Task;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (task: Task) => void;
  onToggleReminder: (task: Task) => void;
  isDeleting?: boolean;
}

function computeRelativeDateStrings() {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const tomorrowObj = new Date(Date.now() + 86400000);
  const tomorrow = `${tomorrowObj.getFullYear()}-${String(tomorrowObj.getMonth() + 1).padStart(2, '0')}-${String(tomorrowObj.getDate()).padStart(2, '0')}`;
  const yesterdayObj = new Date(Date.now() - 86400000);
  const yesterday = `${yesterdayObj.getFullYear()}-${String(yesterdayObj.getMonth() + 1).padStart(2, '0')}-${String(yesterdayObj.getDate()).padStart(2, '0')}`;
  return { today, tomorrow, yesterday };
}

function checkIsOverdue(task: Task, todayStr: string): boolean {
  if (task.status === 'completed' || !task.scheduled_date) return false;
  if (task.scheduled_date < todayStr) return true;
  if (task.scheduled_date === todayStr && task.scheduled_time) {
    const [h, m] = task.scheduled_time.split(':').map(Number);
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      const now = new Date();
      const taskMinutes = h * 60 + m;
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      return taskMinutes < currentMinutes;
    }
  }
  return false;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onToggle,
  onDelete,
  onEdit,
  onToggleReminder,
  isDeleting = false,
}) => {
  const isCompleted = task.status === 'completed';
  const [dateInfo] = useState(() => computeRelativeDateStrings());

  // Determine if task is overdue
  const isOverdue = useMemo(() => {
    return checkIsOverdue(task, dateInfo.today);
  }, [task, dateInfo.today]);

  // Format date and time
  const formatDateTime = () => {
    if (!task.scheduled_date && !task.scheduled_time) return null;

    let dateLabel = task.scheduled_date || '';
    if (task.scheduled_date === dateInfo.today) dateLabel = 'Today';
    else if (task.scheduled_date === dateInfo.tomorrow) dateLabel = 'Tomorrow';
    else if (task.scheduled_date === dateInfo.yesterday) dateLabel = 'Yesterday';
    else if (task.scheduled_date) {
      const parsed = new Date(`${task.scheduled_date}T00:00:00`);
      if (!Number.isNaN(parsed.getTime())) {
        dateLabel = parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      }
    }

    let timeLabel = task.scheduled_time || '';
    if (task.scheduled_time) {
      const [hours, minutes] = task.scheduled_time.split(':').map(Number);
      if (!Number.isNaN(hours) && !Number.isNaN(minutes)) {
        timeLabel = new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        });
      }
    }

    return (
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
        {dateLabel && (
          <span className={`inline-flex items-center gap-1 ${isOverdue ? 'text-rose-600 font-semibold' : 'text-slate-600'}`}>
            <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{dateLabel}</span>
          </span>
        )}
        {timeLabel && (
          <span className={`inline-flex items-center gap-1 ${isOverdue ? 'text-rose-600 font-semibold' : 'text-slate-500'}`}>
            <Clock className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{timeLabel}</span>
          </span>
        )}
      </div>
    );
  };

  const getPriorityStyle = () => {
    switch (task.priority) {
      case 'high':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'medium':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'low':
      default:
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
  };

  const getCategoryColor = () => {
    switch (task.category) {
      case 'study':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'work':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'health':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'finance':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'personal':
        return 'bg-pink-50 text-pink-700 border-pink-200';
      case 'general':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <article
      className={`group relative rounded-2xl border p-4 transition-all duration-200 ${
        isDeleting ? 'opacity-0 scale-95 duration-300' : 'opacity-100 scale-100'
      } ${
        isCompleted
          ? 'bg-slate-50/70 border-slate-200/60 opacity-65'
          : isOverdue
          ? 'bg-rose-50/30 border-rose-200/80 shadow-sm hover:border-rose-300'
          : 'bg-white border-slate-200/80 shadow-sm hover:border-slate-300 hover:shadow-md'
      }`}
      role="listitem"
    >
      <div className="flex items-start justify-between gap-3">
        {/* Left: Checkbox & Main Info */}
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => onToggle(task.id)}
            aria-label={isCompleted ? `Mark ${task.title} as incomplete` : `Mark ${task.title} as complete`}
            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-all ${
              isCompleted
                ? 'bg-[#4b6b5b] border-[#4b6b5b] text-white shadow-sm'
                : 'border-slate-300 bg-white hover:border-[#4b6b5b] hover:bg-slate-50'
            }`}
          >
            {isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          </button>

          <div className="space-y-1.5 flex-1 min-w-0">
            {/* Title & Overdue tag */}
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={`text-sm font-semibold tracking-tight transition-colors break-words ${
                  isCompleted ? 'line-through text-slate-400 font-normal' : 'text-slate-800'
                }`}
              >
                {task.title}
              </h3>

              {isOverdue && !isCompleted && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300/80 uppercase tracking-wide">
                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                  Overdue
                </span>
              )}
            </div>

            {/* Description if present */}
            {task.description && (
              <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                {task.description}
              </p>
            )}

            {/* Schedule date & time */}
            {formatDateTime()}

            {/* Badges: Category & Priority */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border capitalize ${getCategoryColor()}`}>
                {task.category}
              </span>
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border capitalize ${getPriorityStyle()}`}>
                {task.priority}
              </span>
              {task.language && task.language !== 'auto' && (
                <span className="text-[10px] text-slate-500 px-1.5 py-0.5 rounded bg-slate-100 font-mono border border-slate-200">
                  {task.language}
                </span>
              )}
            </div>

            {/* Spoken transcript quote */}
            {task.original_transcript && (
              <p className="text-[11px] text-slate-500 italic truncate pt-1 flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                <Mic className="w-3 h-3 text-[#4b6b5b] flex-shrink-0" />
                <span className="truncate">"{task.original_transcript}"</span>
              </p>
            )}
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1 flex-shrink-0 pt-0.5">
          {/* Reminder Toggle */}
          <button
            type="button"
            onClick={() => onToggleReminder(task)}
            aria-label={task.reminder_required ? 'Disable reminder' : 'Enable reminder'}
            title={task.reminder_required ? 'Reminder alert active (click to mute)' : 'Reminder muted (click to enable)'}
            className={`p-1.5 rounded-lg transition-colors ${
              task.reminder_required
                ? 'text-[#4b6b5b] bg-[#e9f0eb] hover:bg-[#dbe6df]'
                : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
            }`}
          >
            {task.reminder_required ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
          </button>

          {/* Edit */}
          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label={`Edit ${task.title}`}
            title="Edit task"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>

          {/* Delete */}
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            aria-label={`Delete ${task.title}`}
            title="Delete task"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
