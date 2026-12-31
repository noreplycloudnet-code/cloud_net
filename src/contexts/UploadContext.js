import React, { createContext, useContext, useState, useEffect } from 'react';
import { API } from '../config/Init';
import axios from 'axios';
import { FileUp, FolderUp, X, Check, AlertCircle, ChevronDown, ChevronUp, Loader2, RotateCcw, Ban } from 'lucide-react';
import { getSocket } from '../services/socket';

const UploadContext = createContext();

export const useUpload = () => useContext(UploadContext);

export const UploadProvider = ({ children }) => {
  const [uploads, setUploads] = useState([]);
  const [isWidgetMinimized, setIsWidgetMinimized] = useState(false);

  const generateId = () => Math.random().toString(36).substring(2, 9);

  // Warn user before closing or refreshing window when uploads are active
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      const hasActive = uploads.some(u => u.status === 'uploading' || u.status === 'pending');
      if (hasActive) {
        e.preventDefault();
        e.returnValue = 'Files are currently uploading. If you leave or reload the page, uploads will be lost.';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [uploads]);

  // Listen for real-time progress and status over WebSockets (No polling!)
  useEffect(() => {
    const socket = getSocket();

    const handleProgress = (data) => {
      if (!data || !data.uploadId) return;
      const { uploadId, progress = 0, stage = 'telegram', fileName, status, error } = data;
      
      setUploads(prev => prev.map(u => {
        if (u.id !== uploadId) return u;

        let stageText = u.stageText;
        if (stage === 'preparing') {
          stageText = 'Preparing file for Telegram...';
        } else if (stage === 'telegram') {
          stageText = `Uploading to Telegram ${progress}%`;
        } else if (stage === 'completed') {
          stageText = 'Uploaded to Telegram Saved Messages';
        }

        return {
          ...u,
          progress: Math.max(u.progress, progress),
          stageText,
          status: status || u.status,
          name: fileName || u.name,
          error: error || u.error
        };
      }));
    };

    socket.on('upload-progress', handleProgress);
    socket.on('upload-status', handleProgress);

    return () => {
      socket.off('upload-progress', handleProgress);
      socket.off('upload-status', handleProgress);
    };
  }, []);

  const executeUpload = async (id, type, formData, onSuccess, source) => {
    formData.append('uploadId', id);

    // Subscribe to real-time events for this upload
    try {
      const socket = getSocket();
      socket.emit('subscribe', id);
    } catch (_) {}

    try {
      const config = {
        cancelToken: source.token,
      };

      const res = type === 'file' 
        ? await API.uploadFiles(formData, config)
        : await API.uploadFolder(formData, config);

      if (res.status === 200) {
        setUploads(prev => prev.map(u => u.id === id ? { 
          ...u, 
          progress: 100, 
          status: 'completed',
          stageText: 'Uploaded to Telegram Saved Messages'
        } : u));
        if (onSuccess) onSuccess();
      } else {
        setUploads(prev => prev.map(u => u.id === id ? { 
          ...u, 
          status: 'failed', 
          error: res.message || 'Upload failed' 
        } : u));
      }
    } catch (error) {
      if (axios.isCancel(error)) {
        setUploads(prev => prev.map(u => u.id === id ? { ...u, status: 'cancelled', stageText: 'Cancelled' } : u));
      } else {
        const errorMsg = error.response?.data?.message || error.message || 'Upload failed';
        setUploads(prev => prev.map(u => u.id === id ? { ...u, status: 'failed', error: errorMsg } : u));
      }
    }
  };

  const startUpload = async (type, formData, name, onSuccess) => {
    const id = generateId();
    const source = axios.CancelToken.source();
    
    setUploads(prev => [
      ...prev, 
      { 
        id, 
        name, 
        type, 
        progress: 0, 
        stageText: 'Preparing for Telegram...', 
        status: 'uploading', 
        cancelToken: source, 
        formData, 
        onSuccess 
      }
    ]);
    setIsWidgetMinimized(false);

    executeUpload(id, type, formData, onSuccess, source);
  };

  const retryUpload = (id) => {
    const upload = uploads.find(u => u.id === id);
    if (!upload) return;
    
    const source = axios.CancelToken.source();
    setUploads(prev => prev.map(u => u.id === id ? { 
      ...u, 
      status: 'uploading', 
      progress: 0, 
      stageText: 'Preparing for Telegram...',
      cancelToken: source, 
      error: null 
    } : u));
    
    executeUpload(id, upload.type, upload.formData, upload.onSuccess, source);
  };

  const uploadFiles = (files, parentFolderId, onSuccess) => {
    if (!files || !files.length) return;
    // Upload each file independently so each has its own real-time Telegram progress bar
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const formData = new FormData();
      formData.append('files', file);
      formData.append('parentFolderId', parentFolderId || 'null');
      startUpload('file', formData, file.name, onSuccess);
    }
  };

  const uploadFolder = (files, parentFolderId, onSuccess) => {
    if (!files || !files.length) return;
    const formData = new FormData();
    const paths = [];
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
      paths.push(files[i].webkitRelativePath);
    }
    formData.append('paths', JSON.stringify(paths));
    formData.append('parentFolderId', parentFolderId || 'null');

    const rootName = files[0].webkitRelativePath.split('/')[0] || 'Folder';
    startUpload('folder', formData, rootName, onSuccess);
  };

  const cancelUpload = async (id) => {
    const upload = uploads.find(u => u.id === id);
    if (upload && upload.status === 'uploading') {
      try {
        API.cancelUpload(id).catch(() => {});
      } catch (_) {}
      if (upload.cancelToken) {
        upload.cancelToken.cancel('User cancelled');
      }
      setUploads(prev => prev.map(u => u.id === id ? { ...u, status: 'cancelled', stageText: 'Cancelled' } : u));
    }
  };

  const activeCount = uploads.filter(u => u.status === 'uploading').length;
  const hasUploads = uploads.length > 0;

  const handleCloseWidget = (e) => {
    e.stopPropagation();
    if (activeCount > 0) {
      const confirmed = window.confirm('Files are still uploading. If you close this, active uploads will be cancelled. Do you want to continue?');
      if (!confirmed) return;
      uploads.forEach(u => {
        if (u.status === 'uploading') {
          cancelUpload(u.id);
        }
      });
    }
    setUploads([]);
  };

  return (
    <UploadContext.Provider value={{ uploadFiles, uploadFolder }}>
      {children}
      {hasUploads && (
        <div className="fixed bottom-4 right-3 sm:bottom-6 sm:right-6 w-[92vw] sm:w-96 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 z-[100] flex flex-col overflow-hidden transition-all duration-300">
          
          <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-slate-800 transition-colors" onClick={() => setIsWidgetMinimized(!isWidgetMinimized)}>
            <div className="flex items-center gap-2">
              {activeCount > 0 && <Loader2 size={16} className="animate-spin text-sky-400" />}
              <h3 className="font-semibold text-sm">
                {activeCount > 0 ? `Uploading to Telegram (${activeCount})` : 'All uploads completed'}
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button className="hover:bg-slate-700 p-1 rounded-lg transition-colors" onClick={(e) => { e.stopPropagation(); setIsWidgetMinimized(!isWidgetMinimized); }}>
                {isWidgetMinimized ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              <button className="hover:bg-slate-700 p-1 rounded-lg transition-colors" onClick={handleCloseWidget}>
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!isWidgetMinimized && (
            <div className="max-h-80 overflow-y-auto bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              {uploads.slice().reverse().map(upload => (
                <div key={upload.id} className="p-3.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 overflow-hidden min-w-0">
                      {upload.type === 'folder' ? (
                        <FolderUp className="w-5 h-5 text-sky-500 shrink-0" />
                      ) : (
                        <FileUp className="w-5 h-5 text-sky-500 shrink-0" />
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate" title={upload.name}>
                          {upload.name}
                        </span>
                        {upload.status === 'uploading' && (
                          <span className="text-xs text-sky-600 dark:text-sky-400 font-medium">
                            {upload.stageText || `Uploading to Telegram ${upload.progress}%`}
                          </span>
                        )}
                        {upload.status === 'completed' && (
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                            Saved in Telegram
                          </span>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center ml-2 shrink-0">
                      {upload.status === 'uploading' && (
                        <button
                          onClick={() => cancelUpload(upload.id)}
                          title="Cancel"
                          aria-label="Cancel upload"
                          className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      {upload.status === 'completed' && (
                        <span title="Completed" aria-label="Upload completed" className="p-1">
                          <Check className="w-5 h-5 text-emerald-500" />
                        </span>
                      )}
                      {upload.status === 'failed' && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => retryUpload(upload.id)}
                            title="Retry"
                            aria-label="Retry upload"
                            className="text-sky-500 hover:text-sky-600 p-1.5 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-colors"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                          <span title={upload.error || 'Upload failed'} aria-label="Upload failed" className="p-1">
                            <AlertCircle className="w-5 h-5 text-rose-500" />
                          </span>
                        </div>
                      )}
                      {upload.status === 'cancelled' && (
                        <span title="Cancelled" aria-label="Upload cancelled" className="p-1">
                          <Ban className="w-4 h-4 text-slate-400" />
                        </span>
                      )}
                    </div>
                  </div>

                  {upload.status === 'uploading' && (
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 mt-1 overflow-hidden">
                      <div 
                        className="bg-sky-500 h-1.5 rounded-full transition-all duration-300 ease-out" 
                        style={{ width: `${upload.progress}%` }}
                      ></div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </UploadContext.Provider>
  );
};
