import React, { useState, useEffect } from 'react';
import {
  X, Key, Check, ExternalLink, ShieldCheck, Sparkles,
  Bell, Volume2, Server, User as UserIcon, LogOut,
} from 'lucide-react';
import { api } from '../services/api';
import {
  getNotificationPermission,
  requestNotificationPermission,
  playReminderChime,
} from '../services/notificationService';
import type { User } from '../../features/auth';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: User | null;
  onLogout?: () => void;
}

type TabType = 'keys' | 'notifications' | 'account';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('keys');

  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    getNotificationPermission
  );
  const [serverStatus, setServerStatus] = useState<{
    backend_ai_configured: boolean;
    provider: string;
    has_gemini: boolean;
    has_openai: boolean;
    has_groq: boolean;
    has_elevenlabs?: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      api.getVoiceStatus().then(setServerStatus).catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleEnableNotifications = async () => {
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
  };

  const keyItems = [
    {
      id: 'gemini',
      name: 'Google Gemini Key',
      prefix: 'AIz',
      isChanged: Boolean(serverStatus?.has_gemini || localStorage.getItem('gemini_api_key')),
      url: 'https://aistudio.google.com/app/apikey',
      urlLabel: 'Google AI Studio',
    },
    {
      id: 'groq',
      name: 'Groq API Key (Llama 3.3 70B)',
      prefix: 'gsk',
      isChanged: Boolean(serverStatus?.has_groq || localStorage.getItem('groq_api_key')),
      url: 'https://console.groq.com/keys',
      urlLabel: 'Get free key',
    },
    {
      id: 'openai',
      name: 'OpenAI API Key (Optional)',
      prefix: 'sk-',
      isChanged: Boolean(serverStatus?.has_openai || localStorage.getItem('openai_api_key')),
      url: 'https://platform.openai.com/api-keys',
      urlLabel: 'OpenAI Console',
    },
    {
      id: 'elevenlabs',
      name: 'ElevenLabs Key (Scribe STT)',
      prefix: 'sk_',
      isChanged: Boolean(serverStatus?.has_elevenlabs || localStorage.getItem('elevenlabs_api_key')),
      url: 'https://elevenlabs.io/app/settings/api-keys',
      urlLabel: 'ElevenLabs Keys',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#252b28]/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#dfe6e0] rounded-3xl w-full max-w-md overflow-hidden shadow-[0_24px_64px_rgba(37,43,40,0.2)] flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e8ede8] flex items-center justify-between bg-[#f7f8f5] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#e9f0eb] border border-[#cad9cf] flex items-center justify-center text-[#4b6b5b]">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h3 id="settings-modal-title" className="text-sm font-bold text-[#252b28] leading-tight">Settings</h3>
              <p className="text-xs text-[#636e68]">AI providers, reminders & account</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-full border border-[#dfe6e0] bg-white text-[#636e68] hover:text-[#252b28] hover:bg-[#f7f8f5] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs Bar */}
        <div className="px-4 py-2.5 bg-[#f7f8f5]/70 border-b border-[#e8ede8] shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#eef2ee] border border-[#dfe6e0] text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('keys')}
              className={`flex-1 py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'keys'
                  ? 'bg-white text-[#395747] shadow-sm'
                  : 'text-[#636e68] hover:text-[#252b28]'
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              <span>AI Keys</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className={`flex-1 py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'notifications'
                  ? 'bg-white text-[#395747] shadow-sm'
                  : 'text-[#636e68] hover:text-[#252b28]'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Reminders</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`flex-1 py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'account'
                  ? 'bg-white text-[#395747] shadow-sm'
                  : 'text-[#636e68] hover:text-[#252b28]'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Account</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1 text-[#252b28]">
          {activeTab === 'keys' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-2xl bg-[#f7f8f5] border border-[#dfe6e0] text-xs">
                <div className="flex items-center gap-2">
                  {serverStatus?.backend_ai_configured ? (
                    <Server className="w-4 h-4 text-[#4b6b5b] shrink-0" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#4b6b5b] shrink-0" />
                  )}
                  <span className="font-semibold text-[#252b28]">
                    {serverStatus?.backend_ai_configured
                      ? `Backend AI: ${serverStatus.provider.toUpperCase()}`
                      : 'Built-in multilingual parser active'}
                  </span>
                </div>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-[#e9f0eb] text-[#395747] border border-[#cad9cf]">
                  {serverStatus?.backend_ai_configured ? 'Server ready' : 'Local'}
                </span>
              </div>

              <p className="text-xs text-[#636e68] px-0.5">
                API keys are configured in server <code className="text-[#395747] font-mono font-semibold">.env</code> and stay read-only in the browser.
              </p>

              <div className="space-y-2.5">
                {keyItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-[#f7f8f5] border border-[#dfe6e0] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#252b28]">
                          {item.name}
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            item.isChanged ? 'bg-[#4b6b5b]' : 'bg-[#cbd4cd]'
                          }`}
                          title={item.isChanged ? 'Configured' : 'Not configured'}
                        />
                      </div>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-semibold text-[#4b6b5b] hover:text-[#395747] flex items-center gap-1"
                      >
                        <span>{item.urlLabel}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div className="w-full bg-white border border-[#dfe6e0] rounded-xl px-3 py-2 flex items-center select-none cursor-default">
                      <span className="font-mono text-xs font-semibold text-[#252b28]">
                        {item.prefix}
                      </span>
                      <span className="font-mono text-xs text-[#98a39c] blur-[3.5px] select-none tracking-widest pl-1 overflow-hidden truncate">
                        ••••••••••••••••••••••••••••••••
                      </span>
                    </div>

                    {item.isChanged && (
                      <div className="flex items-center gap-1 text-[11px] text-[#395747] font-semibold pt-0.5">
                        <Check className="w-3.5 h-3.5 text-[#4b6b5b] shrink-0" />
                        <span>Configured</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-[#636e68] pt-1">
                <ShieldCheck className="w-4 h-4 text-[#4b6b5b] shrink-0" />
                <span>Keys are isolated in your backend environment.</span>
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="p-4 rounded-2xl bg-[#f7f8f5] border border-[#dfe6e0] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#252b28] flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-[#4b6b5b]" />
                  <span>Push reminders & chime</span>
                </span>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                    notifPermission === 'granted'
                      ? 'bg-[#e9f0eb] text-[#395747] border-[#cad9cf]'
                      : notifPermission === 'denied'
                      ? 'bg-[#fbe9e4] text-[#b84c39] border-[#f2c4b8]'
                      : 'bg-[#f8efdf] text-[#8a6523] border-[#e7d4af]'
                  }`}
                >
                  {notifPermission === 'granted' ? 'Enabled' : notifPermission === 'denied' ? 'Blocked' : 'Needs permission'}
                </span>
              </div>

              <p className="text-xs text-[#636e68] leading-relaxed">
                Receive sound chimes and desktop notifications when tasks with reminders become due.
              </p>

              <div className="flex items-center gap-2 pt-1">
                {notifPermission !== 'granted' && (
                  <button
                    type="button"
                    onClick={handleEnableNotifications}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[#4b6b5b] hover:bg-[#395747] text-white text-xs font-semibold transition-colors"
                  >
                    Enable notifications
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => playReminderChime()}
                  className="py-2.5 px-3.5 rounded-xl bg-white border border-[#dfe6e0] hover:bg-[#e9f0eb] text-[#252b28] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#4b6b5b]" />
                  <span>Test chime</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'account' && (
            <div className="space-y-3">
              {user ? (
                <div className="p-4 rounded-2xl bg-[#f7f8f5] border border-[#dfe6e0] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-[#252b28]">{user.name}</p>
                      <p className="text-xs text-[#636e68]">{user.email || user.phone || 'Authenticated'}</p>
                    </div>
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-[#e9f0eb] text-[#395747] border border-[#cad9cf] capitalize">
                      {user.provider}
                    </span>
                  </div>

                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLogout();
                      }}
                      className="w-full py-2.5 rounded-xl border border-[#f2c4b8] bg-white text-[#b84c39] hover:bg-[#fbe9e4] font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#f7f8f5] border border-[#dfe6e0] text-center text-xs text-[#636e68]">
                  No active session.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 px-5 border-t border-[#e8ede8] bg-[#f7f8f5] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl border border-[#dfe6e0] bg-white hover:bg-[#e9f0eb] text-[#252b28] font-semibold text-xs transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
