import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Lock, KeyRound, Eye, EyeOff, X } from 'lucide-react';
import CloudLoader from '../components/Common/CloudLoader';
import { API, Method } from '../config/Init';
import { useToast } from './ToastContext';

const VaultContext = createContext(null);

export const useVault = () => useContext(VaultContext);

export const VaultProvider = ({ children }) => {
  const { addToast } = useToast();

  // Strictly in-memory: refreshing the page always hides & locks the private folder
  const [vaultToken, setVaultToken] = useState(null);
  const [isVaultOpen, setIsVaultOpen] = useState(false);

  // Modal state: null | 'setup' | 'unlock' | 'change'
  const [modalMode, setModalMode] = useState(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const pendingHideRef = useRef(null); // { fileIds, onSuccess }
  const openAfterAuthRef = useRef(true);

  const resetModal = useCallback(() => {
    setModalMode(null);
    setCurrentPassword('');
    setPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowPassword(false);
    setShowConfirm(false);
    setErrorMsg('');
    setSubmitting(false);
    pendingHideRef.current = null;
    openAfterAuthRef.current = true;
  }, []);

  const lockVault = useCallback(() => {
    setIsVaultOpen(false);
    setVaultToken(null);
  }, []);

  const openVault = useCallback(async (forceUnlock = false) => {
    const authData =
      Method.getCookie('authdata') ||
      (localStorage.getItem('cloudnet_remember_me') === 'true' && localStorage.getItem('token'));
    if (!authData) return;

    // Toggle closed if already open
    if (isVaultOpen && !forceUnlock) {
      setIsVaultOpen(false);
      return;
    }

    if (vaultToken && !forceUnlock) {
      const statusRes = await API.getVaultStatus(vaultToken);
      if (statusRes?.status === 200 && statusRes?.data?.unlocked) {
        setIsVaultOpen(true);
        return;
      }
      setVaultToken(null);
      if (statusRes?.status === 200 && !statusRes?.data?.hasPassword) {
        openAfterAuthRef.current = true;
        pendingHideRef.current = null;
        setErrorMsg('');
        setModalMode('setup');
        return;
      }
    }

    const statusRes = await API.getVaultStatus(null);
    if (statusRes?.status !== 200) {
      addToast({ message: statusRes?.message || 'Could not access hidden folder.', type: 'error' });
      return;
    }

    openAfterAuthRef.current = true;
    pendingHideRef.current = null;
    setCurrentPassword('');
    setPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    setModalMode(statusRes.data?.hasPassword ? 'unlock' : 'setup');
  }, [isVaultOpen, vaultToken, addToast]);

  const openChangePassword = useCallback(() => {
    setCurrentPassword('');
    setPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    setShowCurrent(false);
    setShowPassword(false);
    setShowConfirm(false);
    setModalMode('change');
  }, []);

  const hideFiles = useCallback(async (fileIds, onSuccess) => {
    const ids = Array.isArray(fileIds) ? fileIds.filter(Boolean) : (fileIds ? [fileIds] : []);
    if (ids.length === 0) return;

    const res = await API.hideFiles(ids);
    if (res?.status === 200) {
      addToast({ message: res.message || 'Moved to hidden folder.', type: 'success' });
      if (onSuccess) onSuccess();
      return;
    }

    if (res?.status === 409 && res?.data?.needsPasswordSetup) {
      pendingHideRef.current = { fileIds: ids, onSuccess };
      openAfterAuthRef.current = false;
      setCurrentPassword('');
      setPassword('');
      setConfirmPassword('');
      setErrorMsg('Set a password first to create your hidden folder.');
      setModalMode('setup');
      return;
    }

    addToast({ message: res?.message || 'Failed to move file to hidden folder.', type: 'error' });
  }, [addToast]);

  // Clear vault state on logout / 401
  useEffect(() => {
    const handleUnauthorized = () => {
      setIsVaultOpen(false);
      setVaultToken(null);
      resetModal();
    };
    window.addEventListener('cloudnet:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('cloudnet:unauthorized', handleUnauthorized);
  }, [resetModal]);

  // Global invisible keyboard shortcut: Ctrl + Shift + H (or Cmd + Shift + H on macOS)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const path = window.location.pathname || '';
      if (path.startsWith('/login') || path.startsWith('/register')) return;

      const target = e.target;
      const tag = target?.tagName ? target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;

      const isShortcut = (e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'H' || e.key === 'h');
      if (isShortcut) {
        e.preventDefault();
        openVault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openVault]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (modalMode === 'setup') {
      if (password.length < 4) {
        setErrorMsg('Password must be at least 4 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      const res = await API.setupVaultPassword(password);
      setSubmitting(false);
      if (res?.status === 200 && res?.data?.vaultToken) {
        setVaultToken(res.data.vaultToken);
        const pending = pendingHideRef.current;
        const shouldOpen = openAfterAuthRef.current;
        resetModal();

        if (pending?.fileIds?.length) {
          const hideRes = await API.hideFiles(pending.fileIds);
          if (hideRes?.status === 200) {
            addToast({ message: 'Hidden folder created & file moved inside.', type: 'success' });
            if (pending.onSuccess) pending.onSuccess();
          } else {
            addToast({ message: hideRes?.message || 'Password set, but failed to hide file.', type: 'error' });
          }
        } else {
          addToast({ message: 'Hidden folder password set.', type: 'success' });
        }

        if (shouldOpen) {
          setIsVaultOpen(true);
        }
      } else {
        setErrorMsg(res?.message || 'Failed to set password.');
      }
      return;
    }

    if (modalMode === 'unlock') {
      if (!password) {
        setErrorMsg('Please enter your password.');
        return;
      }
      setSubmitting(true);
      const res = await API.unlockVault(password);
      setSubmitting(false);
      if (res?.status === 200 && res?.data?.vaultToken) {
        setVaultToken(res.data.vaultToken);
        resetModal();
        setIsVaultOpen(true);
      } else if (res?.data?.needsPasswordSetup) {
        setErrorMsg('');
        setPassword('');
        setConfirmPassword('');
        setModalMode('setup');
      } else {
        setErrorMsg(res?.message || 'Incorrect password.');
      }
      return;
    }

    if (modalMode === 'change') {
      if (!currentPassword) {
        setErrorMsg('Please enter your current password.');
        return;
      }
      if (password.length < 4) {
        setErrorMsg('New password must be at least 4 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('New passwords do not match.');
        return;
      }
      setSubmitting(true);
      const res = await API.changeVaultPassword(currentPassword, password);
      setSubmitting(false);
      if (res?.status === 200 && res?.data?.vaultToken) {
        setVaultToken(res.data.vaultToken);
        resetModal();
        addToast({ message: 'Hidden folder password changed.', type: 'success' });
      } else {
        setErrorMsg(res?.message || 'Failed to change password.');
      }
    }
  };

  return (
    <VaultContext.Provider
      value={{
        vaultToken,
        isUnlocked: Boolean(vaultToken),
        isVaultOpen,
        openVault,
        lockVault,
        hideFiles,
        openChangePassword,
      }}
    >
      {children}

      {modalMode && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={resetModal}
        >
          <div
            className="w-full max-w-sm bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl p-6 text-white relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={resetModal}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-primary-500/15 border border-primary-500/30 flex items-center justify-center text-primary-400 shrink-0">
                {modalMode === 'change' ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  {modalMode === 'setup'
                    ? 'Set Hidden Folder Password'
                    : modalMode === 'change'
                      ? 'Change Vault Password'
                      : 'Unlock Hidden Folder'}
                </h3>
                <p className="text-xs text-slate-400">
                  {modalMode === 'setup'
                    ? 'Create a password to protect your private files.'
                    : modalMode === 'change'
                      ? 'Update the password for your private vault.'
                      : 'Enter your password to view hidden files.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {modalMode === 'change' && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Current Password</label>
                  <div className="relative">
                    <input
                      type={showCurrent ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      autoFocus
                      className="w-full px-3.5 py-2.5 pr-10 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    >
                      {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  {modalMode === 'change' ? 'New Password' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={modalMode === 'unlock' ? 'Enter password' : 'Minimum 4 characters'}
                    autoFocus={modalMode !== 'change'}
                    className="w-full px-3.5 py-2.5 pr-10 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {(modalMode === 'setup' || modalMode === 'change') && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Confirm Password</label>
                  <div className="relative">
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 pr-10 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {errorMsg && (
                <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetModal}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-primary-600 hover:bg-primary-700 text-white transition-colors disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {submitting && <CloudLoader size="xs" />}
                  {modalMode === 'setup'
                    ? 'Set & Open'
                    : modalMode === 'change'
                      ? 'Update Password'
                      : 'Unlock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </VaultContext.Provider>
  );
};
