import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { API, Method } from '../../config/Init';
import { FileText, Send, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { setTelegramStatus } from '../../store/authSlice';
import TelegramConnect from '../Auth/TelegramConnect';
import { FileThumbnail, FilePreviewModal, getFileMeta } from '../../components/Drive/FilePreview';

const Dashboard = () => {
  const [data, setData] = useState({
    telegramConnected: false,
    recentFiles: [],
    storageStats: { totalFiles: 0, usedBytes: 0, totalBytes: 0 }
  });
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const dispatch = useDispatch();

  const fetchData = useCallback(async () => {
    try {
      const dashRes = await API.getDashboard();
      if (dashRes && dashRes.data) {
        setData(dashRes.data);
        dispatch(setTelegramStatus(dashRes.data.telegramConnected));
      }

      const adminData = Method.getCookie("admindata");
      if (adminData) {
        try {
          setUser(typeof adminData === 'string' ? JSON.parse(adminData) : adminData);
        } catch (e) {
          setUser(adminData);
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

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full text-slate-500 dark:text-slate-400">Loading Dashboard...</div>;
  }

  const navigatePreview = (direction, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const files = data.recentFiles || [];
    if (files.length === 0 || !previewFile) return;

    const currentIndex = files.findIndex(f => f._id === previewFile._id);
    if (currentIndex === -1) return;

    let newIndex = currentIndex + direction;
    if (newIndex < 0) newIndex = files.length - 1;
    if (newIndex >= files.length) newIndex = 0;

    setPreviewFile(files[newIndex]);
  };

  return (
    <div className="h-full">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Welcome back, {user?.name?.split(' ')[0] || 'User'}!</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Here's an overview of your secure cloud storage.</p>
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

      {!data.telegramConnected && (
        <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Files</h3>
          <p className="text-3xl font-bold text-slate-800 dark:text-white mt-2">{data.storageStats.totalFiles}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Storage Used</h3>
          <p className="text-3xl font-bold text-slate-800 dark:text-white mt-2">{formatBytes(data.storageStats.usedBytes)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white">Recent Files</h3>
          </div>

          {data.recentFiles.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl min-h-[300px] flex items-center justify-center border-dashed transition-colors">
              <div className="text-center">
                <FileText className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-600 mb-3" />
                <p className="text-slate-500 dark:text-slate-400 text-sm">No recent files found.</p>
                <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">Uploaded files are safely stored in your Telegram Saved Messages.</p>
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
                    onClick={() => setPreviewFile(file)}
                    className="group relative bg-slate-900/60 hover:bg-slate-850 dark:bg-slate-900/70 dark:hover:bg-slate-850 border border-slate-800/90 hover:border-slate-700/80 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-200 select-none cursor-pointer h-52 sm:h-56 shadow-sm hover:shadow-xl"
                  >
                    {/* Top Row: Type Icon & Name */}
                    <div className="flex items-center gap-2 mb-2 sm:mb-2.5">
                      <div className="shrink-0">
                        <IconComponent className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${meta.bottomIconColor}`} />
                      </div>
                      <h4 className="text-xs sm:text-sm font-semibold text-slate-200 truncate flex-1 group-hover:text-primary-400 transition-colors" title={file.name}>
                        {file.name}
                      </h4>
                    </div>

                    {/* Framed Preview Viewport */}
                    <div className="flex-1 w-full rounded-xl overflow-hidden bg-slate-950/80 border border-slate-800/80 flex items-center justify-center relative cursor-pointer group-hover:border-slate-700 transition-colors">
                      <FileThumbnail file={file} />
                    </div>

                    {/* Bottom Metadata */}
                    <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400 font-medium mt-2 sm:mt-2.5 px-0.5">
                      <span>{formatBytes(file.size)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Profile & Storage</h3>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Name</p>
                <p className="text-sm font-medium text-slate-800 dark:text-white">{user?.name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Email</p>
                <p className="text-sm font-medium text-slate-800 dark:text-white">{user?.email}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Phone</p>
                <p className="text-sm font-medium text-slate-800 dark:text-white">{user?.number}</p>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Telegram Cloud</p>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold ${data.telegramConnected ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {data.telegramConnected ? 'Connected' : 'Not Connected'}
                  </span>
                  <button
                    onClick={() => setShowConnectModal(true)}
                    className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium"
                  >
                    {data.telegramConnected ? '' : 'Connect'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <TelegramConnect
        isOpen={showConnectModal}
        onClose={() => setShowConnectModal(false)}
        onSuccess={() => {
          fetchData();
        }}
        initialPhone={user?.number || ''}
      />

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onNavigate={(data.recentFiles || []).length > 1 ? navigatePreview : null}
        />
      )}
    </div>
  );
};

export default Dashboard;
