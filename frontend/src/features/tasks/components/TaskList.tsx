import React, { useState, useMemo } from 'react';
import { Search, CalendarDays, AlertTriangle, ArrowUpDown, X, CheckCircle2 } from 'lucide-react';
import type { Task } from '../types/task';
import { TaskCard } from './TaskCard';

export type TaskTabType = 'all' | 'today' | 'upcoming' | 'overdue' | 'completed';
export type SortOption = 'due' | 'priority' | 'created' | 'alpha';

interface TaskListProps {
  tasks: Task[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (task: Task) => void;
  onToggleReminder: (task: Task) => void;
  deletingIds?: string[];
  onOpenVoice?: () => void;
  onOpenManualAdd?: () => void;
}

function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function checkTaskIsOverdue(task: Task, todayStr: string): boolean {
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

export const TaskList: React.FC<TaskListProps> = ({
  tasks,
  onToggle,
  onDelete,
  onEdit,
  onToggleReminder,
  deletingIds = [],
  onOpenVoice,
  onOpenManualAdd,
}) => {
  const [activeTab, setActiveTab] = useState<TaskTabType>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('due');
  const [todayStr] = useState(() => getTodayDateString());

  // Counts for each category
  const counts = useMemo(() => {
    let today = 0;
    let upcoming = 0;
    let overdue = 0;
    let completed = 0;

    tasks.forEach((t) => {
      if (t.status === 'completed') {
        completed++;
      } else {
        if (checkTaskIsOverdue(t, todayStr)) {
          overdue++;
        }
        if (!t.scheduled_date || t.scheduled_date === todayStr) {
          today++;
        } else if (t.scheduled_date > todayStr) {
          upcoming++;
        }
      }
    });

    return {
      all: tasks.length,
      today,
      upcoming,
      overdue,
      completed,
    };
  }, [tasks, todayStr]);

  // Filter tasks based on activeTab and search
  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return tasks.filter((task) => {
      // Search matching across title, description, category, and transcript
      if (query) {
        const titleMatch = task.title.toLowerCase().includes(query);
        const descMatch = task.description?.toLowerCase().includes(query) ?? false;
        const catMatch = task.category.toLowerCase().includes(query);
        const transcriptMatch = task.original_transcript?.toLowerCase().includes(query) ?? false;
        if (!titleMatch && !descMatch && !catMatch && !transcriptMatch) {
          return false;
        }
      }

      // Tab matching
      if (activeTab === 'completed') {
        return task.status === 'completed';
      }
      if (activeTab === 'overdue') {
        return checkTaskIsOverdue(task, todayStr);
      }
      if (activeTab === 'today') {
        return task.status === 'pending' && (!task.scheduled_date || task.scheduled_date === todayStr);
      }
      if (activeTab === 'upcoming') {
        return task.status === 'pending' && Boolean(task.scheduled_date && task.scheduled_date > todayStr);
      }

      return true; // 'all' tab
    });
  }, [tasks, activeTab, searchQuery, todayStr]);

  // Sort filtered tasks
  const sortedTasks = useMemo(() => {
    const list = [...filteredTasks];
    const priorityWeight: Record<string, number> = { high: 3, medium: 2, low: 1 };

    list.sort((a, b) => {
      // Completed tasks stay at bottom in 'all' view
      if (activeTab === 'all' && a.status !== b.status) {
        return a.status === 'completed' ? 1 : -1;
      }

      if (sortBy === 'priority') {
        const diff = (priorityWeight[b.priority] || 0) - (priorityWeight[a.priority] || 0);
        if (diff !== 0) return diff;
      } else if (sortBy === 'alpha') {
        return a.title.localeCompare(b.title);
      } else if (sortBy === 'created') {
        return b.id.localeCompare(a.id);
      }

      // Default: 'due'
      if (!a.scheduled_date && !b.scheduled_date) return 0;
      if (!a.scheduled_date) return 1;
      if (!b.scheduled_date) return -1;
      if (a.scheduled_date !== b.scheduled_date) {
        return a.scheduled_date.localeCompare(b.scheduled_date);
      }
      // If same date, sort by time
      if (!a.scheduled_time && !b.scheduled_time) return 0;
      if (!a.scheduled_time) return 1;
      if (!b.scheduled_time) return -1;
      return a.scheduled_time.localeCompare(b.scheduled_time);
    });

    return list;
  }, [filteredTasks, sortBy, activeTab]);

