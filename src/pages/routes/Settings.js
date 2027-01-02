import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Palette,
  Send,
  SlidersHorizontal,
  Keyboard,
  Sun,
  Moon,
  CheckCircle2,
  AlertTriangle,
  User,
  ArrowRight,
  LogOut,
  Cloud,
  Layers,
  Zap,
  Bell,
  Download,
  HardDrive,
  Check
} from 'lucide-react';
import { API, Method } from '../../config/Init';
import { toggleTheme } from '../../store/themeSlice';
import { logout } from '../../store/authSlice';
import { useToast } from '../../contexts/ToastContext';
import TelegramConnect from '../Auth/TelegramConnect';
import CloudLoader from '../../components/Common/CloudLoader';
import { formatBytes } from '../../components/Drive/FilePreview';

const PREFS_KEY = 'cloudnet_prefs';

const DEFAULT_PREFS = {
  emailNotifications: true,
  downloadAlerts: true,
  uploadSound: false,
  confirmDelete: true
};

const loadPrefs = () => {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
};

const TABS = [
  { id: 'appearance', label: 'Appearance', icon: Palette, desc: 'Theme & display' },
  { id: 'telegram', label: 'Telegram Cloud', icon: Send, desc: 'Storage connection' },
  { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal, desc: 'Notifications & alerts' },
  { id: 'shortcuts', label: 'Shortcuts & Account', icon: Keyboard, desc: 'Hotkeys & sign out' }
];

const SHORTCUTS = [
  { keys: ['Ctrl', 'F'], label: 'Focus global search' },
  { keys: ['↑', '↓', 'Enter'], label: 'Navigate & open search results' },
  { keys: ['←', '→'], label: 'Previous / next file in preview' },
  { keys: ['+', '−', '0'], label: 'Zoom in, zoom out, reset image' },
  { keys: ['S'], label: 'Add / remove from Favourites' },
  { keys: ['D'], label: 'Download previewed file' },
  { keys: ['Esc'], label: 'Close modal or preview' }
];

