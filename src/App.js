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
import Profile from './pages/routes/Profile';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import { ToastProvider } from './contexts/ToastContext';
import { UploadProvider } from './contexts/UploadContext';
import { VaultProvider } from './contexts/VaultContext';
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

const SPLASH_DURATION_MS = 10000;
const SPLASH_MAX_WAIT_MS = 15000; // Hard safety cap so splash can never stay stuck

const getSplashAssetUrl = () => {
  if (typeof window === 'undefined') return '/splash_landscape.gif';
  return window.matchMedia('(max-width: 767px)').matches
    ? '/splash_portrait.gif'
    : '/splash_landscape.gif';
};

const AppInit = () => {
  const dispatch = useDispatch();
  const splashTimerRef = React.useRef(null);
  const splashBlobRef = React.useRef(null);
  const splashObjectUrlRef = React.useRef(null);
  const splashPreloadPromiseRef = React.useRef(null);

  const isAuthPage = typeof window !== 'undefined' && (
    window.location.pathname.startsWith('/login') || 
    window.location.pathname.startsWith('/register')
  );
  const authData = typeof document !== 'undefined' ? (
    Method.getCookie("authdata") || 
    (localStorage.getItem('cloudnet_remember_me') === 'true' && localStorage.getItem('token') ? { token: localStorage.getItem('token') } : null)
  ) : null;
  const shouldRefreshSession = !isAuthPage && Boolean(authData);

  // Only show splash immediately after login/register (never on page refresh)
  const [showSplash, setShowSplash] = React.useState(false);
  const [splashKey, setSplashKey] = React.useState(0);
  const [splashSrc, setSplashSrc] = React.useState('');

  useEffect(() => {
    dispatch(initTheme());
  }, [dispatch]);

  const preloadSplashAsset = React.useCallback(() => {
    if (splashBlobRef.current) return Promise.resolve(splashBlobRef.current);
    if (splashPreloadPromiseRef.current) return splashPreloadPromiseRef.current;

    const url = getSplashAssetUrl();
    const promise = fetch(url, { cache: 'force-cache' })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (blob) {
          splashBlobRef.current = blob;
        }
        return blob;
      })
      .catch(() => null)
      .finally(() => {
        splashPreloadPromiseRef.current = null;
      });

    splashPreloadPromiseRef.current = promise;
    return promise;
  }, []);

  const hasAuthData = Boolean(authData);

  // Preload matching splash GIF in the background while on /login or /register
  useEffect(() => {
    if (!isAuthPage && hasAuthData) return;
    preloadSplashAsset();
  }, [isAuthPage, hasAuthData, preloadSplashAsset]);

  // Listen for post-login splash trigger and unauthorized / 401 dismissal
  useEffect(() => {
    const clearSplashTimer = () => {
      if (splashTimerRef.current) {
        clearTimeout(splashTimerRef.current);
        splashTimerRef.current = null;
      }
    };

    const revokeSplashObjectUrl = () => {
      if (splashObjectUrlRef.current) {
        URL.revokeObjectURL(splashObjectUrlRef.current);
        splashObjectUrlRef.current = null;
      }
    };

    const handleShowSplash = async () => {
      clearSplashTimer();
      revokeSplashObjectUrl();

      // Use preloaded in-memory Blob URL for instant playback from frame 0
      let blob = splashBlobRef.current;
      if (!blob) {
        blob = await preloadSplashAsset();
      }

      if (blob) {
        const objUrl = URL.createObjectURL(blob);
        splashObjectUrlRef.current = objUrl;
        setSplashSrc(objUrl);
      } else {
        setSplashSrc(getSplashAssetUrl());
      }

      setSplashKey(Date.now());
      setShowSplash(true);

      // Hard safety cap so splash can never stay stuck if onLoad is delayed
      splashTimerRef.current = setTimeout(() => {
        splashTimerRef.current = null;
        setShowSplash(false);
        revokeSplashObjectUrl();
      }, SPLASH_MAX_WAIT_MS);
    };

    const handleUnauthorized = () => {
      clearSplashTimer();
      setShowSplash(false);
      revokeSplashObjectUrl();
    };

    window.addEventListener('cloudnet:show-splash', handleShowSplash);
    window.addEventListener('cloudnet:unauthorized', handleUnauthorized);
    return () => {
      clearSplashTimer();
      revokeSplashObjectUrl();
      window.removeEventListener('cloudnet:show-splash', handleShowSplash);
      window.removeEventListener('cloudnet:unauthorized', handleUnauthorized);
    };
  }, [preloadSplashAsset]);

  const handleSplashLoaded = () => {
    if (splashTimerRef.current) {
      clearTimeout(splashTimerRef.current);
    }
    splashTimerRef.current = setTimeout(() => {
      splashTimerRef.current = null;
      setShowSplash(false);
      if (splashObjectUrlRef.current) {
        URL.revokeObjectURL(splashObjectUrlRef.current);
        splashObjectUrlRef.current = null;
      }
    }, SPLASH_DURATION_MS);
  };

  const handleSplashError = () => {
    if (splashTimerRef.current) {
      clearTimeout(splashTimerRef.current);
      splashTimerRef.current = null;
    }
    setShowSplash(false);
  };

  // Silently refresh session data on reload without blocking the UI with the splash
  useEffect(() => {
    if (!shouldRefreshSession) return;
    API.LoginData().catch((error) => {
      console.error("Failed to fetch logindata on reload:", error);
    });
  }, [shouldRefreshSession]);

  return (
    <>
      {showSplash && splashSrc && (
        <div className="fixed inset-0 z-[99999] bg-[#030407] transition-colors">
          <img
            key={splashKey}
            src={splashSrc}
            alt="Cloud.net Splash"
            onLoad={handleSplashLoaded}
            onError={handleSplashError}
            className="w-full h-full object-cover"
          />
        </div>
      )}
      <Router>
      <VaultProvider>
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
            <Route path="profile" element={<Profile />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
      </Suspense>
      </VaultProvider>
    </Router>
    </>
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
