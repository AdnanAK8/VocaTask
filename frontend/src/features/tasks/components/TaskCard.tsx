import React from 'react';
import { Check, Trash2, Calendar, Clock, AlertCircle, Bell, BellOff, Pencil, Mic } from 'lucide-react';
import type { Task } from '../types/task';
import { getRelativeDateStrings, isTaskOverdue } from '../utils/dateUtils';

interface TaskCardProps {
  task: Task;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (task: Task) => void;
  onToggleReminder: (task: Task) => void;
  isDeleting?: boolean;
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
  const dateInfo = getRelativeDateStrings();
  const isOverdue = isTaskOverdue(task, dateInfo.today);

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
      <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-[#636e68] tabular-nums">
        {dateLabel && (
          <span className={`inline-flex items-center gap-1 ${isOverdue ? 'text-[#b84c39] font-semibold' : 'text-[#4f5953]'}`}>
            <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{dateLabel}</span>
          </span>
        )}
        {timeLabel && (
          <span className={`inline-flex items-center gap-1 ${isOverdue ? 'text-[#b84c39] font-semibold' : 'text-[#636e68]'}`}>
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
        return 'bg-[#fbe9e4] text-[#b84c39] border-[#f2c4b8]';
      case 'medium':
        return 'bg-[#f8efdf] text-[#8a6523] border-[#e7d4af]';
      case 'low':
      default:
        return 'bg-[#e8f0eb] text-[#395747] border-[#cad9cf]';
    }
  };

  const getCategoryColor = () => {
    switch (task.category) {
      case 'study':
        return 'bg-[#edf0e2] text-[#4d5935] border-[#d3dac0]';
      case 'work':
        return 'bg-[#e8eef5] text-[#3a526a] border-[#c7d5e4]';
      case 'health':
        return 'bg-[#e9f0eb] text-[#395747] border-[#cad9cf]';
      case 'finance':
        return 'bg-[#f8efdf] text-[#7c5b21] border-[#e7d4af]';
      case 'personal':
        return 'bg-[#f6ebe7] text-[#835344] border-[#e6cec6]';
      case 'general':
      default:
        return 'bg-[#f1f3f1] text-[#556059] border-[#dfe6e0]';
    }
  };

  return (
    <article
      className={`group relative rounded-2xl border p-4 transition-all duration-200 ${
        isDeleting ? 'opacity-0 scale-95 duration-300' : 'opacity-100 scale-100'
      } ${
        isCompleted
          ? 'bg-[#f7f8f5] border-[#e6ebe7] opacity-65'
          : isOverdue
          ? 'bg-[#fffaf8] border-[#f0c7bd] shadow-sm hover:border-[#e06d53]'
          : 'bg-white border-[#dfe6e0] shadow-[0_2px_8px_rgba(37,43,40,0.04)] hover:border-[#c2d2ca] hover:shadow-[0_8px_24px_rgba(37,43,40,0.07)]'
      }`}
      role="listitem"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => onToggle(task.id)}
            aria-label={isCompleted ? `Mark ${task.title} as incomplete` : `Mark ${task.title} as complete`}
            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-all ${
              isCompleted
                ? 'bg-[#4b6b5b] border-[#4b6b5b] text-white shadow-sm'
                : 'border-[#c4cec7] bg-white hover:border-[#4b6b5b] hover:bg-[#f7f8f5]'
            }`}
          >
            {isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          </button>

          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={`text-[15px] font-semibold tracking-tight transition-colors break-words ${
                  isCompleted ? 'line-through text-[#8c9690] font-normal' : 'text-[#252b28]'
                }`}
              >
                {task.title}
              </h3>

              {isOverdue && !isCompleted && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fbe9e4] text-[#b84c39] border border-[#f2c4b8] tracking-wide">
                  <AlertCircle className="w-3 h-3 flex-shrink-0" />
                  Overdue
                </span>
              )}
            </div>

            {task.description && (
              <p className="text-xs text-[#636e68] line-clamp-2 leading-relaxed">
                {task.description}
              </p>
            )}

            {formatDateTime()}

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border capitalize ${getCategoryColor()}`}>
                {task.category}
              </span>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border capitalize ${getPriorityStyle()}`}>
                {task.priority}
              </span>
              {task.language && task.language !== 'auto' && (
                <span className="text-[10px] text-[#636e68] px-1.5 py-0.5 rounded bg-[#f7f8f5] font-mono border border-[#dfe6e0] uppercase">
                  {task.language}
                </span>
              )}
            </div>

            {task.original_transcript && (
              <p className="text-[11px] text-[#636e68] italic truncate pt-1 flex items-center gap-1.5 bg-[#f7f8f5] px-2.5 py-1 rounded-lg border border-[#e8ede8]">
                <Mic className="w-3 h-3 text-[#4b6b5b] flex-shrink-0" />
                <span className="truncate">“{task.original_transcript}”</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0 pt-0.5">
          <button
            type="button"
            onClick={() => onToggleReminder(task)}
            aria-label={task.reminder_required ? 'Disable reminder' : 'Enable reminder'}
            title={task.reminder_required ? 'Reminder active (click to mute)' : 'Reminder muted (click to enable)'}
            className={`p-1.5 rounded-lg transition-colors ${
              task.reminder_required
                ? 'text-[#4b6b5b] bg-[#e9f0eb] hover:bg-[#dce7e0]'
                : 'text-[#98a39c] hover:text-[#252b28] hover:bg-[#f7f8f5]'
            }`}
          >
            {task.reminder_required ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label={`Edit ${task.title}`}
            title="Edit task"
            className="p-1.5 rounded-lg text-[#7d8882] hover:text-[#252b28] hover:bg-[#f7f8f5] transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(task.id)}
            aria-label={`Delete ${task.title}`}
            title="Delete task"
            className="p-1.5 rounded-lg text-[#7d8882] hover:text-[#b84c39] hover:bg-[#fbe9e4] transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
