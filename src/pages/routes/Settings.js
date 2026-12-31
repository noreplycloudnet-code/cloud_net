import React, { useState, useEffect } from 'react';
import { Smartphone, Monitor, LogOut, Loader2, Send, CheckCircle2, AlertTriangle } from 'lucide-react';
import { API, Method } from '../../config/Init';
import { useToast } from '../../contexts/ToastContext';
import TelegramConnect from '../Auth/TelegramConnect';

const Settings = () => {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState(null);
  const [user, setUser] = useState(null);
  const [telegramConnected, setTelegramConnected] = useState(false);
  const [showTelegramModal, setShowTelegramModal] = useState(false);
  const { addToast } = useToast();

  const fetchUserData = async () => {
    try {
      const meRes = await API.getMe();
      if (meRes && meRes.data) {
        setUser(meRes.data);
        setTelegramConnected(!!meRes.data.telegramConnected);
      } else {
        const adminData = Method.getCookie("admindata");
        if (adminData) {
          try {
            setUser(typeof adminData === 'string' ? JSON.parse(adminData) : adminData);
          } catch (e) {
            setUser(adminData);
          }
        }
      }
    } catch (e) {
      console.error("Failed to fetch user details", e);
    }
  };

  const fetchSessions = async () => {
    try {
      const response = await API.getActiveSessions();
      if (response.status === 200) {
        setSessions(response.data);
      }
    } catch (error) {
      console.error("Failed to fetch sessions", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserData();
    fetchSessions();
  }, []);

  const handleRevoke = async (tokenId) => {
    setRevoking(tokenId);
    try {
      const response = await API.revokeSession(tokenId);
      if (response.status === 200) {
        addToast({ message: 'Session revoked successfully', type: 'success' });
        setSessions(prev => prev.filter(s => s._id !== tokenId));
      } else {
        addToast({ message: response.message || 'Failed to revoke session', type: 'error' });
      }
    } catch (error) {
      addToast({ message: 'An error occurred', type: 'error' });
    } finally {
      setRevoking(null);
    }
  };

  const parseUserAgent = (ua) => {
    if (!ua) return { name: "Unknown Device", icon: <Monitor size={20} /> };
    let deviceName = "Unknown Device";
    let isMobile = false;

    if (ua.includes("Windows")) deviceName = "Windows PC";
    else if (ua.includes("Mac OS")) deviceName = "Mac";
    else if (ua.includes("Linux")) deviceName = "Linux";
    else if (ua.includes("Android")) { deviceName = "Android Device"; isMobile = true; }
    else if (ua.includes("iPhone") || ua.includes("iPad")) { deviceName = "iOS Device"; isMobile = true; }

    let browserName = "";
    if (ua.includes("Chrome") && !ua.includes("Edg")) browserName = "Chrome";
    else if (ua.includes("Safari") && !ua.includes("Chrome")) browserName = "Safari";
    else if (ua.includes("Firefox")) browserName = "Firefox";
    else if (ua.includes("Edg")) browserName = "Edge";

    return {
      name: browserName ? `${deviceName} - ${browserName}` : deviceName,
      icon: isMobile ? <Smartphone size={20} /> : <Monitor size={20} />
    };
  };

  // Current session logic
  const authData = Method.getCookie('authdata');
  const currentToken = authData ? authData.token : null;

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Manage your account, Telegram cloud connection, and active devices.</p>
      </div>
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 transition-colors shadow-sm overflow-y-auto">
        <div className="max-w-2xl">

          {/* Telegram Cloud Storage Section */}
          <div className="border-b border-slate-200 dark:border-slate-800 pb-6 mb-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-lg font-medium text-slate-800 dark:text-white">Telegram Cloud Storage</h3>
              {telegramConnected ? (
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 text-xs font-semibold rounded-full flex items-center gap-1">
                  <CheckCircle2 size={13} /> Connected
                </span>
              ) : (
                <span className="px-2.5 py-1 bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 text-xs font-semibold rounded-full flex items-center gap-1">
                  <AlertTriangle size={13} /> Not Linked
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
              Cloud.net uses Telegram MTProto to store files directly in your personal Telegram <strong>Saved Messages</strong> chat.
            </p>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-800 dark:text-white">
                  {telegramConnected ? `Connected Account: ${user?.number || 'Active'}` : "No Telegram Account Linked"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {telegramConnected
                    ? "Files upload seamlessly into your personal Saved Messages chat."
                    : "Link your phone number to enable cloud uploads."}
                </p>
              </div>
              {telegramConnected ? "" : <button
                onClick={() => setShowTelegramModal(true)}
                className="px-4 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm shrink-0"
              >
                <Send size={13} className="-rotate-12" />
                <span>"Connect Telegram"</span>
              </button>}
            </div>
          </div>

          {/* Profile Section */}
          <div className="border-b border-slate-200 dark:border-slate-800 pb-6 mb-6">
            <h3 className="text-lg font-medium text-slate-800 dark:text-white">Profile</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">Your account details.</p>

            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xl font-medium text-slate-600 dark:text-slate-300 uppercase">
                {user?.name?.[0] || 'U'}
              </div>
              <div>
                <h4 className="font-semibold text-slate-800 dark:text-white">{user?.name || 'User'}</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{user?.number}</p>
              </div>
            </div>
          </div>

          {/* Preferences Section */}
          <div className="border-b border-slate-200 dark:border-slate-800 pb-6 mb-6">
            <h3 className="text-lg font-medium text-slate-800 dark:text-white">Preferences</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">Manage notifications and display options.</p>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800/50">
                <div>
                  <div className="font-medium text-slate-700 dark:text-slate-300">Email Notifications</div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">Receive alerts about account activity.</div>
                </div>
                <div className="w-11 h-6 bg-primary-500 rounded-full relative cursor-pointer">
                  <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full transition-transform"></div>
                </div>
              </div>
            </div>
          </div>

          {/* Logged-in Devices Section */}
          <div className="pb-6">
            <h3 className="text-lg font-medium text-slate-800 dark:text-white">Logged-in Devices</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-4">Here's a list of devices that have logged into your account. Revoke any sessions that you do not recognize.</p>

            <div className="space-y-3">
              {loading ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="animate-spin text-primary-500" size={24} />
                </div>
              ) : sessions.length === 0 ? (
                <div className="text-sm text-slate-500 text-center py-4">No active sessions found.</div>
              ) : (
                sessions.map((session) => {
                  const isCurrent = session.token === currentToken;
                  const { name, icon } = parseUserAgent(session.useragent);
                  const loginDate = session.entry_date || "Recently";

                  return (
                    <div key={session._id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800/50">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-white dark:bg-slate-700 rounded-lg shadow-sm text-slate-600 dark:text-slate-300">
                          {icon}
                        </div>
                        <div>
                          <div className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2">
                            {name}
                            {isCurrent && (
                              <span className="px-2 py-0.5 bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-400 text-xs font-semibold rounded-full">
                                Current Session
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {session.ip ? `IP: ${session.ip} • ` : ''}Logged in: {loginDate}
                          </div>
                        </div>
                      </div>

                      {!isCurrent && (
                        <button
                          onClick={() => handleRevoke(session._id)}
                          disabled={revoking === session._id}
                          className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors flex items-center gap-2 text-sm font-medium disabled:opacity-50"
                        >
                          {revoking === session._id ? (
                            <Loader2 className="animate-spin" size={18} />
                          ) : (
                            <>
                              <LogOut size={18} />
                              <span className="hidden sm:inline">Log out</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      <TelegramConnect
        isOpen={showTelegramModal}
        onClose={() => setShowTelegramModal(false)}
        onSuccess={() => {
          fetchUserData();
        }}
        initialPhone={user?.number || ''}
      />
    </div>
  );
};

export default Settings;
