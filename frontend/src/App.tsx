import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import './App.css';
import { Check, ChevronRight, MessageCircle, Plus, Settings, X, Mic, Download, Bell, Sparkles } from 'lucide-react';
import { FrontFixDrawer } from './features/frontfix';
import { VoiceRecorder, TaskConfirmModal, TaskList, useTaskReminders, useTasks } from './features/tasks';
import type { Task, ExtractedTask, TaskCreateInput, PriorityType, CategoryType } from './features/tasks';
import { AuthGateDesign as AuthGate, UserProfileMenu, authService } from './features/auth';
import type { User } from './features/auth';
import { SettingsModal, InstallPwaBanner, ToastReminder, ErrorBoundary, errorTelemetry, type CapturedError } from './shared';
import aivantaLogo from './assets/Aivanta-Logo.png';

interface TaskFormValues {
  title: string;
  description: string;
  date: string;
  time: string;
  priority: PriorityType;
  category: CategoryType;
  reminder_required: boolean;
}

const emptyForm: TaskFormValues = {
  title: '',
  description: '',
  date: '',
  time: '',
  priority: 'medium',
  category: 'general',
  reminder_required: true,
};

interface AppContentProps {
  isFrontFixOpen: boolean;
  setIsFrontFixOpen: (open: boolean) => void;
  frontFixError: CapturedError | null;
  setFrontFixError: (err: CapturedError | null) => void;
}

