import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  icon: Icon,
  className = '',
  ...props
}) {
  const baseStyles = 'inline-flex items-center justify-center font-mono font-semibold rounded transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed';

  const variants = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 focus:ring-[#7aa2f7]',
    secondary: 'bg-zinc-200 hover:bg-zinc-300 text-zinc-900 dark:bg-[#24283b] dark:hover:bg-[#292e42] dark:text-[#c0caf5] border border-zinc-300 dark:border-[#292e42] focus:ring-[#7aa2f7]',
    outline: 'border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-800 dark:text-[#c0caf5] bg-white dark:bg-[#1a1b26] focus:ring-[#7aa2f7]',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white dark:bg-[#f7768e] dark:text-[#1a1b26] focus:ring-[#f7768e]',
    ghost: 'hover:bg-zinc-200 dark:hover:bg-[#24283b] text-zinc-700 dark:text-[#c0caf5] focus:ring-[#7aa2f7]',
  };

  const sizes = {
    sm: 'text-xs px-2.5 py-1 gap-1.5',
    md: 'text-xs px-3.5 py-2 gap-2',
    lg: 'text-sm px-4 py-2.5 gap-2',
  };

  return (
    <button
      className={`${baseStyles} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : Icon ? (
        <Icon className="w-3.5 h-3.5" />
      ) : null}
      {children}
    </button>
  );
}
