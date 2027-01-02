import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  User,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  Folder as FolderIcon,
  Users,
  Trash2,
  Settings as SettingsIcon
} from 'lucide-react';
import CloudLoader from '../Common/CloudLoader';
import { useDispatch, useSelector } from 'react-redux';
import { toggleTheme } from '../../store/themeSlice';
import { logout } from '../../store/authSlice';
import { useNavigate } from 'react-router-dom';
import { API, Method } from '../../config/Init';
import { useVault } from '../../contexts/VaultContext';
import { FilePreviewModal, getFileMeta, formatBytes } from '../Drive/FilePreview';

const EMPTY_RESULTS = {
  files: [],
  folders: [],
  sharedFiles: [],
  sharedFolders: [],
  deletedFiles: [],
  deletedFolders: []
};

const Header = ({ toggleSidebar }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isDark = useSelector(state => state.theme.mode === 'dark');
  const { openVault, isVaultOpen, lockVault } = useVault() || {};
  const myProfilePressRef = useRef({ timer: null, triggered: false });

  useEffect(() => {
    const pressRef = myProfilePressRef.current;
    return () => {
      if (pressRef.timer) clearTimeout(pressRef.timer);
    };
  }, []);

  const startMyProfilePress = () => {
    myProfilePressRef.current.triggered = false;
    if (myProfilePressRef.current.timer) clearTimeout(myProfilePressRef.current.timer);
    myProfilePressRef.current.timer = setTimeout(() => {
      myProfilePressRef.current.triggered = true;
      setProfileOpen(false);
      if (openVault) openVault();
    }, 800);
  };

  const endMyProfilePress = () => {
    if (myProfilePressRef.current.timer) {
      clearTimeout(myProfilePressRef.current.timer);
      myProfilePressRef.current.timer = null;
    }
  };

  const [logoutVisible, setLogoutVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [userName, setUserName] = useState(() => Method.getCurrentUserName());

  // Global search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState(EMPTY_RESULTS);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [previewFile, setPreviewFile] = useState(null);
  const searchContainerRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchReqIdRef = useRef(0);
  const resultRefs = useRef([]);

  useEffect(() => {
    const syncName = () => setUserName(Method.getCurrentUserName());
    syncName();
    if (!Method.getCurrentUserName()) {
      API.getMe()
        .then((res) => {
          if (res?.status === 200 && res?.data?.name) {
            setUserName(res.data.name);
          }
        })
        .catch(() => {});
    }
    window.addEventListener('focus', syncName);
    window.addEventListener('cloudnet:profile-updated', syncName);
    return () => {
      window.removeEventListener('focus', syncName);
      window.removeEventListener('cloudnet:profile-updated', syncName);
    };
  }, []);

  // Debounced global search across files, folders, shared, and bin
  useEffect(() => {
    const trimmed = searchQuery.trim();
    setActiveIndex(-1);
    if (!trimmed) {
      setSearchResults(EMPTY_RESULTS);
      setSearching(false);
      return;
    }

    const reqId = ++searchReqIdRef.current;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await API.searchAll(trimmed);
        if (reqId !== searchReqIdRef.current) return;
        if (res?.status === 200 && res?.data) {
          setSearchResults({ ...EMPTY_RESULTS, ...res.data });
        } else {
          setSearchResults(EMPTY_RESULTS);
        }
      } catch {
        if (reqId === searchReqIdRef.current) {
          setSearchResults(EMPTY_RESULTS);
        }
      } finally {
        if (reqId === searchReqIdRef.current) {
          setSearching(false);
        }
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Close search dropdown on outside click or Escape; Ctrl/Cmd+F or Ctrl/Cmd+K focuses search
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      const isFindShortcut = (e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F' || e.key === 'k' || e.key === 'K');
      if (isFindShortcut) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        setSearchOpen(true);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
        setActiveIndex(-1);
        searchInputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [searchOpen]);

  const userInitials = Method.getInitials(userName);

  const handleLogoutClick = () => {
    setLogoutVisible(true);
    setIsClosing(false);
  };

  const handleCancelLogout = () => {
    setIsClosing(true);
    setTimeout(() => {
      setLogoutVisible(false);
    }, 300);
  };

  const handleConfirmLogout = async () => {
    await API.Logout();
    dispatch(logout());
    navigate('/login');
  };

  const handleOpenResult = (item, kind) => {
    // Clear search filter and close dropdown immediately on selection
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults(EMPTY_RESULTS);
    setActiveIndex(-1);
    searchInputRef.current?.blur();
    if (isVaultOpen && lockVault) lockVault();

    if (kind === 'folder') {
      try { sessionStorage.setItem('cloudnet_current_folder_id', item._id); } catch {}
      navigate(`/folders/${item._id}`);
    } else if (kind === 'file') {
      const parentId = item.parentFolderId || null;
      try {
        if (parentId) {
          sessionStorage.setItem('cloudnet_current_folder_id', parentId);
        } else {
          sessionStorage.removeItem('cloudnet_current_folder_id');
        }
      } catch {}
      navigate(parentId ? `/folders/${parentId}` : '/folders', {
        state: { previewFileId: item._id, previewNonce: Date.now() }
      });
    } else if (kind === 'sharedFolder') {
      navigate(`/shared_files/${item._id}`);
    } else if (kind === 'sharedFile') {
      const parentId = item.parentFolderId || null;
      navigate(parentId ? `/shared_files/${parentId}` : '/shared_files', {
        state: { previewFileId: item._id, previewNonce: Date.now() }
      });
    } else if (kind === 'deletedFile' || kind === 'deletedFolder') {
      navigate('/trash');
    }
  };

  const handleDownloadPreview = async (file) => {
    if (file?.canDownload === false) return;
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
      }
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  const flatResults = [
    ...searchResults.folders.map(item => ({ item, kind: 'folder' })),
    ...searchResults.files.map(item => ({ item, kind: 'file' })),
    ...searchResults.sharedFolders.map(item => ({ item, kind: 'sharedFolder' })),
    ...searchResults.sharedFiles.map(item => ({ item, kind: 'sharedFile' })),
    ...searchResults.deletedFolders.map(item => ({ item, kind: 'deletedFolder' })),
    ...searchResults.deletedFiles.map(item => ({ item, kind: 'deletedFile' }))
  ];
  const totalResults = flatResults.length;

  // Scroll highlighted result into view while navigating with arrow keys
  useEffect(() => {
    if (activeIndex >= 0 && resultRefs.current[activeIndex]) {
      resultRefs.current[activeIndex].scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const handleSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (flatResults.length === 0) return;
      e.preventDefault();
      if (!searchOpen) setSearchOpen(true);
      setActiveIndex((prev) => (prev + 1) % flatResults.length);
    } else if (e.key === 'ArrowUp') {
      if (flatResults.length === 0) return;
      e.preventDefault();
      if (!searchOpen) setSearchOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? flatResults.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      if (flatResults.length === 0 || !searchOpen) return;
      e.preventDefault();
      const targetIdx = activeIndex >= 0 ? activeIndex : 0;
      const entry = flatResults[targetIdx];
      if (entry) {
        handleOpenResult(entry.item, entry.kind);
      }
    } else if (e.key === 'Escape') {
      setSearchOpen(false);
      setActiveIndex(-1);
      searchInputRef.current?.blur();
    }
  };

  const renderFileRow = (file, kind, badgeLabel, badgeClass, flatIdx) => {
    const meta = getFileMeta(file);
    const Icon = meta.Icon;
    const isActive = flatIdx === activeIndex;
    return (
      <button
        key={`${kind}-${file._id}`}
        ref={(el) => { resultRefs.current[flatIdx] = el; }}
        type="button"
        onMouseEnter={() => setActiveIndex(flatIdx)}
        onClick={() => handleOpenResult(file, kind)}
        className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors rounded-lg ${
          isActive
            ? 'bg-slate-100 dark:bg-slate-800 ring-1 ring-primary-500/40'
            : 'hover:bg-slate-100 dark:hover:bg-slate-800/80'
        }`}
      >
        <Icon className={`w-4 h-4 shrink-0 ${meta.bottomIconColor}`} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{file.name}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {file.path ? `${file.path} · ` : ''}{formatBytes(file.size)}
          </div>
        </div>
        {badgeLabel && (
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${badgeClass}`}>
            {badgeLabel}
          </span>
        )}
      </button>
    );
  };

  const renderFolderRow = (folder, kind, badgeLabel, badgeClass, flatIdx) => {
    const isActive = flatIdx === activeIndex;
    return (
      <button
        key={`${kind}-${folder._id}`}
        ref={(el) => { resultRefs.current[flatIdx] = el; }}
        type="button"
        onMouseEnter={() => setActiveIndex(flatIdx)}
        onClick={() => handleOpenResult(folder, kind)}
        className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors rounded-lg ${
          isActive
            ? 'bg-slate-100 dark:bg-slate-800 ring-1 ring-primary-500/40'
            : 'hover:bg-slate-100 dark:hover:bg-slate-800/80'
        }`}
      >
        <FolderIcon
          className="w-4 h-4 fill-current shrink-0"
          style={{ color: folder.color || '#9aa0a6' }}
        />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{folder.name}</div>
          {folder.path && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{folder.path}</div>
          )}
        </div>
        {badgeLabel && (
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${badgeClass}`}>
            {badgeLabel}
          </span>
        )}
      </button>
    );
  };

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 sm:px-6 shadow-sm transition-colors shrink-0 relative z-30">
      <div className="flex items-center flex-1 max-w-xl gap-2 sm:gap-4">
        <button
          onClick={toggleSidebar}
          className="lg:hidden p-2 -ml-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <Menu size={24} />
        </button>

        <div ref={searchContainerRef} className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onKeyDown={handleSearchKeyDown}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search files, folders, shared, bin..."
            className="w-full pl-9 sm:pl-10 pr-8 py-2 text-sm sm:text-base bg-slate-100 dark:bg-slate-850 dark:text-white dark:placeholder-slate-500 border border-transparent focus:bg-white dark:focus:bg-slate-800 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 rounded-lg transition-all duration-200 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchResults(EMPTY_RESULTS);
                searchInputRef.current?.focus();
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}

          {searchOpen && searchQuery.trim() !== '' && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden z-[90] max-h-[70vh] overflow-y-auto p-2">
              {searching ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500 dark:text-slate-400">
                  <CloudLoader size="sm" />
                  <span>Searching...</span>
                </div>
              ) : totalResults === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No matching files or folders for "<span className="font-medium text-slate-700 dark:text-slate-200">{searchQuery.trim()}</span>"
                </div>
              ) : (
                <div className="space-y-2">
                  {(searchResults.folders.length > 0 || searchResults.files.length > 0) && (
                    <div>
                      <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        My Drive
                      </div>
                      {searchResults.folders.map((f, i) => renderFolderRow(f, 'folder', 'Folder', 'bg-amber-500/15 text-amber-400', i))}
                      {searchResults.files.map((f, i) => renderFileRow(f, 'file', null, '', searchResults.folders.length + i))}
                    </div>
                  )}

                  {(searchResults.sharedFolders.length > 0 || searchResults.sharedFiles.length > 0) && (
                    <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                      <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Users className="w-3 h-3 text-primary-400" /> Shared with me
                      </div>
                      {searchResults.sharedFolders.map((f, i) => renderFolderRow(
                        f,
                        'sharedFolder',
                        'Shared',
                        'bg-primary-500/15 text-primary-400',
                        searchResults.folders.length + searchResults.files.length + i
                      ))}
                      {searchResults.sharedFiles.map((f, i) => renderFileRow(
                        f,
                        'sharedFile',
                        'Shared',
                        'bg-primary-500/15 text-primary-400',
                        searchResults.folders.length + searchResults.files.length + searchResults.sharedFolders.length + i
                      ))}
                    </div>
                  )}

                  {(searchResults.deletedFolders.length > 0 || searchResults.deletedFiles.length > 0) && (
                    <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                      <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Trash2 className="w-3 h-3 text-rose-400" /> Bin (Deleted)
                      </div>
                      {searchResults.deletedFolders.map((f, i) => renderFolderRow(
                        f,
                        'deletedFolder',
                        'Deleted',
                        'bg-rose-500/15 text-rose-400',
                        searchResults.folders.length + searchResults.files.length + searchResults.sharedFolders.length + searchResults.sharedFiles.length + i
                      ))}
                      {searchResults.deletedFiles.map((f, i) => renderFileRow(
                        f,
                        'deletedFile',
                        'Deleted',
                        'bg-rose-500/15 text-rose-400',
                        searchResults.folders.length + searchResults.files.length + searchResults.sharedFolders.length + searchResults.sharedFiles.length + searchResults.deletedFolders.length + i
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-4 ml-2 sm:ml-6 shrink-0 relative">
        <div
          className="h-8 w-8 bg-primary-500 text-white rounded-full flex items-center justify-center cursor-pointer shadow-sm relative z-50 ring-2 ring-primary-500/20 hover:ring-[#D4FF24]/60 transition-all select-none"
          onClick={() => setProfileOpen(!profileOpen)}
          title={userName || undefined}
        >
          {userInitials ? (
            <span className="text-xs font-bold tracking-wide leading-none">{userInitials}</span>
          ) : (
            <User size={16} />
          )}
        </div>

        {profileOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setProfileOpen(false)}
            />
            <div className="absolute right-0 top-10 mt-2 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-2 z-50 overflow-hidden">
              <button
                onTouchStart={startMyProfilePress}
                onTouchEnd={endMyProfilePress}
                onTouchCancel={endMyProfilePress}
                onMouseDown={startMyProfilePress}
                onMouseUp={endMyProfilePress}
                onMouseLeave={endMyProfilePress}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => {
                  if (myProfilePressRef.current.triggered) {
                    myProfilePressRef.current.triggered = false;
                    return;
                  }
                  setProfileOpen(false);
                  navigate('/profile');
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <User size={18} className="text-slate-400" />
                <span>My Profile</span>
              </button>

              <button
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/settings');
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <SettingsIcon size={18} className="text-slate-400" />
                <span>Settings</span>
              </button>

              <button
                onClick={() => {
                  dispatch(toggleTheme());
                  setProfileOpen(false);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                {isDark ? <Sun size={18} className="text-slate-400" /> : <Moon size={18} className="text-slate-400" />}
                <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
              </button>

              <button
                onClick={() => setProfileOpen(false)}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <Bell size={18} className="text-slate-400" />
                <span>Notifications</span>
              </button>

              <div className="h-px bg-slate-200 dark:bg-slate-700 my-1"></div>

              <button
                onClick={() => {
                  setProfileOpen(false);
                  handleLogoutClick();
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-slate-700 transition-colors"
              >
                <LogOut size={18} />
                <span>Log Out</span>
              </button>
            </div>
          </>
        )}
      </div>

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          onClose={() => setPreviewFile(null)}
          onDownload={previewFile.canDownload !== false ? handleDownloadPreview : null}
        />
      )}

      {logoutVisible && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm transition-opacity">
          <div className={`bg-white dark:bg-slate-800 rounded-2xl p-6 w-[90%] max-w-sm shadow-xl transform transition-all duration-300 ${isClosing ? 'scale-95 opacity-0' : 'scale-100 opacity-100'}`}>
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4">
                <LogOut className="text-red-500" size={24} />
              </div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Confirm Logout</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                Are you sure you want to log out of your account?
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={handleCancelLogout}
                  className="flex-1 py-2 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmLogout}
                  className="flex-1 py-2 px-4 rounded-lg bg-red-500 text-white hover:bg-red-600 font-medium transition-colors"
                >
                  Yes, Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