const ToggleRow = ({ icon: Icon, iconColor = 'text-primary-400', title, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
    <div className="flex items-start gap-3 min-w-0">
      <div className={`p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0 ${iconColor}`}>
        <Icon size={16} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-800 dark:text-white">{title}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
      </div>
    </div>

    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked ? 'bg-primary-500' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

const Settings = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const isDark = useSelector(state => state.theme.mode === 'dark');

  const [activeTab, setActiveTab] = useState('appearance');
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [telegramConnected, setTelegramConnected] = useState(false);
  const [usedBytes, setUsedBytes] = useState(0);
  const [totalFiles, setTotalFiles] = useState(0);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [showTelegramModal, setShowTelegramModal] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const fetchSettingsData = useCallback(async () => {
    try {
      const [meRes, dashRes] = await Promise.all([
        API.getMe().catch(() => null),
        API.getDashboard().catch(() => null)
      ]);

      if (meRes?.data) {
        setUser(meRes.data);
        setTelegramConnected(Boolean(meRes.data.telegramConnected));
      } else {
        const raw = Method.getCookie('admindata');
        if (raw) {
          try {
            setUser(typeof raw === 'string' ? JSON.parse(raw) : raw);
          } catch {
            setUser(raw);
          }
        }
      }

      if (dashRes?.data) {
        if (meRes?.data?.telegramConnected === undefined) {
          setTelegramConnected(Boolean(dashRes.data.telegramConnected));
        }
        setUsedBytes(dashRes.data.storageStats?.usedBytes || 0);
        setTotalFiles(dashRes.data.storageStats?.totalFiles || 0);
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettingsData();
  }, [fetchSettingsData]);

  const updatePref = (key, value) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {}
    addToast({ message: 'Preference saved', type: 'success' });
  };

  const selectTheme = (targetMode) => {
    if ((targetMode === 'dark' && !isDark) || (targetMode === 'light' && isDark)) {
      dispatch(toggleTheme());
    }
  };

  const handleConfirmLogout = async () => {
    await API.Logout();
    dispatch(logout());
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <CloudLoader size="lg" text="Loading settings..." />
      </div>
    );
  }

  const initials = Method.getInitials(user?.name) || 'U';

  return (
    <div className="max-w-6xl mx-auto pb-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Settings</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Customize appearance, manage Telegram Cloud storage, and control your preferences.
          </p>
        </div>

        <Link
          to="/profile"
          className="inline-flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-primary-500/50 transition-colors self-start sm:self-auto shadow-sm"
        >
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-primary-500 to-sky-500 text-white flex items-center justify-center text-xs font-bold shrink-0">
            {initials}
          </div>
          <div className="min-w-0 pr-1">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.name || 'My Profile'}</p>
            <p className="text-[11px] text-primary-500 font-medium">View Profile</p>
          </div>
          <ArrowRight size={14} className="text-slate-400 shrink-0" />
        </Link>
      </div>

      {/* Main Split Settings Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Category Navigation */}
        <aside className="lg:col-span-3 flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-3 px-3.5 py-3 rounded-2xl text-left transition-all shrink-0 lg:w-full border cursor-pointer ${
                  active
                    ? 'bg-primary-500/10 border-primary-500/40 text-slate-900 dark:text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className={`p-2 rounded-xl shrink-0 ${active ? 'bg-primary-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
                  <Icon size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold whitespace-nowrap">{tab.label}</p>
                  <p className="hidden lg:block text-[11px] text-slate-500 dark:text-slate-400 truncate">{tab.desc}</p>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Active Panel */}
        <section className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-sm space-y-6">
          {activeTab === 'appearance' && (
            <>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Appearance</h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Choose how Cloud.net looks across all your devices.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Dark Mode Card */}
                <button
                  type="button"
                  onClick={() => selectTheme('dark')}
                  className={`group text-left rounded-2xl p-4 border-2 transition-all cursor-pointer ${
                    isDark
                      ? 'border-primary-500 bg-primary-500/5 ring-2 ring-primary-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="h-24 rounded-xl bg-[#030407] border border-slate-800 p-3 flex flex-col justify-between mb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1">
                        <span className="w-2 h-2 rounded-full bg-rose-500/70" />
                        <span className="w-2 h-2 rounded-full bg-amber-500/70" />
                        <span className="w-2 h-2 rounded-full bg-emerald-500/70" />
                      </div>
                      <span className="h-2 w-10 rounded-full bg-[#D4FF24]/80" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-2 w-3/4 rounded-full bg-slate-800" />
                      <div className="h-2 w-1/2 rounded-full bg-primary-500/60" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                      <Moon size={15} className="text-primary-400" /> Dark Mode
                    </span>
                    {isDark && (
                      <span className="w-5 h-5 rounded-full bg-primary-500 text-white flex items-center justify-center">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </button>

                {/* Light Mode Card */}
                <button
                  type="button"
                  onClick={() => selectTheme('light')}
                  className={`group text-left rounded-2xl p-4 border-2 transition-all cursor-pointer ${
                    !isDark
                      ? 'border-primary-500 bg-primary-500/5 ring-2 ring-primary-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="h-24 rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col justify-between mb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1">
                        <span className="w-2 h-2 rounded-full bg-rose-400" />
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      </div>
                      <span className="h-2 w-10 rounded-full bg-primary-500" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-2 w-3/4 rounded-full bg-slate-200" />
                      <div className="h-2 w-1/2 rounded-full bg-primary-300" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                      <Sun size={15} className="text-amber-500" /> Light Mode
                    </span>
                    {!isDark && (
                      <span className="w-5 h-5 rounded-full bg-primary-500 text-white flex items-center justify-center">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                </button>
              </div>

              {/* Account Preview */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-primary-500 to-sky-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{user?.name || 'User'}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate select-text">{user?.email || ''}</p>
                  </div>
                </div>
                <Link
                  to="/profile"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-primary-500/50 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors shrink-0"
                >
                  <User size={14} /> Edit Profile
                </Link>
              </div>
            </>
          )}

          {activeTab === 'telegram' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">Telegram Cloud Storage</h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Store unlimited files directly inside your personal Telegram Saved Messages chat.
                  </p>
                </div>
                {telegramConnected ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 text-xs font-semibold self-start">
                    <CheckCircle2 size={14} /> Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 text-xs font-semibold self-start">
                    <AlertTriangle size={14} /> Not Linked
                  </span>
                )}
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className={`p-3 rounded-2xl shrink-0 ${telegramConnected ? 'bg-emerald-500/10 text-emerald-500' : 'bg-sky-500/10 text-sky-500'}`}>
                    <Send size={20} className="-rotate-12" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {telegramConnected
                        ? `Linked to ${user?.number || 'your Telegram account'}`
                        : 'No Telegram account linked'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {telegramConnected
                        ? 'Uploads and downloads stream directly via Telegram MTProto.'
                        : 'Verify your Telegram number with a one-time OTP to enable unlimited storage.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTelegramModal(true)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors shrink-0 cursor-pointer ${
                    telegramConnected
                      ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                      : 'bg-sky-500 hover:bg-sky-600 text-white shadow-sm'
                  }`}
                >
                  {telegramConnected ? 'Re-verify OTP' : 'Connect Telegram'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <HardDrive size={18} className="text-purple-400 mb-2" />
                  <p className="text-lg font-bold text-slate-900 dark:text-white">{formatBytes(usedBytes)}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{totalFiles} active files stored</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <Layers size={18} className="text-sky-400 mb-2" />
                  <p className="text-lg font-bold text-slate-900 dark:text-white">1.5 GB Parts</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Auto-splitting for large files</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                  <Zap size={18} className="text-[#D4FF24] mb-2" />
                  <p className="text-lg font-bold text-slate-900 dark:text-white">Streaming</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Parallel MTProto transfers</p>
                </div>
              </div>
            </>
          )}

          {activeTab === 'preferences' && (
            <>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Preferences</h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Personalize notifications and everyday workspace behavior.
                </p>
              </div>

              <div className="space-y-3">
                <ToggleRow
                  icon={Bell}
                  iconColor="text-primary-400"
                  title="Email Notifications"
                  description="Receive alerts about important account and sharing updates."
                  checked={prefs.emailNotifications}
                  onChange={(v) => updatePref('emailNotifications', v)}
                />
                <ToggleRow
                  icon={Download}
                  iconColor="text-emerald-400"
                  title="Download Completion Alerts"
                  description="Show a subtle confirmation toast when downloads complete."
                  checked={prefs.downloadAlerts}
                  onChange={(v) => updatePref('downloadAlerts', v)}
                />
                <ToggleRow
                  icon={Cloud}
                  iconColor="text-sky-400"
                  title="Confirm Before Moving to Bin"
                  description="Ask for confirmation before moving files or folders to the Bin."
                  checked={prefs.confirmDelete}
                  onChange={(v) => updatePref('confirmDelete', v)}
                />
              </div>
            </>
          )}

          {activeTab === 'shortcuts' && (
            <>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Keyboard Shortcuts</h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Move faster through Cloud.net on desktop.
                </p>
              </div>

              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/50 dark:bg-slate-950/50">
                {SHORTCUTS.map((sc) => (
                  <div key={sc.label} className="flex items-center justify-between gap-4 px-4 py-3">
                    <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 font-medium">
                      {sc.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {sc.keys.map((k) => (
                        <kbd
                          key={k}
                          className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 shadow-xs"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Account Sign Out */}
              <div className="p-4 sm:p-5 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-rose-600 dark:text-rose-400">Sign Out</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Sign out of Cloud.net on this browser. Your Telegram files remain untouched.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                >
                  <LogOut size={14} /> Log Out
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      <TelegramConnect
        isOpen={showTelegramModal}
        onClose={() => setShowTelegramModal(false)}
        onSuccess={() => {
          fetchSettingsData();
        }}
        initialPhone={user?.number || ''}
      />

      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center mb-4">
                <LogOut className="text-rose-500" size={22} />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">Confirm Logout</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                Are you sure you want to log out of your account?
              </p>
              <div className="flex gap-3 w-full">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmLogout}
                  className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Yes, Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
