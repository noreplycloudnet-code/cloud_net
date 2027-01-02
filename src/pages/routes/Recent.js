import React, { useState, useEffect, useCallback } from 'react';
import { Clock, Star, Download, LayoutGrid, List, Users } from 'lucide-react';
import { API } from '../../config/Init';
import FolderContextMenu from '../../components/Drive/FolderContextMenu';
import ShareModal from '../../components/Drive/ShareModal';
import MessageBox from '../../components/Common/MessageBox';
import CloudLoader from '../../components/Common/CloudLoader';
import { FileThumbnail, FilePreviewModal, getFileMeta, formatBytes } from '../../components/Drive/FilePreview';
import { useVault } from '../../contexts/VaultContext';

/**
 * Formats last opened timestamp per requirement:
 * - < 1 min: "Just now"
 * - 1–59 min: "5 min ago"
 * - 1–23 hr: "1 hour ago"
 * - 1–6 days: "2 days ago"
 * - 7–29 days: "1 week ago"
 * - 30–31 days (1 month): "1 month ago"
 * - > 1 month: exact date and time directly
 */
export const formatLastOpened = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';

  const diffMs = Math.max(0, Date.now() - d.getTime());
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHr / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  }
  if (diffDays <= 31) return '1 month ago';

  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const FileRowIcon = ({ file }) => {
  const meta = getFileMeta(file);
  const Icon = meta.Icon;
  return (
    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-slate-700/40 ${meta.glow}`}>
      <Icon className={`w-4 h-4 ${meta.iconColor}`} />
    </div>
  );
};

const Recent = () => {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list');
  const [previewFile, setPreviewFile] = useState(null);
  const [shareTarget, setShareTarget] = useState(null);
  const [msgBox, setMsgBox] = useState({ isOpen: false, title: '', message: '', type: 'alert', onConfirm: null });
  const { hideFiles } = useVault();

  const showAlert = (title, message) => {
    setMsgBox({
      isOpen: true,
      title,
      message,
      type: 'alert',
      onConfirm: () => setMsgBox({ isOpen: false })
    });
  };

  const showConfirm = (title, message, onConfirm) => {
    setMsgBox({
      isOpen: true,
      title,
      message,
      type: 'confirm',
      onConfirm: () => {
        setMsgBox({ isOpen: false });
        onConfirm();
      },
      onCancel: () => setMsgBox({ isOpen: false })
    });
  };

  const fetchRecent = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.getRecentFiles();
      if (res?.status === 200 && Array.isArray(res.data)) {
        setFiles(res.data);
      }
    } catch (error) {
      console.error('Failed to fetch recent files:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecent();
  }, [fetchRecent]);

  // Open file preview and move it to the top immediately with updated openedAt (no duplicates)
  const handleOpenFile = (file) => {
    const nowIso = new Date().toISOString();
    setFiles(prev => {
      const updated = { ...file, openedAt: nowIso };
      return [updated, ...prev.filter(item => item._id !== file._id)];
    });
    setPreviewFile(file);
  };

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
      } else {
        showAlert('Download Failed', 'There was an error trying to download the file.');
      }
    } catch (error) {
      console.error('Failed to download file:', error);
      showAlert('Download Failed', 'Failed to download file.');
    }
  };

  const handleStarFile = async (file) => {
    if (file?.isShared) return;
    const newStatus = file.isStarred ? 0 : 1;
    setFiles(prev => prev.map(item => item._id === file._id ? { ...item, isStarred: newStatus } : item));
    try {
      const res = await API.toggleStar(file._id, 'file', newStatus);
      if (res?.status !== 200) {
        setFiles(prev => prev.map(item => item._id === file._id ? { ...item, isStarred: file.isStarred } : item));
        showAlert('Error', res?.message || 'Failed to update favourite status.');
      }
    } catch (error) {
      setFiles(prev => prev.map(item => item._id === file._id ? { ...item, isStarred: file.isStarred } : item));
    }
  };

  const handleDeleteFile = (file) => {
    if (file?.isShared) return;
    showConfirm(
      'Move to bin?',
      `Are you sure you want to move "${file.name}" to the bin?`,
      async () => {
        try {
          const res = await API.deleteFile(file._id);
          if (res?.status === 200) {
            setFiles(prev => prev.filter(item => item._id !== file._id));
          } else {
            showAlert('Error', res?.message || 'Failed to move file to bin.');
          }
        } catch (error) {
          console.error(error);
        }
      }
    );
  };

  const navigatePreview = (direction, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (files.length === 0 || !previewFile) return;

    const currentIndex = files.findIndex(f => f._id === previewFile._id);
    if (currentIndex === -1) return;

    const newIndex = (currentIndex + direction + files.length) % files.length;
    setPreviewFile(files[newIndex]);
  };

  return (
    <div className="p-2 sm:p-4 h-full flex flex-col">
      <MessageBox
        isOpen={msgBox.isOpen}
        title={msgBox.title}
        message={msgBox.message}
        type={msgBox.type}
        onConfirm={msgBox.onConfirm}
        onCancel={msgBox.onCancel}
      />

      {/* Header */}
      <div className="mb-5 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2.5">
            <Clock className="w-6 h-6 text-primary-400" />
            Recent
            {!loading && files.length > 0 && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {files.length}
              </span>
            )}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Last opened files, updated automatically with no duplicates.
          </p>
        </div>

        {files.length > 0 && (
          <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-primary-500/15 text-primary-500 dark:text-[#D4FF24]'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
              title="Grid view"
              aria-label="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-primary-500/15 text-primary-500 dark:text-[#D4FF24]'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
              title="List view"
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <CloudLoader size="md" text="Loading recent files..." />
          </div>
        ) : files.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 flex items-center justify-center flex-col transition-colors shadow-sm h-full min-h-[280px]">
            <div className="text-slate-400 dark:text-slate-600 mb-4">
              <Clock className="w-16 h-16" strokeWidth={1.5} />
            </div>
            <h3 className="text-lg font-medium text-slate-700 dark:text-slate-300">No Recent Activity</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 text-center max-w-sm">
              Files you open will automatically appear here for quick access.
            </p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase">
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4 w-36 sm:w-48">Last Opened</th>
                    <th className="py-3 px-4 hidden md:table-cell w-28 text-right">Size</th>
                    <th className="py-3 pr-3 sm:pr-5 pl-1 w-14 sm:w-32 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {files.map(file => {
                    const meta = getFileMeta(file);
                    return (
                      <tr
                        key={file._id}
                        onClick={() => handleOpenFile(file)}
                        className="group hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <FileRowIcon file={file} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-medium text-slate-800 dark:text-slate-100 truncate group-hover:text-primary-400 transition-colors text-xs sm:text-sm" title={file.name}>
                                  {file.name}
                                </span>
                                <span className="hidden sm:inline text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700/60 shrink-0">
                                  {meta.ext}
                                </span>
                                {file.isShared && (
                                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-sky-500/10 text-sky-400 border border-sky-500/20 shrink-0">
                                    <Users className="w-2.5 h-2.5" /> Shared
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 md:hidden mt-0.5">
                                {formatBytes(file.size)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-300 font-medium whitespace-nowrap">
                          {formatLastOpened(file.openedAt)}
                        </td>
                        <td className="py-3 px-4 hidden md:table-cell text-right text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatBytes(file.size)}
                        </td>
                        <td className="py-3 pr-3 sm:pr-5 pl-1 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {!file.isShared && (
                              <button
                                type="button"
                                onClick={() => handleStarFile(file)}
                                className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  file.isStarred
                                    ? 'text-amber-400 hover:text-amber-300 hover:bg-amber-400/10'
                                    : 'text-slate-400 hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                                title={file.isStarred ? 'Favourited' : 'Favourite'}
                              >
                                <Star className={`w-4 h-4 ${file.isStarred ? 'fill-amber-400' : ''}`} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDownloadFile(file)}
                              className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-primary-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Download file"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <FolderContextMenu
                              folder={file}
                              onPreview={() => handleOpenFile(file)}
                              onDownload={() => handleDownloadFile(file)}
                              onStar={!file.isShared ? () => handleStarFile(file) : null}
                              onShare={!file.isShared ? () => setShareTarget({ item: file, isFile: true }) : null}
                              onHide={!file.isShared ? () => hideFiles([file._id], fetchRecent) : null}
                              onDelete={!file.isShared ? () => handleDeleteFile(file) : null}
                            />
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
            {files.map(file => {
              const meta = getFileMeta(file);
              const BottomIcon = meta.Icon;
              return (
                <div
                  key={file._id}
                  onClick={() => handleOpenFile(file)}
                  className="group relative bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700/80 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-200 select-none cursor-pointer h-52 sm:h-60 shadow-sm hover:shadow-xl"
                >
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-2 sm:mb-2.5">
                    <BottomIcon className={`w-4 h-4 shrink-0 ${meta.bottomIconColor}`} />
                    <span
                      className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 truncate flex-1 group-hover:text-primary-400 transition-colors"
                      title={file.name}
                    >
                      {file.name}
                    </span>
                    <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                      <FolderContextMenu
                        folder={file}
                        onPreview={() => handleOpenFile(file)}
                        onDownload={() => handleDownloadFile(file)}
                        onStar={!file.isShared ? () => handleStarFile(file) : null}
                        onShare={!file.isShared ? () => setShareTarget({ item: file, isFile: true }) : null}
                        onHide={!file.isShared ? () => hideFiles([file._id], fetchRecent) : null}
                        onDelete={!file.isShared ? () => handleDeleteFile(file) : null}
                      />
                    </div>
                  </div>

                  <div className="flex-1 w-full rounded-xl overflow-hidden bg-slate-950/80 border border-slate-800/80 flex items-center justify-center relative">
                    <FileThumbnail file={file} />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-2 px-0.5">
                    <span className="shrink-0">{formatBytes(file.size)}</span>
                    <span className="truncate text-right" title={file.openedAt ? new Date(file.openedAt).toLocaleString() : ''}>
                      {formatLastOpened(file.openedAt)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onNavigate={files.length > 1 ? navigatePreview : null}
          onDownload={handleDownloadFile}
          onStarChange={(f, nextVal) => {
            setFiles(prev => prev.map(item => item._id === f._id ? { ...item, isStarred: nextVal } : item));
            setPreviewFile(prev => prev && prev._id === f._id ? { ...prev, isStarred: nextVal } : prev);
          }}
        />
      )}

      {shareTarget && (
        <ShareModal
          isOpen={Boolean(shareTarget)}
          onClose={() => setShareTarget(null)}
          item={shareTarget.item}
          isFile={shareTarget.isFile}
          showAlert={showAlert}
        />
      )}
    </div>
  );
};

export default Recent;
