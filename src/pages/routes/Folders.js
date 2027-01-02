import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useParams, useLocation } from 'react-router-dom';
import { API } from '../../config/Init';
import {
  Folder as FolderIcon,
  X,
  Download,
  Move,
  Trash2,
  Star,
  LayoutGrid,
  List,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Cloud,
  User,
  Pin,
  EyeOff
} from 'lucide-react';
import { useVault } from '../../contexts/VaultContext';
import CloudLoader from '../../components/Common/CloudLoader';
import Breadcrumbs from '../../components/Drive/Breadcrumbs';
import NewActionMenu from '../../components/Drive/NewActionMenu';
import FolderContextMenu from '../../components/Drive/FolderContextMenu';
import MoveModal from '../../components/Drive/MoveModal';
import ShareModal from '../../components/Drive/ShareModal';
import MessageBox from '../../components/Common/MessageBox';
import CustomCheckbox from '../../components/Common/CustomCheckbox';
import {
  FileThumbnail,
  FileRowIcon,
  FilePreviewModal,
  getFileMeta,
  formatBytes,
  formatDate
} from '../../components/Drive/FilePreview';

const Folders = () => {
  const { folderId: routeFolderId } = useParams();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const lastPreviewNonceRef = useRef(null);

  // Read folderId from route param, URL search query (?folderId=...), or sessionStorage on refresh
  const getInitialFolderId = () => {
    try {
      if (routeFolderId) return routeFolderId;
      const urlId = new URLSearchParams(window.location.search).get('folderId');
      if (urlId) return urlId;
      const savedId = sessionStorage.getItem('cloudnet_current_folder_id');
      if (savedId) return savedId;
    } catch (_) { }
    return null;
  };

  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [currentFolderId, setCurrentFolderId] = useState(getInitialFolderId);
  const [loading, setLoading] = useState(true);

  // View Mode: 'grid' | 'list' (persisted in localStorage)
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('cloudnet_view_mode') || 'grid';
    } catch (_) {
      return 'grid';
    }
  });

  // Sorting state for List & Grid views
  const [sortBy, setSortBy] = useState('name'); // 'name' | 'date' | 'size'
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'

  const handleSetViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('cloudnet_view_mode', mode);
    } catch (_) { }
  };

  const handleToggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  // Selection & Previews
  const [selectedItems, setSelectedItems] = useState([]); // [{ item, isFile }]
  const [previewFile, setPreviewFile] = useState(null);
  const [downloading, setDownloading] = useState(false);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState(null); // { item, isFile }
  const { hideFiles } = useVault();

  // MessageBox State
  const [msgBox, setMsgBox] = useState({ isOpen: false, title: '', message: '', type: 'alert', onConfirm: null });

  const [newFolderName, setNewFolderName] = useState('');
  const [activeFolder, setActiveFolder] = useState(null);

  // Move Modal specific state
  const [itemsToMove, setItemsToMove] = useState([]);

  const showAlert = (title, message) => {
    setMsgBox({
      isOpen: true, title, message, type: 'alert',
      onConfirm: () => setMsgBox({ isOpen: false })
    });
  };

  const showConfirm = (title, message, onConfirm) => {
    setMsgBox({
      isOpen: true, title, message, type: 'confirm',
      onConfirm: () => {
        setMsgBox({ isOpen: false });
        onConfirm();
      },
      onCancel: () => setMsgBox({ isOpen: false })
    });
  };

  const fetchData = async (folderId) => {
    setLoading(true);
    try {
      const [itemsRes, breadcrumbsRes] = await Promise.all([
        API.getFolders(folderId),
        folderId ? API.getBreadcrumbs(folderId) : { data: [] }
      ]);

      if (itemsRes.status === 200) {
        setFolders(itemsRes.data.folders || []);
        setFiles(itemsRes.data.files || []);
      }
      if (breadcrumbsRes.status === 200 || !folderId) {
        setBreadcrumbs(breadcrumbsRes.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch folder data", error);
    } finally {
      setLoading(false);
    }
  };

  // React to URL changes (e.g. Browser Back/Forward navigation)
  useEffect(() => {
    const activeUrlId = routeFolderId || searchParams.get('folderId') || null;
    if (activeUrlId !== currentFolderId) {
      setCurrentFolderId(activeUrlId);
      if (activeUrlId) {
        sessionStorage.setItem('cloudnet_current_folder_id', activeUrlId);
      } else {
        sessionStorage.removeItem('cloudnet_current_folder_id');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, routeFolderId]);

  // If restored from sessionStorage on page refresh, reflect folderId in URL without extra navigation
  useEffect(() => {
    if (currentFolderId && !routeFolderId && !searchParams.get('folderId')) {
      setSearchParams({ folderId: currentFolderId }, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchData(currentFolderId);
    setSelectedItems([]); // Clear selection when changing directories
  }, [currentFolderId]);

  // Open file automatically when navigated from global search
  useEffect(() => {
    const targetFileId = location.state?.previewFileId;
    const nonce = location.state?.previewNonce;
    if (!targetFileId || loading || lastPreviewNonceRef.current === nonce) return;
    const found = files.find(f => f._id === targetFileId);
    if (found) {
      lastPreviewNonceRef.current = nonce;
      setPreviewFile(found);
    }
  }, [location.state, files, loading]);

  const handleNavigate = (id) => {
    const targetId = id || null;
    setCurrentFolderId(targetId);
    if (targetId) {
      sessionStorage.setItem('cloudnet_current_folder_id', targetId);
      setSearchParams({ folderId: targetId });
    } else {
      sessionStorage.removeItem('cloudnet_current_folder_id');
      setSearchParams({});
    }
  };

  const toggleSelection = (e, item, isFile) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    setSelectedItems(prev => {
      const exists = prev.find(p => p.item._id === item._id && p.isFile === isFile);
      if (exists) return prev.filter(p => !(p.item._id === item._id && p.isFile === isFile));
      return [...prev, { item, isFile }];
    });
  };

  const isSelected = (item, isFile) => {
    return selectedItems.some(p => p.item._id === item._id && p.isFile === isFile);
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    try {
      const res = await API.createFolder({ name: newFolderName, parentFolderId: currentFolderId });
      if (res.status === 200) {
        setNewFolderName('');
        setIsCreateModalOpen(false);
        fetchData(currentFolderId);
      } else {
        showAlert("Error", res.message);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleRenameFolder = async (e) => {
    e.preventDefault();
    if (!activeFolder || !newFolderName.trim()) return;

    try {
      const res = await API.renameFolder(activeFolder._id, newFolderName);
      if (res.status === 200) {
        setNewFolderName('');
        setIsRenameModalOpen(false);
        setActiveFolder(null);
        fetchData(currentFolderId);
      } else {
        showAlert("Error", res.message);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteItems = (items) => {
    const isMultiple = items.length > 1;
    const title = isMultiple ? `Move ${items.length} items to bin?` : `Move to bin?`;
    const message = isMultiple
      ? `Are you sure you want to move ${items.length} items to the bin?`
      : `Are you sure you want to move "${items[0].item.name}" to the bin?`;

    showConfirm(
      title,
      message,
      async () => {
        try {
          await Promise.all(items.map(p =>
            p.isFile ? API.deleteFile(p.item._id) : API.deleteFolder(p.item._id)
          ));
          setSelectedItems([]);

          if (items.some(p => !p.isFile && currentFolderId === p.item._id)) {
            const parentId = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2]._id : null;
            setCurrentFolderId(parentId);
          } else {
            fetchData(currentFolderId);
          }
        } catch (error) {
          console.error(error);
          showAlert("Error", "Failed to delete some items");
        }
      }
    );
  };

  const handleDownloadItems = async (items) => {
    setDownloading(true);
    try {
      for (const p of items) {
        try {
          const res = p.isFile ? await API.downloadFile(p.item._id) : await API.downloadFolder(p.item._id);
          if (res && res.data) {
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', p.isFile ? p.item.name : `${p.item.name}.zip`);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
          } else {
            showAlert("Download Failed", `Failed to download ${p.item.name}`);
          }
        } catch (error) {
          console.error("Failed to download", error);
        }
      }
      setSelectedItems([]);
    } finally {
      setDownloading(false);
    }
  };

  const handleStarItem = async (item, isFile = false) => {
    try {
      const type = isFile ? 'file' : 'folder';
      const newStatus = item.isStarred ? 0 : 1;
      const res = await API.toggleStar(item._id, type, newStatus);
      if (res.status === 200) {
        fetchData(currentFolderId);
      } else {
        showAlert("Error", res.message);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const openRenameModal = (folder) => {
    setActiveFolder(folder);
    setNewFolderName(folder.name);
    setIsRenameModalOpen(true);
  };

  const openMoveModal = (items) => {
    setItemsToMove(items);
    setIsMoveModalOpen(true);
  };

  const handleUploadComplete = () => {
    fetchData(currentFolderId);
  };

  const handleColorChange = async (folder, color) => {
    setFolders(prev => prev.map(f => f._id === folder._id ? { ...f, color } : f));
    try {
      const res = await API.updateFolderColor(folder._id, color);
      if (res && res.status !== 200) {
        showAlert("Error", res.message || "Failed to update folder color");
        fetchData(currentFolderId);
      }
    } catch (err) {
      console.error(err);
      fetchData(currentFolderId);
    }
  };

  const handlePinFolder = async (folder, isPinned) => {
    const pinVal = isPinned ? 1 : 0;
    setFolders(prev => prev.map(f => f._id === folder._id ? { ...f, isPinned: pinVal } : f));
    try {
      const res = await API.togglePinFolder(folder._id, isPinned);
      if (res && res.status !== 200) {
        showAlert("Error", res.message || "Failed to update pin status");
        fetchData(currentFolderId);
      }
    } catch (err) {
      console.error(err);
      fetchData(currentFolderId);
    }
  };

  const sortedFolders = [...folders].sort((a, b) => {
    // Pinned folders first
    const aPin = a.isPinned ? 1 : 0;
    const bPin = b.isPinned ? 1 : 0;
    if (aPin !== bPin) return bPin - aPin;

    let cmp = 0;
    if (sortBy === 'name') {
      cmp = (a.name || '').localeCompare(b.name || '');
    } else if (sortBy === 'date') {
      cmp = new Date(a.updatedAt || a.createdAt || 0) - new Date(b.updatedAt || b.createdAt || 0);
    }
    return sortOrder === 'asc' ? cmp : -cmp;
  });

  const sortedFiles = [...files].sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'name') {
      cmp = (a.name || '').localeCompare(b.name || '');
    } else if (sortBy === 'date') {
      cmp = new Date(a.updatedAt || a.createdAt || 0) - new Date(b.updatedAt || b.createdAt || 0);
    } else if (sortBy === 'size') {
      cmp = (a.size || 0) - (b.size || 0);
    }
    return sortOrder === 'asc' ? cmp : -cmp;
  });

  const navigatePreview = (direction, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const fileList = sortedFiles.length > 0 ? sortedFiles : files;
    if (fileList.length === 0 || !previewFile) return;

    const currentIndex = fileList.findIndex(f => f._id === previewFile._id);
    if (currentIndex === -1) return;

    let newIndex = currentIndex + direction;
    if (newIndex < 0) newIndex = fileList.length - 1;
    if (newIndex >= fileList.length) newIndex = 0;

    setPreviewFile(fileList[newIndex]);
  };

  const handlePreview = (file) => {
    setPreviewFile(file);
  };

  const totalItemsCount = folders.length + files.length;
  const isAllSelected = totalItemsCount > 0 && selectedItems.length === totalItemsCount;
  const isSomeSelected = selectedItems.length > 0 && selectedItems.length < totalItemsCount;

  const toggleSelectAll = (e) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    if (isAllSelected) {
      setSelectedItems([]);
    } else {
      setSelectedItems([
        ...folders.map(f => ({ item: f, isFile: false })),
        ...files.map(f => ({ item: f, isFile: true }))
      ]);
    }
  };

  return (
    <div className="p-1 sm:p-0 h-full flex flex-col bg-transparent relative w-full">

      {downloading && <CloudLoader fullscreen size="lg" />}

      <MessageBox
        isOpen={msgBox.isOpen}
        title={msgBox.title}
        message={msgBox.message}
        type={msgBox.type}
        onConfirm={msgBox.onConfirm}
        onCancel={msgBox.onCancel}
      />

      {/* Floating Action Bar */}
      {selectedItems.length > 0 && (
        <div className="fixed bottom-4 sm:bottom-8 left-1/2 transform -translate-x-1/2 bg-slate-900/95 backdrop-blur-md text-white px-4 py-2.5 sm:px-6 sm:py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 sm:gap-6 z-40 transition-transform duration-300 max-w-[95vw] border border-slate-700/80 text-xs sm:text-sm">
          <span className="font-semibold shrink-0 text-[#D4FF24]">{selectedItems.length} selected</span>
          <div className="h-5 w-px bg-slate-700"></div>
          <button onClick={() => handleDownloadItems(selectedItems)} className="flex items-center hover:text-[#D4FF24] transition-colors p-1" title="Download">
            <Download className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <button onClick={() => openMoveModal(selectedItems)} className="flex items-center hover:text-[#D4FF24] transition-colors p-1" title="Move">
            <Move className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          {selectedItems.every(s => s.isFile) && (
            <button
              onClick={() => hideFiles(selectedItems.map(s => s.item._id), () => {
                setSelectedItems([]);
                fetchData(currentFolderId);
              })}
              className="flex items-center hover:text-[#D4FF24] transition-colors p-1"
              title="Move to hidden"
            >
              <EyeOff className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}
          <button onClick={() => handleDeleteItems(selectedItems)} className="flex items-center hover:text-red-400 transition-colors p-1" title="Delete">
            <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <div className="h-5 w-px bg-slate-700"></div>
          <button onClick={() => setSelectedItems([])} className="flex items-center hover:text-slate-300 transition-colors p-1" title="Clear selection">
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      )}

      {/* Preview Modal */}
      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onNavigate={sortedFiles.length > 1 ? navigatePreview : null}
          onDownload={(f) => handleDownloadItems([{ item: f, isFile: true }])}
          onStarChange={(f, nextVal) => {
            setFiles(prev => prev.map(item => item._id === f._id ? { ...item, isStarred: nextVal } : item));
            setPreviewFile(prev => prev && prev._id === f._id ? { ...prev, isStarred: nextVal } : prev);
          }}
        />
      )}

      <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <Breadcrumbs
          breadcrumbs={breadcrumbs}
          onNavigate={handleNavigate}
          onRename={openRenameModal}
          onDelete={(f) => handleDeleteItems([{ item: f, isFile: false }])}
          onCreateFolder={() => { setNewFolderName(''); setIsCreateModalOpen(true); }}
        />

        <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
          {/* View Mode Toggle: Grid / List */}
          <div className="inline-flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => handleSetViewMode('grid')}
              className={`p-1.5 sm:p-2 rounded-lg transition-all flex items-center justify-center ${viewMode === 'grid'
                ? 'bg-primary-500/15 dark:bg-primary-500/20 text-primary-600 dark:text-[#D4FF24] font-semibold shadow-xs ring-1 ring-primary-500/30'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                }`}
              title="Grid view"
              aria-label="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('list')}
              className={`p-1.5 sm:p-2 rounded-lg transition-all flex items-center justify-center ${viewMode === 'list'
                ? 'bg-primary-500/15 dark:bg-primary-500/20 text-primary-600 dark:text-[#D4FF24] font-semibold shadow-xs ring-1 ring-primary-500/30'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                }`}
              title="List view"
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <NewActionMenu
            onCreateFolder={() => { setNewFolderName(''); setIsCreateModalOpen(true); }}
            currentFolderId={currentFolderId}
            onUploadComplete={handleUploadComplete}
          />
        </div>
      </div>

      <div className="flex-1">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <CloudLoader size="lg" />
          </div>
        ) : folders.length === 0 && files.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-8 sm:p-12 flex flex-col items-center justify-center transition-colors shadow-sm text-center">
            <div className="text-slate-300 dark:text-slate-600 mb-4">
              <FolderIcon className="w-12 h-12 sm:w-16 sm:h-16" />
            </div>
            <h3 className="text-base sm:text-lg font-medium text-slate-700 dark:text-slate-300">This folder is empty</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 text-center max-w-sm">Use the "New" button to create folders or upload files.</p>
          </div>
        ) : viewMode === 'list' ? (
          /* Redesigned Premium List View Layout */
          <div className="bg-slate-900/60 dark:bg-slate-900/80 backdrop-blur-md rounded-xl sm:rounded-2xl border border-slate-800/80 shadow-2xl overflow-hidden ring-1 ring-white/5">
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-left text-sm select-none border-collapse">
                {/* Table Header */}
                <thead>
                  <tr className="border-b border-slate-800/90 bg-slate-800/40 text-slate-400 text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase select-none">
                    <th className="py-3 pl-3 pr-1 w-10 sm:w-12 text-center">
                      <CustomCheckbox
                        checked={isAllSelected}
                        indeterminate={isSomeSelected}
                        onChange={(checked, e) => toggleSelectAll(e)}
                        title={isAllSelected ? "Deselect all" : "Select all"}
                        size="md"
                      />
                    </th>
                    <th className="py-3 px-2 sm:px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('name')}
                        className={`flex items-center gap-1.5 transition-colors uppercase font-semibold text-[10px] sm:text-[11px] tracking-wider ${sortBy === 'name' ? 'text-primary-400' : 'text-slate-400 hover:text-slate-200'
                          }`}
                      >
                        Name
                        {sortBy === 'name' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-30" />
                        )}
                      </button>
                    </th>
                    <th className="py-3.5 px-4 hidden md:table-cell md:w-44 text-slate-400 text-[11px] font-semibold tracking-wider uppercase">
                      Location / Account
                    </th>
                    <th className="py-3.5 px-4 hidden sm:table-cell sm:w-36">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('date')}
                        className={`flex items-center gap-1.5 transition-colors uppercase font-semibold text-[11px] tracking-wider ${sortBy === 'date' ? 'text-primary-400' : 'text-slate-400 hover:text-slate-200'
                          }`}
                      >
                        Last Modified
                        {sortBy === 'date' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-30" />
                        )}
                      </button>
                    </th>
                    <th className="py-3.5 px-4 hidden sm:table-cell sm:w-28 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('size')}
                        className={`inline-flex items-center gap-1.5 transition-colors uppercase font-semibold text-[11px] tracking-wider ${sortBy === 'size' ? 'text-primary-400' : 'text-slate-400 hover:text-slate-200'
                          }`}
                      >
                        File Size
                        {sortBy === 'size' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-30" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 pr-3 sm:pr-5 pl-1 text-right w-12 sm:w-36 text-slate-400 text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>

                {/* Table Body */}
                <tbody className="divide-y divide-slate-800/40">
                  {/* Folders List Rows */}
                  {sortedFolders.map(folder => {
                    const selected = isSelected(folder, false);
                    return (
                      <tr
                        key={folder._id}
                        onClick={(e) => {
                          if (typeof window !== 'undefined' && window.innerWidth < 768) {
                            handleNavigate(folder._id);
                          } else {
                            toggleSelection(e, folder, false);
                          }
                        }}
                        onDoubleClick={() => handleNavigate(folder._id)}
                        className={`group cursor-pointer transition-colors h-14 ${selected
                          ? 'bg-primary-500/10 border-l-2 border-l-primary-500'
                          : 'hover:bg-slate-800/40'
                          }`}
                      >
                        <td className="py-2.5 pl-3 pr-1 text-center w-10" onClick={(e) => e.stopPropagation()}>
                          <CustomCheckbox
                            checked={selected}
                            onChange={(checked, e) => toggleSelection(e, folder, false)}
                            size="md"
                          />
                        </td>
                        <td className="py-2.5 px-2 sm:px-4">
                          <div className="flex items-center min-w-0">
                            <FolderIcon 
                              className="w-5 h-5 fill-current mr-2.5 sm:mr-3 flex-shrink-0" 
                              style={{ color: folder.color || '#9aa0a6' }}
                            />
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-medium text-slate-200 truncate group-hover:text-primary-400 transition-colors text-xs sm:text-sm" title={folder.name}>
                                  {folder.name}
                                </span>
                                {Boolean(folder.isPinned) && (
                                  <Pin className="w-3.5 h-3.5 text-primary-400 fill-primary-400/20 shrink-0 rotate-45" title="Pinned to top" />
                                )}
                                <span className="ml-1.5 text-[9px] sm:text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 shrink-0">
                                  Folder
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-400 sm:hidden mt-0.5">
                                {formatDate(folder.updatedAt || folder.createdAt)}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 hidden md:table-cell">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-800/60 text-slate-400 text-xs border border-slate-700/40">
                            <User className="w-3 h-3 text-slate-500" /> Me
                          </span>
                        </td>
                        <td className="py-2.5 px-4 hidden sm:table-cell text-slate-400 text-xs tabular-nums">
                          {formatDate(folder.updatedAt || folder.createdAt)}
                        </td>
                        <td className="py-2.5 px-4 hidden sm:table-cell text-right text-slate-500 text-xs font-mono">
                          —
                        </td>
                        <td className="py-2.5 pr-3 sm:pr-5 pl-1 text-right w-12 sm:w-36" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1 sm:gap-1.5">
                            <button
                              onClick={(e) => { e.stopPropagation(); handleStarItem(folder, false); }}
                              className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors ${folder.isStarred
                                ? 'text-amber-400 hover:text-amber-300 hover:bg-amber-400/10'
                                : 'text-slate-500 hover:text-amber-400 hover:bg-slate-800'
                                }`}
                              title={folder.isStarred ? "Favourited" : "Favourite"}
                            >
                              <Star className={`w-4 h-4 ${folder.isStarred ? 'fill-amber-400' : ''}`} />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDownloadItems([{ item: folder, isFile: false }]); }}
                              className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-500 hover:text-primary-400 hover:bg-slate-800 transition-colors"
                              title="Download folder"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <FolderContextMenu
                              folder={folder}
                              onRename={openRenameModal}
                              onDelete={(f) => handleDeleteItems([{ item: f, isFile: false }])}
                              onMove={(f) => openMoveModal([{ item: f, isFile: false }])}
                              onDownload={(f) => handleDownloadItems([{ item: f, isFile: false }])}
                              onStar={(f) => handleStarItem(f, false)}
                              onColorChange={handleColorChange}
                              onPin={handlePinFolder}
                              onShare={(f) => setShareTarget({ item: f, isFile: false })}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {/* Files List Rows */}
                  {sortedFiles.map(file => {
                    const selected = isSelected(file, true);
                    const meta = getFileMeta(file);
                    return (
                      <tr
                        key={file._id}
                        onClick={(e) => {
                          if (typeof window !== 'undefined' && window.innerWidth < 768) {
                            handlePreview(file);
                          } else {
                            toggleSelection(e, file, true);
                          }
                        }}
                        onDoubleClick={() => handlePreview(file)}
                        className={`group cursor-pointer transition-colors h-14 ${selected
                          ? 'bg-primary-500/10 border-l-2 border-l-primary-500'
                          : 'hover:bg-slate-800/40'
                          }`}
                      >
                        <td className="py-2.5 pl-3 pr-1 text-center w-10" onClick={(e) => e.stopPropagation()}>
                          <CustomCheckbox
                            checked={selected}
                            onChange={(checked, e) => toggleSelection(e, file, true)}
                            size="md"
                          />
                        </td>
                        <td className="py-2.5 px-2 sm:px-4">
                          <div className="flex items-center min-w-0">
                            <div className="mr-2.5 sm:mr-3.5 flex-shrink-0">
                              <FileRowIcon file={file} />
                            </div>
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-medium text-slate-200 truncate group-hover:text-primary-400 transition-colors text-xs sm:text-sm" title={file.name}>
                                  {file.name}
                                </span>
                                <span className="ml-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-400 border border-slate-700/60 flex-shrink-0">
                                  {meta.ext}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 sm:hidden mt-0.5">
                                <span>{formatBytes(file.size)}</span>
                                <span>•</span>
                                <span>{formatDate(file.updatedAt || file.createdAt)}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 hidden md:table-cell">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sky-950/40 text-sky-300 text-xs border border-sky-800/40">
                            <Cloud className="w-3 h-3 text-sky-400" /> Telegram Cloud
                          </span>
                        </td>
                        <td className="py-2.5 px-4 hidden sm:table-cell text-slate-400 text-xs tabular-nums">
                          {formatDate(file.updatedAt || file.createdAt)}
                        </td>
                        <td className="py-2.5 px-4 hidden sm:table-cell text-right text-slate-200 text-xs font-semibold tabular-nums">
                          {formatBytes(file.size)}
                        </td>
                        <td className="py-2.5 pr-3 sm:pr-5 pl-1 text-right w-12 sm:w-36" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1 sm:gap-1.5">
                            <button
                              onClick={(e) => { e.stopPropagation(); handleStarItem(file, true); }}
                              className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors ${file.isStarred
                                ? 'text-amber-400 hover:text-amber-300 hover:bg-amber-400/10'
                                : 'text-slate-500 hover:text-amber-400 hover:bg-slate-800'
                                }`}
                              title={file.isStarred ? "Favourited" : "Favourite"}
                            >
                              <Star className={`w-4 h-4 ${file.isStarred ? 'fill-amber-400' : ''}`} />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDownloadItems([{ item: file, isFile: true }]); }}
                              className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-500 hover:text-primary-400 hover:bg-slate-800 transition-colors"
                              title="Download file"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <FolderContextMenu
                              folder={file}
                              onPreview={(f) => handlePreview(f)}
                              onDelete={(f) => handleDeleteItems([{ item: f, isFile: true }])}
                              onMove={(f) => openMoveModal([{ item: f, isFile: true }])}
                              onDownload={(f) => handleDownloadItems([{ item: f, isFile: true }])}
                              onStar={(f) => handleStarItem(f, true)}
                              onShare={(f) => setShareTarget({ item: f, isFile: true })}
                              onHide={(f) => hideFiles([f._id], () => fetchData(currentFolderId))}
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
          /* Grid View Layout */
          <div>
            {sortedFolders.length > 0 && (
              <div className="mb-6 sm:mb-8">
                <h3 className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3 sm:mb-4">Folders</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
                  {sortedFolders.map(folder => {
                    const selected = isSelected(folder, false);
                    return (
                      <div
                        key={folder._id}
                        onClick={(e) => {
                          if (typeof window !== 'undefined' && window.innerWidth < 768) {
                            handleNavigate(folder._id);
                          } else {
                            toggleSelection(e, folder, false);
                          }
                        }}
                        onDoubleClick={() => handleNavigate(folder._id)}
                        className={`group relative bg-[#1e1f20] hover:bg-[#282a2d] ${selected
                          ? 'ring-2 ring-primary-500/60 bg-primary-950/40 shadow-md'
                          : 'shadow-xs hover:shadow-md'
                          } rounded-2xl px-4 py-3 sm:py-3.5 flex items-center justify-between transition-all duration-200 select-none cursor-pointer`}
                      >
                        <div className="flex items-center min-w-0 flex-1 mr-2">
                          <div 
                            className={`${selected ? 'w-5 mr-2.5 opacity-100' : 'w-0 opacity-0 group-hover:w-5 group-hover:mr-2.5 group-hover:opacity-100'} transition-all duration-150 overflow-hidden shrink-0 flex items-center`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <CustomCheckbox
                              checked={selected}
                              onChange={(checked, e) => toggleSelection(e, folder, false)}
                              size="sm"
                            />
                          </div>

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
                            onRename={openRenameModal}
                            onDelete={(f) => handleDeleteItems([{ item: f, isFile: false }])}
                            onMove={(f) => openMoveModal([{ item: f, isFile: false }])}
                            onDownload={(f) => handleDownloadItems([{ item: f, isFile: false }])}
                            onStar={(f) => handleStarItem(f, false)}
                            onColorChange={handleColorChange}
                            onPin={handlePinFolder}
                            onShare={(f) => setShareTarget({ item: f, isFile: false })}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {sortedFiles.length > 0 && (
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3 sm:mb-4">Files</h3>
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4.5">
                  {sortedFiles.map(file => {
                    const selected = isSelected(file, true);
                    const meta = getFileMeta(file);
                    const BottomIcon = meta.Icon;
                    return (
                      <div
                        key={file._id}
                        onClick={(e) => {
                          if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                            toggleSelection(e, file, true);
                          }
                        }}
                        className={`group relative bg-slate-900/60 hover:bg-slate-850 dark:bg-slate-900/70 dark:hover:bg-slate-800/90 border ${selected
                          ? 'border-primary-500 ring-2 ring-primary-500/30 bg-primary-950/20 shadow-lg'
                          : 'border-slate-800/90 hover:border-slate-700/80 shadow-sm hover:shadow-xl'
                          } rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-200 select-none cursor-pointer h-52 sm:h-60`}
                      >
                        {/* Card Header: Type Icon, File Name, Star, Context Menu */}
                        <div className="flex items-center gap-1.5 sm:gap-2 mb-2 sm:mb-2.5">
                          <CustomCheckbox
                            checked={selected}
                            onChange={(checked, e) => toggleSelection(e, file, true)}
                            showOnHover
                            size="sm"
                            className="shrink-0"
                          />

                          <div className="shrink-0">
                            <BottomIcon className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${meta.bottomIconColor}`} />
                          </div>

                          <span
                            onClick={(e) => {
                              if (typeof window !== 'undefined' && window.innerWidth < 768) {
                                e.stopPropagation();
                                handlePreview(file);
                              }
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              handlePreview(file);
                            }}
                            className="text-xs sm:text-sm font-semibold text-slate-200 truncate flex-1 group-hover:text-primary-400 transition-colors"
                            title={file.name}
                          >
                            {file.name}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleStarItem(file, true); }}
                            className={`p-1 rounded-md transition-colors ${file.isStarred
                              ? 'text-amber-400 hover:text-amber-300'
                              : 'text-slate-500 hover:text-slate-300 opacity-0 group-hover:opacity-100'
                              }`}
                            title={file.isStarred ? "Favourited" : "Favourite"}
                          >
                            <Star className={`w-3.5 h-3.5 ${file.isStarred ? 'fill-amber-400' : ''}`} />
                          </button>

                          <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
                            <FolderContextMenu
                              folder={file}
                              onPreview={(f) => handlePreview(f)}
                              onDelete={(f) => handleDeleteItems([{ item: f, isFile: true }])}
                              onMove={(f) => openMoveModal([{ item: f, isFile: true }])}
                              onDownload={(f) => handleDownloadItems([{ item: f, isFile: true }])}
                              onStar={(f) => handleStarItem(f, true)}
                              onShare={(f) => setShareTarget({ item: f, isFile: true })}
                              onHide={(f) => hideFiles([f._id], () => fetchData(currentFolderId))}
                            />
                          </div>
                        </div>

                        {/* Framed Inner Preview Viewport */}
                        <div
                          onClick={() => {
                            if (typeof window !== 'undefined' && window.innerWidth < 768) {
                              handlePreview(file);
                            }
                          }}
                          onDoubleClick={() => handlePreview(file)}
                          className="flex-1 w-full rounded-xl overflow-hidden bg-slate-950/80 border border-slate-800/80 flex items-center justify-center relative cursor-pointer group-hover:border-slate-700 transition-colors"
                        >
                          <FileThumbnail file={file} />
                        </div>

                        {/* Card Footer: File Size & Modified Date */}
                        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400 font-medium mt-2 sm:mt-2.5 px-0.5">
                          <span>{formatBytes(file.size)}</span>
                          <span>{formatDate(file.updatedAt || file.createdAt)}</span>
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

      {/* Create/Rename Modal */}
      {(isCreateModalOpen || isRenameModalOpen) && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-6">
              <h2 className="text-xl font-semibold text-slate-800 dark:text-white mb-4">
                {isRenameModalOpen ? 'Rename folder' : 'New folder'}
              </h2>
              <form onSubmit={isRenameModalOpen ? handleRenameFolder : handleCreateFolder}>
                <input
                  type="text"
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none text-slate-800 dark:text-white mb-6"
                  placeholder="Folder name"
                />
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateModalOpen(false);
                      setIsRenameModalOpen(false);
                      setActiveFolder(null);
                    }}
                    className="px-5 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl font-medium transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newFolderName.trim()}
                    className="px-5 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-colors shadow-sm shadow-primary-600/20"
                  >
                    {isRenameModalOpen ? 'OK' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Google Drive-Style Folder-Wise Move Modal */}
      <MoveModal
        isOpen={isMoveModalOpen}
        onClose={() => {
          setIsMoveModalOpen(false);
          setItemsToMove([]);
        }}
        itemsToMove={itemsToMove}
        currentFolderId={currentFolderId}
        currentFolderName={
          currentFolderId && breadcrumbs.length > 0
            ? breadcrumbs[breadcrumbs.length - 1].name
            : 'My Drive'
        }
        onMoveSuccess={() => {
          setSelectedItems([]);
          fetchData(currentFolderId);
        }}
        showAlert={showAlert}
      />

      {/* Share Modal */}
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

export default Folders;
