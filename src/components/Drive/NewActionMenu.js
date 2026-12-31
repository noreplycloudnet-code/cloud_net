import React, { useState, useRef, useEffect } from 'react';
import { Plus, FolderPlus, FileUp, FolderUp } from 'lucide-react';
import { useUpload } from '../../contexts/UploadContext';

const NewActionMenu = ({ onCreateFolder, currentFolderId, onUploadComplete }) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  
  const { uploadFiles, uploadFolder } = useUpload();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const handleFileUpload = (e) => {
    const files = e.target.files;
    if (!files.length) return;

    setIsOpen(false);
    uploadFiles(files, currentFolderId, onUploadComplete);
    if (fileInputRef.current) fileInputRef.current.value = null;
  };

  const handleFolderUpload = (e) => {
    const files = e.target.files;
    if (!files.length) return;

    setIsOpen(false);
    uploadFolder(files, currentFolderId, onUploadComplete);
    if (folderInputRef.current) folderInputRef.current.value = null;
  };

  return (
    <div className="relative" ref={menuRef}>
      
      {/* Hidden inputs */}
      <input type="file" multiple ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
      <input type="file" webkitdirectory="" directory="" ref={folderInputRef} className="hidden" onChange={handleFolderUpload} />

      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center px-4 py-2 sm:px-5 sm:py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-xl sm:rounded-2xl font-semibold text-xs sm:text-sm transition-all shadow-md shadow-primary-500/25 hover:shadow-lg hover:shadow-primary-500/35 shrink-0 cursor-pointer"
      >
        <Plus className="w-4 h-4 sm:w-5 sm:h-5 mr-1.5 sm:mr-2 text-[#D4FF24]" />
        New
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-52 sm:w-56 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 py-2">
          <button onClick={() => { setIsOpen(false); onCreateFolder(); }} className="w-full flex items-center px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <FolderPlus className="w-5 h-5 mr-3 text-primary-400" /> New folder
          </button>
          <div className="border-t border-slate-200 dark:border-slate-800 my-1"></div>
          <button onClick={() => fileInputRef.current?.click()} className="w-full flex items-center px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <FileUp className="w-5 h-5 mr-3 text-primary-400" /> File upload
          </button>
          <button onClick={() => folderInputRef.current?.click()} className="w-full flex items-center px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <FolderUp className="w-5 h-5 mr-3 text-primary-400" /> Folder upload
          </button>
        </div>
      )}
    </div>
  );
};

export default NewActionMenu;
