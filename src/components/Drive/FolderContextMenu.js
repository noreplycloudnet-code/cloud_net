import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Edit2,
  Share,
  Move,
  Info,
  Trash2,
  MoreVertical,
  Star,
  Eye,
  EyeOff,
  Pin,
  PinOff,
  Palette,
  ChevronRight,
  Check
} from 'lucide-react';
import ItemInfoModal from './ItemInfoModal';

export const FOLDER_COLORS = [
  { name: 'Default Amber', value: null, hex: '#f59e0b' },
  { name: 'Cherry Red', value: '#ef4444', hex: '#ef4444' },
  { name: 'Sunset Orange', value: '#f97316', hex: '#f97316' },
  { name: 'Sunflower Yellow', value: '#eab308', hex: '#eab308' },
  { name: 'Accent Lime', value: '#D4FF24', hex: '#D4FF24' },
  { name: 'Emerald Green', value: '#10b981', hex: '#10b981' },
  { name: 'Teal', value: '#14b8a6', hex: '#14b8a6' },
  { name: 'Cyan', value: '#06b6d4', hex: '#06b6d4' },
  { name: 'Sky Blue', value: '#0ea5e9', hex: '#0ea5e9' },
  { name: 'Primary Blue', value: '#1558C9', hex: '#1558C9' },
  { name: 'Indigo', value: '#6366f1', hex: '#6366f1' },
  { name: 'Violet', value: '#8b5cf6', hex: '#8b5cf6' },
  { name: 'Purple', value: '#a855f7', hex: '#a855f7' },
  { name: 'Pink', value: '#ec4899', hex: '#ec4899' },
  { name: 'Rose', value: '#f43f5e', hex: '#f43f5e' },
  { name: 'Charcoal', value: '#64748b', hex: '#64748b' },
];

const FolderContextMenu = ({
  folder,
  onPreview,
  onRename,
  onDelete,
  onMove,
  onDownload,
  onStar,
  onColorChange,
  onPin,
  onShare,
  onHide
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showColorPalette, setShowColorPalette] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [menuCoords, setMenuCoords] = useState({ top: 0, right: 0 });
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const calculateCoords = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 230;
      const menuHeight = 360;

      let top = rect.bottom + 6;
      // Flip upwards if extending past the bottom of the viewport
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
      setShowColorPalette(false);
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
        setShowColorPalette(false);
      }
    };

    const handleScrollOrResize = () => {
      setIsOpen(false);
      setShowColorPalette(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  const handleAction = (e, action) => {
    e.stopPropagation();
    setIsOpen(false);
    setShowColorPalette(false);
    if (action) action(folder);
  };

  return (
    <div className="relative inline-flex">
      <button 
        ref={buttonRef}
        onClick={toggleMenu}
        className={`p-1.5 rounded-lg transition-all cursor-pointer ${
          isOpen 
            ? 'bg-slate-700 text-white' 
            : 'hover:bg-slate-700/60 text-slate-400 hover:text-slate-200'
        }`}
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
          className="w-56 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 z-[99999] py-1.5 select-none animate-in fade-in zoom-in-95 duration-100"
        >
          {onPreview && (
            <button 
              onClick={(e) => handleAction(e, onPreview)} 
              className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors font-medium text-primary-600 dark:text-primary-400"
            >
              <Eye className="w-4 h-4 mr-3 text-primary-500" /> Preview
            </button>
          )}

          {onDownload && (
            <button 
              onClick={(e) => handleAction(e, onDownload)} 
              className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-4 h-4 mr-3 text-slate-400" /> Download
            </button>
          )}
          
          {onRename && (
            <button 
              onClick={(e) => handleAction(e, onRename)} 
              className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Edit2 className="w-4 h-4 mr-3 text-slate-400" /> Rename
            </button>
          )}

          {onPin && (
            <button 
              onClick={(e) => handleAction(e, () => onPin(folder, !folder.isPinned))} 
              className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {folder.isPinned ? (
                <>
                  <PinOff className="w-4 h-4 mr-3 text-primary-400" />
                  <span>Unpin from top</span>
                </>
              ) : (
                <>
                  <Pin className="w-4 h-4 mr-3 text-slate-400" />
                  <span>Pin to top</span>
                </>
              )}
            </button>
          )}

          {onStar && (
            <button 
              onClick={(e) => handleAction(e, onStar)} 
              className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Star className={`w-4 h-4 mr-3 ${folder.isStarred ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} /> 
              {folder.isStarred ? 'Remove from Favourites' : 'Add to Favourites'}
            </button>
          )}

          {/* Change Folder Color Option */}
          {onColorChange && (
            <div>
              <button 
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowColorPalette(prev => !prev);
                }} 
                className="w-full flex items-center justify-between px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <div className="flex items-center">
                  <Palette className="w-4 h-4 mr-3 text-slate-400" />
                  <span>Change color</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/20 shadow-xs"
                    style={{ backgroundColor: folder.color || '#f59e0b' }}
                  />
                  <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showColorPalette ? 'rotate-90' : ''}`} />
                </div>
              </button>

              {showColorPalette && (
                <div className="px-3 py-2.5 bg-slate-950/70 dark:bg-slate-950/90 rounded-lg mx-2 my-1 border border-slate-700/60 animate-in fade-in zoom-in-95 duration-100">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-2">Folder color</div>
                  <div className="grid grid-cols-8 gap-1.5">
                    {FOLDER_COLORS.map(c => {
                      const isCurrent = (folder.color || null) === c.value;
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(false);
                            setShowColorPalette(false);
                            onColorChange(folder, c.value);
                          }}
                          className={`w-5 h-5 rounded-full relative flex items-center justify-center transition-all hover:ring-2 hover:ring-white/80 focus:outline-none cursor-pointer ${
                            isCurrent ? 'ring-2 ring-white shadow-sm' : ''
                          }`}
                          style={{ backgroundColor: c.hex }}
                          title={c.name}
                        >
                          {isCurrent && <Check className="w-3 h-3 text-black stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="border-t border-slate-200 dark:border-slate-800 my-1"></div>

          {onShare ? (
            <button 
              onClick={(e) => handleAction(e, onShare)} 
              className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Share className="w-4 h-4 mr-3 text-primary-400" /> Share
            </button>
          ) : (
            <button 
              disabled
              className="w-full flex items-center px-4 py-2 text-sm text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60" 
              title="Coming soon"
            >
              <Share className="w-4 h-4 mr-3" /> Share
            </button>
          )}
          
          {onMove && (
            <button 
              onClick={(e) => handleAction(e, onMove)} 
              className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Move className="w-4 h-4 mr-3 text-slate-400" /> Organize
            </button>
          )}

          {onHide && (
            <button 
              onClick={(e) => handleAction(e, onHide)} 
              className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <EyeOff className="w-4 h-4 mr-3 text-slate-400" /> Move to hidden
            </button>
          )}
          
          <button 
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              setShowColorPalette(false);
              setShowInfo(true);
            }}
            className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Info className="w-4 h-4 mr-3 text-slate-400" /> Information
          </button>
          
          {onDelete && (
            <>
              <div className="border-t border-slate-200 dark:border-slate-800 my-1"></div>
              
              <button 
                onClick={(e) => handleAction(e, onDelete)} 
                className="w-full flex items-center px-4 py-2 text-sm text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
              >
                <Trash2 className="w-4 h-4 mr-3" /> Move to bin
              </button>
            </>
          )}
        </div>,
        document.body
      )}

      <ItemInfoModal
        isOpen={showInfo}
        item={folder}
        onClose={() => setShowInfo(false)}
      />
    </div>
  );
};

export default FolderContextMenu;
