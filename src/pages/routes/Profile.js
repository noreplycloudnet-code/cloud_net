import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  User,
  Mail,
  Phone,
  Calendar,
  Send,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
  Folder,
  Star,
  Users,
  Edit3,
  Check,
  X,
  Settings as SettingsIcon,
  LogOut,
  ArrowRight,
  Copy,
  Shield
} from 'lucide-react';
import { API, Method } from '../../config/Init';
import { useToast } from '../../contexts/ToastContext';
import { logout } from '../../store/authSlice';
import TelegramConnect from '../Auth/TelegramConnect';
import CloudLoader from '../../components/Common/CloudLoader';
import { formatBytes, formatDate } from '../../components/Drive/FilePreview';

const CATEGORY_BAR_COLORS = {
  images: 'bg-blue-500',
  videos: 'bg-purple-500',
  audio: 'bg-pink-500',
  documents: 'bg-emerald-500',
  archives: 'bg-amber-500',
  other: 'bg-slate-500'
};

const Profile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [telegramConnected, setTelegramConnected] = useState(false);
  const [stats, setStats] = useState({
    totalFiles: 0,
    totalFolders: 0,
    usedBytes: 0,
    starredCount: 0,
    starredBytes: 0,
    sharedWithMeCount: 0,
    sharedByMeCount: 0
  });
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);

  // Edit profile state
  const [isEditing, setIsEditing] = useState(false);
  const [formName, setFormName] = useState('');
  const [formNumber, setFormNumber] = useState('');
  const [saving, setSaving] = useState(false);

  // Modals
  const [showTelegramModal, setShowTelegramModal] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const [meRes, dashRes] = await Promise.all([
        API.getMe().catch(() => null),
        API.getDashboard().catch(() => null)
      ]);

      let profileUser = meRes?.data || null;
      if (!profileUser) {
        const raw = Method.getCookie('admindata');
        if (raw) {
          try {
            profileUser = typeof raw === 'string' ? JSON.parse(raw) : raw;
          } catch {
            profileUser = raw;
          }
        }
      }

      if (profileUser) {
        setUser(profileUser);
        setFormName(profileUser.name || '');
        setFormNumber(profileUser.number || '');
        setTelegramConnected(Boolean(profileUser.telegramConnected ?? dashRes?.data?.telegramConnected));
      }

      if (dashRes?.data) {
        if (dashRes.data.storageStats) setStats(prev => ({ ...prev, ...dashRes.data.storageStats }));
        if (Array.isArray(dashRes.data.categoryBreakdown)) setCategoryBreakdown(dashRes.data.categoryBreakdown);
        if (meRes?.data?.telegramConnected === undefined) {
          setTelegramConnected(Boolean(dashRes.data.telegramConnected));
        }
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const trimmedName = formName.trim();
    const trimmedNumber = formNumber.trim();
    if (!trimmedName) {
      addToast({ message: 'Name cannot be empty', type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await API.updateUserProfile({ name: trimmedName, number: trimmedNumber });
      if (res?.status === 200) {
        const updated = {
          ...user,
          name: res.data?.name || trimmedName,
          number: res.data?.number ?? trimmedNumber
        };
        setUser(updated);
        setIsEditing(false);

        // Keep admindata cookie in sync so Header & Sidebar update immediately
        try {
          const rawCookie = Method.getCookie('admindata');
          const parsedCookie = typeof rawCookie === 'string' ? JSON.parse(rawCookie) : (rawCookie || {});
          Method.setCookie('admindata', { ...parsedCookie, name: updated.name, number: updated.number }, 30 * 24 * 60);
        } catch {}

        window.dispatchEvent(new CustomEvent('cloudnet:profile-updated', { detail: updated }));
        addToast({ message: 'Profile updated successfully', type: 'success' });
      } else {
        addToast({ message: res?.message || 'Failed to update profile', type: 'error' });
      }
    } catch (err) {
      addToast({ message: 'Failed to update profile', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setFormName(user?.name || '');
    setFormNumber(user?.number || '');
    setIsEditing(false);
  };

  const handleCopyEmail = async () => {
    if (!user?.email) return;
    try {
      await navigator.clipboard.writeText(user.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {}
  };

  const handleConfirmLogout = async () => {
    await API.Logout();
    dispatch(logout());
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <CloudLoader size="lg" text="Loading profile..." />
      </div>
    );
  }

  const initials = Method.getInitials(user?.name) || 'U';
  const sharedTotal = (stats.sharedWithMeCount || 0) + (stats.sharedByMeCount || 0);
  const nonEmptyCategories = categoryBreakdown.filter(c => c.bytes > 0);

  return (
    <div className="max-w-6xl mx-auto pb-8 space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        {/* Decorative top gradient banner */}
        <div className="h-28 sm:h-36 w-full bg-gradient-to-r from-primary-600/35 via-sky-500/20 to-[#D4FF24]/25 relative">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(21,88,201,0.35),transparent_55%),radial-gradient(circle_at_85%_30%,rgba(212,255,36,0.22),transparent_45%)]" />
        </div>

        <div className="px-5 sm:px-8 pb-6 -mt-12 sm:-mt-14 relative flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
            <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-3xl bg-gradient-to-br from-primary-500 to-sky-500 text-white flex items-center justify-center text-3xl sm:text-4xl font-bold shadow-xl ring-4 ring-white dark:ring-slate-900 shrink-0">
              {initials}
            </div>

            <div className="pb-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white truncate">
                  {user?.name || 'User'}
                </h1>
                {telegramConnected ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                    <CheckCircle2 size={12} /> Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 text-[11px] font-semibold">
                    <AlertTriangle size={12} /> Telegram Unlinked
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {user?.email && (
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Mail size={14} className="text-slate-400 shrink-0" />
                    <span className="truncate select-text">{user.email}</span>
                  </span>
                )}
                {user?.createdAt && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar size={14} className="text-slate-400 shrink-0" />
                    Joined {formatDate(user.createdAt)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs sm:text-sm font-semibold transition-colors shadow-sm cursor-pointer"
              >
                <Edit3 size={15} />
                Edit Profile
              </button>
            )}
            <Link
              to="/settings"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors border border-slate-200 dark:border-slate-700"
            >
              <SettingsIcon size={15} />
              Settings
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link
          to="/folders"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-primary-500/50 rounded-2xl p-4 sm:p-5 transition-all shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Files
            </span>
            <span className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
              <Folder size={15} />
            </span>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalFiles}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {stats.totalFolders} folder{stats.totalFolders === 1 ? '' : 's'}
          </p>
        </Link>

        <Link
          to="/folders"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500/50 rounded-2xl p-4 sm:p-5 transition-all shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Storage Used
            </span>
            <span className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
              <HardDrive size={15} />
            </span>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{formatBytes(stats.usedBytes)}</p>
          <p className="text-[11px] text-emerald-500 font-medium mt-0.5">Unlimited on Telegram</p>
        </Link>

        <Link
          to="/starred"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 rounded-2xl p-4 sm:p-5 transition-all shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Favourites
            </span>
            <span className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
              <Star size={15} />
            </span>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.starredCount}</p>
          <p className="text-[11px] text-amber-500 font-medium mt-0.5">{formatBytes(stats.starredBytes)} stored</p>
        </Link>

        <Link
          to="/shared_files"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-500/50 rounded-2xl p-4 sm:p-5 transition-all shadow-sm"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Shared
            </span>
            <span className="p-2 rounded-lg bg-sky-500/10 text-sky-500">
              <Users size={15} />
            </span>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{sharedTotal}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {stats.sharedWithMeCount} with you · {stats.sharedByMeCount} by you
          </p>
        </Link>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Account Information / Edit Form */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Personal Information</h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {isEditing ? 'Update your display name and phone number.' : 'Your account identity across Cloud.net.'}
              </p>
            </div>
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="text-xs font-semibold text-primary-500 hover:text-primary-400 inline-flex items-center gap-1 cursor-pointer"
              >
                <Edit3 size={13} /> Edit
              </button>
            )}
          </div>

          {isEditing ? (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/40 focus:border-primary-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    value={formNumber}
                    onChange={(e) => setFormNumber(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/40 focus:border-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Email Address <span className="normal-case font-normal text-slate-400">(read-only)</span>
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition-colors cursor-pointer"
                >
                  <X size={15} /> Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {saving ? <CloudLoader size="xs" /> : <Check size={15} />}
                  Save Changes
                </button>
              </div>
            </form>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-sm">
                  <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <User size={16} />
                  </div>
                  <span>Full Name</span>
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white text-right">
                  {user?.name || '—'}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-sm">
                  <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <Mail size={16} />
                  </div>
                  <span>Email Address</span>
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white truncate select-text">
                    {user?.email || '—'}
                  </span>
                  {user?.email && (
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-primary-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                      title={copiedEmail ? 'Copied!' : 'Copy email'}
                    >
                      {copiedEmail ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    </button>
                  )}
                </div>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-sm">
                  <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <Phone size={16} />
                  </div>
                  <span>Phone Number</span>
                </div>
                <span className="text-sm font-semibold text-slate-900 dark:text-white text-right select-text">
                  {user?.number || 'Not added'}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-sm">
                  <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
                    <Shield size={16} />
                  </div>
                  <span>Account Status</span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Active
                </span>
              </div>

              {user?.createdAt && (
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 text-sm">
                    <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
                      <Calendar size={16} />
                    </div>
                    <span>Member Since</span>
                  </div>
                  <span className="text-sm font-semibold text-slate-900 dark:text-white text-right">
                    {formatDate(user.createdAt)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Storage Mix Bar */}
          {nonEmptyCategories.length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Storage Mix
                </span>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {formatBytes(stats.usedBytes)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                {nonEmptyCategories.map((cat) => (
                  <div
                    key={cat.key}
                    className={`${CATEGORY_BAR_COLORS[cat.key] || CATEGORY_BAR_COLORS.other} h-full transition-all duration-500`}
                    style={{ width: `${Math.max(2, cat.percent)}%` }}
                    title={`${cat.label}: ${formatBytes(cat.bytes)} (${cat.percent}%)`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
                {nonEmptyCategories.map((cat) => (
                  <span key={cat.key} className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className={`w-2 h-2 rounded-full ${CATEGORY_BAR_COLORS[cat.key] || CATEGORY_BAR_COLORS.other}`} />
                    {cat.label}: <strong className="text-slate-700 dark:text-slate-200">{formatBytes(cat.bytes)}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Telegram Card + Quick Links */}
        <div className="space-y-6">
          {/* Telegram Storage Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center gap-3 mb-3">
              <div className={`p-2.5 rounded-xl ${telegramConnected ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                <Send size={18} className="-rotate-12" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Telegram Cloud</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {telegramConnected ? 'Saved Messages linked' : 'Action required'}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
              {telegramConnected
                ? `Your files are safely stored via MTProto on ${user?.number || 'your linked Telegram account'}.`
                : 'Link your Telegram number to upload and access unlimited cloud files.'}
            </p>
            <button
              type="button"
              onClick={() => setShowTelegramModal(true)}
              className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                telegramConnected
                  ? 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                  : 'bg-sky-500 hover:bg-sky-600 text-white shadow-sm'
              }`}
            >
              {telegramConnected ? 'Re-verify Telegram' : 'Connect Telegram'}
            </button>
          </div>

          {/* Quick Actions */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Quick Links</h3>
            <div className="space-y-1.5">
              {[
                { label: 'My Drive', to: '/folders', icon: Folder },
                { label: 'Favourites', to: '/starred', icon: Star },
                { label: 'Shared Files', to: '/shared_files', icon: Users },
                { label: 'Settings', to: '/settings', icon: SettingsIcon }
              ].map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 text-sm text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon size={16} className="text-slate-400" />
                      {link.label}
                    </span>
                    <ArrowRight size={14} className="text-slate-400" />
                  </Link>
                );
              })}

              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-sm text-rose-500 font-medium transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <LogOut size={16} />
                  Log Out
                </span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <TelegramConnect
        isOpen={showTelegramModal}
        onClose={() => setShowTelegramModal(false)}
        onSuccess={() => {
          loadProfile();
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

export default Profile;
