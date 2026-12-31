import React, { useState, useEffect, useRef } from 'react';
import { 
  Folder, 
  FolderPlus, 
  ArrowLeft, 
  ChevronRight, 
  Search, 
  X, 
  Loader2, 
  Check, 
  ArrowUp, 
  ArrowDown, 
  ImageIcon, 
  Film, 
  Music, 
  FileSpreadsheet, 
  Code2, 
  Archive, 
  File as GenericFileIcon 
} from 'lucide-react';
import APIs from '../../config/APIs';

const API = new APIs();

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  } catch {
    return '—';
  }
};

const getFileIcon = (fileName = '', mimetype = '') => {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const mime = (mimetype || '').toLowerCase();

  if (ext === 'pdf' || mime.includes('pdf')) {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-[4px] bg-red-500/20 text-red-400 border border-red-500/30 text-[9px] font-bold tracking-wider">
        PDF
      </span>
    );
  }
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext) || mime.startsWith('image/')) {
    return <ImageIcon className="w-4.5 h-4.5 text-blue-400" />;
  }
  if (['mp4', 'mov', 'mkv', 'webm'].includes(ext) || mime.startsWith('video/')) {
    return <Film className="w-4.5 h-4.5 text-purple-400" />;
  }
  if (['mp3', 'wav', 'ogg'].includes(ext) || mime.startsWith('audio/')) {
    return <Music className="w-4.5 h-4.5 text-pink-400" />;
  }
  if (['xls', 'xlsx', 'csv'].includes(ext) || mime.includes('spreadsheet') || mime.includes('excel')) {
    return <FileSpreadsheet className="w-4.5 h-4.5 text-emerald-400" />;
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) || mime.includes('zip') || mime.includes('compressed')) {
    return <Archive className="w-4.5 h-4.5 text-amber-400" />;
  }
  if (['js', 'jsx', 'ts', 'tsx', 'html', 'css', 'json', 'py'].includes(ext)) {
    return <Code2 className="w-4.5 h-4.5 text-teal-400" />;
  }
  return <GenericFileIcon className="w-4.5 h-4.5 text-slate-400" />;
};

/**
 * Google Drive-Style Move Destination Modal
 */
