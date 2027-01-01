import React from 'react';
import { Search, Bell, User, Moon, Sun, LogOut, Menu } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { toggleTheme } from '../../store/themeSlice';
import { logout } from '../../store/authSlice';
import { useNavigate } from 'react-router-dom';
import { API, Method } from '../../config/Init';
import { useVault } from '../../contexts/VaultContext';

const Header = ({ toggleSidebar }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isDark = useSelector(state => state.theme.mode === 'dark');
  const { openVault } = useVault() || {};
  const longPressTimerRef = React.useRef(null);
  const longPressTriggeredRef = React.useRef(false);

  const startProfilePress = () => {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      setProfileOpen(false);
      if (openVault) openVault();
    }, 800);
  };

  const endProfilePress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };
  
  const [logoutVisible, setLogoutVisible] = React.useState(false);
  const [isClosing, setIsClosing] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [userName, setUserName] = React.useState(() => Method.getCurrentUserName());

  React.useEffect(() => {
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
    return () => window.removeEventListener('focus', syncName);
  }, []);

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

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 sm:px-6 shadow-sm transition-colors shrink-0">
      <div className="flex items-center flex-1 max-w-xl gap-2 sm:gap-4">
        <button 
          onClick={toggleSidebar}
          className="lg:hidden p-2 -ml-2 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <Menu size={24} />
        </button>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Search..."
            className="w-full pl-9 sm:pl-10 pr-3 py-2 text-sm sm:text-base bg-slate-100 dark:bg-slate-850 dark:text-white dark:placeholder-slate-500 border-transparent focus:bg-white dark:focus:bg-slate-800 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 rounded-lg transition-all duration-200 outline-none"
          />
        </div>
      </div>
      <div className="flex items-center gap-1 sm:gap-4 ml-2 sm:ml-6 shrink-0 relative">
        <div 
          className="h-8 w-8 bg-primary-500 text-white rounded-full flex items-center justify-center cursor-pointer shadow-sm relative z-50 ring-2 ring-primary-500/20 hover:ring-[#D4FF24]/60 transition-all select-none"
          onTouchStart={startProfilePress}
          onTouchEnd={endProfilePress}
          onTouchCancel={endProfilePress}
          onMouseDown={startProfilePress}
          onMouseUp={endProfilePress}
          onMouseLeave={endProfilePress}
          onContextMenu={(e) => {
            if (longPressTriggeredRef.current) e.preventDefault();
          }}
          onClick={() => {
            if (longPressTriggeredRef.current) {
              longPressTriggeredRef.current = false;
              return;
            }
            setProfileOpen(!profileOpen);
          }}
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
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/settings'); // Assuming settings acts as profile for now, or just an empty action
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <User size={18} className="text-slate-400" />
                <span>My Profile</span>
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