const AppContent = ({
  isFrontFixOpen,
  setIsFrontFixOpen,
  frontFixError,
  setFrontFixError,
}: AppContentProps) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => authService.getStoredUser());
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [extractedTask, setExtractedTask] = useState<ExtractedTask | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [errorCount, setErrorCount] = useState<number>(() => errorTelemetry.getErrorCount());
  const [isAssistantPromptVisible, setIsAssistantPromptVisible] = useState(true);
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [form, setForm] = useState<TaskFormValues>(emptyForm);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [today] = useState(() => new Date().toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric',
  }));

  // Custom hook for tasks state and actions
  const {
    tasks,
    setTasks,
    tasksLoadError,
    deletingIds,
    pendingCount,
    handleConfirmTask,
    handleToggleTask,
    handleDeleteTask,
    handleCompleteFromReminder,
    handleToggleReminder,
    createManualTask,
    updateManualTask,
  } = useTasks(currentUser);

  const reminders = useTaskReminders(tasks, handleCompleteFromReminder);

  useEffect(() => {
    return errorTelemetry.subscribe((errors) => {
      setErrorCount(errors.length);
    });
  }, []);

  useEffect(() => {
    if (!isVoiceOpen && !isTaskFormOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isVoiceOpen) setIsVoiceOpen(false);
        if (isTaskFormOpen && !isSaving) setIsTaskFormOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVoiceOpen, isTaskFormOpen, isSaving]);

  // Check auth session on startup
  useEffect(() => {
    let active = true;
    authService.getCurrentUser()
      .then((user) => {
        if (active && user) {
          setCurrentUser(user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await authService.logout();
    setCurrentUser(null);
    setTasks([]);
  };

  const openFrontFix = () => {
    setIsAssistantPromptVisible(false);
    setFrontFixError(errorTelemetry.getLatestError());
    setIsFrontFixOpen(true);
  };

  const handleTaskExtracted = (extracted: ExtractedTask) => {
    setIsVoiceOpen(false);
    setExtractedTask(extracted);
  };

  const handleConfirmExtractedTask = async (taskInput: TaskCreateInput) => {
    await handleConfirmTask(taskInput);
    setExtractedTask(null);
  };

  const handleHeaderNotificationClick = () => {
    if (reminders.permission !== 'granted') {
      void reminders.requestPermission();
    } else {
      reminders.testChime();
    }
  };

  const openTaskForm = (task?: Task) => {
    setEditingTask(task ?? null);
    setForm(task ? {
      title: task.title,
      description: task.description ?? '',
      date: task.scheduled_date ?? '',
      time: task.scheduled_time ?? '',
      priority: task.priority,
      category: task.category,
      reminder_required: task.reminder_required,
    } : emptyForm);
    setFormError('');
    setIsTaskFormOpen(true);
  };

  const saveManualTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setFormError('Add a title before saving.');
      return;
    }

    setIsSaving(true);
    setFormError('');
    const values: TaskCreateInput = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      scheduled_date: form.date || null,
      scheduled_time: form.time || null,
      priority: form.priority,
      category: form.category,
      reminder_required: form.reminder_required,
    };

    try {
      if (editingTask) {
        await updateManualTask(editingTask.id, values);
      } else {
        await createManualTask(values);
      }
      setIsTaskFormOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not save this task.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-[#f7f8f5] flex flex-col items-center justify-center p-4">
        <div className="w-14 h-14 rounded-2xl bg-[#4b6b5b] flex items-center justify-center shadow-xl shadow-[#4b6b5b]/20 animate-pulse">
          <span className="text-white font-extrabold text-2xl">V</span>
        </div>
        <p className="text-xs text-[#66716b] mt-4 font-medium tracking-wide">Connecting to VocaTask AI...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthGate
        onAuthenticated={(user) => {
          setCurrentUser(user);
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      {/* Proactive FrontFix invitation only surfaces automatically when an error is detected */}
      {!isFrontFixOpen && isAssistantPromptVisible && errorCount > 0 && (
        <div className="frontfix-assistant-popover" role="region" aria-label="FrontFix AI invitation">
          <button
            className="frontfix-assistant-message"
            onClick={openFrontFix}
            aria-label={`Chat with FrontFix about ${errorCount} detected issue${errorCount === 1 ? '' : 's'}`}
          >
            <span className="frontfix-assistant-avatar" aria-hidden="true">👩‍💻</span>
            <span className="frontfix-assistant-copy">
              <span className="frontfix-assistant-title">
                I spotted {errorCount} issue{errorCount === 1 ? '' : 's'}
              </span>
              <span className="frontfix-assistant-text">
                Tell me what you’re seeing and I’ll help you fix it.
              </span>
              <span className="frontfix-assistant-cta">Diagnose now <ChevronRight size={14} /></span>
            </span>
          </button>
          <button
            className="frontfix-assistant-dismiss"
            onClick={() => setIsAssistantPromptVisible(false)}
            aria-label="Dismiss FrontFix invitation"
            title="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      )}
      <button
        className={`frontfix-left-dock-btn ${errorCount > 0 ? 'has-errors' : ''}`}
        onClick={openFrontFix}
        aria-label="Open FrontFix AI Chatbot"
        title={errorCount > 0 ? `${errorCount} frontend issue(s) detected - click to fix` : 'Open FrontFix AI Diagnostic Chatbot'}
      >
        <span className="frontfix-dock-icon"><MessageCircle size={19} strokeWidth={2.2} /></span>
        <span className="frontfix-dock-text">FrontFix AI</span>
        <span className={`frontfix-dock-badge ${errorCount > 0 ? 'has-errors' : ''}`}>
          {errorCount > 0 ? `${errorCount} ISSUE${errorCount > 1 ? 'S' : ''}` : 'CHAT'}
        </span>
      </button>
      <header className="header">
        <div className="brand">
          <a href="#tasks" className="brand-logo-link" aria-label="VocaTask home" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none' }}>
            <span className="brand-mark">V</span>
            <span className="brand-name" style={{ color: 'var(--text)', fontWeight: 720 }}>VocaTask</span>
          </a>
          <span className="brand-text">
            <a href="https://aivantaai.com/" target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
              <span className="brand-powered">
                Powered by <img src={aivantaLogo} alt="AiVanta" />
              </span>
            </a>
          </span>
        </div>
        <button
          className={`header-frontfix-btn ${errorCount > 0 ? 'has-errors' : ''}`}
          onClick={openFrontFix}
          aria-label="Open FrontFix AI Chatbot"
          title={errorCount > 0 ? `${errorCount} frontend error(s) intercepted - click to diagnose` : 'Open FrontFix AI Diagnostic Chatbot from left'}
        >
          <Sparkles size={15} />
          <span>FrontFix AI</span>
          {errorCount > 0 && <span className="header-error-badge">{errorCount}</span>}
        </button>
        <div className="header-actions">
          <button
            className="icon-button header-notifications"
            onClick={handleHeaderNotificationClick}
            aria-label="Notification Reminders"
            title={
              reminders.permission === 'granted'
                ? 'Push reminders active - Click to test chime'
                : 'Click to enable push reminders'
            }
          >
            <Bell size={18} style={{ color: reminders.permission === 'granted' ? '#4a6b5d' : undefined }} />
          </button>
          <button
            className="icon-button header-install"
            onClick={() => window.dispatchEvent(new CustomEvent('open-install-pwa'))}
            aria-label="Install App"
            title="Install VocaTask App"
          >
            <Download size={18} />
          </button>
          <button className="icon-button header-settings" onClick={() => setIsSettingsOpen(true)} aria-label="Open settings" title="Settings">
            <Settings size={18} />
          </button>
          <UserProfileMenu user={currentUser} onLogout={handleLogout} />
        </div>
      </header>

      <main className="main" id="tasks">
        <section className="welcome">
          <p className="greeting">Good day, {currentUser.name} · Your day in focus</p>
          <h1>What do you need<br className="desktop-break" /> to get done, {currentUser.name.split(' ')[0]}?</h1>
        </section>
        {tasksLoadError && <p className="form-error" role="alert">Backend connection failed: {tasksLoadError}</p>}

        <button className="voice-card" onClick={() => setIsVoiceOpen(true)}>
          <span className="voice-mic"><Mic size={25} /></span>
          <span className="voice-content">
            <strong>Tell me what to do</strong>
            <span>Speak naturally in English, Hindi, or Punjabi</span>
            <small>Voice AI will organize the details for you</small>
          </span>
          <span className="voice-arrow"><ChevronRight size={21} /></span>
        </button>

        <button className="manual-add" onClick={() => openTaskForm()}>
          <Plus size={17} /> Add new task
        </button>

        <section className="tasks-section" aria-labelledby="tasks-heading">
          <div className="section-heading">
            <div>
              <h2 id="tasks-heading">Your tasks</h2>
              <p>{today}</p>
            </div>
            <span>{pendingCount} {pendingCount === 1 ? 'task' : 'tasks'} left</span>
          </div>

          <TaskList
            tasks={tasks}
            onToggle={handleToggleTask}
            onDelete={handleDeleteTask}
            onEdit={openTaskForm}
            onToggleReminder={handleToggleReminder}
            deletingIds={deletingIds}
            onOpenVoice={() => setIsVoiceOpen(true)}
            onOpenManualAdd={() => openTaskForm()}
          />
        </section>
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        <a className="nav-item active" href="#tasks"><Check size={18} />Tasks</a>
        <button className="nav-add" onClick={() => setIsVoiceOpen(true)} aria-label="Add a task by voice" title="Add by voice"><Mic size={21} /></button>
        <button
          className="nav-item"
          onClick={openFrontFix}
          aria-label="Open FrontFix AI Chatbot"
          title="FrontFix Chatbot"
        >
          <Sparkles size={18} style={errorCount > 0 ? { color: '#ef4444' } : undefined} />
          <span>{errorCount > 0 ? `Issues (${errorCount})` : 'Chatbot'}</span>
        </button>
        <button className="nav-item" onClick={() => setIsSettingsOpen(true)}><Settings size={18} />Settings</button>
      </nav>

      {isVoiceOpen && (
        <div className="modal-overlay voice-overlay" onMouseDown={() => setIsVoiceOpen(false)}>
          <section className="voice-dialog" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()} aria-label="Create a task by voice">
            <button className="modal-close voice-close" onClick={() => setIsVoiceOpen(false)} aria-label="Close voice recorder"><X size={18} /></button>
            <VoiceRecorder onTaskExtracted={handleTaskExtracted} onOpenSettings={() => setIsSettingsOpen(true)} />
          </section>
        </div>
      )}

      {isTaskFormOpen && (
        <div className="modal-overlay" onMouseDown={() => setIsTaskFormOpen(false)}>
          <section className="task-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()} aria-labelledby="task-form-title">
            <div className="modal-header">
              <div>
                <p className="eyebrow">{editingTask ? 'Edit task' : 'New task'}</p>
                <h2 id="task-form-title">{editingTask ? 'Make an update' : 'Add a task'}</h2>
              </div>
              <button className="modal-close" onClick={() => setIsTaskFormOpen(false)} aria-label="Close task form"><X size={18} /></button>
            </div>
            <form onSubmit={saveManualTask}>
              <label>Task title<input autoFocus value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="What needs to be done?" /></label>
              <label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Add a little context (optional)" rows={3} /></label>
              <div className="form-row">
                <label>Date<input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label>
                <label>Time<input type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} /></label>
              </div>
              <div className="form-row">
                <label>Priority<select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as PriorityType })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
                <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as CategoryType })}><option value="general">General</option><option value="work">Work</option><option value="study">Study</option><option value="personal">Personal</option><option value="health">Health</option><option value="finance">Finance</option></select></label>
              </div>
              <label className="form-reminder-row">
                <input
                  type="checkbox"
                  checked={form.reminder_required}
                  onChange={(e) => setForm({ ...form, reminder_required: e.target.checked })}
                />
                <span><Bell size={15} /> Remind me when due (push notification & chime)</span>
              </label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-btn" onClick={() => setIsTaskFormOpen(false)}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={isSaving}>{isSaving ? 'Saving…' : editingTask ? 'Update task' : 'Add task'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {extractedTask && (
        <TaskConfirmModal
          extractedTask={extractedTask}
          onConfirm={handleConfirmExtractedTask}
          onCancel={() => setExtractedTask(null)}
        />
      )}

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        user={currentUser}
        onLogout={handleLogout}
      />

      <ToastReminder
        alerts={reminders.activeAlerts}
        onComplete={reminders.handleCompleteAlert}
        onSnooze={reminders.handleSnoozeAlert}
        onDismiss={reminders.handleDismissAlert}
      />

      <InstallPwaBanner />

      <FrontFixDrawer
        isOpen={isFrontFixOpen}
        onClose={() => setIsFrontFixOpen(false)}
        initialError={frontFixError}
      />
    </div>
  );
};

export const App = () => {
  const [frontFixError, setFrontFixError] = useState<CapturedError | null>(null);
  const [isFrontFixOpen, setIsFrontFixOpen] = useState(false);

  return (
    <ErrorBoundary
      onOpenFrontFix={(err) => {
        setFrontFixError(err || errorTelemetry.getLatestError());
        setIsFrontFixOpen(true);
      }}
    >
      <AppContent
        isFrontFixOpen={isFrontFixOpen}
        setIsFrontFixOpen={setIsFrontFixOpen}
        frontFixError={frontFixError}
        setFrontFixError={setFrontFixError}
      />
    </ErrorBoundary>
  );
};

export default App;
