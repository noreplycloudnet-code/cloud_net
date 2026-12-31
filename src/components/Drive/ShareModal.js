import React, { useState, useEffect } from 'react';
import { 
  X, 
  UserPlus, 
  Link2, 
  Check, 
  Loader2, 
  Trash2, 
  Folder as FolderIcon,
  Shield,
  ChevronDown
} from 'lucide-react';
import { API } from '../../config/Init';
import { getFileMeta, formatBytes } from './FilePreview';

const ShareModal = ({
  isOpen,
  onClose,
  item,
  isFile = false,
  onShareSuccess,
  showAlert = (title, msg) => alert(`${title}: ${msg}`)
}) => {
  const [mobileNumber, setMobileNumber] = useState('');
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Initial share permissions
  const [canDownloadInitial, setCanDownloadInitial] = useState(true);
  const [canUploadInitial, setCanUploadInitial] = useState(false);
  
  // Existing shares
  const [shares, setShares] = useState([]);
  const [loadingShares, setLoadingShares] = useState(false);
  const [removingShareId, setRemovingShareId] = useState(null);

  // Dropdown popup state: { shareId, top, right }
  const [dropdownCoords, setDropdownCoords] = useState(null);

  const fetchShares = async () => {
    if (!item?._id) return;
    setLoadingShares(true);
    try {
      const res = await API.getItemShares(item._id);
      if (res && res.status === 200) {
        setShares(res.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch shares:", err);
    } finally {
      setLoadingShares(false);
    }
  };

  useEffect(() => {
    if (isOpen && item?._id) {
      setMobileNumber('');
      setCopied(false);
      setDropdownCoords(null);
      setCanDownloadInitial(true);
      setCanUploadInitial(false);
      fetchShares();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const itemType = isFile ? 'file' : 'folder';
  const meta = isFile ? getFileMeta(item) : null;
  const FileIconComponent = meta ? meta.Icon : null;

  const clean10Digits = (val) => {
    if (!val) return '';
    let digits = String(val).replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    return digits.slice(0, 10);
  };

  const handleShareSubmit = async (e) => {
    e.preventDefault();
    const cleanNumber = clean10Digits(mobileNumber);
    if (!cleanNumber || cleanNumber.length < 10) {
      showAlert("Invalid Number", "Please enter a valid 10-digit mobile number.");
      return;
    }

    setSharing(true);
    try {
      const res = await API.shareItem(
        item._id, 
        itemType, 
        cleanNumber, 
        'view', 
        canDownloadInitial, 
        !isFile ? canUploadInitial : false
      );
      if (res && res.status === 200) {
        showAlert("Success", res.message || "Shared successfully!");
        setMobileNumber('');
        fetchShares();
        if (onShareSuccess) onShareSuccess();
      } else {
        showAlert("Share Failed", res?.message || "Failed to share item");
      }
    } catch (err) {
      console.error(err);
      showAlert("Error", err.response?.data?.message || err.message || "Failed to share item");
    } finally {
      setSharing(false);
    }
  };

  const handleRemoveShare = async (shareId, recipientName) => {
    setRemovingShareId(shareId);
    try {
      const res = await API.removeShare(shareId);
      if (res && res.status === 200) {
        setShares(prev => prev.filter(s => s.shareId !== shareId));
        if (dropdownCoords?.shareId === shareId) {
          setDropdownCoords(null);
        }
      } else {
        showAlert("Error", res?.message || "Failed to revoke access");
      }
    } catch (err) {
      console.error(err);
      showAlert("Error", "Failed to revoke access");
    } finally {
      setRemovingShareId(null);
    }
  };

  const handleTogglePermission = async (shareId, permKey, nextVal) => {
    // Optimistic update
    setShares(prev => prev.map(s => s.shareId === shareId ? { ...s, [permKey]: nextVal } : s));
    try {
      const res = await API.updateSharePermissions(shareId, { [permKey]: nextVal });
      if (!res || res.status !== 200) {
        showAlert("Error", res?.message || "Failed to update permissions");
        fetchShares();
      }
    } catch (err) {
      console.error("Failed to update share permissions:", err);
      showAlert("Error", "Failed to update permissions");
      fetchShares();
    }
  };

  const handleToggleView = (share) => {
    // If view is removed, user access will be completely removed
    setDropdownCoords(null);
    handleRemoveShare(share.shareId, share.user?.name);
  };

  const toggleDropdown = (shareId, e) => {
    e.stopPropagation();
    if (dropdownCoords?.shareId === shareId) {
      setDropdownCoords(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setDropdownCoords({
      shareId,
      top: rect.bottom + 6,
      right: window.innerWidth - rect.right,
    });
  };

  const getPermissionLabel = (s) => {
    if (isFile) {
      return s.canDownload !== false ? 'Can view & download' : 'View only';
    }
    if (s.canUpload && s.canDownload !== false) {
      return 'Upload & download';
    }
    if (s.canUpload && s.canDownload === false) {
      return 'Upload only';
    }
    if (!s.canUpload && s.canDownload !== false) {
      return 'Can view & download';
    }
    return 'View only';
  };

  const handleCopyLink = () => {
    const origin = window.location.origin;
    const shareLink = isFile 
      ? `${origin}/shared_files`
      : `${origin}/shared_files?folderId=${item._id}`;

    navigator.clipboard.writeText(shareLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }).catch(() => {
      showAlert("Notice", `Share link: ${shareLink}`);
    });
  };

  const activeShare = dropdownCoords ? shares.find(s => s.shareId === dropdownCoords.shareId) : null;

  return (
    <div 
      className="fixed inset-0 bg-black/80 backdrop-blur-xs z-[9999] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col text-slate-100 select-none animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div 
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
              style={item.color ? {
                backgroundColor: `${item.color}22`,
                borderColor: `${item.color}44`,
                borderWidth: '1px',
                color: item.color
              } : isFile ? {
                backgroundColor: 'rgba(21, 88, 201, 0.15)',
                borderColor: 'rgba(21, 88, 201, 0.3)',
                borderWidth: '1px',
                color: '#5a90f8'
              } : {
                backgroundColor: 'rgba(245, 158, 11, 0.15)',
                borderColor: 'rgba(245, 158, 11, 0.3)',
                borderWidth: '1px',
                color: '#fbbf24'
              }}
            >
              {isFile && FileIconComponent ? (
                <FileIconComponent className="w-5 h-5" />
              ) : (
                <FolderIcon className="w-5 h-5 fill-current" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base sm:text-lg font-semibold text-white truncate">
                Share "{item.name}"
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isFile ? `File • ${formatBytes(item.size)}` : 'Folder • Recipient will have access to all nested files'}
              </p>
            </div>
          </div>

          <button 
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-5">
          {/* Share input form */}
          <form onSubmit={handleShareSubmit} className="space-y-3">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Share with another user
            </label>
            <div className="flex items-center gap-2">
              <div className="flex items-center flex-1 bg-slate-950/80 border border-slate-700 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/30 rounded-xl overflow-hidden transition-all">
                <div className="px-3.5 py-2.5 text-sm font-semibold text-slate-300 select-none shrink-0 tracking-wider">
                  +91
                </div>
                <div className="w-[1px] h-6 bg-slate-700 shrink-0" />
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(clean10Digits(e.target.value))}
                  placeholder="123-456-7890"
                  className="w-full px-3.5 py-2.5 text-sm bg-transparent text-white placeholder-slate-500 outline-none font-medium tracking-wide"
                  autoFocus
                />
              </div>
              <button
                type="submit"
                disabled={sharing || !mobileNumber.trim() || mobileNumber.length < 10}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-primary-500 hover:bg-primary-600 disabled:opacity-40 disabled:hover:bg-primary-500 text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-sm shadow-primary-500/30 shrink-0 cursor-pointer"
              >
                {sharing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sharing...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 text-[#D4FF24]" />
                    <span>Share</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick permissions for initial share */}
            <div className="flex items-center gap-4 text-xs text-slate-300 pt-0.5">
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={canDownloadInitial}
                  onChange={(e) => setCanDownloadInitial(e.target.checked)}
                  className="rounded border-slate-600 text-primary-500 focus:ring-0 cursor-pointer"
                />
                <span className="text-slate-300">Allow download</span>
              </label>

              {!isFile && (
                <label className="flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={canUploadInitial}
                    onChange={(e) => setCanUploadInitial(e.target.checked)}
                    className="rounded border-slate-600 text-primary-500 focus:ring-0 cursor-pointer"
                  />
                  <span className="text-slate-300">Allow upload</span>
                </label>
              )}
            </div>

            <p className="text-[11px] text-slate-400">
              User must be registered with this mobile number on Cloud.net.
            </p>
          </form>

          {/* People with access */}
          <div className="pt-3 border-t border-slate-800">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
              People with access
            </h3>
            
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {/* Owner */}
              <div className="flex items-center justify-between p-2 rounded-xl bg-slate-950/40 border border-slate-800/80 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-primary-500/20 text-primary-400 font-bold flex items-center justify-center shrink-0 border border-primary-500/30">
                    <Shield className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-medium text-slate-200">You</span>
                    <span className="ml-1.5 text-[10px] text-slate-400">(Owner)</span>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">Full control</span>
              </div>

              {/* Shared users */}
              {loadingShares ? (
                <div className="flex items-center justify-center py-4 text-xs text-slate-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary-500" />
                  <span>Loading shared users...</span>
                </div>
              ) : shares.length === 0 ? (
                <div className="text-center py-3 text-xs text-slate-500">
                  Not shared with anyone yet.
                </div>
              ) : (
                shares.map(s => (
                  <div key={s.shareId} className="flex items-center justify-between p-2 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs hover:border-slate-700 transition-colors">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-slate-800 text-slate-300 font-semibold flex items-center justify-center shrink-0 border border-slate-700">
                        {(s.user?.name || s.user?.number || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-200 truncate">{s.user?.name || 'Shared User'}</p>
                        <p className="text-[10px] text-slate-400 truncate">{s.user?.number || s.sharedWithNumber}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Permission dropdown trigger button */}
                      <button
                        type="button"
                        onClick={(e) => toggleDropdown(s.shareId, e)}
                        className="inline-flex items-center gap-1.5 text-[11px] bg-slate-800/90 hover:bg-slate-700 px-2.5 py-1 rounded-lg text-slate-200 border border-slate-700 hover:border-slate-600 transition-colors cursor-pointer select-none"
                        title="Click to manage permissions"
                      >
                        <span>{getPermissionLabel(s)}</span>
                        <ChevronDown className="w-3 h-3 text-slate-400" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveShare(s.shareId, s.user?.name)}
                        disabled={removingShareId === s.shareId}
                        className="p-1 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded transition-colors cursor-pointer"
                        title="Revoke access"
                      >
                        {removingShareId === s.shareId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-4 bg-slate-950/70 border-t border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/70 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#D4FF24]" />
                <span className="text-[#D4FF24]">Link copied!</span>
              </>
            ) : (
              <>
                <Link2 className="w-3.5 h-3.5" />
                <span>Copy link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-750 text-white text-xs font-semibold rounded-lg transition-colors border border-slate-700 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>

      {/* Floating Permission Dropdown (Immune to parent overflow clipping) */}
      {dropdownCoords && activeShare && (
        <div 
          className="fixed inset-0 z-[10001]"
          onClick={() => setDropdownCoords(null)}
        >
          <div
            style={{
              position: 'fixed',
              top: Math.min(dropdownCoords.top, window.innerHeight - 250),
              right: Math.max(16, dropdownCoords.right),
              zIndex: 10002
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-64 bg-slate-900 border border-slate-700/90 rounded-2xl shadow-2xl p-3 text-xs text-slate-100 select-none animate-in fade-in zoom-in-95 duration-100 ring-1 ring-white/10"
          >
            <div className="font-semibold text-[10px] text-slate-400 uppercase tracking-wider px-1 pb-2 mb-1 border-b border-slate-800">
              Permissions for {activeShare.user?.name || activeShare.user?.number || 'User'}
            </div>

            <div className="space-y-1">
              {/* 1. View Permission */}
              <div 
                onClick={() => handleToggleView(activeShare)}
                className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <input 
                  type="checkbox" 
                  checked={activeShare.canView !== false} 
                  onChange={() => handleToggleView(activeShare)}
                  className="mt-0.5 rounded border-slate-600 text-primary-500 focus:ring-0 cursor-pointer"
                />
                <div className="flex-1">
                  <span className="font-semibold text-white block">View</span>
                  <span className="text-[11px] text-slate-400 block leading-tight">
                    Default access. Unchecking removes user access completely.
                  </span>
                </div>
              </div>

              {/* 2. Download Permission */}
              <div 
                onClick={() => handleTogglePermission(activeShare.shareId, 'canDownload', activeShare.canDownload === false)}
                className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <input 
                  type="checkbox" 
                  checked={activeShare.canDownload !== false} 
                  onChange={() => handleTogglePermission(activeShare.shareId, 'canDownload', activeShare.canDownload === false)}
                  className="mt-0.5 rounded border-slate-600 text-primary-500 focus:ring-0 cursor-pointer"
                />
                <div className="flex-1">
                  <span className="font-semibold text-white block">Download</span>
                  <span className="text-[11px] text-slate-400 block leading-tight">
                    {isFile ? 'Can download this file' : 'Can download folder archive & all nested files'}
                  </span>
                </div>
              </div>

              {/* 3. Upload Permission (Only for folders) */}
              {!isFile && (
                <div 
                  onClick={() => handleTogglePermission(activeShare.shareId, 'canUpload', !activeShare.canUpload)}
                  className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer"
                >
                  <input 
                    type="checkbox" 
                    checked={Boolean(activeShare.canUpload)} 
                    onChange={() => handleTogglePermission(activeShare.shareId, 'canUpload', !activeShare.canUpload)}
                    className="mt-0.5 rounded border-slate-600 text-primary-500 focus:ring-0 cursor-pointer"
                  />
                  <div className="flex-1">
                    <span className="font-semibold text-white block">Upload</span>
                    <span className="text-[11px] text-slate-400 block leading-tight">
                      Can upload new files into this folder
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setDropdownCoords(null);
                  handleRemoveShare(activeShare.shareId, activeShare.user?.name);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/10 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove access</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShareModal;
