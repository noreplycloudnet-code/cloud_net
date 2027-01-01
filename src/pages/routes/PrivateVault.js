import React, { useState, useEffect, useCallback } from 'react';
import {
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  Download,
  Trash2,
  LayoutGrid,
  List,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import { API } from '../../config/Init';
import { useVault } from '../../contexts/VaultContext';
import { useToast } from '../../contexts/ToastContext';
import MessageBox from '../../components/Common/MessageBox';
import {
  FileThumbnail,
  FileRowIcon,
  FilePreviewModal,
  getFileMeta,
  formatBytes,
  formatDate
} from '../../components/Drive/FilePreview';

const PrivateVault = () => {
  const { vaultToken, lockVault, openVault, openChangePassword } = useVault();
  const { addToast } = useToast();

  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewFile, setPreviewFile] = useState(null);
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('cloudnet_vault_view_mode') || 'grid';
    } catch {
      return 'grid';
    }
  });
  const [msgBox, setMsgBox] = useState({ isOpen: false, title: '', message: '', type: 'alert', onConfirm: null });

  const handleSetViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('cloudnet_vault_view_mode', mode);
    } catch {}
  };

  const fetchHiddenFiles = useCallback(async () => {
    if (!vaultToken) return;
    setLoading(true);
    try {
      const res = await API.getHiddenFiles(vaultToken);
      if (res?.status === 200) {
        setFiles(res.data?.files || []);
      } else if (res?.status === 403 || res?.data?.locked) {
        lockVault();
        openVault(true);
      } else {
        addToast({ message: res?.message || 'Failed to load hidden files.', type: 'error' });
      }
    } catch {
      addToast({ message: 'Failed to load hidden files.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [vaultToken, lockVault, openVault, addToast]);

  useEffect(() => {
    fetchHiddenFiles();
  }, [fetchHiddenFiles]);

  const handleDownload = async (file) => {
    try {
      const res = await API.downloadFile(file._id, vaultToken);
      if (res && res.data) {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', file.name);
        document.body.appendChild(link);
        link.click();
        link.parentNode.removeChild(link);
      } else {
        addToast({ message: 'Failed to download file.', type: 'error' });
      }
    } catch {
      addToast({ message: 'Failed to download file.', type: 'error' });
    }
  };

  const handleUnhide = async (file) => {
    const res = await API.unhideFile(file._id, vaultToken);
    if (res?.status === 200) {
      addToast({ message: `"${file.name}" restored to Drive.`, type: 'success' });
      setFiles((prev) => prev.filter((f) => f._id !== file._id));
      if (previewFile?._id === file._id) setPreviewFile(null);
    } else if (res?.status === 403) {
      lockVault();
      openVault(true);
    } else {
      addToast({ message: res?.message || 'Failed to restore file.', type: 'error' });
    }
  };

  const handleDeletePermanent = (file) => {
    setMsgBox({
      isOpen: true,
      title: 'Delete permanently?',
      message: `Are you sure you want to permanently delete "${file.name}"? This cannot be undone.`,
      type: 'confirm',
      onCancel: () => setMsgBox({ isOpen: false }),
      onConfirm: async () => {
        setMsgBox({ isOpen: false });
        const res = await API.permanentDeleteTrashFile(file._id);
        if (res?.status === 200) {
          addToast({ message: 'File permanently deleted.', type: 'success' });
          setFiles((prev) => prev.filter((f) => f._id !== file._id));
          if (previewFile?._id === file._id) setPreviewFile(null);
        } else {
          addToast({ message: res?.message || 'Failed to delete file.', type: 'error' });
        }
      },
    });
  };

  const navigatePreview = (direction, e) => {
    if (e?.stopPropagation) e.stopPropagation();
    if (!previewFile || files.length < 2) return;
    const idx = files.findIndex((f) => f._id === previewFile._id);
    if (idx === -1) return;
    const nextIdx = (idx + direction + files.length) % files.length;
    setPreviewFile(files[nextIdx]);
  };

  if (!vaultToken) return null;

  return (
    <div className="p-1 sm:p-0 h-full flex flex-col bg-transparent relative w-full text-slate-100">
      <div className="h-full flex flex-col w-full">
        <MessageBox
          isOpen={msgBox.isOpen}
          title={msgBox.title}
          message={msgBox.message}
          type={msgBox.type}
          onConfirm={msgBox.onConfirm}
          onCancel={msgBox.onCancel}
        />

        {previewFile && (
          <FilePreviewModal
            file={previewFile}
            vaultToken={vaultToken}
            onClose={() => setPreviewFile(null)}
            onNavigate={files.length > 1 ? navigatePreview : null}
            onDownload={handleDownload}
          />
        )}

        {/* Header */}
        <div className="mb-5 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-500/15 border border-primary-500/30 flex items-center justify-center text-primary-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                Hidden Folder
                <span className="text-xs font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                  {files.length}
                </span>
              </h1>
              <p className="text-xs text-slate-400">Private vault · Ctrl+Shift+H or hold profile icon to close · Refresh hides automatically</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1">
              <button
                type="button"
                onClick={() => handleSetViewMode('grid')}
                className={`p-1.5 rounded-lg transition-all ${viewMode === 'grid'
                  ? 'bg-primary-500/20 text-[#D4FF24] ring-1 ring-primary-500/30'
                  : 'text-slate-400 hover:text-slate-200'}`}
                title="Grid view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleSetViewMode('list')}
                className={`p-1.5 rounded-lg transition-all ${viewMode === 'list'
                  ? 'bg-primary-500/20 text-[#D4FF24] ring-1 ring-primary-500/30'
                  : 'text-slate-400 hover:text-slate-200'}`}
                title="List view"
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={openChangePassword}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs sm:text-sm font-medium text-slate-200 transition-colors"
            >
              <KeyRound className="w-4 h-4 text-primary-400" />
              <span>Change Password</span>
            </button>

            <button
              type="button"
              onClick={lockVault}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs sm:text-sm font-medium text-rose-300 transition-colors"
            >
              <Lock className="w-4 h-4" />
              <span>Lock</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
              <span className="text-sm font-medium">Loading hidden files...</span>
            </div>
          ) : files.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-12 flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mb-4 text-slate-400">
                <EyeOff className="w-8 h-8" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white mb-1">No hidden files yet</h3>
              <p className="text-xs sm:text-sm text-slate-400 max-w-sm">
                Open any file menu in My Drive or Starred and select <strong className="text-slate-200">Move to hidden</strong> to keep it private here.
              </p>
            </div>
          ) : viewMode === 'list' ? (
            <div className="bg-slate-900/80 backdrop-blur-md rounded-xl sm:rounded-2xl border border-slate-800/80 shadow-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full table-fixed text-left text-sm select-none border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/90 bg-slate-800/40 text-slate-400 text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase">
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4 hidden sm:table-cell sm:w-32">Hidden On</th>
                      <th className="py-3 px-4 hidden sm:table-cell sm:w-28 text-right">Size</th>
                      <th className="py-3 pr-4 pl-1 text-right w-36">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40">
                    {files.map((file) => {
                      const meta = getFileMeta(file);
                      return (
                        <tr
                          key={file._id}
                          onClick={() => setPreviewFile(file)}
                          className="group cursor-pointer hover:bg-slate-800/40 transition-colors h-14"
                        >
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <FileRowIcon file={file} vaultToken={vaultToken} />
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-medium text-slate-200 truncate group-hover:text-primary-400 transition-colors text-xs sm:text-sm">
                                  {file.name}
                                </span>
                                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700/60 shrink-0">
                                  {meta.ext}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-4 hidden sm:table-cell text-slate-400 text-xs tabular-nums">
                            {formatDate(file.hiddenAt || file.updatedAt || file.createdAt)}
                          </td>
                          <td className="py-2.5 px-4 hidden sm:table-cell text-right text-slate-200 text-xs font-semibold tabular-nums">
                            {formatBytes(file.size)}
                          </td>
                          <td className="py-2.5 pr-4 pl-1 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setPreviewFile(file)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-primary-400 hover:bg-slate-800 transition-colors"
                                title="Preview"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownload(file)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                                title="Download"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUnhide(file)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                                title="Restore to Drive"
                              >
                                <EyeOff className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePermanent(file)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                title="Delete permanently"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4.5">
              {files.map((file) => {
                const meta = getFileMeta(file);
                const BottomIcon = meta.Icon;
                return (
                  <div
                    key={file._id}
                    onClick={() => setPreviewFile(file)}
                    className="group relative bg-slate-900/70 hover:bg-slate-850 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-200 select-none cursor-pointer h-52 sm:h-60 shadow-sm hover:shadow-xl"
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <BottomIcon className={`w-4 h-4 shrink-0 ${meta.bottomIconColor}`} />
                      <span className="text-xs sm:text-sm font-semibold text-slate-200 truncate flex-1 group-hover:text-primary-400 transition-colors" title={file.name}>
                        {file.name}
                      </span>
                    </div>

                    <div className="flex-1 w-full rounded-xl overflow-hidden bg-slate-950/80 border border-slate-800/80 flex items-center justify-center relative">
                      <FileThumbnail file={file} vaultToken={vaultToken} />
                    </div>

                    <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400 font-medium mt-2 px-0.5" onClick={(e) => e.stopPropagation()}>
                      <span>{formatBytes(file.size)}</span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleDownload(file)}
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                          title="Download"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUnhide(file)}
                          className="p-1 rounded text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                          title="Restore to Drive"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePermanent(file)}
                          className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Delete permanently"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PrivateVault;
