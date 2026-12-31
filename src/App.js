import React, { useEffect, Suspense } from 'react';
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { Provider, useDispatch } from 'react-redux';
import { store } from './store';
import { initTheme } from './store/themeSlice';
import DashboardLayout from './components/layout/DashboardLayout';
import Dashboard from './pages/Dashboard';
import Folders from './pages/routes/Folders';
import Recent from './pages/routes/Recent';
import Starred from './pages/routes/Starred';
import Trash from './pages/routes/Trash';
import SharedFiles from './pages/routes/SharedFiles';
import Settings from './pages/routes/Settings';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import { ToastProvider } from './contexts/ToastContext';
import { UploadProvider } from './contexts/UploadContext';
import { API, Method } from "./config/Init.js";
import './config/Methods.css'; 

function ProtectedRoute({ children }) {
  const location = useLocation();
  const path = location.pathname || "/";
  if (Method.isPermissionBypassPath(path)) return children;
  
  const permissions = Method.getPermissions();
  if (!permissions || !permissions.length) return <Navigate to="/login" replace />;

  const canView = Method.canAccess(path, "view");
  return canView ? children : <Navigate to="/dashboard" replace />;
}

function AppLoader() {
  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 9999,
      }}
    >
      {Method.showLoader()}
    </div>
  );
}

const AppInit = () => {
  const dispatch = useDispatch();

  const isAuthPage = typeof window !== 'undefined' && (
    window.location.pathname.startsWith('/login') || 
    window.location.pathname.startsWith('/register')
  );
  const authData = typeof document !== 'undefined' ? (
    Method.getCookie("authdata") || 
    (localStorage.getItem('cloudnet_remember_me') === 'true' && localStorage.getItem('token') ? { token: localStorage.getItem('token') } : null)
  ) : null;
  // Show splash on every refresh for authenticated users, but never for unauthorized / auth pages
  const initialSplash = !isAuthPage && Boolean(authData);
  const [showSplash, setShowSplash] = React.useState(initialSplash);

  useEffect(() => {
    dispatch(initTheme());
  }, [dispatch]);
  
  useEffect(() => {
    const logoutOnClose = () => {
      // If remember me is NOT active, clear session on tab/browser close
      if (localStorage.getItem('cloudnet_remember_me') !== 'true') {
        localStorage.removeItem("userSession");
        localStorage.removeItem("token");
        localStorage.removeItem("uid");
        localStorage.removeItem("unqkey");
        document.cookie.split(";").forEach(cookie => {
          const name = cookie.split("=")[0].trim();
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
        });
      }
    };
    window.addEventListener("beforeunload", logoutOnClose);
    return () => window.removeEventListener("beforeunload", logoutOnClose);
  }, []);

  // Listen for unauthorized / 401 events to immediately dismiss splash
  useEffect(() => {
    const handleUnauthorized = () => {
      setShowSplash(false);
    };
    window.addEventListener('cloudnet:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('cloudnet:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    if (!initialSplash) return;
    let isMounted = true;
    let isUnauthorized = false;
    const minSplashTime = new Promise(resolve => setTimeout(resolve, 10000));

    const fetchLoginData = async () => {
      try {
        const res = await API.LoginData();
        if (res && (res.status === 401 || (typeof res.message === 'string' && res.message.toLowerCase().includes('unauthoriz')))) {
          isUnauthorized = true;
          if (isMounted) {
            setShowSplash(false);
          }
          return;
        }
      } catch (error) {
        console.error("Failed to fetch logindata on reload:", error);
        if (error?.response?.status === 401) {
          isUnauthorized = true;
          if (isMounted) {
            setShowSplash(false);
          }
          return;
        }
      }
      
      await minSplashTime;
      if (isMounted && !isUnauthorized) {
        setShowSplash(false);
      }
    };
    
    fetchLoginData();
    
    return () => { isMounted = false; };
  }, [initialSplash]);

  if (showSplash) {
    return (
      <div className="fixed inset-0 z-[99999] bg-[#030407] transition-colors">
        <img src="/splash_portrait.gif" alt="Cloud.net Splash Mobile" className="block md:hidden w-full h-full object-cover" />
        <img src="/splash_landscape.gif" alt="Cloud.net Splash Desktop" className="hidden md:block w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <Router>
      <Suspense fallback={<AppLoader />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<Dashboard />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="folders" element={<Folders />} />
            <Route path="folders/:folderId" element={<Folders />} />
            <Route path="recent" element={<Recent />} />
            <Route path="starred" element={<Starred />} />
            <Route path="shared_files" element={<SharedFiles />} />
            <Route path="shared_files/:folderId" element={<SharedFiles />} />
            <Route path="trash" element={<Trash />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
      </Suspense>
    </Router>
  );
};

function App() {
  return (
    <Provider store={store}>
      <ToastProvider>
        <UploadProvider>
          <AppInit />
        </UploadProvider>
      </ToastProvider>
    </Provider>
  );
}

export default App;
