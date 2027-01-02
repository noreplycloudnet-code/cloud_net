import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setCredentials } from '../../store/authSlice';
import { API, Method } from '../../config/Init';
import { useToast } from '../../contexts/ToastContext';
import CreditFooter from '../../components/Common/CreditFooter';
import { Eye, EyeOff } from 'lucide-react';

const Register = () => {
  const location = useLocation();
  const [formData, setFormData] = useState({ name: '', email: '', number: '', password: '' });

  useEffect(() => {
    if (location.state?.emailOrNumber) {
      const isEmail = location.state.emailOrNumber.includes('@');
      setFormData(prev => ({
        ...prev,
        [isEmail ? 'email' : 'number']: location.state.emailOrNumber
      }));
    }
  }, [location.state]);
  const [step, setStep] = useState(1);
  const [otpLength, setOtpLength] = useState(6);
  const [hasExactOtpLength, setHasExactOtpLength] = useState(false);
  const [otpArray, setOtpArray] = useState(Array(6).fill(''));
  const inputRefs = useRef([]);
  const [phoneCodeHash, setPhoneCodeHash] = useState('');
  const [loading, setLoading] = useState(false);
  const [twoFARequired, setTwoFARequired] = useState(false);
  const [twoFAPassword, setTwoFAPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showTwoFAPassword, setShowTwoFAPassword] = useState(false);

  useEffect(() => {
    if (step === 2) {
      const timer = setTimeout(() => {
        if (inputRefs.current[0]) {
          inputRefs.current[0].focus();
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [step]);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { addToast } = useToast();

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let tgPhoneNumber = formData.number;

      // ONLY send telegram code, do not register yet
      const tgResponse = await API.sendTelegramCode({
        phoneNumber: tgPhoneNumber,
        email: formData.email,
        type: 'register'
      });
      if (tgResponse.status === 200 && tgResponse.data && tgResponse.data.phoneCodeHash) {
        const receivedLength = Number(tgResponse.data.codeLength);
        const validLength = Number.isInteger(receivedLength) && receivedLength > 0;
        const nextLength = validLength ? receivedLength : 6;
        setOtpLength(nextLength);
        setHasExactOtpLength(validLength);
        setOtpArray(Array(nextLength).fill(''));
        setPhoneCodeHash(tgResponse.data.phoneCodeHash);
        setStep(2);
      } else {
        addToast({ message: 'Failed to send OTP to Telegram.', type: 'error' });
      }
    } catch (error) {
      console.error('Failed to send telegram code', error);
      const errorMsg = error.response?.data?.message || 'Failed to send OTP to Telegram.';
      addToast({ message: errorMsg, type: 'error' });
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

    setLoading(true);

    let tgPhoneNumber = formData.number;

    try {
      const verifyResponse = await API.verifyTelegramCode({
        phoneNumber: tgPhoneNumber,
        phoneCodeHash,
        code: otpCode,
        password: twoFAPassword,
        type: 'register'
      });

      if (verifyResponse.data?.encryptedSession || verifyResponse.encryptedSession) {
        const sessionString = verifyResponse.data?.encryptedSession || verifyResponse.encryptedSession;
        // Now register the user with the session!
        const registerData = {
          ...formData,
          encryptedSession: sessionString
        };

        const response = await API.register(registerData);
        if (response.__headers && response.__headers.token) {

          await API.LoginData();

          dispatch(setCredentials({
            token: response.__headers.token,
            uid: response.__headers.uid,
            unqkey: response.__headers.unqkey
          }));

          addToast({ message: 'Registration complete & Telegram verified!', type: 'success' });
          window.dispatchEvent(new CustomEvent('cloudnet:show-splash'));
          navigate('/');
        } else {
          addToast({ message: response.data?.message || 'Registration failed.', type: 'error' });
        }
      } else {
        addToast({ message: verifyResponse.data?.message || 'Verification failed.', type: 'error' });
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
      } else if (index === otpLength - 1) {
        if (newOtp.every(d => d !== '')) {
          handleVerifyOTP(null, newOtp.join(''));
        }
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

      if (newOtp.every(d => d !== '')) {
        handleVerifyOTP(null, newOtp.join(''));
      }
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
              {step === 1 ? 'Create Account' : 'Verify Telegram'}
            </h2>
          </div>

          {step === 1 ? (
            <form onSubmit={handleRegister} className="space-y-4">
              <input type="text" placeholder="Full Name" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required />
              <input type="email" placeholder="Email" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} required />
              <input type="text" placeholder="Phone Number" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white" value={formData.number} onChange={e => setFormData({ ...formData, number: e.target.value })} pattern="[0-9]{10}" title="Mobile number must be exactly 10 digits" required />
              <div className="relative">
                <input type={showPassword ? "text" : "password"} placeholder="Password" className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white pr-10" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} required />
                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <button type="submit" disabled={loading} className="w-full bg-primary-600 text-white font-medium py-2 rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors">
                {loading ? 'Registering...' : 'Next'}
              </button>
              <p className="mt-4 text-center text-sm text-slate-500 dark:text-slate-400">
                Already have an account? <Link to="/login" className="text-primary-600 dark:text-primary-400 hover:underline">Log in</Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="space-y-4">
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
                {loading ? 'Verifying...' : 'Verify & Connect'}
              </button>
            </form>
          )}
        </div>
        <CreditFooter variant="floating" />
      </div>
    </>
  );
};

export default Register;
