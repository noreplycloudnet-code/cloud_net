import React, { useState, useEffect, useRef } from 'react';
import { API, Config } from '../../config/Init';
import {
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  Camera,
  FileSpreadsheet,
  Archive,
  Code2,
  Play,
  Download,
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  ExternalLink,
  Star,
  ZoomIn,
  ZoomOut,
  RotateCcw
} from 'lucide-react';
import CloudLoader from '../Common/CloudLoader';

export const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return '—';
  }
};

export const getFileMeta = (file) => {
  const name = file?.name || '';
  const ext = (name.split('.').pop() || '').toLowerCase();
  const mime = (file?.mimetype || '').toLowerCase();

  // HEIC / Apple RAW photos (Browsers cannot render HEIC natively in <img>)
  if (['heic', 'heif', 'raw', 'cr2', 'nef', 'dng', 'arw'].includes(ext)) {
    return {
      type: 'heic',
      canNativeImage: false,
      ext: ext.toUpperCase(),
      label: 'Apple Photo',
      Icon: Camera,
      gradient: 'from-sky-500/20 via-cyan-500/10 to-slate-900/60 dark:from-sky-950/40 dark:via-cyan-950/20 dark:to-slate-950',
      glow: 'bg-sky-500/20',
      pill: 'bg-sky-500/20 text-sky-400 border border-sky-500/30',
      iconColor: 'text-sky-400',
      bottomIconColor: 'text-sky-500',
    };
  }

  // Standard web images (renderable directly in <img>)
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg'].includes(ext) || mime.startsWith('image/')) {
    return {
      type: 'image',
      canNativeImage: true,
      ext: ext.toUpperCase() || 'IMG',
      label: 'Image',
      Icon: ImageIcon,
      gradient: 'from-blue-500/20 via-indigo-500/10 to-slate-900/60 dark:from-blue-950/40 dark:via-indigo-950/20 dark:to-slate-950',
      glow: 'bg-blue-500/20',
      pill: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
      iconColor: 'text-blue-400',
      bottomIconColor: 'text-blue-500',
    };
  }

  // Videos
  if (['mp4', 'mov', 'mkv', 'avi', 'webm', 'flv', 'wmv', 'm4v', '3gp'].includes(ext) || mime.startsWith('video/')) {
    return {
      type: 'video',
      canNativeImage: false,
      ext: ext.toUpperCase() || 'VIDEO',
      label: 'Video',
      Icon: Film,
      gradient: 'from-violet-500/20 via-purple-500/10 to-slate-900/60 dark:from-violet-950/40 dark:via-purple-950/20 dark:to-slate-950',
      glow: 'bg-purple-500/20',
      pill: 'bg-purple-500/20 text-purple-400 border border-purple-500/30',
      iconColor: 'text-purple-400',
      bottomIconColor: 'text-purple-500',
    };
  }

  // Audio
  if (['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'wma'].includes(ext) || mime.startsWith('audio/')) {
    return {
      type: 'audio',
      canNativeImage: false,
      ext: ext.toUpperCase() || 'AUDIO',
      label: 'Audio',
      Icon: Music,
      gradient: 'from-pink-500/20 via-rose-500/10 to-slate-900/60 dark:from-pink-950/40 dark:via-rose-950/20 dark:to-slate-950',
      glow: 'bg-pink-500/20',
      pill: 'bg-pink-500/20 text-pink-400 border border-pink-500/30',
      iconColor: 'text-pink-400',
      bottomIconColor: 'text-pink-500',
    };
  }

  // PDF
  if (ext === 'pdf' || mime.includes('pdf')) {
    return {
      type: 'pdf',
      canNativeImage: false,
      ext: 'PDF',
      label: 'PDF Document',
      Icon: FileText,
      gradient: 'from-red-500/20 via-rose-500/10 to-slate-900/60 dark:from-red-950/40 dark:via-rose-950/20 dark:to-slate-950',
      glow: 'bg-red-500/20',
      pill: 'bg-red-500/20 text-red-400 border border-red-500/30',
      iconColor: 'text-red-400',
      bottomIconColor: 'text-red-500',
    };
  }

  // Spreadsheets
  if (['xls', 'xlsx', 'csv', 'ods', 'sheet'].includes(ext) || mime.includes('spreadsheet') || mime.includes('excel')) {
    return {
      type: 'spreadsheet',
      canNativeImage: false,
      ext: ext.toUpperCase() || 'SHEET',
      label: 'Spreadsheet',
      Icon: FileSpreadsheet,
      gradient: 'from-emerald-500/20 via-green-500/10 to-slate-900/60 dark:from-emerald-950/40 dark:via-green-950/20 dark:to-slate-950',
      glow: 'bg-emerald-500/20',
      pill: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
      iconColor: 'text-emerald-400',
      bottomIconColor: 'text-emerald-500',
    };
  }

  // Documents
  if (['doc', 'docx', 'txt', 'rtf', 'odt', 'pages', 'md'].includes(ext) || mime.includes('word') || mime.includes('document')) {
    return {
      type: 'document',
      canNativeImage: false,
      ext: ext.toUpperCase() || 'DOC',
      label: 'Document',
      Icon: FileText,
      gradient: 'from-blue-500/20 via-sky-500/10 to-slate-900/60 dark:from-blue-950/40 dark:via-sky-950/20 dark:to-slate-950',
      glow: 'bg-blue-500/20',
      pill: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
      iconColor: 'text-blue-400',
      bottomIconColor: 'text-blue-500',
    };
  }

  // Archives
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'iso'].includes(ext) || mime.includes('zip') || mime.includes('compressed')) {
    return {
      type: 'archive',
      canNativeImage: false,
      ext: ext.toUpperCase() || 'ZIP',
      label: 'Archive',
      Icon: Archive,
      gradient: 'from-amber-500/20 via-yellow-500/10 to-slate-900/60 dark:from-amber-950/40 dark:via-yellow-950/20 dark:to-slate-950',
      glow: 'bg-amber-500/20',
      pill: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
      iconColor: 'text-amber-400',
      bottomIconColor: 'text-amber-500',
    };
  }

  // Code
  if (['js', 'jsx', 'ts', 'tsx', 'html', 'css', 'json', 'py', 'java', 'c', 'cpp', 'php', 'sql', 'sh'].includes(ext)) {
    return {
      type: 'code',
      canNativeImage: false,
      ext: ext.toUpperCase(),
      label: 'Code',
      Icon: Code2,
      gradient: 'from-teal-500/20 via-cyan-500/10 to-slate-900/60 dark:from-teal-950/40 dark:via-cyan-950/20 dark:to-slate-950',
      glow: 'bg-teal-500/20',
      pill: 'bg-teal-500/20 text-teal-400 border border-teal-500/30',
      iconColor: 'text-teal-400',
      bottomIconColor: 'text-teal-500',
    };
  }

  // Generic fallback
  return {
    type: 'generic',
    canNativeImage: false,
    ext: ext.toUpperCase() || 'FILE',
    label: 'File',
    Icon: FileIcon,
    gradient: 'from-slate-500/20 via-slate-600/10 to-slate-900/60 dark:from-slate-800/40 dark:via-slate-800/20 dark:to-slate-950',
    glow: 'bg-slate-500/20',
    pill: 'bg-slate-500/20 text-slate-300 border border-slate-500/30',
    iconColor: 'text-slate-400',
    bottomIconColor: 'text-slate-400',
  };
};

