import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, ChevronDown, FolderPlus, Download, Edit2, Share, Move, Info, Trash2 } from 'lucide-react';

const Breadcrumbs = ({ breadcrumbs, onNavigate, onRename, onDelete, onCreateFolder }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);
  const dropdownRef = useRef(null);

  const calculateCoords = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 256;
      let left = rect.left;
      if (left + menuWidth > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - menuWidth - 8);
      }
      setCoords({ top: rect.bottom + 6, left });
    }
  };

  const toggleDropdown = () => {
    if (!dropdownOpen) calculateCoords();
    setDropdownOpen(prev => !prev);
  };

  useEffect(() => {
    if (!dropdownOpen) return;

    const handleClickOutside = (event) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(event.target) &&
        buttonRef.current && !buttonRef.current.contains(event.target)
      ) {
        setDropdownOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setDropdownOpen(false);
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
  }, [dropdownOpen]);

  return (
    <div className="flex items-center text-sm sm:text-base md:text-lg font-medium text-slate-700 dark:text-slate-300 overflow-x-auto no-scrollbar py-0.5 flex-nowrap shrink min-w-0">
      <button 
        onClick={() => onNavigate(null)}
        className="hover:bg-slate-100 dark:hover:bg-slate-800 px-2 py-1 rounded-md transition-colors shrink-0 whitespace-nowrap"
      >
        My Drive
      </button>

      {breadcrumbs.map((crumb, index) => {
        const isLast = index === breadcrumbs.length - 1;

        return (
          <React.Fragment key={crumb._id}>
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 mx-0.5 sm:mx-1 shrink-0" />
            
            {isLast ? (
              <div className="relative shrink min-w-0">
                <button 
                  ref={buttonRef}
                  onClick={toggleDropdown}
                  className="flex items-center hover:bg-slate-100 dark:hover:bg-slate-800 px-2 py-1 rounded-md transition-colors text-slate-900 dark:text-white font-bold shrink min-w-0"
                >
                  <span className="truncate max-w-[140px] sm:max-w-none">{crumb.name}</span>
                  <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 ml-1 shrink-0" />
                </button>

                {dropdownOpen && typeof document !== 'undefined' && createPortal(
                  <div 
                    ref={dropdownRef}
                    style={{
                      position: 'fixed',
                      top: `${coords.top}px`,
                      left: `${coords.left}px`,
                    }}
                    className="w-64 max-w-[calc(100vw-16px)] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 z-[99999] py-2 animate-in fade-in zoom-in-95 duration-100"
                  >
                    <button onClick={() => { setDropdownOpen(false); onCreateFolder(); }} className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                      <FolderPlus className="w-4 h-4 mr-3" /> New folder
                    </button>
                    <div className="border-t border-slate-200 dark:border-slate-800 my-1"></div>
                    <button className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                      <Download className="w-4 h-4 mr-3" /> Download
                    </button>
                    <button onClick={() => { setDropdownOpen(false); onRename(crumb); }} className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                      <Edit2 className="w-4 h-4 mr-3" /> Rename
                    </button>
                    <div className="border-t border-slate-200 dark:border-slate-800 my-1"></div>
                    <button className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                      <Share className="w-4 h-4 mr-3" /> Share
                    </button>
                    <button className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                      <Move className="w-4 h-4 mr-3" /> Organize
                    </button>
                    <button className="w-full flex items-center px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                      <Info className="w-4 h-4 mr-3" /> Folder information
                    </button>
                    <div className="border-t border-slate-200 dark:border-slate-800 my-1"></div>
                    <button onClick={() => { setDropdownOpen(false); onDelete(crumb); }} className="w-full flex items-center px-4 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors">
                      <Trash2 className="w-4 h-4 mr-3" /> Move to bin
                    </button>
                  </div>,
                  document.body
                )}
              </div>
            ) : (
              <button 
                onClick={() => onNavigate(crumb._id)}
                className="hover:bg-slate-100 dark:hover:bg-slate-800 px-2 py-1 rounded-md transition-colors shrink-0 whitespace-nowrap"
              >
                {crumb.name}
              </button>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default Breadcrumbs;
