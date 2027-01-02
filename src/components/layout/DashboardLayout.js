import React, { useState, useEffect, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import Sidebar from './Sidebar';
import Header from './Header';
import { useVault } from '../../contexts/VaultContext';
import { useToast } from '../../contexts/ToastContext';
import { setTelegramStatus } from '../../store/authSlice';
import { API, Method } from '../../config/Init';
import PrivateVault from '../../pages/routes/PrivateVault';
import TelegramConnect from '../../pages/Auth/TelegramConnect';
import CreditFooter from '../Common/CreditFooter';

const DashboardLayout = () => {
  const dispatch = useDispatch();
  const { addToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isVaultOpen, vaultToken } = useVault() || {};

  // Auto-open Telegram OTP re-verification modal if session was terminated/revoked
  const [tgReconnectOpen, setTgReconnectOpen] = useState(false);
  const [tgInitialPhone, setTgInitialPhone] = useState('');
  const tgReconnectOpenRef = useRef(false);

  useEffect(() => {
    const handleSessionRevoked = (e) => {
      dispatch(setTelegramStatus(false));
      if (tgReconnectOpenRef.current) return;
      tgReconnectOpenRef.current = true;
      const msg = e?.detail?.message || 'Your Telegram session was terminated. Please verify your Telegram number with OTP to reconnect.';
      addToast({ message: msg, type: 'warning' });

      // Pre-fill user's registered phone number if available
      let phone = '';
      try {
        const raw = Method.getCookie('admindata');
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (parsed?.number) phone = parsed.number;
      } catch {}

      if (phone) {
        setTgInitialPhone(phone);
      } else {
        API.getMe()
          .then((res) => {
            if (res?.status === 200 && res?.data?.number) {
              setTgInitialPhone(res.data.number);
            }
          })
          .catch(() => {});
      }

      setTgReconnectOpen(true);
    };

    window.addEventListener('cloudnet:telegram-session-revoked', handleSessionRevoked);
    return () => window.removeEventListener('cloudnet:telegram-session-revoked', handleSessionRevoked);
  }, [dispatch, addToast]);

  return (
    <div className="flex h-screen overflow-hidden bg-white dark:bg-slate-950 transition-colors">
      <Sidebar mobileOpen={sidebarOpen} setMobileOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        <Header toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-slate-50/50 dark:bg-slate-950 p-2.5 sm:p-6 transition-colors w-full">
          <div className="h-full w-full">
            {isVaultOpen && vaultToken ? <PrivateVault /> : <Outlet />}
          </div>
        </main>
        <CreditFooter />
      </div>

      <TelegramConnect
        isOpen={tgReconnectOpen}
        onClose={() => {
          tgReconnectOpenRef.current = false;
          setTgReconnectOpen(false);
        }}
        onSuccess={() => {
          tgReconnectOpenRef.current = false;
          setTgReconnectOpen(false);
          dispatch(setTelegramStatus(true));
        }}
        initialPhone={tgInitialPhone}
      />
    </div>
  );
};

export default DashboardLayout;