/**
 * Beautiful default preview card for non-images (or when image fails / loading)
 */
export const DefaultFilePreview = ({ file }) => {
  const meta = getFileMeta(file);
  const IconComponent = meta.Icon;

  return (
    <div className={`w-full h-full relative overflow-hidden flex flex-col items-center justify-center p-3 select-none bg-gradient-to-br ${meta.gradient}`}>
      {/* Background ambient lighting */}
      <div className={`absolute -top-6 -right-6 w-20 h-20 rounded-full ${meta.glow} blur-2xl pointer-events-none`} />
      <div className={`absolute -bottom-6 -left-6 w-20 h-20 rounded-full ${meta.glow} blur-2xl pointer-events-none`} />

      {/* Format pill in top right corner */}
      <div className="absolute top-2 right-2 z-10">
        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md backdrop-blur-md ${meta.pill} shadow-xs`}>
          {meta.ext}
        </span>
      </div>

      {/* Stylized Document Card */}
      <div className="w-14 h-18 sm:w-16 sm:h-20 rounded-xl bg-slate-900/90 border border-white/10 shadow-xl flex flex-col items-center justify-center relative transition-colors duration-200">
        {/* Subtle corner fold */}
        <div className="absolute top-0 right-0 w-3.5 h-3.5 bg-white/10 rounded-bl-md border-b border-l border-white/15" />
        
        {/* Centered File Icon */}
        <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg ${meta.glow} flex items-center justify-center mb-1.5 border ${meta.pill}`}>
          <IconComponent className={`w-4.5 h-4.5 sm:w-5 sm:h-5 ${meta.iconColor}`} />
        </div>

        {/* Decorative document lines */}
        <div className="w-8 sm:w-9 h-1 rounded-full bg-white/15 mb-1" />
        <div className="w-5 sm:w-6 h-1 rounded-full bg-white/10" />
      </div>

      {/* Video hover play glyph */}
      {meta.type === 'video' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity bg-black/30 backdrop-blur-[1px]">
          <div className="w-10 h-10 rounded-full bg-white/90 dark:bg-slate-900/90 flex items-center justify-center shadow-lg text-primary-500 pl-0.5">
            <Play className="w-4 h-4 fill-current" />
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Image thumbnail preview component with skeleton loading & automatic fallback
 */
export const ImageFilePreview = ({ file, vaultToken = null }) => {
  const meta = getFileMeta(file);
  const [loaded, setLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  // If format cannot be displayed natively in <img> (like HEIC), render DefaultFilePreview immediately
  if (!meta.canNativeImage || hasError) {
    return <DefaultFilePreview file={file} />;
  }

  const thumbUrl = `${Config.backendurl}cloudnet/files/view/${file._id}?thumb=1${vaultToken ? `&vaultToken=${encodeURIComponent(vaultToken)}` : ''}`;

  return (
    <div className="w-full h-full relative overflow-hidden bg-slate-950 flex items-center justify-center">
      {/* Skeleton placeholder while image is fetching/loading */}
      {!loaded && (
        <div className="absolute inset-0 bg-slate-900 animate-pulse flex items-center justify-center">
          <ImageIcon className="w-7 h-7 text-slate-700" />
        </div>
      )}

      {/* Thumbnail image */}
      <img
        src={thumbUrl}
        alt={file.name}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Top right format pill */}
      <div className="absolute top-2 right-2 z-10">
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-white border border-white/20 shadow-xs">
          {meta.ext}
        </span>
      </div>
    </div>
  );
};

/**
 * Main File Thumbnail dispatcher
 */
export const FileThumbnail = ({ file, vaultToken = null }) => {
  const meta = getFileMeta(file);

  if (meta.canNativeImage) {
    return <ImageFilePreview file={file} vaultToken={vaultToken} />;
  }

  return <DefaultFilePreview file={file} />;
};

/**
 * Compact row icon / thumbnail for List View
 */
export const FileRowIcon = ({ file, vaultToken = null }) => {
  const meta = getFileMeta(file);
  const [hasError, setHasError] = useState(false);
  const IconComponent = meta.Icon;

  if (meta.canNativeImage && !hasError) {
    const thumbUrl = `${Config.backendurl}cloudnet/files/view/${file._id}?thumb=1${vaultToken ? `&vaultToken=${encodeURIComponent(vaultToken)}` : ''}`;
    return (
      <div className="w-9 h-9 rounded-xl overflow-hidden bg-slate-900 flex-shrink-0 flex items-center justify-center border border-slate-700/60 shadow-xs ring-1 ring-white/5">
        <img
          src={thumbUrl}
          alt={file.name}
          onError={() => setHasError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className={`w-9 h-9 rounded-xl flex-shrink-0 flex items-center justify-center bg-slate-800/90 border border-slate-700/60 shadow-xs`}>
      <IconComponent className={`w-4 h-4 ${meta.bottomIconColor}`} />
    </div>
  );
};

/**
 * Full file preview modal for double-click
 */
export const FilePreviewModal = ({ file, onClose, onNavigate, onDownload, onStarChange, vaultToken = null }) => {
  const [imgLoading, setImgLoading] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [videoLoading, setVideoLoading] = useState(true);
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [videoNoFrame, setVideoNoFrame] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [isStarred, setIsStarred] = useState(Boolean(file?.isStarred));
  const [starBusy, setStarBusy] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const recordedRecentRef = useRef(null);

  const fileId = file?._id || file?.id;
  const meta = getFileMeta(file);
  const canToggleStar = Boolean(fileId) && file?.isHidden !== 1 && !vaultToken && !file?.shareId;

  const handleZoomIn = () => setZoom(z => Math.min(4, Number((z + 0.25).toFixed(2))));
  const handleZoomOut = () => {
    setZoom(z => {
      const next = Math.max(0.5, Number((z - 0.25).toFixed(2)));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleToggleStar = async (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!canToggleStar || starBusy) return;
    const nextVal = isStarred ? 0 : 1;
    setStarBusy(true);
    setIsStarred(Boolean(nextVal));
    try {
      const res = await API.toggleStar(fileId, 'file', nextVal);
      if (res?.status === 200) {
        if (onStarChange) onStarChange(file, nextVal);
      } else {
        setIsStarred(!nextVal);
      }
    } catch {
      setIsStarred(!nextVal);
    } finally {
      setStarBusy(false);
    }
  };

  const handleDownload = (fileToDownload) => {
    const f = fileToDownload || file;
    if (!f) return;
    if (onDownload) {
      onDownload(f);
    } else {
      const link = document.createElement('a');
      link.href = `${Config.backendurl}cloudnet/files/view/${f._id || f.id}${vaultToken ? `?vaultToken=${encodeURIComponent(vaultToken)}` : ''}`;
      link.download = f.name || 'download';
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  useEffect(() => {
    setImgLoading(true);
    setImgError(false);
    setVideoLoading(true);
    setVideoReady(false);
    setVideoError(false);
    setVideoNoFrame(false);
    setPdfLoading(true);
    setIsStarred(Boolean(file?.isStarred));
    setZoom(1);
    setPan({ x: 0, y: 0 });

    // Record opened file in Recent (never record hidden vault files; deduplicate strict-mode double run)
    if (fileId && !vaultToken && file?.isHidden !== 1 && recordedRecentRef.current !== fileId) {
      recordedRecentRef.current = fileId;
      API.recordRecentFile(fileId).catch(() => {});
    }

    // Browsers (Chromium/Edge) do not reliably trigger DOM onLoad on <iframe> when rendering application/pdf
    // Auto-dismiss loading indicator after short delay so the PDF viewer is immediately visible & interactive
    const pdfTimer = setTimeout(() => {
      setPdfLoading(false);
    }, 450);

    return () => clearTimeout(pdfTimer);
  }, [fileId, file?.isStarred, file?.isHidden, vaultToken]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't intercept if user is typing inside form elements
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onNavigate?.(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNavigate?.(1);
      } else if ((e.key === '+' || e.key === '=') && meta.canNativeImage) {
        e.preventDefault();
        handleZoomIn();
      } else if ((e.key === '-' || e.key === '_') && meta.canNativeImage) {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === '0' && meta.canNativeImage) {
        e.preventDefault();
        handleResetZoom();
      } else if ((e.key === 's' || e.key === 'S') && canToggleStar) {
        e.preventDefault();
        handleToggleStar();
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        if (file?.canDownload !== false && onDownload !== false && onDownload !== null) {
          handleDownload(file);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, onNavigate, onDownload, file, meta.canNativeImage, isStarred, canToggleStar]);

  if (!file) return null;

  const viewUrl = fileId ? `${Config.backendurl}cloudnet/files/view/${fileId}${vaultToken ? `?vaultToken=${encodeURIComponent(vaultToken)}` : ''}` : '';
  const IconComponent = meta.Icon;

  const handleImageWheel = (e) => {
    e.stopPropagation();
    if (e.deltaY < 0) handleZoomIn();
    else handleZoomOut();
  };

  const handlePointerDown = (e) => {
    if (zoom <= 1) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY)
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div
      onClick={onClose}
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onMouseLeave={handlePointerUp}
      className="fixed inset-0 bg-black/92 backdrop-blur-md z-[70] flex flex-col items-center justify-center pt-16 pb-10 px-4 md:px-10 animate-in fade-in duration-200 cursor-pointer select-none"
    >
      {/* Top action bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-3 sm:top-4 inset-x-3 sm:inset-x-5 flex items-center justify-between gap-2 z-50 cursor-default"
      >
        <div className="flex items-center gap-2 sm:gap-3 bg-slate-900/80 backdrop-blur-md px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-white/10 text-white max-w-[48vw] sm:max-w-md truncate shadow-lg">
          <IconComponent className={`w-4 h-4 sm:w-5 sm:h-5 ${meta.iconColor} flex-shrink-0`} />
          <span className="text-xs sm:text-sm font-medium truncate">{file.name}</span>
          <span className="hidden sm:inline text-xs text-slate-400 flex-shrink-0">({formatBytes(file.size)})</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 bg-slate-900/70 backdrop-blur-md p-1 rounded-full border border-white/10 shadow-lg">
          {meta.canNativeImage && !imgError && (
            <>
              <button
                onClick={handleZoomOut}
                disabled={zoom <= 0.5}
                className="p-1.5 sm:p-2 rounded-full hover:bg-white/15 text-white/85 hover:text-white disabled:opacity-40 transition-all cursor-pointer"
                title="Zoom Out (-)"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={handleResetZoom}
                className="px-2 py-1 text-[11px] font-semibold text-white/90 hover:text-white tabular-nums rounded-full hover:bg-white/10 transition-colors cursor-pointer min-w-[46px]"
                title="Reset Zoom (0)"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                onClick={handleZoomIn}
                disabled={zoom >= 4}
                className="p-1.5 sm:p-2 rounded-full hover:bg-white/15 text-white/85 hover:text-white disabled:opacity-40 transition-all cursor-pointer"
                title="Zoom In (+)"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {zoom !== 1 && (
                <button
                  onClick={handleResetZoom}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-white/15 text-white/85 hover:text-white transition-all cursor-pointer"
                  title="Reset View"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <div className="w-px h-5 bg-white/15 mx-0.5" />
            </>
          )}

          {canToggleStar && (
            <button
              onClick={handleToggleStar}
              disabled={starBusy}
              className={`p-1.5 sm:p-2 rounded-full hover:bg-white/15 transition-all cursor-pointer ${
                isStarred ? 'text-amber-400' : 'text-white/80 hover:text-amber-300'
              }`}
              title={isStarred ? 'Remove from Favourites (S)' : 'Add to Favourites (S)'}
            >
              <Star className={`w-4 h-4 ${isStarred ? 'fill-amber-400' : ''}`} />
            </button>
          )}

          {file?.canDownload !== false && onDownload !== false && onDownload !== null && (
            <button
              onClick={() => handleDownload(file)}
              className="p-1.5 sm:p-2 rounded-full hover:bg-white/15 text-white/85 hover:text-white transition-all cursor-pointer"
              title="Download (D)"
            >
              <Download className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onClose}
            className="p-1.5 sm:p-2 rounded-full hover:bg-rose-500/30 text-white/85 hover:text-white transition-all cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Navigation arrows */}
      {onNavigate && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); onNavigate(-1); }}
            className="absolute left-2 sm:left-4 md:left-6 top-1/2 -translate-y-1/2 p-2 sm:p-3 rounded-full bg-slate-900/70 hover:bg-white/20 border border-white/10 text-white/80 hover:text-white transition-all z-50 shadow-lg cursor-pointer"
            title="Previous (Left Arrow)"
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onNavigate(1); }}
            className="absolute right-2 sm:right-4 md:right-6 top-1/2 -translate-y-1/2 p-2 sm:p-3 rounded-full bg-slate-900/70 hover:bg-white/20 border border-white/10 text-white/80 hover:text-white transition-all z-50 shadow-lg cursor-pointer"
            title="Next (Right Arrow)"
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </>
      )}

      {/* Preview Content */}
      <div className="max-w-6xl w-full flex-1 min-h-0 flex items-center justify-center animate-in zoom-in-95 duration-200 overflow-hidden">
        {meta.canNativeImage ? (
          <div
            onWheel={handleImageWheel}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full h-full flex items-center justify-center overflow-hidden ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
          >
            {imgLoading && !imgError && (
              <div className="flex flex-col items-center justify-center p-8 bg-slate-900/90 rounded-2xl border border-slate-800 text-slate-300 gap-3 shadow-2xl backdrop-blur-md">
                <CloudLoader size="md" text="Loading image preview..." />
              </div>
            )}
            {!imgError ? (
              <img
                src={viewUrl}
                alt={file.name}
                draggable={false}
                onMouseDown={handlePointerDown}
                onDoubleClick={() => (zoom === 1 ? setZoom(2) : handleResetZoom())}
                onLoad={() => setImgLoading(false)}
                onError={() => {
                  setImgLoading(false);
                  setImgError(true);
                }}
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center'
                }}
                className={`max-w-full max-h-full object-contain rounded-xl shadow-2xl transition-transform ${dragRef.current.active ? 'duration-0' : 'duration-150'} ${imgLoading ? 'opacity-0' : 'opacity-100'}`}
              />
            ) : (
              <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl flex flex-col items-center max-w-md w-full shadow-2xl text-center">
                <div className={`w-20 h-20 rounded-2xl ${meta.glow} flex items-center justify-center mb-5 border ${meta.pill}`}>
                  <IconComponent className={`w-10 h-10 ${meta.iconColor}`} />
                </div>
                <h3 className="text-white font-semibold text-lg truncate max-w-full mb-1">{file.name}</h3>
                <p className="text-slate-400 text-sm mb-3">{meta.label} • {formatBytes(file.size)}</p>
                <div className="flex items-center gap-2 text-xs text-amber-400/90 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-lg mb-6">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Image preview could not be displayed directly.</span>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); handleDownload(file); }}
                  className="px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors shadow-lg flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Download Image
                </button>
              </div>
            )}
          </div>
        ) : meta.type === 'video' ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative flex items-center justify-center w-full max-w-5xl ${
              videoError
                ? ''
                : 'aspect-video max-h-[80vh] bg-black rounded-2xl overflow-hidden border border-white/10 shadow-2xl'
            }`}
          >
            {videoError ? (
              <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl flex flex-col items-center max-w-md w-full shadow-2xl text-center">
                <div className={`w-16 h-16 rounded-2xl ${meta.glow} flex items-center justify-center mb-4 border ${meta.pill}`}>
                  <Film className={`w-8 h-8 ${meta.iconColor}`} />
                </div>
                <h3 className="text-white font-semibold text-lg truncate max-w-full mb-1">{file.name}</h3>
                <p className="text-slate-400 text-xs sm:text-sm mb-4">
                  Your browser cannot decode this video codec directly ({meta.ext}). Download to play in full original quality.
                </p>
                <button
                  type="button"
                  onClick={() => handleDownload(file)}
                  className="px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors shadow-lg flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Download Video
                </button>
              </div>
            ) : (
              <>
                {videoLoading && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10 bg-black/55 backdrop-blur-[2px]">
                    <CloudLoader size="md" text={!videoReady ? 'Loading video...' : undefined} />
                  </div>
                )}
                {videoNoFrame && videoReady && !videoLoading && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-900/90 border border-amber-500/30 text-amber-300 text-xs shadow-xl">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Video codec ({meta.ext}) may not render in Chrome.</span>
                    <button
                      type="button"
                      onClick={() => handleDownload(file)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Download
                    </button>
                  </div>
                )}
                <video
                  key={fileId}
                  src={viewUrl}
                  controls={videoReady}
                  autoPlay
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    setVideoReady(true);
                    setVideoLoading(false);
                    if (e.currentTarget.videoWidth === 0) {
                      setVideoNoFrame(true);
                    }
                  }}
                  onLoadedData={(e) => {
                    setVideoReady(true);
                    setVideoLoading(false);
                    setVideoNoFrame(e.currentTarget.videoWidth === 0);
                  }}
                  onCanPlay={(e) => {
                    setVideoReady(true);
                    setVideoLoading(false);
                    if (e.currentTarget.videoWidth > 0) setVideoNoFrame(false);
                  }}
                  onPlaying={(e) => {
                    setVideoReady(true);
                    setVideoLoading(false);
                    if (e.currentTarget.videoWidth > 0) setVideoNoFrame(false);
                  }}
                  onPause={() => setVideoLoading(false)}
                  onWaiting={() => setVideoLoading(true)}
                  onError={() => {
                    setVideoLoading(false);
                    setVideoError(true);
                  }}
                  className={`w-full h-full object-contain bg-black transition-opacity duration-300 ${
                    videoReady ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </>
            )}
          </div>
        ) : meta.type === 'audio' ? (
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-800 p-8 rounded-2xl flex flex-col items-center max-w-lg w-full shadow-2xl cursor-default"
          >
            <div className="w-24 h-24 rounded-2xl bg-pink-500/20 flex items-center justify-center mb-6 text-pink-400 border border-pink-500/30">
              <Music className="w-12 h-12" />
            </div>
            <h3 className="text-white font-semibold text-lg text-center truncate max-w-full mb-1">{file.name}</h3>
            <p className="text-slate-400 text-sm mb-6">{formatBytes(file.size)}</p>
            <audio src={viewUrl} controls autoPlay className="w-full" />
          </div>
        ) : meta.type === 'pdf' ? (
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl h-[82vh] md:h-[86vh] flex flex-col bg-slate-900/95 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden relative backdrop-blur-xl animate-in zoom-in-95 duration-150 cursor-default"
          >
            {/* Top document sub-header */}
            <div className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-2.5 bg-slate-900/90 border-b border-slate-800 text-xs text-slate-300">
              <div className="flex items-center gap-2 truncate">
                <span className="px-2 py-0.5 rounded-md font-bold uppercase tracking-wider text-[10px] bg-red-500/20 text-red-400 border border-red-500/30">
                  PDF
                </span>
                <span className="truncate font-medium text-white max-w-[200px] sm:max-w-sm">{file.name}</span>
                <span className="text-slate-500 text-[11px] shrink-0">({formatBytes(file.size)})</span>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <a
                  href={viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white transition-colors border border-slate-700/60 font-medium text-xs shadow-sm"
                  title="Open in new window"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Open in New Tab</span>
                </a>
                <button
                  onClick={() => handleDownload(file)}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-primary-500 hover:bg-primary-600 text-white transition-colors font-medium text-xs shadow-sm cursor-pointer"
                  title="Download PDF (D)"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </button>
              </div>
            </div>

            {/* Interactive PDF Viewer Embed Frame with Loading State */}
            <div className="relative flex-1 w-full h-full bg-slate-950 overflow-hidden">
              {pdfLoading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 backdrop-blur-xs z-10 gap-3 pointer-events-none transition-opacity duration-300">
                  <CloudLoader size="md" text="Loading PDF document..." />
                </div>
              )}
              <object
                data={`${viewUrl}#toolbar=1&navpanes=1`}
                type="application/pdf"
                className="w-full h-full"
                onLoad={() => setPdfLoading(false)}
              >
                <iframe
                  src={`${viewUrl}#toolbar=1&navpanes=1`}
                  title={file.name}
                  onLoad={() => setPdfLoading(false)}
                  className="w-full h-full border-0 bg-white"
                />
              </object>
            </div>
          </div>
        ) : (
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-800 p-8 rounded-2xl flex flex-col items-center max-w-md w-full shadow-2xl text-center cursor-default"
          >
            <div className={`w-20 h-20 rounded-2xl ${meta.glow} flex items-center justify-center mb-5 border ${meta.pill}`}>
              <IconComponent className={`w-10 h-10 ${meta.iconColor}`} />
            </div>
            <h3 className="text-white font-semibold text-lg truncate max-w-full mb-1">{file.name}</h3>
            <p className="text-slate-400 text-sm mb-2">{meta.label} • {formatBytes(file.size)}</p>
            <p className="text-xs text-slate-500 mb-6">
              {meta.type === 'heic'
                ? 'Apple HEIC photos are safely stored in Telegram Cloud. Download to view in original full fidelity.'
                : 'Direct in-browser preview is not available for this format.'}
            </p>
            <button
              onClick={() => handleDownload(file)}
              className="px-6 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl font-medium transition-colors shadow-lg flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download File
            </button>
          </div>
        )}
      </div>

      {/* Subtle bottom shortcut hint bar */}
      <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-400 mt-3 pointer-events-none">
        {onNavigate && <span>← → Navigate</span>}
        {meta.canNativeImage && <span>+/− Zoom · Double-click</span>}
        {canToggleStar && <span>S Favourite</span>}
        {file?.canDownload !== false && onDownload !== false && onDownload !== null && <span>D Download</span>}
        <span>Esc Close</span>
      </div>
    </div>
  );
};
