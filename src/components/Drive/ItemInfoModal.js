import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Folder as FolderIcon,
  Info,
  Cloud,
  HardDrive,
  Calendar,
  Clock,
  Tag,
  Copy,
  Check,
  Star,
  Pin,
  EyeOff,
  Layers
} from 'lucide-react';
import { FileThumbnail, getFileMeta, formatBytes } from './FilePreview';

const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '—';
  }
};

const InfoRow = ({ icon: Icon, label, value, mono = false, action = null }) => (
  <div className="flex items-start justify-between gap-3 py-2.5 border-b border-slate-200/70 dark:border-slate-800/80 last:border-b-0">
    <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
      <Icon className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
      <span>{label}</span>
    </div>
    <div className="flex items-center gap-2 min-w-0 justify-end">
      <span
        className={`text-xs sm:text-sm text-slate-800 dark:text-slate-100 text-right break-all ${
          mono ? 'font-mono text-[11px] sm:text-xs text-slate-600 dark:text-slate-300' : 'font-medium'
        }`}
      >
        {value}
      </span>
      {action}
    </div>
  </div>
);

const ItemInfoModal = ({ isOpen, item, onClose }) => {
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCopiedId(false);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !item || typeof document === 'undefined') return null;

  const isFolder = item.type === 'folder' || (!item.mimetype && typeof item.size !== 'number');
  const meta = !isFolder ? getFileMeta(item) : null;
  const isSplit = !isFolder && (Boolean(item.isSplit) || Number(item.totalParts) > 1);
  const splitParts = Number(item.totalParts) || (Array.isArray(item.chunks) ? item.chunks.length : 0);

  const handleCopyId = async () => {
    if (!item._id) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(item._id);
      } else {
        const el = document.createElement('textarea');
        el.value = item._id;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const hasStatus = Boolean(item.isStarred) || Boolean(item.isPinned) || Boolean(item.isHidden);

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-info-modal-title"
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-primary-500/10 text-primary-500">
              <Info className="w-4 h-4" />
            </div>
            <h2
              id="item-info-modal-title"
              className="text-sm font-semibold text-slate-800 dark:text-white"
            >
              {isFolder ? 'Folder Information' : 'File Information'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close (Esc)"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview Hero */}
        <div className="px-5 pt-5 pb-4 flex items-center gap-4 border-b border-slate-200/70 dark:border-slate-800/80">
          {isFolder ? (
            <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/70 flex items-center justify-center shrink-0">
              <FolderIcon
                className="w-9 h-9 fill-current"
                style={{ color: item.color || '#9aa0a6' }}
              />
            </div>
          ) : (
            <div className="w-20 h-16 rounded-xl overflow-hidden bg-slate-950/90 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
              <FileThumbnail file={item} />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p
              className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white break-words line-clamp-2"
              title={item.name}
            >
              {item.name}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                  isFolder
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    : meta.pill
                }`}
              >
                {isFolder ? 'FOLDER' : meta.ext}
              </span>
              {!isFolder && (
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {formatBytes(item.size)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Status Badges */}
        {hasStatus && (
          <div className="px-5 py-3 flex flex-wrap items-center gap-2 border-b border-slate-200/70 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30">
            {Boolean(item.isStarred) && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/25">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> Favourite
              </span>
            )}
            {Boolean(item.isPinned) && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-400 border border-primary-500/25">
                <Pin className="w-3 h-3 rotate-45" /> Pinned
              </span>
            )}
            {Boolean(item.isHidden) && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-400 border border-slate-500/25">
                <EyeOff className="w-3 h-3" /> Hidden
              </span>
            )}
          </div>
        )}

        {/* Metadata Rows */}
        <div className="px-5 py-2 max-h-[55vh] overflow-y-auto">
          <InfoRow
            icon={Tag}
            label="Type"
            value={isFolder ? 'Folder' : `${meta.label} (${meta.ext})`}
          />
          <InfoRow
            icon={HardDrive}
            label="Size"
            value={isFolder ? '—' : formatBytes(item.size)}
          />
          {!isFolder && item.mimetype && (
            <InfoRow
              icon={Tag}
              label="MIME Type"
              value={item.mimetype}
              mono
            />
          )}
          <InfoRow
            icon={Cloud}
            label="Storage"
            value={
              isSplit && splitParts > 1
                ? `Telegram Cloud (Split into ${splitParts} parts)`
                : 'Telegram Cloud'
            }
          />
          {isSplit && splitParts > 1 && (
            <InfoRow
              icon={Layers}
              label="Parts"
              value={`${splitParts} chunks`}
            />
          )}
          <InfoRow
            icon={Calendar}
            label="Created"
            value={formatDateTime(item.createdAt)}
          />
          {item.updatedAt && (
            <InfoRow
              icon={Clock}
              label="Modified"
              value={formatDateTime(item.updatedAt)}
            />
          )}
          {item.hiddenAt && (
            <InfoRow
              icon={EyeOff}
              label="Hidden On"
              value={formatDateTime(item.hiddenAt)}
            />
          )}
          {item._id && (
            <InfoRow
              icon={Info}
              label="Item ID"
              value={item._id}
              mono
              action={
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-primary-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  title={copiedId ? 'Copied!' : 'Copy Item ID'}
                  aria-label="Copy Item ID"
                >
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              }
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-sm font-medium bg-slate-200/80 hover:bg-slate-300/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ItemInfoModal;
