import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, useParams, useNavigate, useLocation } from 'react-router-dom';
import { 
  Users, 
  Folder as FolderIcon, 
  LayoutGrid, 
  List, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  ChevronRight, 
  Download, 
  Search, 
  User, 
  Trash2, 
  Upload
} from 'lucide-react';
import CloudLoader from '../../components/Common/CloudLoader';
import { API } from '../../config/Init';
import { 
  FileThumbnail, 
  FilePreviewModal, 
  getFileMeta, 
  formatBytes, 
  formatDate 
} from '../../components/Drive/FilePreview';
import MessageBox from '../../components/Common/MessageBox';
import { useUpload } from '../../contexts/UploadContext';

const SharedFiles = () => {
  const { folderId: paramFolderId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fileInputRef = useRef(null);
  const lastPreviewNonceRef = useRef(null);
  const { uploadFiles } = useUpload();

  const routeFolderId = paramFolderId || searchParams.get('folderId') || null;

  const [loading, setLoading] = useState(true);
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [currentFolder, setCurrentFolder] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);

  // View Mode: 'grid' | 'list'
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('cloudnet_shared_view_mode') || 'grid';
    } catch (_) {
      return 'grid';
    }
  });

  // Sorting
  const [sortBy, setSortBy] = useState('name'); // 'name' | 'date' | 'size'
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'
  const [searchQuery, setSearchQuery] = useState('');

  // Preview & Message box
  const [previewFile, setPreviewFile] = useState(null);
  const [msgBox, setMsgBox] = useState({ isOpen: false, title: '', message: '', type: 'alert', onConfirm: null });

  const showAlert = (title, message) => {
    setMsgBox({
      isOpen: true,
      title,
      message,
      type: title && title.toLowerCase().includes('success') ? 'success' : 'alert',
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

  const handleSetViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('cloudnet_shared_view_mode', mode);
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

  // Fetch shared root or shared folder drill-down contents
  const fetchSharedData = useCallback(async () => {
    setLoading(true);
    try {
      if (routeFolderId) {
        // Fetch contents of navigated shared folder
        const res = await API.getSharedFolderContents(routeFolderId);
        if (res && res.status === 200) {
          setFolders(res.data.folders || []);
          setFiles(res.data.files || []);
          setCurrentFolder(res.data.folder || null);
          setBreadcrumbs(res.data.breadcrumbs || []);
        } else {
          showAlert("Access Denied", res?.message || "Could not access this shared folder.");
          navigate('/shared_files');
        }
      } else {
        // Fetch root level shared with me items
        const res = await API.getSharedWithMe();
        if (res && res.status === 200) {
          setFolders(res.data.folders || []);
          setFiles(res.data.files || []);
          setCurrentFolder(null);
          setBreadcrumbs([]);
        }
      }
    } catch (err) {
      console.error("Failed to load shared files:", err);
      showAlert("Error", "Failed to load shared items.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeFolderId]);

  useEffect(() => {
    fetchSharedData();
  }, [fetchSharedData]);

  // Open shared file automatically when navigated from global search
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

  const handleNavigate = (folderId) => {
    if (folderId) {
      navigate(`/shared_files/${folderId}`);
    } else {
      navigate('/shared_files');
    }
  };

  // Upload handler for shared folders with canUpload permission
  const handleSharedFileUpload = (e) => {
    const filesToUpload = e.target.files;
    if (!filesToUpload || !filesToUpload.length) return;
    if (!currentFolder?._id) return;

    uploadFiles(filesToUpload, currentFolder._id, () => {
      fetchSharedData();
    });
    if (fileInputRef.current) fileInputRef.current.value = null;
  };

  // Download Item
  const handleDownloadFile = async (file) => {
    if (file.canDownload === false || (currentFolder && currentFolder.canDownload === false)) {
      showAlert("Download Disabled", "The owner has disabled downloads for this file.");
      return;
    }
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
        showAlert("Download Failed", "There was an error trying to download the file.");
      }
    } catch (error) {
      console.error("Download failed:", error);
      showAlert("Download Failed", "Failed to download item.");
    }
  };

  const handleDownloadFolder = async (folder) => {
    if (folder.canDownload === false) {
      showAlert("Download Disabled", "The owner has disabled downloads for this folder.");
      return;
    }
    try {
      const res = await API.downloadFolder(folder._id);
      if (res && res.data) {
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `${folder.name}.zip`);
        document.body.appendChild(link);
        link.click();
        link.parentNode.removeChild(link);
      } else {
        showAlert("Download Failed", "There was an error trying to download the folder archive.");
      }
    } catch (error) {
      console.error("Download failed:", error);
      showAlert("Download Failed", "Failed to download folder archive.");
    }
  };

  // Remove from Shared with Me
  const handleRemoveSharedItem = (item, isFile) => {
    showConfirm(
      "Remove item?",
      `Are you sure you want to remove "${item.name}" from your Shared with Me list? You will lose access until re-shared.`,
      async () => {
        try {
          const res = await API.removeShare(item.shareId, item._id, null);
          if (res && res.status === 200) {
            fetchSharedData();
          } else {
            showAlert("Error", res?.message || "Failed to remove item");
          }
        } catch (err) {
          console.error(err);
          showAlert("Error", "Failed to remove item");
        }
      }
    );
  };

  // Filter & Sort
  const filteredFolders = folders.filter(f => 
    (f.name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredFiles = files.filter(f => 
    (f.name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sortedFolders = [...filteredFolders].sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'name') {
      cmp = (a.name || '').localeCompare(b.name || '');
    } else if (sortBy === 'date') {
      cmp = new Date(a.sharedAt || a.updatedAt || a.createdAt || 0) - new Date(b.sharedAt || b.updatedAt || b.createdAt || 0);
    }
    return sortOrder === 'asc' ? cmp : -cmp;
  });

  const sortedFiles = [...filteredFiles].sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'name') {
      cmp = (a.name || '').localeCompare(b.name || '');
    } else if (sortBy === 'date') {
      cmp = new Date(a.sharedAt || a.updatedAt || a.createdAt || 0) - new Date(b.sharedAt || b.updatedAt || b.createdAt || 0);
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

  return (
    <div className="p-1 sm:p-0 h-full flex flex-col bg-transparent relative w-full text-slate-100">
      
      {/* Hidden file input for uploading into shared folders */}
      <input
        type="file"
        multiple
        ref={fileInputRef}
        className="hidden"
        onChange={handleSharedFileUpload}
      />

      <MessageBox
        isOpen={msgBox.isOpen}
        title={msgBox.title}
        message={msgBox.message}
        type={msgBox.type}
        onConfirm={msgBox.onConfirm}
        onCancel={msgBox.onCancel}
      />

      {/* Preview Modal */}
      {previewFile && (
        <FilePreviewModal
          file={{
            ...previewFile,
            canDownload: previewFile.canDownload !== false && currentFolder?.canDownload !== false
          }}
          onClose={() => setPreviewFile(null)}
          onNavigate={sortedFiles.length > 1 ? navigatePreview : null}
          onDownload={
            previewFile.canDownload !== false && currentFolder?.canDownload !== false
              ? (f) => handleDownloadFile(f)
              : null
          }
        />
      )}

      {/* Header & Breadcrumb Trail */}
      <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-x-auto no-scrollbar py-0.5">
          <button
            type="button"
            onClick={() => handleNavigate(null)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-800 transition-colors shrink-0 text-slate-200 font-bold text-sm sm:text-base md:text-lg cursor-pointer"
          >
            <Users className="w-5 h-5 text-primary-400 shrink-0" />
            <span>Shared with me</span>
          </button>
          {currentFolder?.owner?.name && (
            <span className="text-xs text-slate-400 truncate hidden md:inline shrink-0">
              (Owner: {currentFolder.owner.name})
            </span>
          )}

          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={crumb._id}>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                <button
                  type="button"
                  onClick={() => handleNavigate(crumb._id)}
                  className={`px-2 py-1 rounded-md text-xs sm:text-sm font-semibold truncate max-w-[160px] cursor-pointer ${
                    isLast 
                      ? 'text-[#D4FF24] bg-primary-950/40 border border-primary-500/30' 
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {/* Action Controls: Upload, Search, View Mode */}
        <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
          
          {/* Upload Button: Rendered only when inside a shared folder with canUpload permission */}
          {currentFolder?.canUpload && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-md shadow-primary-500/25 shrink-0 cursor-pointer"
              title="Upload files to this shared folder"
            >
              <Upload className="w-4 h-4 text-[#D4FF24]" />
              <span>Upload</span>
            </button>
          )}

          {/* Quick Search */}
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter shared items..."
              className="w-full pl-8 pr-3 py-1.5 text-xs sm:text-sm bg-slate-900 border border-slate-800 focus:border-primary-500 focus:ring-1 focus:ring-primary-500/30 rounded-xl text-white placeholder-slate-500 outline-none transition-all"
            />
          </div>

          {/* View Toggle */}
          <div className="inline-flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 shadow-2xs shrink-0">
            <button
              type="button"
              onClick={() => handleSetViewMode('grid')}
              className={`p-1.5 sm:p-2 rounded-lg transition-all flex items-center justify-center cursor-pointer ${viewMode === 'grid'
                ? 'bg-primary-500/20 text-[#D4FF24] font-semibold shadow-xs ring-1 ring-primary-500/30'
                : 'text-slate-400 hover:text-slate-200'
                }`}
              title="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('list')}
              className={`p-1.5 sm:p-2 rounded-lg transition-all flex items-center justify-center cursor-pointer ${viewMode === 'list'
                ? 'bg-primary-500/20 text-[#D4FF24] font-semibold shadow-xs ring-1 ring-primary-500/30'
                : 'text-slate-400 hover:text-slate-200'
                }`}
              title="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3 text-slate-400">
            <CloudLoader size="md" text="Loading shared items..." />
          </div>
        ) : folders.length === 0 && files.length === 0 ? (
          /* Empty State */
          <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-8 sm:p-14 flex flex-col items-center justify-center text-center shadow-lg">
            <div className="w-16 h-16 rounded-2xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center mb-4 text-primary-400">
              <Users className="w-8 h-8" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mb-1">
              {routeFolderId ? 'This shared folder is empty' : 'No shared files or folders yet'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md">
              {routeFolderId 
                ? (currentFolder?.canUpload 
                    ? 'This shared folder is empty. You have permission to upload files into it.' 
                    : 'The owner has not uploaded any files inside this shared directory.')
                : 'When other users share files or folders with your registered mobile number, they will instantly appear here.'}
            </p>

            {currentFolder?.canUpload && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-md shadow-primary-500/25 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#D4FF24]" />
                <span>Upload files to this folder</span>
              </button>
            )}
          </div>
        ) : viewMode === 'list' ? (
          /* List View Layout */
          <div className="bg-slate-900/80 backdrop-blur-md rounded-xl sm:rounded-2xl border border-slate-800/80 shadow-2xl overflow-hidden ring-1 ring-white/5">
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-left text-sm select-none border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/90 bg-slate-800/40 text-slate-400 text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase select-none">
                    <th className="py-3 px-3 sm:px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('name')}
                        className={`flex items-center gap-1.5 transition-colors uppercase font-semibold text-[10px] sm:text-[11px] tracking-wider cursor-pointer ${sortBy === 'name' ? 'text-primary-400' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        Name
                        {sortBy === 'name' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-30" />
                        )}
                      </button>
                    </th>
                    <th className="py-3.5 px-4 hidden md:table-cell md:w-48 text-slate-400 text-[11px] font-semibold tracking-wider uppercase">
                      Shared By
                    </th>
                    <th className="py-3.5 px-4 hidden sm:table-cell sm:w-36">
                      <button
                        type="button"
                        onClick={() => handleToggleSort('date')}
                        className={`flex items-center gap-1.5 transition-colors uppercase font-semibold text-[11px] tracking-wider cursor-pointer ${sortBy === 'date' ? 'text-primary-400' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        Date Shared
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
                        className={`inline-flex items-center gap-1.5 transition-colors uppercase font-semibold text-[11px] tracking-wider cursor-pointer ${sortBy === 'size' ? 'text-primary-400' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        Size
                        {sortBy === 'size' ? (
                          sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-30" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 pr-4 pl-1 text-right w-24 text-slate-400 text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-800/40">
                  {/* Folders */}
                  {sortedFolders.map(folder => (
                    <tr
                      key={folder._id}
                      onClick={() => handleNavigate(folder._id)}
                      className="group cursor-pointer hover:bg-slate-800/40 transition-colors h-14"
                    >
                      <td className="py-2.5 px-3 sm:px-4">
                        <div className="flex items-center min-w-0">
                          <FolderIcon 
                            className="w-5 h-5 fill-current mr-2.5 sm:mr-3 flex-shrink-0" 
                            style={{ color: folder.color || '#9aa0a6' }}
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-slate-200 truncate group-hover:text-primary-400 transition-colors text-xs sm:text-sm" title={folder.name}>
                              {folder.name}
                            </span>
                            <span className="text-[11px] text-slate-400 sm:hidden mt-0.5">
                              By {folder.sharedBy || folder.owner?.name || 'Owner'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-4 hidden md:table-cell">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-800/60 text-slate-300 text-xs border border-slate-700/50">
                          <User className="w-3 h-3 text-primary-400" />
                          <span className="truncate max-w-[130px]">{folder.sharedBy || folder.owner?.name || 'Owner'}</span>
                        </span>
                      </td>

                      <td className="py-2.5 px-4 hidden sm:table-cell text-slate-400 text-xs tabular-nums">
                        {formatDate(folder.sharedAt || folder.updatedAt || folder.createdAt)}
                      </td>

                      <td className="py-2.5 px-4 hidden sm:table-cell text-right text-slate-500 text-xs font-mono">
                        —
                      </td>

                      <td className="py-2.5 pr-4 pl-1 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {folder.canDownload !== false && (
                            <button
                              type="button"
                              onClick={() => handleDownloadFolder(folder)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Download ZIP"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                          {folder.shareId && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSharedItem(folder, false)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Remove from shared"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Files */}
                  {sortedFiles.map(file => {
                    const meta = getFileMeta(file);
                    const IconComponent = meta.Icon;
                    const canDownloadThisFile = file.canDownload !== false && currentFolder?.canDownload !== false;

                    return (
                      <tr
                        key={file._id}
                        onClick={() => setPreviewFile(file)}
                        className="group cursor-pointer hover:bg-slate-800/40 transition-colors h-14"
                      >
                        <td className="py-2.5 px-3 sm:px-4">
                          <div className="flex items-center min-w-0">
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center mr-2.5 sm:mr-3.5 flex-shrink-0 bg-slate-850 border border-slate-700/60 shadow-xs">
                              <IconComponent className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${meta.bottomIconColor}`} />
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-slate-200 truncate group-hover:text-primary-400 transition-colors text-xs sm:text-sm" title={file.name}>
                                {file.name}
                              </span>
                              <span className="text-[11px] text-slate-400 sm:hidden mt-0.5">
                                {formatBytes(file.size)} • By {file.sharedBy || file.owner?.name || 'Owner'}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-4 hidden md:table-cell">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-800/60 text-slate-300 text-xs border border-slate-700/50">
                            <User className="w-3 h-3 text-primary-400" />
                            <span className="truncate max-w-[130px]">{file.sharedBy || file.owner?.name || 'Owner'}</span>
                          </span>
                        </td>

                        <td className="py-2.5 px-4 hidden sm:table-cell text-slate-400 text-xs tabular-nums">
                          {formatDate(file.sharedAt || file.updatedAt || file.createdAt)}
                        </td>

                        <td className="py-2.5 px-4 hidden sm:table-cell text-right text-slate-400 text-xs tabular-nums font-mono">
                          {formatBytes(file.size)}
                        </td>

                        <td className="py-2.5 pr-4 pl-1 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            {canDownloadThisFile && (
                              <button
                                type="button"
                                onClick={() => handleDownloadFile(file)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Download file"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                            )}
                            {file.shareId && (
                              <button
                                type="button"
                                onClick={() => handleRemoveSharedItem(file, true)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Remove from shared"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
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
            {/* Folders Grid */}
            {sortedFolders.length > 0 && (
              <div className="mb-6 sm:mb-8">
                <h3 className="text-xs sm:text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 sm:mb-4 flex items-center justify-between">
                  <span>Shared Folders ({sortedFolders.length})</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
                  {sortedFolders.map(folder => (
                    <div
                      key={folder._id}
                      onClick={() => handleNavigate(folder._id)}
                      className="group relative bg-[#1e1f20] hover:bg-[#282a2d] rounded-2xl px-4 py-3 sm:py-3.5 flex items-center justify-between transition-all duration-200 select-none cursor-pointer shadow-xs hover:shadow-md"
                    >
                      <div className="flex items-center min-w-0 flex-1 mr-2">
                        <FolderIcon 
                          className="w-5 h-5 sm:w-5.5 sm:h-5.5 fill-current shrink-0 mr-3 transition-colors" 
                          style={{ color: folder.color || '#9aa0a6' }}
                        />
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-xs sm:text-sm font-medium text-slate-100 truncate group-hover:text-white transition-colors" title={folder.name}>
                            {folder.name}
                          </span>
                          <span className="text-[10px] text-slate-400 truncate mt-0.5">
                            By {folder.sharedBy || folder.owner?.name || 'Owner'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {folder.canDownload !== false && (
                          <button
                            type="button"
                            onClick={() => handleDownloadFolder(folder)}
                            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Download folder"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {folder.shareId && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSharedItem(folder, false)}
                            className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Remove from shared"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Files Grid */}
            {sortedFiles.length > 0 && (
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 sm:mb-4 flex items-center justify-between">
                  <span>Shared Files ({sortedFiles.length})</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4.5">
                  {sortedFiles.map(file => {
                    const meta = getFileMeta(file);
                    const BottomIcon = meta.Icon;
                    const canDownloadThisFile = file.canDownload !== false && currentFolder?.canDownload !== false;

                    return (
                      <div
                        key={file._id}
                        onClick={() => setPreviewFile(file)}
                        className="group relative bg-slate-900/70 hover:bg-slate-850 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-200 select-none cursor-pointer h-52 sm:h-60 shadow-sm hover:shadow-xl"
                      >
                        {/* Header */}
                        <div className="flex items-center gap-1.5 sm:gap-2 mb-2 sm:mb-2.5">
                          <div className="shrink-0">
                            <BottomIcon className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${meta.bottomIconColor}`} />
                          </div>
                          <span className="text-xs sm:text-sm font-semibold text-slate-200 truncate flex-1 group-hover:text-primary-400 transition-colors" title={file.name}>
                            {file.name}
                          </span>
                          {canDownloadThisFile && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDownloadFile(file);
                              }}
                              className="p-1 text-slate-500 hover:text-white transition-colors cursor-pointer"
                              title="Download"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Framed Thumbnail / Preview */}
                        <div className="flex-1 w-full rounded-xl overflow-hidden bg-slate-950/80 border border-slate-800/80 flex items-center justify-center relative cursor-pointer group-hover:border-slate-700 transition-colors">
                          <FileThumbnail file={file} />
                        </div>

                        {/* Metadata Footer */}
                        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-400 font-medium mt-2 sm:mt-2.5 px-0.5">
                          <span>{formatBytes(file.size)}</span>
                          <span className="truncate max-w-[90px]" title={file.sharedBy || file.owner?.name}>
                            {file.sharedBy || file.owner?.name || 'Owner'}
                          </span>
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
    </div>
  );
};

export default SharedFiles;
