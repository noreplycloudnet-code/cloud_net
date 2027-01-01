import React, { useState, useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { setTelegramStatus } from '../../store/authSlice';
import { API } from '../../config/Init';
import { useToast } from '../../contexts/ToastContext';
import { Send, ShieldCheck, X, KeyRound } from 'lucide-react';
import CloudLoader from '../../components/Common/CloudLoader';

const TelegramConnect = ({ isOpen = true, onClose, onSuccess, initialPhone = '' }) => {
  const clean10Digits = (val) => {
    if (!val) return '';
    let digits = String(val).replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    return digits.slice(0, 10);
  };

  const [step, setStep] = useState(1); 
  const [phone, setPhone] = useState(() => clean10Digits(initialPhone));
  const [otpLength, setOtpLength] = useState(6);
  const [hasExactOtpLength, setHasExactOtpLength] = useState(false);
  const [otpArray, setOtpArray] = useState(Array(6).fill(''));
  const inputRefs = useRef([]);
  const [password, setPassword] = useState('');
  const [phoneCodeHash, setPhoneCodeHash] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (step === 2) {
      const timer = setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [step]);
  
  const dispatch = useDispatch();
  const { addToast } = useToast();

  useEffect(() => {
    if (initialPhone) {
      setPhone(clean10Digits(initialPhone));
    }
  }, [initialPhone]);

  const handlePhoneChange = (e) => {
    setPhone(clean10Digits(e.target.value));
  };

  const handleSendCode = async (e) => {
    if (e) e.preventDefault();
    const rawNumber = clean10Digits(phone);
    if (!rawNumber || rawNumber.length < 10) {
      addToast({ message: 'Please enter a valid 10-digit mobile number.', type: 'error' });
      return;
    }
    setLoading(true);
    try {
      const res = await API.sendTelegramCode({
        phoneNumber: `+91${rawNumber}`,
        type: 'connect'
      });
      if (res.status === 200 && res.data?.phoneCodeHash) {
        const receivedLength = Number(res.data.codeLength);
        const validLength = Number.isInteger(receivedLength) && receivedLength > 0;
        const nextLength = validLength ? receivedLength : 6;
        setOtpLength(nextLength);
        setHasExactOtpLength(validLength);
        setOtpArray(Array(nextLength).fill(''));
        setPhoneCodeHash(res.data.phoneCodeHash);
        setStep(2);
        addToast({ message: 'OTP sent to your Telegram app!', type: 'success' });
      } else {
        addToast({ message: res.message || 'Failed to send OTP to Telegram.', type: 'error' });
      }
    } catch (error) {
      const msg = error.response?.data?.message || error.message || 'Error sending code';
      addToast({ message: msg, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e, directOtpCode = null) => {
    if (e) e.preventDefault();
    const otpCode = directOtpCode || otpArray.join('');
    const minRequiredLength = hasExactOtpLength ? otpLength : 5;
    if (step === 2 && otpCode.length < minRequiredLength) {
      addToast({ message: 'Please enter the complete verification code.', type: 'error' });
      return;
    }
    setLoading(true);
    try {
      const res = await API.verifyTelegramCode({
        phoneNumber: `+91${clean10Digits(phone)}`,
        phoneCodeHash,
        code: otpCode,
        password,
        type: 'connect'
      });

      if (res.status === 200) {
        dispatch(setTelegramStatus(true));
        addToast({ message: "Telegram cloud storage connected successfully!", type: 'success' });
        if (onSuccess) onSuccess();
        if (onClose) onClose();
      } else {
        addToast({ message: res.message || 'Verification failed.', type: 'error' });
      }
    } catch (error) {
      const msg = error.response?.data?.message || error.message || '';
      if (msg.includes("SESSION_PASSWORD_NEEDED") || msg.includes("Two-step verification")) {
        setStep(3);
        addToast({ message: "Two-Step Verification required. Please enter your 2FA password.", type: 'info' });
      } else {
        addToast({ message: msg || 'Error verifying code.', type: 'error' });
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
      } else if (newOtp.every(d => d !== '')) {
        handleVerifyCode(null, newOtp.join(''));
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
        handleVerifyCode(null, newOtp.join(''));
      }
    }
  };

  if (!isOpen) return null;

  const content = (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl transition-colors max-w-md w-full relative">
      {onClose && (
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
        >
          <X size={20} />
        </button>
      )}

      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center">
          <Send size={22} className="-rotate-12" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-white">Connect Telegram Storage</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Stores your files in your Telegram Saved Messages chat</p>
        </div>
      </div>
      
      {step === 1 && (
        <form onSubmit={handleSendCode} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Mobile Number</label>
            <div className="flex items-center w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-sky-500 focus-within:border-sky-500 transition-all">
              {/* Static unchangeable +91 prefix without flag */}
              <div className="px-3.5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 select-none shrink-0 tracking-wider">
                +91
              </div>
              {/* Vertical separator line */}
              <div className="w-[1px] h-6 bg-slate-300 dark:bg-slate-700 shrink-0" />
              {/* 10-digit number input */}
              <input 
                type="tel" 
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                className="w-full px-3.5 py-2.5 bg-transparent text-slate-900 dark:text-white text-sm outline-none placeholder-slate-400 dark:placeholder-slate-500 font-medium tracking-wide" 
                value={phone} 
                onChange={handlePhoneChange} 
                required 
                placeholder="123-456-7890" 
                autoFocus
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">An OTP will be sent to your active Telegram application.</p>
          </div>
          <button 
            type="submit" 
            disabled={loading || phone.length < 10} 
            className="w-full bg-sky-500 hover:bg-sky-600 disabled:opacity-50 disabled:hover:bg-sky-500 text-white font-medium py-2.5 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm shadow-md shadow-sky-500/20 cursor-pointer"
          >
            {loading ? <CloudLoader size="xs" /> : <Send size={16} />}
            {loading ? 'Sending OTP...' : 'Send OTP to Telegram'}
          </button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={(e) => handleVerifyCode(e, null)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">Telegram Verification Code</label>
            <div className="flex justify-center gap-2 py-2" onPaste={handleOtpPaste}>
              {otpArray.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => (inputRefs.current[index] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  className="flex-1 min-w-0 max-w-12 h-12 sm:h-14 text-center text-xl font-bold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 text-slate-900 dark:text-white outline-none transition-all"
                  value={digit}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                />
              ))}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">Enter the verification code sent to your Telegram app on +91 {clean10Digits(phone)}.</p>
          </div>
          <div className="flex gap-2">
            <button 
              type="button"
              onClick={() => {
                setOtpArray(Array(otpLength).fill(''));
                setStep(1);
              }}
              className="w-1/3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-sm font-medium py-2.5 rounded-xl transition-colors"
            >
              Back
            </button>
            <button 
              type="submit" 
              disabled={loading} 
              className="w-2/3 bg-sky-500 hover:bg-sky-600 text-white font-medium py-2.5 rounded-xl disabled:opacity-50 transition-colors flex items-center justify-center gap-2 text-sm shadow-md shadow-sky-500/20"
            >
              {loading ? <CloudLoader size="xs" /> : <ShieldCheck size={18} />}
              {loading ? 'Verifying...' : 'Verify & Connect'}
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form onSubmit={handleVerifyCode} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Telegram Two-Step Password</label>
            <input 
              type="password" 
              className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-sky-500 outline-none" 
              value={password} 
              onChange={e => setPassword(e.target.value)} 
              required 
              placeholder="Your 2FA Password" 
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Two-Step Verification is active on your Telegram account.</p>
          </div>
          <button 
            type="submit" 
            disabled={loading} 
            className="w-full bg-sky-500 hover:bg-sky-600 text-white font-medium py-2.5 rounded-xl disabled:opacity-50 transition-colors flex items-center justify-center gap-2 text-sm shadow-md shadow-sky-500/20"
          >
            {loading ? <CloudLoader size="xs" /> : <KeyRound size={18} />}
            {loading ? 'Verifying...' : 'Submit Password & Connect'}
          </button>
        </form>
      )}
    </div>
  );

  if (onClose) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
        {content}
      </div>
    );
  }

  return content;
};

export default TelegramConnect;
