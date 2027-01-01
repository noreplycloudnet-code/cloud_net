import React from 'react';

const SIZE_CLASSES = {
  xs: 'w-4 h-4',
  sm: 'w-6 h-6',
  md: 'w-20 h-20',
  lg: 'w-40 sm:w-52 h-auto',
};

const CloudLoader = ({ size = 'md', fullscreen = false, text = '', className = '' }) => {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  const logo = (
    <span className={`inline-flex flex-col items-center justify-center gap-3 select-none ${className}`}>
      <img
        src="/logo-icon.png"
        alt="Loading..."
        draggable={false}
        className={`cloudnet-shine-loader ${sizeClass} object-contain pointer-events-none`}
      />
      {text ? (
        <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-300">
          {text}
        </span>
      ) : null}
    </span>
  );

  if (fullscreen) {
    return (
      <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
        {logo}
      </div>
    );
  }

  return logo;
};

export default CloudLoader;
