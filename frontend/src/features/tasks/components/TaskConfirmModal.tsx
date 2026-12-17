import React, { useEffect, useState } from 'react';
import {
  Check, X, Calendar, Clock, AlertTriangle,
  Tag, MessageSquareQuote, Sparkles, Bell,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { ExtractedTask, TaskCreateInput, PriorityType, CategoryType } from '../types/task';
import { formatLocalDate } from '../utils/dateUtils';

interface TaskConfirmModalProps {
  extractedTask: ExtractedTask;
  onConfirm: (task: TaskCreateInput) => Promise<void>;
  onCancel: () => void;
}

export const TaskConfirmModal: React.FC<TaskConfirmModalProps> = ({
  extractedTask,
  onConfirm,
  onCancel,
}) => {
  const [title, setTitle] = useState(extractedTask.title);
  const [scheduledDate, setScheduledDate] = useState(extractedTask.scheduled_date || '');
  const [scheduledTime, setScheduledTime] = useState(extractedTask.scheduled_time || '');
  const [priority, setPriority] = useState<PriorityType>(extractedTask.priority);
  const [category, setCategory] = useState<CategoryType>(extractedTask.category);
  const [reminder, setReminder] = useState(extractedTask.reminder_required);
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSaving, onCancel]);

  const categories: { label: string; value: CategoryType; activeClass: string }[] = [
    { label: 'Study', value: 'study', activeClass: 'border-[#96a47b] text-[#4d5935] bg-[#edf0e2]' },
    { label: 'Work', value: 'work', activeClass: 'border-[#8fa3b8] text-[#3a526a] bg-[#e8eef5]' },
    { label: 'Health', value: 'health', activeClass: 'border-[#84a694] text-[#395747] bg-[#e9f0eb]' },
    { label: 'Finance', value: 'finance', activeClass: 'border-[#cfa862] text-[#7c5b21] bg-[#f8efdf]' },
    { label: 'Personal', value: 'personal', activeClass: 'border-[#cca092] text-[#835344] bg-[#f6ebe7]' },
    { label: 'General', value: 'general', activeClass: 'border-[#b9c2bc] text-[#48524c] bg-[#eef1ee]' },
  ];

  const [datePresets] = useState(() => {
    const now = new Date();
    return {
      todayStr: formatLocalDate(now),
      tomorrowStr: formatLocalDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)),
      twoDaysStr: formatLocalDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2)),
    };
  });
  const { todayStr, tomorrowStr, twoDaysStr } = datePresets;

  const handleSave = async () => {
    if (!title.trim() || isSaving) return;
    setSaveError('');
    setIsSaving(true);

    try {
      confetti({
        particleCount: 48,
        spread: 58,
        origin: { y: 0.75 },
        colors: ['#4b6b5b', '#6c8c79', '#b8893d'],
      });
    } catch {
      // Celebration animation is optional.
    }

    try {
      await onConfirm({
        title: title.trim(),
        description: extractedTask.description,
        scheduled_date: scheduledDate || null,
        scheduled_time: scheduledTime || null,
        priority,
        category,
        reminder_required: reminder,
        original_transcript: extractedTask.original_transcript,
        language: extractedTask.language,
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save this task.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#252b28]/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-task-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) onCancel();
      }}
    >
      <div className="bg-white border border-[#dfe6e0] rounded-t-3xl sm:rounded-3xl w-full max-w-lg overflow-hidden shadow-[0_24px_64px_rgba(37,43,40,0.2)] flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#e8ede8] flex items-center justify-between bg-[#f7f8f5]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#e9f0eb] border border-[#cad9cf] flex items-center justify-center text-[#4b6b5b]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 id="confirm-task-title" className="text-sm font-bold text-[#252b28]">Review extracted task</h3>
              <p className="text-xs text-[#636e68]">Adjust any field before saving</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Discard task"
            className="p-2 rounded-full border border-[#dfe6e0] bg-white text-[#636e68] hover:text-[#252b28] hover:bg-[#f7f8f5] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {extractedTask.original_transcript && (
            <div className="p-3.5 rounded-2xl bg-[#e9f0eb]/70 border border-[#d4e1d8] flex items-start gap-2.5">
              <MessageSquareQuote className="w-4 h-4 text-[#4b6b5b] flex-shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <span className="text-[#395747] font-semibold">You said: </span>
                <span className="text-[#252b28] italic">“{extractedTask.original_transcript}”</span>
                {extractedTask.language && (
                  <span className="ml-2 px-1.5 py-0.5 rounded bg-white border border-[#cad9cf] text-[10px] text-[#395747] uppercase font-mono">
                    {extractedTask.language}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Title Input */}
          <div className="space-y-1.5">
            <label htmlFor="confirm-title-input" className="text-xs font-bold text-[#252b28]">Task title</label>
            <input
              id="confirm-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Submit DBMS Assignment"
              className="w-full bg-[#f7f8f5] border border-[#dfe6e0] rounded-xl px-4 py-3 text-sm font-medium text-[#252b28] focus:outline-none focus:ring-2 focus:ring-[#4b6b5b] focus:bg-white transition-all"
            />
          </div>

          {/* Date Picker & Presets */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#252b28] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#4b6b5b]" />
              <span>Date</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Today', val: todayStr },
                { label: 'Tomorrow', val: tomorrowStr },
                { label: 'In 2 days', val: twoDaysStr },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setScheduledDate(preset.val)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    scheduledDate === preset.val
                      ? 'bg-[#4b6b5b] border-[#4b6b5b] text-white'
                      : 'bg-[#f7f8f5] border-[#dfe6e0] hover:bg-[#e9f0eb] text-[#252b28]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              <input
                type="date"
                aria-label="Custom date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="bg-[#f7f8f5] border border-[#dfe6e0] rounded-xl px-3 py-1.5 text-xs text-[#252b28] focus:outline-none focus:ring-2 focus:ring-[#4b6b5b]"
              />
            </div>
          </div>

          {/* Time Picker & Presets */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#252b28] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#4b6b5b]" />
              <span>Time</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { label: '9:00 AM', val: '09:00' },
                { label: '2:00 PM', val: '14:00' },
                { label: '6:00 PM', val: '18:00' },
                { label: '8:00 PM', val: '20:00' },
              ].map((t) => (
                <button
                  key={t.val}
                  type="button"
                  onClick={() => setScheduledTime(t.val)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    scheduledTime === t.val
                      ? 'bg-[#4b6b5b] border-[#4b6b5b] text-white'
                      : 'bg-[#f7f8f5] border-[#dfe6e0] hover:bg-[#e9f0eb] text-[#252b28]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
              <input
                type="time"
                aria-label="Custom time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="bg-[#f7f8f5] border border-[#dfe6e0] rounded-xl px-3 py-1.5 text-xs text-[#252b28] focus:outline-none focus:ring-2 focus:ring-[#4b6b5b]"
              />
            </div>
          </div>

          {/* Priority Select */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#252b28] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#b8893d]" />
              <span>Priority</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as PriorityType[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`py-2 rounded-xl text-xs font-bold capitalize border transition-all ${
                    priority === p
                      ? p === 'high'
                        ? 'bg-[#fbe9e4] border-[#e06d53] text-[#b84c39]'
                        : p === 'medium'
                        ? 'bg-[#f8efdf] border-[#b8893d] text-[#8a6523]'
                        : 'bg-[#e8f0eb] border-[#6c8c79] text-[#395747]'
                      : 'border-[#dfe6e0] bg-[#f7f8f5] text-[#636e68] hover:border-[#c2d2ca]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Category Select */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#252b28] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#4b6b5b]" />
              <span>Category</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCategory(c.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    category === c.value
                      ? c.activeClass
                      : 'border-[#dfe6e0] bg-[#f7f8f5] text-[#636e68] hover:border-[#c2d2ca]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reminder Toggle */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#f7f8f5] border border-[#dfe6e0]">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-[#4b6b5b]" />
              <span className="text-xs font-semibold text-[#252b28]">Push reminder alert</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reminder}
              aria-label="Toggle push reminder alert"
              onClick={() => setReminder(!reminder)}
              className={`w-11 h-6 rounded-full transition-colors relative ${
                reminder ? 'bg-[#4b6b5b]' : 'bg-[#cfd7d1]'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                  reminder ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        {saveError && <p className="text-xs text-[#b84c39] font-medium px-6 pb-2" role="alert">{saveError}</p>}
        <div className="p-4 px-6 border-t border-[#e8ede8] bg-[#f7f8f5] flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="flex-1 py-3 rounded-xl border border-[#dfe6e0] bg-white text-[#252b28] hover:bg-[#f0f3f0] font-semibold text-xs transition-colors"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !title.trim()}
            className="flex-1 py-3 rounded-xl bg-[#4b6b5b] hover:bg-[#395747] disabled:opacity-50 text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-1.5 transition-all active:scale-95"
          >
            <Check className="w-4 h-4" />
            <span>{isSaving ? 'Saving…' : 'Save task'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
