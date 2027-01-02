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
import CreditFooter from './components/Common/CreditFooter';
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

const SPLASH_DESKTOP_URL = '/splash.mp4';
const SPLASH_MOBILE_URL = '/splash_mobile_new.mp4';
const SPLASH_FALLBACK_MAX_MS = 60000; // Only used if metadata never loads so splash can never hang forever

const getSplashAssetUrl = () => {
  if (typeof window === 'undefined') return SPLASH_DESKTOP_URL;
  return window.matchMedia('(max-width: 767px)').matches
    ? SPLASH_MOBILE_URL
    : SPLASH_DESKTOP_URL;
};

const AppInit = () => {
  const dispatch = useDispatch();
  const splashTimerRef = React.useRef(null);
  const splashBlobRef = React.useRef(null);
  const splashObjectUrlRef = React.useRef(null);
  const splashPreloadPromiseRef = React.useRef(null);
  const splashVideoRef = React.useRef(null);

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
    const url = getSplashAssetUrl();
    if (splashBlobRef.current && splashBlobRef.current.url === url) {
      return Promise.resolve(splashBlobRef.current.blob);
    }
    if (splashPreloadPromiseRef.current && splashPreloadPromiseRef.current.url === url) {
      return splashPreloadPromiseRef.current.promise;
    }

    const promise = fetch(url, { cache: 'force-cache' })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (blob) {
          splashBlobRef.current = { url, blob };
        }
        return blob;
      })
      .catch(() => null)
      .finally(() => {
        splashPreloadPromiseRef.current = null;
      });

    splashPreloadPromiseRef.current = { url, promise };
    return promise;
  }, []);

  const hasAuthData = Boolean(authData);

  // Preload matching splash video (mobile: 2.29 MB, desktop: 1.43 MB) while on /login or /register
  useEffect(() => {
    if (!isAuthPage && hasAuthData) return;
    preloadSplashAsset();
  }, [isAuthPage, hasAuthData, preloadSplashAsset]);

  const dismissSplash = React.useCallback(() => {
    if (splashTimerRef.current) {
      clearTimeout(splashTimerRef.current);
      splashTimerRef.current = null;
    }
    setShowSplash(false);
    if (splashObjectUrlRef.current) {
      URL.revokeObjectURL(splashObjectUrlRef.current);
      splashObjectUrlRef.current = null;
    }
  }, []);

  // Listen for post-login splash trigger and unauthorized / 401 dismissal
  useEffect(() => {
    const handleShowSplash = async () => {
      dismissSplash();

      // Use preloaded in-memory Blob URL for instant playback from 0s
      const targetUrl = getSplashAssetUrl();
      let blob = splashBlobRef.current?.url === targetUrl ? splashBlobRef.current.blob : null;
      if (!blob) {
        blob = await preloadSplashAsset();
      }

      if (blob) {
        const objUrl = URL.createObjectURL(blob);
        splashObjectUrlRef.current = objUrl;
        setSplashSrc(objUrl);
      } else {
        setSplashSrc(targetUrl);
      }

      setSplashKey(Date.now());
      setShowSplash(true);

      // Temporary fallback only until onLoadedMetadata reads the video's actual duration
      splashTimerRef.current = setTimeout(dismissSplash, SPLASH_FALLBACK_MAX_MS);
    };

    const handleUnauthorized = () => {
      dismissSplash();
    };

    window.addEventListener('cloudnet:show-splash', handleShowSplash);
    window.addEventListener('cloudnet:unauthorized', handleUnauthorized);
    return () => {
      dismissSplash();
      window.removeEventListener('cloudnet:show-splash', handleShowSplash);
      window.removeEventListener('cloudnet:unauthorized', handleUnauthorized);
    };
  }, [preloadSplashAsset, dismissSplash]);

  // Match splash close timer to the video's exact duration (+ small buffer; onEnded closes instantly)
  const handleSplashMetadata = (e) => {
    const durationSec = e?.currentTarget?.duration;
    if (!Number.isFinite(durationSec) || durationSec <= 0) return;
    if (splashTimerRef.current) {
      clearTimeout(splashTimerRef.current);
    }
    splashTimerRef.current = setTimeout(dismissSplash, Math.ceil(durationSec * 1000) + 250);
  };

  // Ensure autoplay starts cleanly once mounted
  useEffect(() => {
    if (!showSplash || !splashVideoRef.current) return;
    const vid = splashVideoRef.current;
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => { });
    }
  }, [showSplash, splashKey]);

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
        <div className="fixed inset-0 h-[100dvh] z-[99999] bg-[#030407] flex items-center justify-center overflow-hidden">
          <video
            key={splashKey}
            ref={splashVideoRef}
            src={splashSrc}
            autoPlay
            muted
            playsInline
            preload="auto"
            onLoadedMetadata={handleSplashMetadata}
            onEnded={dismissSplash}
            onError={dismissSplash}
            className="w-full h-full object-cover"
          />
          <CreditFooter variant="overlay" />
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
