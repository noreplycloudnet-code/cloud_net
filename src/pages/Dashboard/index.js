import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { API, Method } from '../../config/Init';
import {
  FileText,
  Send,
  AlertTriangle,
  CheckCircle2,
  HardDrive,
  Folder,
  Users,
  Trash2,
  Star,
  ArrowRight,
  BarChart3,
  PieChart,
  TrendingUp,
  Calendar,
  Layers,
  FileCode2
} from 'lucide-react';
import { setTelegramStatus } from '../../store/authSlice';
import TelegramConnect from '../Auth/TelegramConnect';
import { FileThumbnail, FilePreviewModal, getFileMeta, formatBytes, formatDate } from '../../components/Drive/FilePreview';
import CloudLoader from '../../components/Common/CloudLoader';

const CATEGORY_COLORS = {
  images: { stroke: '#3b82f6', bar: 'bg-blue-500', dot: 'bg-blue-500', text: 'text-blue-400' },
  videos: { stroke: '#a855f7', bar: 'bg-purple-500', dot: 'bg-purple-500', text: 'text-purple-400' },
  audio: { stroke: '#ec4899', bar: 'bg-pink-500', dot: 'bg-pink-500', text: 'text-pink-400' },
  documents: { stroke: '#10b981', bar: 'bg-emerald-500', dot: 'bg-emerald-500', text: 'text-emerald-400' },
  archives: { stroke: '#f59e0b', bar: 'bg-amber-500', dot: 'bg-amber-500', text: 'text-amber-400' },
  other: { stroke: '#64748b', bar: 'bg-slate-500', dot: 'bg-slate-500', text: 'text-slate-400' }
};