  const totalCount = tasks.length;
  const completedCount = counts.completed;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const getEmptyStateMessage = () => {
    if (searchQuery) {
      return {
        title: 'No matching tasks',
        desc: `No tasks found matching "${searchQuery}". Try a different keyword.`,
      };
    }
    switch (activeTab) {
      case 'completed':
        return {
          title: 'No completed tasks yet',
          desc: 'Tasks you finish will be gathered here. Check off a task when you get it done!',
        };
      case 'overdue':
        return {
          title: 'Zero overdue tasks!',
          desc: 'You are completely caught up. Keep up the great pace!',
        };
      case 'upcoming':
        return {
          title: 'No upcoming tasks scheduled',
          desc: 'Plan ahead! Say "Remind me to submit project next Friday" to schedule future tasks.',
        };
      case 'today':
        return {
          title: 'Nothing due today',
          desc: 'You have no pending tasks scheduled for today. Enjoy your day or add what you need to get done!',
        };
      case 'all':
      default:
        return {
          title: 'No tasks yet',
          desc: 'Speak your tasks naturally in Hindi, Punjabi, or English, or tap the button below to add one manually.',
        };
    }
  };

  const emptyInfo = getEmptyStateMessage();

  return (
    <div className="w-full space-y-4">
      {/* Overview & Progress Bar */}
      {totalCount > 0 && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#4b6b5b]" />
              Task Completion Progress
            </span>
            <span className="text-[#4b6b5b] font-bold">
              {completedCount} of {totalCount} done ({progressPercent}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#4b6b5b] to-[#6c8c79] transition-all duration-500 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Overdue Alert Banner (shown when overdue tasks exist and not currently in overdue tab) */}
      {counts.overdue > 0 && activeTab !== 'overdue' && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-xs text-rose-800 animate-in fade-in">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>
              You have <strong>{counts.overdue}</strong> overdue task{counts.overdue > 1 ? 's' : ''} needing attention!
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('overdue')}
            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[11px] whitespace-nowrap transition-colors"
          >
            Review ({counts.overdue})
          </button>
        </div>
      )}

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, categories, or speech transcripts..."
            aria-label="Search tasks"
            className="w-full bg-white border border-slate-200/90 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4b6b5b] focus:border-transparent transition-all shadow-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Sort Selector */}
        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort tasks by"
            className="bg-white border border-slate-200/90 rounded-xl px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#4b6b5b] shadow-sm font-medium cursor-pointer"
          >
            <option value="due">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="created">Sort: Recently Added</option>
            <option value="alpha">Sort: Alphabetical (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/70 overflow-x-auto scrollbar-none"
        role="tablist"
        aria-label="Task categories"
      >
        {(
          [
            { id: 'today', label: 'Today', count: counts.today },
            { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
            { id: 'overdue', label: 'Overdue', count: counts.overdue, isAlert: counts.overdue > 0 },
            { id: 'all', label: 'All', count: counts.all },
            { id: 'completed', label: 'Done', count: counts.completed },
          ] as { id: TaskTabType; label: string; count: number; isAlert?: boolean }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 min-w-[70px] py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${
                tab.isAlert
                  ? 'bg-rose-100 text-rose-700'
                  : activeTab === tab.id
                  ? 'bg-[#e9f0eb] text-[#4b6b5b]'
                  : 'bg-slate-200/80 text-slate-600'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Task List Items */}
      <div className="space-y-2.5 pt-1" role="list">
        {sortedTasks.length > 0 ? (
          sortedTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onToggle={onToggle}
              onDelete={onDelete}
              onEdit={onEdit}
              onToggleReminder={onToggleReminder}
              isDeleting={deletingIds.includes(task.id)}
            />
          ))
        ) : (
          /* Empty State */
          <div className="p-8 text-center rounded-2xl bg-white border border-dashed border-slate-200 space-y-3 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#e9f0eb] flex items-center justify-center mx-auto text-[#4b6b5b]">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-slate-800">{emptyInfo.title}</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                {emptyInfo.desc}
              </p>
            </div>
            {(onOpenVoice || onOpenManualAdd) && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {onOpenVoice && (
                  <button
                    type="button"
                    onClick={onOpenVoice}
                    className="px-3.5 py-2 rounded-xl bg-[#4b6b5b] hover:bg-[#395747] text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    🎙️ Speak a Task
                  </button>
                )}
                {onOpenManualAdd && (
                  <button
                    type="button"
                    onClick={onOpenManualAdd}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                  >
                    + Add Manually
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
