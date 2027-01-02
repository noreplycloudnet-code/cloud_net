import React from 'react';

const CreditFooter = ({ variant = 'default' }) => {
  if (variant === 'overlay') {
    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-5 sm:bottom-7 flex justify-center px-4 z-10">
        <p className="credit-overlay-reveal text-[11px] sm:text-xs font-medium tracking-wide text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
          Design and develop by{' '}
          <span className="font-semibold bg-clip-text text-transparent bg-gradient-to-r from-sky-300 to-[#D4FF24]">
            Jainil
          </span>
        </p>
      </div>
    );
  }

  if (variant === 'floating') {
    return (
      <footer className="fixed inset-x-0 bottom-3 flex justify-center px-4 pointer-events-none z-20">
        <p className="text-[11px] sm:text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
          Design and develop by{' '}
          <span className="font-semibold text-primary-600 dark:text-[#D4FF24]">Jainil</span>
        </p>
      </footer>
    );
  }

  return (
    <footer className="shrink-0 py-2 px-4 text-center border-t border-slate-200/70 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/90 backdrop-blur-sm">
      <p className="text-[11px] sm:text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
        Design and develop by{' '}
        <span className="font-semibold text-primary-600 dark:text-[#D4FF24]">Jainil</span>
      </p>
    </footer>
  );
};

export default CreditFooter;
