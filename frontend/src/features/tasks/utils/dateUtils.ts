import type { Task } from '../types/task';

/** Formats a Date in the user's local timezone as YYYY-MM-DD. */
export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getRelativeDateStrings() {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return {
    today: formatLocalDate(now),
    tomorrow: formatLocalDate(tomorrow),
    yesterday: formatLocalDate(yesterday),
  };
}

export function isTaskOverdue(task: Task, todayStr: string = formatLocalDate()): boolean {
  if (task.status === 'completed' || !task.scheduled_date) return false;
  if (task.scheduled_date < todayStr) return true;
  if (task.scheduled_date === todayStr && task.scheduled_time) {
    const [hours, minutes] = task.scheduled_time.split(':').map(Number);
    if (!Number.isNaN(hours) && !Number.isNaN(minutes)) {
      const now = new Date();
      return hours * 60 + minutes < now.getHours() * 60 + now.getMinutes();
    }
  }
  return false;
}
