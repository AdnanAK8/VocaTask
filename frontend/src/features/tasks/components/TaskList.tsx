import React, { useState, useMemo } from 'react';
import { Search, CalendarDays, AlertTriangle, ArrowUpDown, X, CheckCircle2, Mic, Plus } from 'lucide-react';
import type { Task } from '../types/task';
import { TaskCard } from './TaskCard';
import { formatLocalDate, isTaskOverdue } from '../utils/dateUtils';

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
  const todayStr = formatLocalDate();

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
        if (isTaskOverdue(t, todayStr)) {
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
      if (query) {
        const titleMatch = task.title.toLowerCase().includes(query);
        const descMatch = task.description?.toLowerCase().includes(query) ?? false;
        const catMatch = task.category.toLowerCase().includes(query);
        const transcriptMatch = task.original_transcript?.toLowerCase().includes(query) ?? false;
        if (!titleMatch && !descMatch && !catMatch && !transcriptMatch) {
          return false;
        }
      }

      if (activeTab === 'completed') {
        return task.status === 'completed';
      }
      if (activeTab === 'overdue') {
        return isTaskOverdue(task, todayStr);
      }
      if (activeTab === 'today') {
        return task.status === 'pending' && (!task.scheduled_date || task.scheduled_date === todayStr);
      }
      if (activeTab === 'upcoming') {
        return task.status === 'pending' && Boolean(task.scheduled_date && task.scheduled_date > todayStr);
      }

      return true;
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
        <div className="p-4 rounded-2xl bg-white border border-[#dfe6e0] shadow-[0_2px_8px_rgba(37,43,40,0.04)] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#252b28] font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#4b6b5b]" />
              Daily progress
            </span>
            <span className="text-[#395747] font-bold tabular-nums">
              {completedCount} of {totalCount} done ({progressPercent}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#eef2ee] overflow-hidden">
            <div
              className="h-full bg-[#4b6b5b] transition-all duration-500 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Overdue Alert Banner */}
      {counts.overdue > 0 && activeTab !== 'overdue' && (
        <div className="p-3.5 rounded-2xl bg-[#fbe9e4] border border-[#f2c4b8] flex items-center justify-between gap-3 text-xs text-[#7c301f]">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-[#e06d53] flex-shrink-0" />
            <span>
              <strong>{counts.overdue}</strong> overdue task{counts.overdue > 1 ? 's' : ''} past due
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('overdue')}
            className="px-3 py-1.5 rounded-xl bg-[#e06d53] hover:bg-[#cf5c43] text-white font-semibold text-xs whitespace-nowrap transition-colors"
          >
            Review ({counts.overdue})
          </button>
        </div>
      )}

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7d8882] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, categories, or transcripts…"
            aria-label="Search tasks"
            className="w-full bg-white border border-[#dfe6e0] rounded-xl pl-9 pr-8 py-2.5 text-xs text-[#252b28] placeholder-[#8c9690] focus:outline-none focus:ring-2 focus:ring-[#4b6b5b] focus:border-transparent transition-all shadow-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7d8882] hover:text-[#252b28] p-0.5 rounded-full"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <ArrowUpDown className="w-3.5 h-3.5 text-[#7d8882]" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort tasks by"
            className="bg-white border border-[#dfe6e0] rounded-xl px-3 py-2.5 text-xs text-[#252b28] focus:outline-none focus:ring-2 focus:ring-[#4b6b5b] shadow-sm font-medium cursor-pointer"
          >
            <option value="due">Sort: Due date</option>
            <option value="priority">Sort: Priority</option>
            <option value="created">Sort: Recently added</option>
            <option value="alpha">Sort: A–Z</option>
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex items-center gap-1 p-1 rounded-xl bg-[#eef2ee] border border-[#dfe6e0] overflow-x-auto scrollbar-none"
        role="tablist"
        aria-label="Task views"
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
            className={`flex-1 min-w-[70px] py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-[#252b28] shadow-sm border border-[#dfe6e0]/70'
                : 'text-[#636e68] hover:text-[#252b28] hover:bg-white/50'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold tabular-nums ${
                tab.isAlert
                  ? 'bg-[#fbe9e4] text-[#b84c39]'
                  : activeTab === tab.id
                  ? 'bg-[#e9f0eb] text-[#395747]'
                  : 'bg-[#dfe6e0] text-[#556059]'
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
          <div className="p-8 text-center rounded-2xl bg-white border border-dashed border-[#cfd8d1] space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#e9f0eb] flex items-center justify-center mx-auto text-[#4b6b5b]">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[#252b28]">{emptyInfo.title}</h4>
              <p className="text-xs text-[#636e68] max-w-sm mx-auto leading-relaxed">
                {emptyInfo.desc}
              </p>
            </div>
            {(onOpenVoice || onOpenManualAdd) && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {onOpenVoice && (
                  <button
                    type="button"
                    onClick={onOpenVoice}
                    className="px-4 py-2 rounded-xl bg-[#4b6b5b] hover:bg-[#395747] text-white text-xs font-semibold shadow-sm inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Mic className="w-3.5 h-3.5" /> Speak a task
                  </button>
                )}
                {onOpenManualAdd && (
                  <button
                    type="button"
                    onClick={onOpenManualAdd}
                    className="px-4 py-2 rounded-xl bg-[#f7f8f5] border border-[#dfe6e0] hover:bg-[#e9f0eb] text-[#252b28] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add manually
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
