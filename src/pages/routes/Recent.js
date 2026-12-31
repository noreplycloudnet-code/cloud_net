import React from 'react';

const Recent = () => {
  return (
    <div className="p-6 h-full flex flex-col">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Recent</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">View your recently accessed files.</p>
      </div>
      <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 flex items-center justify-center flex-col transition-colors shadow-sm">
        <div className="text-slate-400 dark:text-slate-600 mb-4">
          <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        </div>
        <h3 className="text-lg font-medium text-slate-700 dark:text-slate-300">No Recent Activity</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 text-center max-w-sm">Files you open will automatically appear here for quick access.</p>
      </div>
    </div>
  );
};

export default Recent;
