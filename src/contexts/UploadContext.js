import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { API } from '../config/Init';
import axios from 'axios';
import { FileUp, FolderUp, X, Check, AlertCircle, ChevronDown, ChevronUp, RotateCcw, Ban } from 'lucide-react';
import CloudLoader from '../components/Common/CloudLoader';
import { getSocket } from '../services/socket';

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val >= 10 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
};

const formatEta = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 60) return `${Math.ceil(seconds)}s left`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins < 60) return `${mins}m ${secs}s left`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m left`;
};

const CHUNK_MAX_RETRIES = 4; // Enough backoff to ride out brief restarts/502s without stalling for 10+ minutes
const CHUNK_CONCURRENCY = 3; // 3 × 2 MB = 6 MB peak in flight; overlaps browser→server and server→Telegram pipes
const MAX_CONCURRENT_FILES = 1; // Queue multiple files so parallel chunks don't flood RAM/bandwidth and trigger 413
const NON_RETRYABLE_CHUNK_STATUSES = new Set([400, 401, 403, 404, 413, 415, 422, 428]);
const SPEED_WINDOW_MS = 5000;

const UploadContext = createContext();

export const useUpload = () => useContext(UploadContext);

export const UploadProvider = ({ children }) => {
  const [uploads, setUploads] = useState([]);
  const [isWidgetMinimized, setIsWidgetMinimized] = useState(false);
  const canceledIdsRef = useRef(new Set());
  const cancelSourcesRef = useRef(new Map());
  const fileQueueRef = useRef([]);
  const activeFilesRef = useRef(0);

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
        if (canceledIdsRef.current.has(uploadId) && status === 'uploading') return u;

        let stageText = u.stageText;
        if (stage === 'preparing' && !u.file) {
          stageText = 'Preparing file for Telegram...';
        } else if (stage === 'telegram' && !u.file) {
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

  const executeChunkedUpload = async (id, file, parentFolderId, onSuccess, source) => {
    canceledIdsRef.current.delete(id);

    try {
      const socket = getSocket();
      socket.emit('subscribe', id);
    } catch (_) {}

    try {
      // 1. Initialize zero-disk chunked upload session on backend
      const initRes = await API.initChunkedUpload({
        uploadId: id,
        name: file.name,
        mimetype: file.type || 'application/octet-stream',
        size: file.size,
        parentFolderId: parentFolderId || 'null'
      }, { cancelToken: source.token });

      if (initRes.status !== 200 || !initRes.data) {
        setUploads(prev => prev.map(u => u.id === id ? {
          ...u,
          status: 'failed',
          error: initRes.message || 'Failed to initialize upload'
        } : u));
        return;
      }

      const { httpChunkSize, tgPartSize, totalParts } = initRes.data;

      // 2. Build list of 4 MB chunks mapped to Telegram parts (1.5 GB each)
      const chunks = [];
      for (let partIndex = 1; partIndex <= totalParts; partIndex++) {
        const partStart = (partIndex - 1) * tgPartSize;
        const partEnd = Math.min(file.size, partIndex * tgPartSize);
        const partSize = partEnd - partStart;
        for (let chunkOffset = 0; chunkOffset < partSize; chunkOffset += httpChunkSize) {
          const globalStart = partStart + chunkOffset;
          const globalEnd = Math.min(partEnd, globalStart + httpChunkSize);
          chunks.push({ partIndex, chunkOffset, globalStart, globalEnd, size: globalEnd - globalStart });
        }
      }

      let completedBytes = 0;
      const inFlightBytes = new Map();
      let nextChunkIdx = 0;
      let fatalError = null;
      let lastUiUpdate = 0;
      let speedSamples = [];

      const updateLocalProgress = (partIndex, force = false) => {
        if (canceledIdsRef.current.has(id) || fatalError) return;
        const now = Date.now();
        if (!force && now - lastUiUpdate < 200) return;
        lastUiUpdate = now;

        let currentInFlight = 0;
        for (const v of inFlightBytes.values()) currentInFlight += v;
        const totalSent = Math.min(file.size, completedBytes + currentInFlight);
        const progress = Math.min(99, Math.round((totalSent / file.size) * 100));

        speedSamples.push({ t: now, bytes: totalSent });
        const cutoff = now - SPEED_WINDOW_MS;
        while (speedSamples.length > 2 && speedSamples[0].t < cutoff) {
          speedSamples.shift();
        }
        const firstSample = speedSamples[0];
        const dtSec = Math.max(0.25, (now - firstSample.t) / 1000);
        const speedBps = Math.max(0, (totalSent - firstSample.bytes) / dtSec);
        const remainingBytes = Math.max(0, file.size - totalSent);
        const etaText = speedBps > 0 ? formatEta(remainingBytes / speedBps) : '';
        const speedText = totalSent > 0 && speedBps > 0 ? ` · ${formatBytes(speedBps)}/s${etaText ? ` · ${etaText}` : ''}` : '';
        const partPrefix = totalParts > 1 ? `Part ${partIndex}/${totalParts} · ` : '';
        const stageText = `${partPrefix}${progress}% (${formatBytes(totalSent)} / ${formatBytes(file.size)})${speedText}`;

        setUploads(prev => prev.map(u => u.id === id && u.status === 'uploading' ? {
          ...u,
          progress: Math.max(u.progress, progress),
          stageText
        } : u));
      };

      const sendChunkWithRetry = async (chunk, idx) => {
        const blob = file.slice(chunk.globalStart, chunk.globalEnd);
        for (let attempt = 1; attempt <= CHUNK_MAX_RETRIES; attempt++) {
          if (canceledIdsRef.current.has(id) || fatalError) {
            throw axios.Cancel('Upload stopped');
          }
          const res = await API.uploadChunk(
            {
              'x-upload-id': id,
              'x-part-index': String(chunk.partIndex),
              'x-chunk-offset': String(chunk.chunkOffset)
            },
            blob,
            {
              cancelToken: source.token,
              onUploadProgress: (evt) => {
                if (evt.total) {
                  inFlightBytes.set(idx, Math.min(chunk.size, evt.loaded));
                  updateLocalProgress(chunk.partIndex);
                }
              }
            }
          );

          if (res.status === 200) {
            inFlightBytes.delete(idx);
            completedBytes += chunk.size;
            updateLocalProgress(chunk.partIndex, true);
            return;
          }

          inFlightBytes.delete(idx);
          if (res.status === 499 || res.message === 'USER_CANCELED') {
            throw axios.Cancel('User cancelled');
          }

          // Do not retry unrecoverable client/payload errors (including HTTP 413)
          if (NON_RETRYABLE_CHUNK_STATUSES.has(res.status)) {
            if (res.status === 413) {
              throw new Error(res.message || 'Chunk rejected: payload too large (HTTP 413)');
            }
            throw new Error(res.message || `Chunk upload failed (HTTP ${res.status})`);
          }
          if (attempt === CHUNK_MAX_RETRIES) {
            throw new Error(res.message || `Chunk upload failed at ${formatBytes(chunk.globalStart)}`);
          }
          const baseDelay = res.status === 429 || res.status === 503 ? 4000 : 2000;
          const backoffMs = Math.min(15000, baseDelay * Math.pow(2, attempt - 1));
          await new Promise(r => setTimeout(r, backoffMs));
        }
      };

      // 3. Upload chunks with controlled concurrency to keep upload pipe saturated
      const worker = async () => {
        while (!fatalError) {
          if (canceledIdsRef.current.has(id)) break;
          const idx = nextChunkIdx++;
          if (idx >= chunks.length) break;
          try {
            await sendChunkWithRetry(chunks[idx], idx);
          } catch (err) {
            if (!fatalError && !axios.isCancel(err) && !canceledIdsRef.current.has(id)) {
              fatalError = err;
              // Immediately abort sibling in-flight chunks so we don't wait minutes for them
              source.cancel('FATAL_CHUNK_ERROR');
            }
            break;
          }
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(CHUNK_CONCURRENCY, chunks.length) }, () => worker())
      );

      if (fatalError) throw fatalError;
      if (canceledIdsRef.current.has(id)) return;

      // 4. Finalize metadata in database
      setUploads(prev => prev.map(u => u.id === id && u.status === 'uploading' ? {
        ...u,
        progress: 99,
        stageText: 'Finalizing in Telegram...'
      } : u));

      const completeRes = await API.completeChunkedUpload({ uploadId: id }, { cancelToken: source.token });
      if (completeRes.status === 200) {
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
          error: completeRes.message || 'Failed to finalize upload'
        } : u));
      }
    } catch (error) {
      if (canceledIdsRef.current.has(id) || (axios.isCancel(error) && error.message !== 'FATAL_CHUNK_ERROR')) {
        setUploads(prev => prev.map(u => u.id === id ? { ...u, status: 'cancelled', stageText: 'Cancelled' } : u));
      } else {
        const errorMsg = error.response?.data?.message || error.message || 'Upload failed';
        setUploads(prev => prev.map(u => u.id === id ? { ...u, status: 'failed', error: errorMsg } : u));
      }
    } finally {
      cancelSourcesRef.current.delete(id);
    }
  };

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

  const processFileQueue = () => {
    while (activeFilesRef.current < MAX_CONCURRENT_FILES && fileQueueRef.current.length > 0) {
      const task = fileQueueRef.current.shift();
      if (!task || canceledIdsRef.current.has(task.id)) continue;

      activeFilesRef.current += 1;
      cancelSourcesRef.current.set(task.id, task.source);
      setUploads(prev => prev.map(u => u.id === task.id && u.status === 'pending' ? {
        ...u,
        status: 'uploading',
        stageText: 'Connecting to Telegram...',
        cancelToken: task.source
      } : u));

      executeChunkedUpload(task.id, task.file, task.parentFolderId, task.onSuccess, task.source)
        .finally(() => {
          activeFilesRef.current = Math.max(0, activeFilesRef.current - 1);
          processFileQueue();
        });
    }
  };

  const startChunkedFileUpload = (file, parentFolderId, onSuccess) => {
    const id = generateId();
    const source = axios.CancelToken.source();
    const isQueued = activeFilesRef.current >= MAX_CONCURRENT_FILES;

    setUploads(prev => [
      ...prev,
      {
        id,
        name: file.name,
        type: 'file',
        progress: 0,
        stageText: isQueued ? 'Waiting in queue...' : 'Connecting to Telegram...',
        status: isQueued ? 'pending' : 'uploading',
        cancelToken: source,
        file,
        parentFolderId,
        onSuccess
      }
    ]);
    setIsWidgetMinimized(false);

    fileQueueRef.current.push({ id, file, parentFolderId, onSuccess, source });
    processFileQueue();
  };

  const retryUpload = (id) => {
    const upload = uploads.find(u => u.id === id);
    if (!upload) return;

    canceledIdsRef.current.delete(id);
    const source = axios.CancelToken.source();

    if (upload.file) {
      const isQueued = activeFilesRef.current >= MAX_CONCURRENT_FILES;
      setUploads(prev => prev.map(u => u.id === id ? {
        ...u,
        status: isQueued ? 'pending' : 'uploading',
        progress: 0,
        stageText: isQueued ? 'Waiting in queue...' : 'Connecting to Telegram...',
        cancelToken: source,
        error: null
      } : u));
      fileQueueRef.current.push({ id, file: upload.file, parentFolderId: upload.parentFolderId, onSuccess: upload.onSuccess, source });
      processFileQueue();
    } else {
      setUploads(prev => prev.map(u => u.id === id ? {
        ...u,
        status: 'uploading',
        progress: 0,
        stageText: 'Connecting to Telegram...',
        cancelToken: source,
        error: null
      } : u));
      executeUpload(id, upload.type, upload.formData, upload.onSuccess, source);
    }
  };

  const uploadFiles = (files, parentFolderId, onSuccess) => {
    if (!files || !files.length) return;
    // Upload each file directly in 4 MB chunks (zero server disk usage, instant progress, retryable)
    for (let i = 0; i < files.length; i++) {
      startChunkedFileUpload(files[i], parentFolderId, onSuccess);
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
    if (upload && (upload.status === 'uploading' || upload.status === 'pending')) {
      canceledIdsRef.current.add(id);
      fileQueueRef.current = fileQueueRef.current.filter(task => task.id !== id);
      const source = cancelSourcesRef.current.get(id) || upload.cancelToken;
      if (upload.status === 'uploading') {
        try {
          API.cancelUpload(id).catch(() => {});
        } catch (_) {}
      }
      if (source) {
        source.cancel('User cancelled');
      }
      cancelSourcesRef.current.delete(id);
      setUploads(prev => prev.map(u => u.id === id ? { ...u, status: 'cancelled', stageText: 'Cancelled' } : u));
    }
  };

  const uploadingCount = uploads.filter(u => u.status === 'uploading').length;
  const pendingCount = uploads.filter(u => u.status === 'pending').length;
  const activeCount = uploadingCount + pendingCount;
  const hasUploads = uploads.length > 0;

  const handleCloseWidget = (e) => {
    e.stopPropagation();
    if (activeCount > 0) {
      const confirmed = window.confirm('Files are still uploading. If you close this, active uploads will be cancelled. Do you want to continue?');
      if (!confirmed) return;
      fileQueueRef.current = [];
      uploads.forEach(u => {
        if (u.status === 'uploading' || u.status === 'pending') {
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
              {activeCount > 0 && <CloudLoader size="xs" />}
              <h3 className="font-semibold text-sm">
                {activeCount > 0
                  ? `Uploading to Telegram (${uploadingCount}${pendingCount > 0 ? `, ${pendingCount} queued` : ''})`
                  : 'All uploads completed'}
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
                        {upload.status === 'pending' && (
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            {upload.stageText || 'Waiting in queue...'}
                          </span>
                        )}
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
                        {upload.status === 'failed' && upload.error && (
                          <span className="text-xs text-rose-600 dark:text-rose-400 font-medium break-words">
                            {upload.error}
                          </span>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center ml-2 shrink-0">
                      {(upload.status === 'uploading' || upload.status === 'pending') && (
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