const MoveModal = ({
  isOpen,
  onClose,
  itemsToMove = [],
  currentFolderId = null,
  currentFolderName = 'My Drive',
  onMoveSuccess,
  showAlert = (title, msg) => alert(`${title}: ${msg}`),
}) => {
  // Navigation State
  const [currentNavId, setCurrentNavId] = useState(null); // null = My Drive (Top Level)
  const [navHistory, setNavHistory] = useState([]); // Array of { id, name }
  const [breadcrumbs, setBreadcrumbs] = useState([{ _id: null, name: 'My Drive' }]);
  
  // Data State
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState(null); // null means move to currentNavId

  // Search & Filter
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Folder Creation State
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Sorting
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');

  // Move Operation State
  const [isMoving, setIsMoving] = useState(false);

  const newFolderInputRef = useRef(null);

  // Initialize or reset when modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentNavId(null);
      setNavHistory([]);
      setSelectedFolderId(null);
      setSearchQuery('');
      setSearchOpen(false);
      setIsCreatingFolder(false);
      setNewFolderName('');
      fetchDirectory(null);
    }
  }, [isOpen]);

  // Fetch folders & files for destination directory
  const fetchDirectory = async (folderId) => {
    setLoading(true);
    setSelectedFolderId(null); // clear row selection when navigating
    try {
      const [res, breadcrumbRes] = await Promise.all([
        API.getFolders(folderId),
        folderId ? API.getBreadcrumbs(folderId) : Promise.resolve({ data: [] })
      ]);

      if (res && res.status === 200) {
        setFolders(res.data.folders || []);
        setFiles(res.data.files || []);
      } else {
        setFolders([]);
        setFiles([]);
      }

      if (folderId) {
        setBreadcrumbs([
          { _id: null, name: 'My Drive' },
          ...(breadcrumbRes.data || [])
        ]);
      } else {
        setBreadcrumbs([{ _id: null, name: 'My Drive' }]);
      }
    } catch (err) {
      console.error("Failed to fetch move destinations:", err);
      setFolders([]);
      setFiles([]);
    } finally {
      setLoading(false);
    }
  };

  // Navigate deeper into a subfolder
  const handleDrillDown = (folder) => {
    if (!folder || isItemDisabled(folder)) return;
    setNavHistory(prev => [...prev, { id: currentNavId, name: getNavFolderName() }]);
    setCurrentNavId(folder._id);
    fetchDirectory(folder._id);
  };

  // Navigate back to previous directory
  const handleGoPrevious = () => {
    if (navHistory.length === 0) return;
    const prevHistory = [...navHistory];
    const last = prevHistory.pop();
    setNavHistory(prevHistory);
    setCurrentNavId(last.id);
    fetchDirectory(last.id);
  };

  // Navigate directly via breadcrumb link
  const handleBreadcrumbClick = (bId) => {
    if (bId === currentNavId) return;
    // Find index in breadcrumbs to truncate history
    const bIndex = breadcrumbs.findIndex(b => b._id === bId);
    if (bIndex !== -1) {
      setNavHistory(navHistory.slice(0, bIndex));
    } else {
      setNavHistory([]);
    }
    setCurrentNavId(bId);
    fetchDirectory(bId);
  };

  const getNavFolderName = () => {
    if (!currentNavId) return 'My Drive';
    const currentCrumb = breadcrumbs.find(b => b._id === currentNavId);
    return currentCrumb ? currentCrumb.name : 'Folder';
  };

  // Identify items being moved to prevent circular move
  const movingIds = new Set(itemsToMove.map(p => p.item?._id || p._id));

  const isItemDisabled = (folder) => {
    return movingIds.has(folder._id);
  };

  // Create new folder inside the currently opened directory
  const handleCreateNewFolder = async (e) => {
    if (e) e.preventDefault();
    if (!newFolderName.trim() || isCreating) return;

    setIsCreating(true);
    try {
      const res = await API.createFolder({
        name: newFolderName.trim(),
        parentFolderId: currentNavId || null
      });

      if (res && res.status === 200) {
        const createdFolder = res.data;
        setNewFolderName('');
        setIsCreatingFolder(false);
        // Refresh directory and select the new folder
        await fetchDirectory(currentNavId);
        if (createdFolder?._id) {
          setSelectedFolderId(createdFolder._id);
        }
      } else {
        showAlert("Error", res?.message || "Failed to create folder");
      }
    } catch (err) {
      console.error(err);
      showAlert("Error", "Failed to create folder");
    } finally {
      setIsCreating(false);
    }
  };

  // Execute Move Operation
  const handleExecuteMove = async () => {
    if (itemsToMove.length === 0 || isMoving) return;

    // Target destination is either the highlighted subfolder or the currently browsed directory
    const targetFolderId = selectedFolderId || currentNavId || null;

    // Check if moving to current location
    const isSameLocation = itemsToMove.every(p => {
      const parent = p.item?.parentFolderId;
      const currentParentId = parent ? (parent._id || parent).toString() : null;
      const targetIdStr = targetFolderId ? targetFolderId.toString() : null;
      return currentParentId === targetIdStr;
    });

    if (isSameLocation) {
      showAlert("Notice", "The item(s) are already in this destination.");
      return;
    }

    setIsMoving(true);
    try {
      const results = await Promise.all(itemsToMove.map(p => {
        const id = p.item?._id || p._id;
        const isFile = p.isFile !== undefined ? p.isFile : Boolean(p.item?.size || p.size);
        return isFile 
          ? API.moveFile(id, targetFolderId) 
          : API.moveFolder(id, targetFolderId);
      }));

      const hasError = results.some(r => r && r.status !== 200);
      if (hasError) {
        showAlert("Warning", "Some items could not be moved.");
      }

      onClose();
      if (onMoveSuccess) {
        onMoveSuccess(targetFolderId);
      }
    } catch (err) {
      console.error("Move operation failed:", err);
      showAlert("Error", "Failed to move items: " + (err.message || "Network error"));
    } finally {
      setIsMoving(false);
    }
  };

  if (!isOpen) return null;

  // Filtered and sorted items
  const filteredFolders = folders.filter(f => 
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredFiles = files.filter(f => 
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedFolders = [...filteredFolders].sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'name') cmp = (a.name || '').localeCompare(b.name || '');
    else if (sortBy === 'date') cmp = new Date(a.updatedAt || a.createdAt || 0) - new Date(b.updatedAt || b.createdAt || 0);
    return sortOrder === 'asc' ? cmp : -cmp;
  });

  const sortedFiles = [...filteredFiles].sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'name') cmp = (a.name || '').localeCompare(b.name || '');
    else if (sortBy === 'date') cmp = new Date(a.updatedAt || a.createdAt || 0) - new Date(b.updatedAt || b.createdAt || 0);
    return sortOrder === 'asc' ? cmp : -cmp;
  });

  const singleItemName = itemsToMove.length === 1 ? (itemsToMove[0]?.item?.name || itemsToMove[0]?.name || '1 item') : `${itemsToMove.length} items`;
  const resolvedTargetFolderName = selectedFolderId 
    ? folders.find(f => f._id === selectedFolderId)?.name || 'Selected Folder'
    : getNavFolderName();

  return (
    <div 
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-slate-100 select-none animate-in zoom-in-95 duration-150"
      >
        {/* 1. Header (Title & Current Location) */}
        <div className="p-4 sm:p-5 pb-3 border-b border-slate-800">
          <h2 className="text-lg sm:text-xl font-medium text-white truncate max-w-full">
            Move {singleItemName}
          </h2>
          <div className="flex items-center gap-2 mt-2 text-xs sm:text-sm text-slate-400">
            <span>Current location:</span>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/90 border border-slate-700/60 text-slate-200 font-medium truncate max-w-[280px]">
              <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{currentFolderName || 'My Drive'}</span>
            </div>
          </div>
        </div>

        {/* 2. Navigation & Breadcrumb Bar */}
        <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Previous Button */}
            {currentNavId !== null && (
              <button
                type="button"
                onClick={handleGoPrevious}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-medium transition-colors shrink-0 cursor-pointer"
                title="Go up to parent folder"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
            )}

            {/* Clickable Breadcrumbs Trail */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1 no-scrollbar text-slate-300 font-medium">
              {breadcrumbs.map((crumb, idx) => {
                const isLast = idx === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={crumb._id || 'root'}>
                    <button
                      type="button"
                      onClick={() => handleBreadcrumbClick(crumb._id)}
                      className={`hover:underline truncate max-w-[140px] ${
                        isLast ? 'text-white font-semibold' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {crumb.name}
                    </button>
                    {!isLast && <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Search Toggle */}
          <div className="flex items-center shrink-0">
            {searchOpen ? (
              <div className="flex items-center gap-1.5 bg-slate-800 px-2 py-1 rounded-lg border border-slate-700">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  className="bg-transparent text-xs text-white placeholder-slate-500 outline-none w-24 sm:w-32"
                />
                <button 
                  onClick={() => { setSearchQuery(''); setSearchOpen(false); }}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title="Search folder"
              >
                <Search className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 3. Table Headers */}
        <div className="grid grid-cols-12 px-4 py-2 text-[11px] font-semibold text-slate-400 tracking-wider uppercase border-b border-slate-800 bg-slate-900/60 select-none">
          <div className="col-span-8 flex items-center gap-1.5 cursor-pointer hover:text-slate-200" onClick={() => {
            if (sortBy === 'name') setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
            else { setSortBy('name'); setSortOrder('asc'); }
          }}>
            <span>Name</span>
            {sortBy === 'name' && (sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
          </div>
          <div className="col-span-4 text-right flex items-center justify-end gap-1.5 cursor-pointer hover:text-slate-200" onClick={() => {
            if (sortBy === 'date') setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
            else { setSortBy('date'); setSortOrder('desc'); }
          }}>
            <span>Date modified</span>
            {sortBy === 'date' && (sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
          </div>
        </div>

        {/* 4. Directory Items List */}
        <div className="flex-1 overflow-y-auto min-h-[220px] max-h-[380px] p-2 space-y-1 divide-y divide-slate-800/40">
          {/* Inline New Folder Creation Row */}
          {isCreatingFolder && (
            <form onSubmit={handleCreateNewFolder} className="flex items-center gap-2 p-2 bg-slate-800/90 rounded-xl border border-primary-500/70 shadow-lg animate-in fade-in duration-150 mb-1">
              <Folder className="w-5 h-5 text-primary-400 shrink-0" />
              <input
                ref={newFolderInputRef}
                type="text"
                placeholder="Folder name"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsCreatingFolder(false);
                    setNewFolderName('');
                  }
                }}
                disabled={isCreating}
                autoFocus
                className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 outline-none"
              />
              <button
                type="submit"
                disabled={isCreating || !newFolderName.trim()}
                className="p-1.5 rounded-lg bg-primary-600 hover:bg-primary-500 text-white disabled:opacity-50 transition-colors"
                title="Create"
              >
                {isCreating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => { setIsCreatingFolder(false); setNewFolderName(''); }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
                title="Cancel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {/* Loading Indicator */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-primary-500" />
              <span className="text-xs">Loading contents...</span>
            </div>
          ) : sortedFolders.length === 0 && sortedFiles.length === 0 && !isCreatingFolder ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center py-12 text-slate-500">
              <Folder className="w-10 h-10 stroke-[1.2] mb-2 opacity-40" />
              <span className="text-sm font-medium">This folder is empty</span>
            </div>
          ) : (
            <>
              {/* Folders in directory */}
              {sortedFolders.map((folder) => {
                const disabled = isItemDisabled(folder);
                const isSelected = selectedFolderId === folder._id;

                return (
                  <div
                    key={folder._id}
                    onClick={() => {
                      if (!disabled) {
                        setSelectedFolderId(isSelected ? null : folder._id);
                      }
                    }}
                    onDoubleClick={() => {
                      if (!disabled) {
                        handleDrillDown(folder);
                      }
                    }}
                    className={`grid grid-cols-12 items-center px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-150 select-none ${
                      disabled
                        ? 'opacity-40 cursor-not-allowed bg-slate-900/30'
                        : isSelected
                          ? 'bg-primary-950/50 border border-primary-500/70 ring-1 ring-primary-500/30 text-white shadow-xs'
                          : 'hover:bg-slate-800/70 text-slate-200 border border-transparent'
                    }`}
                  >
                    <div className="col-span-8 flex items-center gap-2.5 min-w-0 pr-2">
                      <Folder className={`w-5 h-5 shrink-0 ${isSelected ? 'text-primary-400 fill-primary-400/20' : 'text-primary-400/90'}`} />
                      <span className="truncate text-sm font-medium">{folder.name}</span>
                      {disabled && (
                        <span className="text-[10px] text-amber-400/80 shrink-0 font-normal">
                          (Item being moved)
                        </span>
                      )}
                    </div>
                    
                    <div className="col-span-4 flex items-center justify-end gap-2 text-right">
                      <span className="text-xs text-slate-400 shrink-0">
                        {formatDate(folder.updatedAt || folder.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDrillDown(folder);
                        }}
                        disabled={disabled}
                        className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-700/80 transition-colors"
                        title="Open folder"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Files in directory (disabled/read-only display matching Google Drive) */}
              {sortedFiles.map((file) => (
                <div
                  key={file._id}
                  className="grid grid-cols-12 items-center px-3 py-2 rounded-xl opacity-60 text-slate-400 hover:bg-slate-800/30 transition-colors cursor-default select-none border border-transparent"
                >
                  <div className="col-span-8 flex items-center gap-2.5 min-w-0 pr-2">
                    <div className="shrink-0 flex items-center justify-center">
                      {getFileIcon(file.name, file.mimetype)}
                    </div>
                    <span className="truncate text-sm">{file.name}</span>
                  </div>
                  <div className="col-span-4 text-right">
                    <span className="text-xs text-slate-500">
                      {formatDate(file.updatedAt || file.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {/* 5. Footer Bar (New Folder button & Move Action) */}
        <div className="p-3.5 sm:p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3">
          {/* New Folder Action Button */}
          <button
            type="button"
            onClick={() => {
              setIsCreatingFolder(true);
              setNewFolderName('');
              setTimeout(() => newFolderInputRef.current?.focus(), 50);
            }}
            disabled={isMoving}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-slate-700 bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-white font-medium text-xs sm:text-sm transition-all shadow-xs cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-slate-300" />
            <span>New folder</span>
          </button>

          {/* Cancel & Move Buttons */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isMoving}
              className="px-4 py-2 text-slate-400 hover:text-white font-medium text-xs sm:text-sm transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleExecuteMove}
              disabled={isMoving}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-primary-500 hover:bg-primary-600 disabled:opacity-50 text-white rounded-full font-medium text-xs sm:text-sm transition-all shadow-sm shadow-primary-500/30 cursor-pointer"
            >
              {isMoving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Moving...</span>
                </>
              ) : (
                <span>
                  {selectedFolderId 
                    ? `Move to ${resolvedTargetFolderName}`
                    : currentNavId
                      ? `Move to ${getNavFolderName()}`
                      : 'Move'}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MoveModal;
