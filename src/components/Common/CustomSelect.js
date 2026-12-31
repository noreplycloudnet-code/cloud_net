import React, { useState, useRef, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

/**
 * CustomSelect - Reusable, theme-aware premium dropdown component
 * 
 * Supports both:
 * 1. options prop: [{ value: '1', label: 'Option 1', icon: IconComponent, disabled: false }]
 * 2. children: <option value="1">Option 1</option>
 * 
 * Works seamlessly with both onValueChange(val) and standard React onChange(e)
 */
const renderIcon = (IconComp, className = "w-4 h-4") => {
  if (!IconComp) return null;
  if (React.isValidElement(IconComp)) {
    return IconComp;
  }
  if (typeof IconComp === 'function' || (typeof IconComp === 'object' && IconComp.$$typeof)) {
    const Component = IconComp;
    return <Component className={className} />;
  }
  if (typeof IconComp === 'string' || typeof IconComp === 'number') {
    return IconComp;
  }
  return null;
};

const CustomSelect = ({
  options,
  children,
  value,
  defaultValue,
  onChange,
  onValueChange,
  placeholder = 'Select an option...',
  disabled = false,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  name,
  id,
  label,
  error,
  icon: DefaultLeadingIcon,
}) => {
  const generatedId = useId();
  const selectId = id || generatedId;

  // 1. Normalize options from prop or children
  const normalizedOptions = React.useMemo(() => {
    if (options && Array.isArray(options)) {
      return options.map(opt => {
        if (typeof opt === 'string' || typeof opt === 'number') {
          return { value: opt, label: String(opt) };
        }
        return opt;
      });
    }

    if (children) {
      const parsed = [];
      React.Children.forEach(children, child => {
        if (React.isValidElement(child)) {
          if (child.type === 'option' || child.props?.value !== undefined) {
            parsed.push({
              value: child.props.value,
              label: child.props.children,
              icon: child.props.icon,
              disabled: child.props.disabled,
            });
          }
        }
      });
      return parsed;
    }

    return [];
  }, [options, children]);

  // 2. Uncontrolled vs Controlled state
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(
    defaultValue !== undefined ? defaultValue : normalizedOptions[0]?.value ?? ''
  );
  const currentValue = isControlled ? value : internalValue;

  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0 });
  const [openUpward, setOpenUpward] = useState(false);

  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  // Find currently selected option
  const selectedOption = normalizedOptions.find(opt => String(opt.value) === String(currentValue));

  // Compute fixed portal coordinates relative to viewport
  const updateCoords = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const menuMaxHeight = 260;
    const spaceBelow = window.innerHeight - rect.bottom;
    const shouldFlip = spaceBelow < menuMaxHeight && rect.top > menuMaxHeight;

    setOpenUpward(shouldFlip);
    setCoords({
      top: shouldFlip ? Math.max(8, rect.top - 6) : rect.bottom + 6,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
      width: rect.width,
    });
  };

  const toggleDropdown = () => {
    if (disabled) return;
    if (!isOpen) {
      updateCoords();
    }
    setIsOpen(prev => !prev);
  };

  // Close when clicking outside or scrolling
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target) &&
        buttonRef.current && !buttonRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen]);

  // Handle option selection
  const handleSelect = (option) => {
    if (option.disabled) return;

    if (!isControlled) {
      setInternalValue(option.value);
    }
    setIsOpen(false);

    // Call onValueChange if provided
    if (onValueChange) {
      onValueChange(option.value);
    }

    // Call standard React onChange if provided
    if (onChange) {
      const syntheticEvent = {
        target: { value: option.value, name: name || selectId },
        currentTarget: { value: option.value, name: name || selectId },
        preventDefault: () => {},
        stopPropagation: () => {},
      };
      onChange(syntheticEvent, option.value);
    }
  };

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (disabled) return;

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleDropdown();
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        updateCoords();
        setIsOpen(true);
      } else {
        const currentIndex = normalizedOptions.findIndex(o => String(o.value) === String(currentValue));
        const nextIndex = Math.min(normalizedOptions.length - 1, currentIndex + 1);
        if (normalizedOptions[nextIndex]) handleSelect(normalizedOptions[nextIndex]);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        updateCoords();
        setIsOpen(true);
      } else {
        const currentIndex = normalizedOptions.findIndex(o => String(o.value) === String(currentValue));
        const prevIndex = Math.max(0, currentIndex - 1);
        if (normalizedOptions[prevIndex]) handleSelect(normalizedOptions[prevIndex]);
      }
    }
  };

  const SelectedIcon = selectedOption?.icon || DefaultLeadingIcon;

  return (
    <div className={`relative w-full ${className}`}>
      {label && (
        <label 
          htmlFor={selectId}
          className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
        >
          {label}
        </label>
      )}

      {/* Hidden native input for forms */}
      <input 
        type="hidden" 
        name={name} 
        value={currentValue ?? ''} 
      />

      {/* Dropdown Trigger Button */}
      <button
        ref={buttonRef}
        id={selectId}
        type="button"
        disabled={disabled}
        onClick={toggleDropdown}
        onKeyDown={handleKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`w-full h-11 sm:h-12 px-3.5 sm:px-4 rounded-xl text-left flex items-center justify-between gap-2.5 transition-all duration-200 outline-none select-none ${
          disabled 
            ? 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700' 
            : isOpen 
              ? 'bg-white dark:bg-slate-900 border-primary-500 ring-2 ring-primary-500/25 shadow-sm' 
              : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/90 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 shadow-2xs'
        } border ${buttonClassName}`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {SelectedIcon && (
            <div className="shrink-0 text-slate-400 dark:text-slate-400">
              {renderIcon(SelectedIcon, "w-4 h-4 sm:w-4.5 sm:h-4.5")}
            </div>
          )}
          <span className={`text-sm truncate ${
            selectedOption 
              ? 'text-slate-800 dark:text-slate-100 font-medium' 
              : 'text-slate-400 dark:text-slate-500'
          }`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        <ChevronDown 
          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-primary-500' : 'text-slate-400 group-hover:text-slate-300'
          }`} 
        />
      </button>

      {/* Render Dropdown Menu in Portal */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          style={{
            position: 'fixed',
            top: openUpward ? 'auto' : `${coords.top}px`,
            bottom: openUpward ? `${window.innerHeight - coords.top}px` : 'auto',
            left: `${coords.left}px`,
            width: `${coords.width}px`,
          }}
          className={`max-h-64 overflow-y-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-2xl z-[99999] p-1.5 outline-none select-none animate-in fade-in zoom-in-95 duration-150 ${menuClassName}`}
        >
          {normalizedOptions.length === 0 ? (
            <div className="px-3 py-3 text-xs text-center text-slate-400 dark:text-slate-500">
              No options available
            </div>
          ) : (
            normalizedOptions.map((option) => {
              const isSelected = String(option.value) === String(currentValue);
              const OptionIcon = option.icon;

              return (
                <div
                  key={String(option.value)}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(option)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm cursor-pointer transition-colors duration-150 ${
                    option.disabled 
                      ? 'opacity-40 cursor-not-allowed' 
                      : isSelected 
                        ? 'bg-primary-50 dark:bg-primary-950/50 text-primary-600 dark:text-primary-400 font-semibold shadow-2xs' 
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {OptionIcon && (
                      <div className={`shrink-0 ${
                        isSelected 
                          ? 'text-primary-500 dark:text-primary-400' 
                          : 'text-slate-400 dark:text-slate-400'
                      }`}>
                        {renderIcon(OptionIcon, "w-4 h-4")}
                      </div>
                    )}
                    <span className="truncate">{option.label}</span>
                  </div>

                  {isSelected && (
                    <Check className="w-4 h-4 shrink-0 text-primary-500 dark:text-primary-400 ml-1.5" />
                  )}
                </div>
              );
            })
          )}
        </div>,
        document.body
      )}

      {error && (
        <p className="mt-1 text-xs text-red-500 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};

export default CustomSelect;
