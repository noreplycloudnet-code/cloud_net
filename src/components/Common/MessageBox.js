import React from 'react';
import { CheckCircle2, AlertTriangle, HelpCircle } from 'lucide-react';

const MessageBox = ({ isOpen, title, message, type = 'alert', onConfirm, onCancel }) => {
  if (!isOpen) return null;

  const isSuccess = type === 'success' || (title && title.toLowerCase().includes('success'));
  const isConfirm = type === 'confirm';

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-[100000] flex items-center justify-center p-4 animate-in fade-in duration-150 select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden p-6 text-center transform transition-all animate-in zoom-in-95 duration-150">
        
        <div className="mb-4">
          {isSuccess ? (
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <CheckCircle2 className="h-6 w-6 text-emerald-400" />
            </div>
          ) : isConfirm ? (
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-primary-500/20 text-primary-400 border border-primary-500/30">
              <HelpCircle className="h-6 w-6 text-primary-400" />
            </div>
          ) : (
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
              <AlertTriangle className="h-6 w-6 text-red-400" />
            </div>
          )}
        </div>

        <h3 className="text-lg font-bold text-white mb-2">
          {title}
        </h3>
        <p className="text-sm text-slate-300 mb-6 leading-relaxed">
          {message}
        </p>

        <div className="flex justify-center gap-3">
          {isConfirm && (
            <button
              onClick={onCancel}
              className="px-5 py-2.5 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl font-medium transition-colors w-full cursor-pointer text-sm"
            >
              Cancel
            </button>
          )}
          <button
            onClick={onConfirm}
            className={`px-5 py-2.5 text-white rounded-xl font-semibold transition-colors w-full shadow-sm cursor-pointer text-sm ${
              isSuccess 
                ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/30' 
                : isConfirm
                ? 'bg-primary-500 hover:bg-primary-600 shadow-primary-500/30'
                : 'bg-red-600 hover:bg-red-500 shadow-red-600/30'
            }`}
          >
            {isConfirm ? 'Confirm' : 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MessageBox;