const StorageDonutChart = ({ breakdown, usedBytes, totalFiles }) => {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const nonEmpty = (breakdown || []).filter(item => item.bytes > 0);
  let cumulative = 0;

  return (
    <div className="relative w-36 h-36 sm:w-40 sm:h-40 shrink-0 mx-auto">
      <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="16"
          className="text-slate-200 dark:text-slate-800"
        />
        {nonEmpty.map((item) => {
          const fraction = usedBytes > 0 ? item.bytes / usedBytes : 0;
          const dash = Math.max(fraction * circumference, 2);
          const offset = -cumulative * circumference;
          cumulative += fraction;
          const color = CATEGORY_COLORS[item.key]?.stroke || CATEGORY_COLORS.other.stroke;
          return (
            <circle
              key={item.key}
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth="16"
              strokeDasharray={`${dash} ${circumference}`}
              strokeDashoffset={offset}
              className="transition-all duration-500"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-sm sm:text-base font-bold text-slate-800 dark:text-white leading-tight">
          {formatBytes(usedBytes)}
        </span>
        <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
          {totalFiles} file{totalFiles === 1 ? '' : 's'}
        </span>
      </div>
    </div>
  );
};

const EMPTY_DATA = {
  telegramConnected: false,
  user: null,
  recentFiles: [],
  largestFiles: [],
  topFolders: [],
  topExtensions: [],
  categoryBreakdown: [],
  uploadActivity: [],
  monthlyActivity: [],
  storageStats: {
    totalFiles: 0,
    totalFolders: 0,
    usedBytes: 0,
    totalBytes: 0,
    starredCount: 0,
    starredBytes: 0,
    sharedWithMeCount: 0,
    sharedByMeCount: 0,
    binCount: 0,
    binBytes: 0,
    avgFileSize: 0,
    splitFilesCount: 0,
    filesAddedThisWeek: 0,
    filesAddedLastWeek: 0
  }
};

const Dashboard = () => {
  const [data, setData] = useState(EMPTY_DATA);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [hoveredDay, setHoveredDay] = useState(null);
  const [hoveredMonth, setHoveredMonth] = useState(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const openFileAtLocation = (file) => {
    if (!file?._id) return;
    const parentId = file.parentFolderId || null;
    try {
      if (parentId) {
        sessionStorage.setItem('cloudnet_current_folder_id', parentId);
      } else {
        sessionStorage.removeItem('cloudnet_current_folder_id');
      }
    } catch {}
    navigate(parentId ? `/folders/${parentId}` : '/folders', {
      state: { previewFileId: file._id, previewNonce: Date.now() }
    });
  };

  const fetchData = useCallback(async () => {
    try {
      const dashRes = await API.getDashboard();
      if (dashRes && dashRes.data) {
        setData({
          ...EMPTY_DATA,
          ...dashRes.data,
          storageStats: { ...EMPTY_DATA.storageStats, ...(dashRes.data.storageStats || {}) }
        });
        dispatch(setTelegramStatus(dashRes.data.telegramConnected));
        if (dashRes.data.user?.name) {
          setUser(dashRes.data.user);
        }
      }

      if (!dashRes?.data?.user?.name) {
        const adminData = Method.getCookie('admindata');
        if (adminData) {
          try {
            setUser(typeof adminData === 'string' ? JSON.parse(adminData) : adminData);
          } catch {
            setUser(adminData);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load dashboard data', err);
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleDownloadFile = async (file) => {
    try {
      const res = await API.downloadFile(file._id);
      if (res && res.data) {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', file.name);
        document.body.appendChild(link);
        link.click();
        link.parentNode.removeChild(link);
      }
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  const navigatePreview = (direction, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const files = data.recentFiles || [];
    if (files.length === 0 || !previewFile) return;

    const currentIndex = files.findIndex(f => f._id === previewFile._id);
    if (currentIndex === -1) return;

    const newIndex = (currentIndex + direction + files.length) % files.length;
    setPreviewFile(files[newIndex]);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <CloudLoader size="lg" />
      </div>
    );
  }

  const stats = data.storageStats;
  const displayUser = user || data.user || {};
  const activity = data.uploadActivity || [];
  const maxDayBytes = Math.max(...activity.map(d => d.bytes || 0), 1);
  const maxDayCount = Math.max(...activity.map(d => d.count || 0), 1);
  const weeklyFiles = activity.reduce((sum, d) => sum + (d.count || 0), 0);
  const weeklyBytes = activity.reduce((sum, d) => sum + (d.bytes || 0), 0);
  const activeBarMetric = weeklyBytes > 0 ? 'bytes' : 'count';
  const monthly = data.monthlyActivity || [];
  const maxMonthBytes = Math.max(...monthly.map(m => m.bytes || 0), 1);
  const maxMonthCount = Math.max(...monthly.map(m => m.count || 0), 1);
  const totalMonthlyBytes = monthly.reduce((sum, m) => sum + (m.bytes || 0), 0);
  const activeMonthMetric = totalMonthlyBytes > 0 ? 'bytes' : 'count';
  const largestSize = data.largestFiles?.[0]?.size || 1;
  const topFolderMaxBytes = data.topFolders?.[0]?.bytes || 1;
  const weekDiff = stats.filesAddedThisWeek - stats.filesAddedLastWeek;
  const weekDiffLabel = stats.filesAddedLastWeek > 0
    ? `${weekDiff >= 0 ? '+' : ''}${Math.round((weekDiff / stats.filesAddedLastWeek) * 100)}% vs last week`
    : `${stats.filesAddedThisWeek} added this week`;

  return (
    <div className="h-full pb-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white">
            Welcome back, {displayUser?.name?.split(' ')[0] || 'User'}!
          </h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
            Here's live analytics and activity for your cloud storage.
          </p>
        </div>

        {data.telegramConnected ? (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold self-start sm:self-auto">
            <CheckCircle2 size={14} className="text-emerald-500" />
            <span>Telegram Storage: Connected</span>
          </div>
        ) : (
          <button
            onClick={() => setShowConnectModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors shadow-sm self-start sm:self-auto"
          >
            <Send size={14} className="-rotate-12" />
            <span>Connect Telegram Storage</span>
          </button>
        )}
      </div>

      {/* Warning banner if Telegram not linked */}
      {!data.telegramConnected && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400 rounded-lg shrink-0 mt-0.5 sm:mt-0">
              <AlertTriangle size={20} />
            </div>
            <div>
              <h4 className="font-semibold text-amber-900 dark:text-amber-200 text-sm">Telegram Cloud Storage Not Linked</h4>
              <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                Cloud.net uploads files directly into your personal Telegram <strong>Saved Messages</strong> chat. Link your Telegram account to enable uploads.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowConnectModal(true)}
            className="shrink-0 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold transition-colors"
          >
            Link Telegram Now
          </button>
        </div>
      )}

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
        <Link
          to="/folders"
          className="group bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-primary-500/50 shadow-sm transition-all"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Files
            </span>
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
              <Folder size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-white">{stats.totalFiles}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {stats.totalFolders} folder{stats.totalFolders === 1 ? '' : 's'} in My Drive
          </p>
        </Link>

        <Link
          to="/folders"
          className="group bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-primary-500/50 shadow-sm transition-all"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Storage Used
            </span>
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
              <HardDrive size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-white">
            {formatBytes(stats.usedBytes)}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1">
            Unlimited · Telegram Cloud
          </p>
        </Link>

        <Link
          to="/shared_files"
          className="group bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-primary-500/50 shadow-sm transition-all"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Shared Items
            </span>
            <div className="p-2 rounded-lg bg-sky-500/10 text-sky-500">
              <Users size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-white">
            {stats.sharedWithMeCount + stats.sharedByMeCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {stats.sharedWithMeCount} with you · {stats.sharedByMeCount} by you
          </p>
        </Link>

        <Link
          to="/starred"
          className="group bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 shadow-sm transition-all"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Favourites
            </span>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
              <Star size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-white">
            {stats.starredCount}
          </p>
          <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-1">
            {formatBytes(stats.starredBytes)} stored
          </p>
        </Link>

        <Link
          to="/trash"
          className="group bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-rose-500/50 shadow-sm transition-all col-span-2 md:col-span-1"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Bin
            </span>
            <div className="p-2 rounded-lg bg-rose-500/10 text-rose-500">
              <Trash2 size={16} />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-white">
            {stats.binCount}
          </p>
          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium mt-1">
            {formatBytes(stats.binBytes)} in Bin
          </p>
        </Link>
      </div>

      {/* Analytics Row: Storage Breakdown Donut + 7-Day Upload Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Storage Breakdown */}
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <PieChart size={18} className="text-primary-500" />
              Storage Breakdown
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">By file type</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <StorageDonutChart
              breakdown={data.categoryBreakdown}
              usedBytes={stats.usedBytes}
              totalFiles={stats.totalFiles}
            />

            <div className="flex-1 w-full space-y-2.5">
              {(data.categoryBreakdown || []).map((cat) => {
                const palette = CATEGORY_COLORS[cat.key] || CATEGORY_COLORS.other;
                return (
                  <div key={cat.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                        <span className={`w-2.5 h-2.5 rounded-full ${palette.dot}`} />
                        {cat.label}
                        <span className="text-slate-400">({cat.count})</span>
                      </span>
                      <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatBytes(cat.bytes)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${palette.bar} transition-all duration-500`}
                        style={{ width: `${Math.min(100, cat.percent)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Upload Activity (Last 7 Days) */}
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <BarChart3 size={18} className="text-[#D4FF24]" />
              Upload Activity
            </h3>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <TrendingUp size={13} />
              {weeklyFiles} file{weeklyFiles === 1 ? '' : 's'} · {formatBytes(weeklyBytes)} (7d)
            </span>
          </div>

          <div className="flex-1 flex items-end justify-between gap-2 sm:gap-3 min-h-[170px] pt-6 px-1">
            {activity.map((day) => {
              const rawRatio = activeBarMetric === 'bytes'
                ? (day.bytes || 0) / maxDayBytes
                : (day.count || 0) / maxDayCount;
              const barPct = day.count > 0 || day.bytes > 0 ? Math.max(8, Math.round(rawRatio * 100)) : 3;
              const isHovered = hoveredDay === day.date;

              return (
                <div
                  key={day.date}
                  className="flex-1 flex flex-col items-center h-full justify-end group relative"
                  onMouseEnter={() => setHoveredDay(day.date)}
                  onMouseLeave={() => setHoveredDay(null)}
                >
                  {isHovered && (
                    <div className="absolute -top-2 -translate-y-full px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-[10px] font-medium whitespace-nowrap shadow-xl border border-slate-700 z-10 pointer-events-none">
                      <div className="font-bold">{day.date}</div>
                      <div className="text-slate-300">
                        {day.count} file{day.count === 1 ? '' : 's'} · {formatBytes(day.bytes)}
                      </div>
                    </div>
                  )}

                  <div className="w-full max-w-[38px] h-32 flex items-end rounded-t-lg bg-slate-100 dark:bg-slate-800/50 overflow-hidden">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        day.count > 0 || day.bytes > 0
                          ? 'bg-gradient-to-t from-primary-600 to-[#D4FF24] group-hover:brightness-110'
                          : 'bg-slate-200 dark:bg-slate-700/60'
                      }`}
                      style={{ height: `${barPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-2">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Secondary Analytics Row: 6-Month Growth + Quick Insights & File Formats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 6-Month Storage Growth */}
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Calendar size={18} className="text-sky-400" />
              6-Month Upload Trend
            </h3>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {weekDiffLabel}
            </span>
          </div>

          <div className="flex-1 flex items-end justify-between gap-2 sm:gap-4 min-h-[160px] pt-6 px-1">
            {monthly.map((m) => {
              const ratio = activeMonthMetric === 'bytes'
                ? (m.bytes || 0) / maxMonthBytes
                : (m.count || 0) / maxMonthCount;
              const pct = m.count > 0 || m.bytes > 0 ? Math.max(8, Math.round(ratio * 100)) : 3;
              const isHovered = hoveredMonth === m.key;
              return (
                <div
                  key={m.key}
                  className="flex-1 flex flex-col items-center h-full justify-end group relative"
                  onMouseEnter={() => setHoveredMonth(m.key)}
                  onMouseLeave={() => setHoveredMonth(null)}
                >
                  {isHovered && (
                    <div className="absolute -top-2 -translate-y-full px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-[10px] font-medium whitespace-nowrap shadow-xl border border-slate-700 z-10 pointer-events-none">
                      <div className="font-bold">{m.label} {m.year}</div>
                      <div className="text-slate-300">
                        {m.count} file{m.count === 1 ? '' : 's'} · {formatBytes(m.bytes)}
                      </div>
                    </div>
                  )}
                  <div className="w-full max-w-[44px] h-28 flex items-end rounded-t-lg bg-slate-100 dark:bg-slate-800/50 overflow-hidden">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        m.count > 0 || m.bytes > 0
                          ? 'bg-gradient-to-t from-sky-600 to-cyan-400 group-hover:brightness-110'
                          : 'bg-slate-200 dark:bg-slate-700/60'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-2">
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* File Formats & Quick Insights */}
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <FileCode2 size={18} className="text-emerald-400" />
              File Formats & Insights
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">Active files</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">Avg Size</p>
              <p className="text-sm sm:text-base font-bold text-slate-800 dark:text-white mt-1 tabular-nums">
                {formatBytes(stats.avgFileSize)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">This Week</p>
              <p className="text-sm sm:text-base font-bold text-slate-800 dark:text-white mt-1 tabular-nums">
                {stats.filesAddedThisWeek}
                <span className="text-[10px] font-medium text-slate-400 ml-1">files</span>
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1">
                <Layers size={10} /> Split Files
              </p>
              <p className="text-sm sm:text-base font-bold text-slate-800 dark:text-white mt-1 tabular-nums">
                {stats.splitFilesCount}
                <span className="text-[10px] font-medium text-slate-400 ml-1">&gt;1.5 GB</span>
              </p>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              Top Extensions
            </p>
            {(data.topExtensions || []).length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No file formats yet.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {data.topExtensions.map((item) => (
                  <div
                    key={item.ext}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-800 dark:text-white">.{item.ext}</span>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                        {item.count} file{item.count === 1 ? '' : 's'}
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-primary-500 dark:text-[#D4FF24] tabular-nums">
                      {formatBytes(item.bytes)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Files + Largest Files & Top Folders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white">Recent Files</h3>
            <Link
              to="/folders"
              className="text-xs font-semibold text-primary-500 hover:text-primary-400 inline-flex items-center gap-1"
            >
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {data.recentFiles.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl min-h-[280px] flex items-center justify-center border-dashed transition-colors">
              <div className="text-center p-6">
                <FileText className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-600 mb-3" />
                <p className="text-slate-500 dark:text-slate-400 text-sm">No recent files found.</p>
                <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">
                  Uploaded files are safely stored in your Telegram Saved Messages.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {data.recentFiles.map((file, i) => {
                const meta = getFileMeta(file);
                const IconComponent = meta.Icon;
                return (
                  <div
                    key={file._id || i}
                    onClick={() => openFileAtLocation(file)}
                    className="group relative bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700/80 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-200 select-none cursor-pointer h-52 sm:h-56 shadow-sm hover:shadow-xl"
                  >
                    <div className="flex items-center gap-2 mb-2 sm:mb-2.5">
                      <IconComponent className={`w-4 h-4 shrink-0 ${meta.bottomIconColor}`} />
                      <h4 className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 truncate flex-1 group-hover:text-primary-400 transition-colors" title={file.name}>
                        {file.name}
                      </h4>
                    </div>

                    <div className="flex-1 w-full rounded-xl overflow-hidden bg-slate-950/80 border border-slate-800/80 flex items-center justify-center relative">
                      <FileThumbnail file={file} />
                    </div>

                    <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-2 px-0.5">
                      <span>{formatBytes(file.size)}</span>
                      <span>{formatDate(file.createdAt || file.updatedAt)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-6">
          {/* Largest Files */}
          <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4">Largest Files</h3>
            {(data.largestFiles || []).length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No files uploaded yet.</p>
            ) : (
              <div className="space-y-3">
                {data.largestFiles.map((file) => {
                  const meta = getFileMeta(file);
                  const Icon = meta.Icon;
                  const pct = Math.max(4, Math.round(((file.size || 0) / largestSize) * 100));
                  return (
                    <button
                      key={file._id}
                      type="button"
                      onClick={() => openFileAtLocation(file)}
                      className="w-full text-left group space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 shrink-0 ${meta.bottomIconColor}`} />
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate flex-1 group-hover:text-primary-400 transition-colors">
                          {file.name}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {formatBytes(file.size)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary-500 group-hover:bg-[#D4FF24] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Top Folders by Storage */}
          <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-800 dark:text-white">Top Folders</h3>
              <Link to="/folders" className="text-[11px] font-semibold text-primary-500 hover:text-primary-400">
                Browse
              </Link>
            </div>
            {(data.topFolders || []).length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No folders with files yet.</p>
            ) : (
              <div className="space-y-3">
                {data.topFolders.map((folder) => {
                  const pct = Math.max(4, Math.round(((folder.bytes || 0) / topFolderMaxBytes) * 100));
                  return (
                    <Link
                      key={folder._id}
                      to={`/folders/${folder._id}`}
                      className="block group space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <Folder
                          className="w-4 h-4 fill-current shrink-0"
                          style={{ color: folder.color || '#9aa0a6' }}
                        />
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate flex-1 group-hover:text-primary-400 transition-colors">
                          {folder.name}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {folder.fileCount}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {formatBytes(folder.bytes)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-500 group-hover:bg-[#D4FF24] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <TelegramConnect
        isOpen={showConnectModal}
        onClose={() => setShowConnectModal(false)}
        onSuccess={() => {
          fetchData();
        }}
        initialPhone={displayUser?.number || ''}
      />

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onNavigate={(data.recentFiles || []).length > 1 ? navigatePreview : null}
          onDownload={handleDownloadFile}
        />
      )}
    </div>
  );
};

export default Dashboard;
