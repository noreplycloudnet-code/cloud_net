import React, { useState, useRef, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { setCredentials } from '../../store/authSlice';
import { API, Method } from '../../config/Init';
import { useToast } from '../../contexts/ToastContext';
import CreditFooter from '../../components/Common/CreditFooter';
import { Eye, EyeOff } from 'lucide-react';

const Login = () => {
  const [loginMode, setLoginMode] = useState('password'); // 'password' | 'otp' | 'forgot'
  const [step, setStep] = useState(1);
  const [emailOrNumber, setEmailOrNumber] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const emailInputRef = useRef(null);

  const [otpLength, setOtpLength] = useState(6);
  const [hasExactOtpLength, setHasExactOtpLength] = useState(false);
  const [otpArray, setOtpArray] = useState(Array(6).fill(''));
  const inputRefs = useRef([]);
  const [phoneCodeHash, setPhoneCodeHash] = useState('');
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [twoFARequired, setTwoFARequired] = useState(false);
  const [twoFAPassword, setTwoFAPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showTwoFAPassword, setShowTwoFAPassword] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { addToast } = useToast();

  useEffect(() => {
    try {
      const stored = localStorage.getItem('cloudnet_remembered_credentials');
      if (stored) {
        const parsed = JSON.parse(stored);
        // Stored for 1 month (30 days)
        if (parsed && parsed.expiresAt && Date.now() < parsed.expiresAt) {
          if (parsed.emailOrNumber) setEmailOrNumber(parsed.emailOrNumber);
          if (parsed.password) setPassword(parsed.password);
          setRememberMe(true);
        } else {
          localStorage.removeItem('cloudnet_remembered_credentials');
        }
      }
    } catch (e) {
      console.error("Error restoring remembered credentials", e);
    }
  }, []);

  useEffect(() => {
    const expiredMsg = sessionStorage.getItem("sessionExpiredMsg");
    if (expiredMsg) {
      addToast({ message: expiredMsg, type: 'error' });
      sessionStorage.removeItem("sessionExpiredMsg");
    }
  }, [addToast]);

  useEffect(() => {
    if (step === 2) {
      const timer = setTimeout(() => {
        if (inputRefs.current[0]) {
          inputRefs.current[0].focus();
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [step, loginMode]);

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await API.Login(emailOrNumber, password, rememberMe);
      if (result.status === 200) {
        if (rememberMe) {
          // Store username & password in frontend for 1 month (30 days)
          const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;
          const credentialsToStore = {
            emailOrNumber,
            password,
            rememberMe: true,
            expiresAt: Date.now() + ONE_MONTH_MS
          };
          localStorage.setItem('cloudnet_remembered_credentials', JSON.stringify(credentialsToStore));
          localStorage.setItem('cloudnet_remember_me', 'true');
        } else {
          localStorage.removeItem('cloudnet_remembered_credentials');
          localStorage.setItem('cloudnet_remember_me', 'false');
        }
        dispatch(setCredentials({
          token: result.__headers?.token || result.token,
          uid: result.__headers?.uid || result.uid,
          unqkey: result.__headers?.unqkey || result.unqkey
        }));
        addToast({ message: "Success! You're logged in.", type: 'success' });
        window.dispatchEvent(new CustomEvent('cloudnet:show-splash'));
        navigate('/');
      } else {
        addToast({ message: result.message || 'Login failed.', type: 'error' });
      }
    } catch (error) {
      addToast({ message: error.message || 'Login failed.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleSendOTP = async (e, overrideMode = null) => {
    if (e) e.preventDefault();
    const currentMode = overrideMode || loginMode;
    setLoading(true);
    try {
      const response = await API.sendTelegramCode({
        emailOrNumber: emailOrNumber,
        type: currentMode === 'forgot' ? 'forgot_password' : 'login'
      });

      if (response.status === 200 && response.data && response.data.phoneCodeHash) {
        const receivedLength = Number(response.data.codeLength);
        const validLength = Number.isInteger(receivedLength) && receivedLength > 0;
        const nextLength = validLength ? receivedLength : 6;
        setOtpLength(nextLength);
        setHasExactOtpLength(validLength);
        setOtpArray(Array(nextLength).fill(''));
        setPhoneCodeHash(response.data.phoneCodeHash);
        setStep(2);
      } else if (response.notFound) {
        addToast({ message: "No account found. Redirecting to register...", type: 'info' });
        setTimeout(() => {
          navigate('/register', { state: { emailOrNumber } });
        }, 1500);
      } else {
        addToast({ message: response.message || 'Failed to send OTP.', type: 'error' });
      }
    } catch (error) {
      console.error('Failed to send telegram code', error);
      const errorMsg = error.response?.data?.message || 'Action failed.';
      if (error.response?.data?.notFound) {
        addToast({ message: "No account found. Redirecting to register...", type: 'info' });
        setTimeout(() => {
          navigate('/register', { state: { emailOrNumber } });
        }, 1500);
      } else {
        addToast({ message: errorMsg, type: 'error' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e, directOtpCode = null) => {
    if (e) e.preventDefault();
    const otpCode = directOtpCode || otpArray.join('');
    const minRequiredLength = hasExactOtpLength ? otpLength : 5;
    if (otpCode.length < minRequiredLength && !twoFARequired) {
      addToast({ message: 'Please enter the complete OTP.', type: 'warning' });
      return;
    }

    if (loginMode === 'forgot' && !newPassword) {
      addToast({ message: 'Please enter a new password.', type: 'warning' });
      return;
    }

    setLoading(true);

    try {
      if (loginMode !== 'forgot') {
        try {
          localStorage.setItem('cloudnet_remember_me', rememberMe ? 'true' : 'false');
          if (!rememberMe) localStorage.removeItem('cloudnet_remembered_credentials');
        } catch (_) {}
      }
      const verifyResponse = await API.verifyTelegramCode({
        emailOrNumber: emailOrNumber,
        phoneCodeHash,
        code: otpCode,
        password: twoFAPassword,
        newPassword: loginMode === 'forgot' ? newPassword : undefined,
        type: loginMode === 'forgot' ? 'forgot_password' : 'login',
        rememberMe: rememberMe
      });

      if (verifyResponse.status === 200) {
        if (loginMode === 'forgot') {
          addToast({ message: verifyResponse.message || 'Password reset successfully.', type: 'success' });
          setLoginMode('password');
          setStep(1);
          setOtpArray(Array(otpLength).fill(''));
          setPassword('');
          setNewPassword('');
        } else {
          if (verifyResponse.__headers && verifyResponse.__headers.token) {
            if (rememberMe) {
              localStorage.setItem('cloudnet_remember_me', 'true');
            } else {
              localStorage.removeItem('cloudnet_remembered_credentials');
              localStorage.setItem('cloudnet_remember_me', 'false');
            }
            await API.LoginData();
            dispatch(setCredentials({
              token: verifyResponse.__headers.token,
              uid: verifyResponse.__headers.uid,
              unqkey: verifyResponse.__headers.unqkey
            }));
            addToast({ message: 'Welcome to Dashboard', type: 'success' });
            window.dispatchEvent(new CustomEvent('cloudnet:show-splash'));
            navigate('/');
          } else {
            addToast({ message: 'Login failed.', type: 'error' });
          }
        }
      } else {
        addToast({ message: verifyResponse.message || 'Action failed.', type: 'error' });
      }
    } catch (error) {
      const errorMsg = error.response?.data?.message || error.message || 'Verification failed';
      console.error('OTP Verification failed', error);

      if (errorMsg.includes('SESSION_PASSWORD_NEEDED')) {
        setTwoFARequired(true);
        addToast({ message: 'Two-Step Verification password is required.', type: 'info' });
      } else {
        addToast({ message: errorMsg, type: 'error' });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const newOtp = [...otpArray];
    const val = value.replace(/[^0-9]/g, '').slice(-1);
    if (val) {
      newOtp[index] = val;
      setOtpArray(newOtp);
      if (index < otpLength - 1) {
        inputRefs.current[index + 1]?.focus();
      }
    } else {
      newOtp[index] = '';
      setOtpArray(newOtp);
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpArray[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, otpLength);
    if (pastedData) {
      const newOtp = Array(otpLength).fill('');
      pastedData.split('').forEach((char, i) => {
        newOtp[i] = char;
      });
      setOtpArray(newOtp);
      const focusIndex = Math.min(pastedData.length, otpLength - 1);
      inputRefs.current[focusIndex]?.focus();
    }
  };

  return (
    <>
      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
          {Method.showLoader()}
        </div>
      )}
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 transition-colors">
        <div className="bg-white dark:bg-slate-800 p-6 sm:p-8 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 w-[90%] max-w-sm sm:w-96 transition-colors">
          <div className="flex flex-col items-center mb-6">
            <div className="flex items-center gap-3 mb-4">
              <img src="/logo-icon.png" alt="Cloud.net Icon" className="h-12 w-auto" />
              <img src="/logo-text.png" alt="Cloud.net" className="h-5 w-auto" />
            </div>
            <h2 className="text-2xl font-bold text-center text-slate-800 dark:text-white">
              Log In
            </h2>
          </div>

          {step === 1 ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Email or Mobile Number</label>
                <input
                  ref={emailInputRef}
                  type="text"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-primary-500 focus:border-primary-500 text-slate-900 dark:text-white"
                  value={emailOrNumber} onChange={e => setEmailOrNumber(e.target.value)} required
                  placeholder="Enter email or number"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-primary-500 focus:border-primary-500 text-slate-900 dark:text-white pr-10"
                    value={password} onChange={e => setPassword(e.target.value)} required
                    placeholder="Enter password"
                  />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-primary-600 focus:ring-primary-500 bg-white dark:bg-slate-900 cursor-pointer"
                    />
                    <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (emailOrNumber.trim() !== '') {
                        setLoginMode('forgot');
                        handleSendOTP(null, 'forgot');
                      } else {
                        emailInputRef.current?.reportValidity();
                      }
                    }}
                    className="text-xs text-primary-600 dark:text-primary-400 hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="w-full bg-primary-600 text-white font-medium py-2 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50">
                {loading ? 'Please wait...' : 'Log In'}
              </button>

              <div className="pt-2">
                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700"></div>
                  <span className="flex-shrink-0 mx-4 text-slate-400 text-sm">or</span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700"></div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (emailOrNumber.trim() !== '') {
                      setLoginMode('otp');
                      handleSendOTP(null, 'otp');
                    } else {
                      emailInputRef.current?.reportValidity();
                    }
                  }}
                  className="w-full bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-white font-medium py-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                >
                  Login with OTP
                </button>
              </div>

              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400 pt-2">
                Don't have an account? <Link to="/register" className="text-primary-600 dark:text-primary-400 hover:underline">Register</Link>
              </p>
            </form>
          ) : (
            <form onSubmit={(e) => handleVerifyOTP(e, null)} className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setOtpArray(Array(otpLength).fill(''));
                    setStep(1);
                  }}
                  className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors text-slate-500"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                  </svg>
                </button>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Enter the OTP sent to your Telegram app
                </p>
              </div>

              <div className="flex justify-center gap-2 py-4" onPaste={handleOtpPaste}>
                {otpArray.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => (inputRefs.current[index] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    className="flex-1 min-w-0 max-w-12 h-12 sm:h-14 text-center text-xl font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-primary-500 focus:border-primary-500 text-slate-900 dark:text-white"
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  />
                ))}
              </div>

              {loginMode === 'forgot' && !twoFARequired && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">New Password</label>
                  <div className="relative">
                    <input
                      type={showNewPassword ? "text" : "password"}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-primary-500 focus:border-primary-500 text-slate-900 dark:text-white pr-10"
                      value={newPassword} onChange={e => setNewPassword(e.target.value)} required
                    />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300" onClick={() => setShowNewPassword(!showNewPassword)}>
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              )}

              {twoFARequired && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Two-Step Verification Password</label>
                  <div className="relative">
                    <input
                      type={showTwoFAPassword ? "text" : "password"}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-primary-500 focus:border-primary-500 text-slate-900 dark:text-white pr-10"
                      value={twoFAPassword} onChange={e => setTwoFAPassword(e.target.value)} required
                    />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300" onClick={() => setShowTwoFAPassword(!showTwoFAPassword)}>
                      {showTwoFAPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              )}

              <button type="submit" disabled={loading} className="w-full bg-primary-600 text-white font-medium py-2 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50">
                {loading ? 'Please wait...' : (loginMode === 'forgot' ? 'Reset Password' : 'Log In')}
              </button>
            </form>
          )}
        </div>
        <CreditFooter variant="floating" />
      </div>
    </>
  );
};

export default Login;
