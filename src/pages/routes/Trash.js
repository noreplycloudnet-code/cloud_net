import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { API } from '../../config/Init';
import { Folder as FolderIcon, Trash2, RefreshCcw, MoreVertical, Image, FileText, Film, Music } from 'lucide-react';
import CloudLoader from '../../components/Common/CloudLoader';
import MessageBox from '../../components/Common/MessageBox';

const TrashContextMenu = ({ item, onRecover, onPermanentDelete }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuCoords, setMenuCoords] = useState({ top: 0, right: 0 });
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const calculateCoords = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 224;
      const menuHeight = 130;

      let top = rect.bottom + 6;
      if (top + menuHeight > window.innerHeight && rect.top > menuHeight) {
        top = Math.max(8, rect.top - menuHeight - 6);
      }

      let right = window.innerWidth - rect.right;
      if (right < 8) right = 8;
      if (right + menuWidth > window.innerWidth) {
        right = Math.max(8, window.innerWidth - menuWidth - 8);
      }

      setMenuCoords({ top, right });
    }
  };

  const toggleMenu = (e) => {
    e.stopPropagation();
    if (!isOpen) {
      calculateCoords();
    }
    setIsOpen(prev => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (
        menuRef.current && 
        !menuRef.current.contains(event.target) &&
        buttonRef.current && 
        !buttonRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  const handleAction = (e, action) => {
    e.stopPropagation();
    setIsOpen(false);
    action(item);
  };

  return (
    <div className="relative inline-flex">
      <button 
        ref={buttonRef}
        onClick={toggleMenu}
        className={`p-1.5 rounded-full transition-opacity ${isOpen ? 'bg-slate-200 dark:bg-slate-600 opacity-100 text-slate-700 dark:text-slate-200' : 'hover:bg-slate-200 dark:hover:bg-slate-600 opacity-0 group-hover:opacity-100 text-slate-400'}`}
        title="More actions"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {isOpen && typeof document !== 'undefined' && createPortal(
        <div 
          ref={menuRef}
          style={{ 
            position: 'fixed', 
            top: `${menuCoords.top}px`, 
            right: `${menuCoords.right}px` 
          }}
          onClick={(e) => e.stopPropagation()}
          className="w-56 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 z-[99999] py-1.5 animate-in fade-in zoom-in-95 duration-100"
        >
          <button onClick={(e) => handleAction(e, onRecover)} className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
            <RefreshCcw className="w-4 h-4 mr-3 text-emerald-500" /> Recover
          </button>
          
          <div className="border-t border-slate-200 dark:border-slate-700 my-1"></div>
          
          <button onClick={(e) => handleAction(e, onPermanentDelete)} className="w-full flex items-center px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors">
            <Trash2 className="w-4 h-4 mr-3" /> Delete permanently
          </button>
        </div>,
        document.body
      )}
    </div>
  );
};

const getFileIcon = (mimetype) => {
  if (!mimetype) return <FileText className="w-6 h-6 text-slate-400 dark:text-slate-500 mr-3 flex-shrink-0" />;
  if (mimetype.startsWith('image/')) return <Image className="w-6 h-6 text-blue-500 mr-3 flex-shrink-0" />;
  if (mimetype.startsWith('video/')) return <Film className="w-6 h-6 text-purple-500 mr-3 flex-shrink-0" />;
  if (mimetype.startsWith('audio/')) return <Music className="w-6 h-6 text-pink-500 mr-3 flex-shrink-0" />;
  return <FileText className="w-6 h-6 text-slate-400 dark:text-slate-500 mr-3 flex-shrink-0" />;
};

const Trash = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [emptying, setEmptying] = useState(false);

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

  const fetchTrash = async () => {
    setLoading(true);
    try {
      const res = await API.getTrash();
      if (res.status === 200) {
        setItems(res.data);
      }
    } catch (error) {
      console.error("Failed to fetch trash", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrash();
  }, []);

  const handleRecover = async (item) => {
    try {
      const res = item.type === 'file' 
        ? await API.recoverTrashFile(item._id)
        : await API.recoverTrashFolder(item._id);
        
      if (res.status === 200) {
        fetchTrash();
      } else {
        showAlert("Error", res.message);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handlePermanentDelete = (item) => {
    showConfirm(
      "Permanent Delete",
      `Are you sure you want to permanently delete "${item.name}"? This cannot be undone.`,
      async () => {
        try {
          const res = item.type === 'file'
            ? await API.permanentDeleteTrashFile(item._id)
            : await API.permanentDeleteTrashFolder(item._id);
            
          if (res.status === 200) {
            fetchTrash();
          } else {
            showAlert("Error", res.message);
          }
        } catch (error) {
          console.error(error);
        }
      }
    );
  };

  const handleEmptyBin = () => {
    if (items.length === 0 || emptying) return;
    showConfirm(
      "Empty Bin?",
      `Are you sure you want to permanently delete all ${items.length} item${items.length === 1 ? '' : 's'} in the Bin? This cannot be undone.`,
      async () => {
        setEmptying(true);
        try {
          const res = await API.emptyBin();
          if (res.status === 200) {
            fetchTrash();
          } else {
            showAlert("Error", res.message || "Failed to empty bin.");
          }
        } catch (error) {
          console.error(error);
          showAlert("Error", "Failed to empty bin.");
        } finally {
          setEmptying(false);
        }
      }
    );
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

      <div className="mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Bin</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Deleted items will be permanently removed after 30 days.</p>
        </div>

        {!loading && items.length > 0 && (
          <button
            type="button"
            onClick={handleEmptyBin}
            disabled={emptying}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-sm font-semibold transition-colors disabled:opacity-50 shrink-0"
          >
            {emptying ? <CloudLoader size="xs" /> : <Trash2 className="w-4 h-4" />}
            <span>{emptying ? 'Emptying...' : 'Empty Bin'}</span>
          </button>
        )}
      </div>
      
      <div className="flex-1">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <CloudLoader size="md" text="Loading bin..." />
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-12 flex flex-col items-center justify-center transition-colors shadow-sm h-full">
            <div className="text-slate-300 dark:text-slate-600 mb-4">
              <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </div>
            <h3 className="text-lg font-medium text-slate-700 dark:text-slate-300">Bin is Empty</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 text-center max-w-sm">Items you delete will show up here.</p>
          </div>
        ) : (
          <div>
            <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Deleted Items</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {items.map(item => (
                <div 
                  key={item._id}
                  className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-xl p-3 flex flex-col cursor-default transition-all shadow-sm hover:shadow-md"
                >
                  <div className="flex items-center w-full">
                    {item.type === 'folder' 
                      ? <FolderIcon className="w-6 h-6 text-slate-400 dark:text-slate-500 mr-3 flex-shrink-0" fill="currentColor" />
                      : getFileIcon(item.mimetype)
                    }
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate flex-1">{item.name}</span>
                    <TrashContextMenu 
                      item={item}
                      onRecover={handleRecover}
                      onPermanentDelete={handlePermanentDelete}
                    />
                  </div>
                  <div className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-500 flex justify-end">
                    {item.remainingDays} days remaining
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Trash;
