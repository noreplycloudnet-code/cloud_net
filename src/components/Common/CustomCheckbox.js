import React, { forwardRef, useRef } from 'react';
import { Check, Minus } from 'lucide-react';

/**
 * Unified Custom Checkbox Component
 * Consistent across list view, grid view, modals, and tables in both Light & Dark modes.
 *
 * @param {boolean|'indeterminate'} checked - Whether the checkbox is checked or indeterminate
 * @param {boolean} indeterminate - Explicit indeterminate state (e.g. for table header "select all")
 * @param {function} onChange - Callback (newChecked: boolean, event: React.SyntheticEvent)
 * @param {boolean} disabled - Whether the checkbox is disabled
 * @param {'sm'|'md'|'lg'} size - Visual size variant ('sm': 16px, 'md': 18px, 'lg': 20px)
 * @param {boolean} showOnHover - If true and unchecked, hides until parent group is hovered (for grid cards)
 * @param {string} className - Additional outer wrapper classes
 * @param {React.ReactNode} label - Optional text/node label alongside the checkbox
 * @param {string} title - Tooltip text
 */
const CustomCheckbox = forwardRef(({
  checked = false,
  indeterminate = false,
  onChange,
  disabled = false,
  size = 'md',
  showOnHover = false,
  className = '',
  label,
  title,
  id,
  ...props
}, ref) => {
  const innerRef = useRef(null);
  const inputRef = ref || innerRef;

  const isIndeterminate = indeterminate || checked === 'indeterminate';
  const isChecked = Boolean(checked) && !isIndeterminate;

  const handleClick = (e) => {
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    if (disabled) return;
    if (onChange) {
      onChange(!isChecked, e);
    }
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === ' ' || e.key === 'Enter') {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      if (onChange) {
        onChange(!isChecked, e);
      }
    }
  };

  const sizeClasses = {
    sm: 'w-4 h-4 rounded-[5px]',
    md: 'w-[18px] h-[18px] rounded-[6px]',
    lg: 'w-5 h-5 rounded-[6px]',
  }[size] || 'w-[18px] h-[18px] rounded-[6px]';

  const iconSizes = {
    sm: 'w-3 h-3',
    md: 'w-3.5 h-3.5',
    lg: 'w-4 h-4',
  }[size] || 'w-3.5 h-3.5';

  const visibilityClass = showOnHover
    ? (isChecked || isIndeterminate
        ? 'opacity-100'
        : 'opacity-70 sm:opacity-0 sm:group-hover:opacity-100 group-hover/checkbox:opacity-100')
    : '';

  return (
    <div
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={disabled ? -1 : 0}
      role="checkbox"
      aria-checked={isIndeterminate ? 'mixed' : isChecked}
      aria-disabled={disabled}
      title={title}
      className={`relative inline-flex items-center select-none cursor-pointer outline-none group/checkbox transition-opacity duration-150 ${visibilityClass} ${
        disabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''
      } ${className}`}
      {...props}
    >
      {/* Hidden real input for form compatibility & accessibility */}
      <input
        type="checkbox"
        id={id}
        ref={inputRef}
        checked={isChecked}
        disabled={disabled}
        readOnly
        tabIndex={-1}
        className="sr-only"
        aria-hidden="true"
      />

      {/* Visual Box */}
      <div
        className={`relative flex items-center justify-center shrink-0 transition-all duration-150 ease-out border ${sizeClasses} ${
          isChecked || isIndeterminate
            ? 'bg-primary-500 border-primary-500 text-white shadow-xs shadow-primary-500/25 scale-100'
            : 'border-slate-300 dark:border-slate-600 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs hover:border-primary-400 dark:hover:border-primary-400 hover:bg-slate-50 dark:hover:bg-slate-800'
        } group-active/checkbox:scale-95 focus-visible:ring-2 focus-visible:ring-primary-500/50`}
      >
        {isChecked && (
          <Check
            strokeWidth={3}
            className={`${iconSizes} text-white animate-in zoom-in-50 duration-150`}
          />
        )}
        {isIndeterminate && (
          <Minus
            strokeWidth={3}
            className={`${iconSizes} text-white animate-in zoom-in-50 duration-150`}
          />
        )}
      </div>

      {label && (
        <span className="ml-2 text-sm text-slate-700 dark:text-slate-300 group-hover/checkbox:text-slate-900 dark:group-hover/checkbox:text-white transition-colors">
          {label}
        </span>
      )}
    </div>
  );
});

CustomCheckbox.displayName = 'CustomCheckbox';
export default CustomCheckbox;
