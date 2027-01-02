import React, { useState, useEffect } from 'react';
import { API } from '../../config/Init';
import { Folder as FolderIcon, Star as StarIcon, Pin } from 'lucide-react';
import FolderContextMenu from '../../components/Drive/FolderContextMenu';
import ShareModal from '../../components/Drive/ShareModal';
import MessageBox from '../../components/Common/MessageBox';
import { FileThumbnail, FilePreviewModal, getFileMeta, formatBytes } from '../../components/Drive/FilePreview';
import { useVault } from '../../contexts/VaultContext';
import CloudLoader from '../../components/Common/CloudLoader';

const Starred = () => {
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewFile, setPreviewFile] = useState(null);
  const [shareTarget, setShareTarget] = useState(null);
  const { hideFiles } = useVault();

  // MessageBox State
  const [msgBox, setMsgBox] = useState({ isOpen: false, title: '', message: '', type: 'alert', onConfirm: null });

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

  const fetchStarred = async () => {
    setLoading(true);
    try {
      const res = await API.getStarred();
      if (res.status === 200) {
        setFolders(res.data.folders || []);
        setFiles(res.data.files || []);
      }
    } catch (error) {
      console.error("Failed to fetch starred data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStarred();
  }, []);

  const handleDeleteItem = (item, isFile = false) => {
    showConfirm(
      "Move to bin?",
      `Are you sure you want to move "${item.name}" to the bin?`,
      async () => {
        try {
          const res = isFile ? await API.deleteFile(item._id) : await API.deleteFolder(item._id);
          if (res.status === 200) {
            fetchStarred();
          } else {
            showAlert("Error", res.message);
          }
        } catch (error) {
          console.error(error);
        }
      }
    );
  };

  const handleDownloadItem = async (item, isFile = false) => {
    try {
      if (isFile) {
        const res = await API.downloadFile(item._id);
        if (res && res.data) {
          const url = window.URL.createObjectURL(new Blob([res.data]));
          const link = document.createElement('a');
          link.href = url;
          link.setAttribute('download', item.name);
          document.body.appendChild(link);
          link.click();
          link.parentNode.removeChild(link);
        } else {
          showAlert("Download Failed", "There was an error trying to download the file.");
        }
      } else {
        const res = await API.downloadFolder(item._id);
        if (res && res.data) {
          const url = window.URL.createObjectURL(new Blob([res.data]));
          const link = document.createElement('a');
          link.href = url;
          link.setAttribute('download', `${item.name}.zip`);
          document.body.appendChild(link);
          link.click();
          link.parentNode.removeChild(link);
        } else {
          showAlert("Download Failed", "There was an error trying to download the folder.");
        }
      }
    } catch (error) {
      console.error("Failed to download", error);
      showAlert("Download Failed", "Failed to download item.");
    }
  };

  const handleStarItem = async (item, isFile = false) => {
    try {
      const type = isFile ? 'file' : 'folder';
      const newStatus = item.isStarred ? 0 : 1;
      const res = await API.toggleStar(item._id, type, newStatus);
      if (res.status === 200) {
        fetchStarred(); // Refresh list to remove unstarred item
      } else {
        showAlert("Error", res.message);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleColorChange = async (folder, color) => {
    setFolders(prev => prev.map(f => f._id === folder._id ? { ...f, color } : f));
    try {
      await API.updateFolderColor(folder._id, color);
    } catch (err) {
      console.error(err);
      fetchStarred();
    }
  };

  const handlePinFolder = async (folder, isPinned) => {
    const pinVal = isPinned ? 1 : 0;
    setFolders(prev => prev.map(f => f._id === folder._id ? { ...f, isPinned: pinVal } : f));
    try {
      await API.togglePinFolder(folder._id, isPinned);
    } catch (err) {
      console.error(err);
      fetchStarred();
    }
  };

  const navigatePreview = (direction, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (files.length === 0 || !previewFile) return;

    const currentIndex = files.findIndex(f => f._id === previewFile._id);
    if (currentIndex === -1) return;

    let newIndex = currentIndex + direction;
    if (newIndex < 0) newIndex = files.length - 1;
    if (newIndex >= files.length) newIndex = 0;

    setPreviewFile(files[newIndex]);
  };

  return (
    <div className="p-6 h-full flex flex-col bg-slate-50 dark:bg-slate-900">

      <MessageBox
        isOpen={msgBox.isOpen}
        title={msgBox.title}
        message={msgBox.message}
        type={msgBox.type}
        onConfirm={msgBox.onConfirm}
        onCancel={msgBox.onCancel}
      />

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center">
          <StarIcon className="w-6 h-6 mr-3 text-amber-400 fill-amber-400" /> Favourites
        </h1>
      </div>

      <div className="flex-1">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <CloudLoader size="md" text="Loading favourites..." />
          </div>
        ) : folders.length === 0 && files.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-12 flex flex-col items-center justify-center transition-colors shadow-sm h-full">
            <div className="text-amber-400 mb-4 opacity-50">
              <StarIcon className="w-16 h-16 fill-current" />
            </div>
            <h3 className="text-lg font-medium text-slate-700 dark:text-slate-300">No favourite items</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 text-center max-w-sm">Add files and folders to Favourites so you can easily find them later.</p>
          </div>
        ) : (
          <div>
            {folders.length > 0 && (
              <div className="mb-6 sm:mb-8">
                <h3 className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3 sm:mb-4">Folders</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
                  {folders.map(folder => (
                    <div
                      key={folder._id}
                      className="group relative bg-[#1e1f20] hover:bg-[#282a2d] rounded-2xl px-4 py-3 sm:py-3.5 flex items-center justify-between transition-all duration-200 select-none cursor-pointer shadow-xs hover:shadow-md"
                    >
                      <div className="flex items-center min-w-0 flex-1 mr-2">
                        <FolderIcon 
                          className="w-5 h-5 sm:w-5.5 sm:h-5.5 fill-current shrink-0 mr-3 transition-colors" 
                          style={{ color: folder.color || '#9aa0a6' }}
                        />
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span className="text-xs sm:text-sm font-medium text-slate-100 truncate group-hover:text-white transition-colors" title={folder.name}>
                            {folder.name}
                          </span>
                          {Boolean(folder.isPinned) && (
                            <Pin className="w-3.5 h-3.5 text-primary-400 fill-primary-400/20 shrink-0 rotate-45" title="Pinned to top" />
                          )}
                        </div>
                      </div>

                      <div className="flex items-center shrink-0" onClick={(e) => e.stopPropagation()}>
                        <FolderContextMenu
                          folder={folder}
                          onDelete={(f) => handleDeleteItem(f, false)}
                          onDownload={(f) => handleDownloadItem(f, false)}
                          onStar={(f) => handleStarItem(f, false)}
                          onColorChange={handleColorChange}
                          onPin={handlePinFolder}
                          onShare={(f) => setShareTarget({ item: f, isFile: false })}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {files.length > 0 && (
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3 sm:mb-4">Files</h3>
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4.5">
                  {files.map(file => {
                    const meta = getFileMeta(file);
                    const BottomIcon = meta.Icon;
                    return (
                      <div
                        key={file._id}
                        className="group relative bg-slate-900/60 hover:bg-slate-850 dark:bg-slate-900/70 dark:hover:bg-slate-850 border border-slate-800/90 hover:border-slate-700/80 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-200 select-none cursor-pointer h-52 sm:h-60 shadow-sm hover:shadow-xl"
                      >
                        {/* Card Header: Type Icon, File Name, Star, Context Menu */}
                        <div className="flex items-center gap-1.5 sm:gap-2 mb-2 sm:mb-2.5">
                          <div className="shrink-0">
                            <BottomIcon className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${meta.bottomIconColor}`} />
                          </div>

                          <span
                            onClick={() => setPreviewFile(file)}
                            className="text-xs sm:text-sm font-semibold text-slate-200 truncate flex-1 group-hover:text-primary-400 transition-colors"
                            title={file.name}
                          >
                            {file.name}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleStarItem(file, true); }}
                            className="p-1 rounded-md text-amber-400 hover:text-amber-300 transition-colors"
                            title="Remove from Favourites"
                          >
                            <StarIcon className="w-3.5 h-3.5 fill-amber-400" />
                          </button>

                          <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                            <FolderContextMenu
                              folder={file}
                              onPreview={(f) => setPreviewFile(f)}
                              onDelete={(f) => handleDeleteItem(f, true)}
                              onDownload={(f) => handleDownloadItem(f, true)}
                              onStar={(f) => handleStarItem(f, true)}
                              onShare={(f) => setShareTarget({ item: f, isFile: true })}
                              onHide={(f) => hideFiles([f._id], fetchStarred)}
                            />
                          </div>
                        </div>

                        {/* Framed Inner Preview Viewport */}
                        <div
                          onClick={() => setPreviewFile(file)}
                          className="flex-1 w-full rounded-xl overflow-hidden bg-slate-950/80 border border-slate-800/80 flex items-center justify-center relative cursor-pointer group-hover:border-slate-700 transition-colors"
                        >
                          <FileThumbnail file={file} />
                        </div>

                        {/* Card Footer: File Size */}
                        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400 font-medium mt-2 sm:mt-2.5 px-0.5">
                          <span>{formatBytes(file.size)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onNavigate={files.length > 1 ? navigatePreview : null}
          onDownload={(f) => handleDownloadItem(f, true)}
          onStarChange={(f, nextVal) => {
            if (!nextVal) {
              setFiles(prev => prev.filter(item => item._id !== f._id));
            }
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

export default Starred;
