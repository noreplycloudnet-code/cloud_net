import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import * as Icons from 'lucide-react';
import { Method, API } from '../../config/Init';

const Sidebar = ({ mobileOpen, setMobileOpen }) => {
  const [isPinned, setIsPinned] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [navItems, setNavItems] = useState([]);

  useEffect(() => {
    // 1. Initial render from cookie cache
    const menus = Method.getCookie('menus');
    if (menus) {
      let parsedMenus = menus;
      if (typeof menus === 'string') {
        try { parsedMenus = JSON.parse(menus); } catch(e) {}
      }
      if (Array.isArray(parsedMenus) && parsedMenus.length > 0) {
        setNavItems(parsedMenus);
      }
    }

    // 2. Fetch fresh menus from database to ensure real-time synchronization
    const loadMenus = async () => {
      try {
        const res = await API.LoginData();
        if (res && res.status === 200 && Array.isArray(res.menus)) {
          setNavItems(res.menus);
        }
      } catch (err) {
        console.error("Failed to refresh menus:", err);
      }
    };
    loadMenus();
  }, []);

  const isOpen = isPinned || isHovered;

  const renderIcon = (iconName) => {
    const IconComponent = Icons[iconName] || Icons.Circle;
    return <IconComponent size={20} strokeWidth={2.5} />;
  }

  return (
    <>
      {/* Mobile Overlay */}
      {mobileOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      
      {/* Sidebar Container */}
      <aside 
        className={`fixed lg:static inset-y-0 left-0 z-50 h-screen bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 ease-in-out shrink-0 flex flex-col
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          ${isOpen ? 'w-64' : 'w-20'}
        `}
        onMouseEnter={() => !isPinned && setIsHovered(true)}
        onMouseLeave={() => !isPinned && setIsHovered(false)}
      >
      <svg width="0" height="0" className="absolute">
        <linearGradient id="activeIconGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1558C9" />
          <stop offset="100%" stopColor="#D4FF24" />
        </linearGradient>
      </svg>

      <div className={`h-16 flex items-center border-b border-slate-200 dark:border-slate-800 transition-all duration-300 ${isOpen ? 'px-6 justify-between' : 'px-0 justify-center'}`}>
        <div className={`flex items-center gap-2 ${isOpen ? '' : 'justify-center w-full'}`}>
          <img src="/logo-icon.png" alt="Cloud.net Icon" className="h-8 w-auto flex-shrink-0" />
          {isOpen && (
            <img src="/logo-text.png" alt="Cloud.net" className="h-4 w-auto flex-shrink-0 transition-opacity duration-300" />
          )}
        </div>
        {isOpen && (
          <button
            onClick={() => setIsPinned(!isPinned)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            title={isPinned ? "Unpin sidebar" : "Pin sidebar"}
          >
            {isPinned ? <Icons.CircleDot size={18} /> : <Icons.Circle size={18} />}
          </button>
        )}
      </div>

      <nav className={`flex-1 py-6 space-y-1 overflow-y-auto ${isOpen ? 'px-4' : 'px-3'}`}>
        {navItems.map((item, index) => (
          <NavLink
            key={item._id || index}
            to={item.redirecturl || '/'}
            onClick={() => {
              if (setMobileOpen) setMobileOpen(false);
            }}
            className={({ isActive }) =>
              `flex items-center rounded-lg text-sm transition-all duration-300 overflow-hidden ${isOpen ? 'gap-3 px-4 py-3' : 'justify-center p-3'
              } ${isActive
                ? 'bg-primary-500/10 dark:bg-primary-500/15 border-l-2 border-[#D4FF24] font-bold text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200 font-medium'
              }`
            }
            title={!isOpen ? item.name : undefined}
          >
            {({ isActive }) => (
              <>
                <div className={`flex-shrink-0 ${isActive ? '[&>svg]:stroke-[url(#activeIconGradient)]' : ''}`}>
                  {renderIcon(item.icon)}
                </div>
                {isOpen && (
                  <span className={`whitespace-nowrap ${isActive ? 'bg-clip-text text-transparent bg-gradient-to-r from-primary-400 to-[#D4FF24] font-semibold' : ''}`}>
                    {item.name}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Profile Section at Bottom */}
      <div className={`p-4 border-t border-slate-200 dark:border-slate-800 transition-all duration-300 ${isOpen ? 'flex items-center gap-3' : 'flex justify-center'}`}>
        <div className="h-10 w-10 rounded-full bg-primary-500/20 border border-primary-500/30 flex items-center justify-center text-primary-400 font-bold flex-shrink-0">
          U
        </div>
        {isOpen && (
          <div className="overflow-hidden">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">My Account</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF24] shadow-xs"></span>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">Free Plan</p>
            </div>
          </div>
        )}
      </div>
    </aside>
    </>
  );
};

export default Sidebar;
