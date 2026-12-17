import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  children: ReactNode;
}

const VARIANT_CLASSES = {
  primary:
    'bg-gradient-to-b from-[#ef233c] to-[#b91c1c] hover:from-[#f43f5e] hover:to-[#dc2626] text-white border border-[#fde047]/65 shadow-[0_3px_0_#6b0a14,0_6px_14px_rgba(0,0,0,0.35)]',
  secondary:
    'bg-[#162a4d]/95 hover:bg-[#1e3966] text-[#fff8e7] border border-[#e6a852]/40 shadow-sm',
  ghost: 'bg-transparent hover:bg-white/10 text-[#fff3d6] border border-transparent',
} as const;

const SIZE_CLASSES = {
  sm: 'px-3 py-1.5 text-xs rounded-xl',
  md: 'px-4 py-2 text-sm rounded-xl',
} as const;

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 font-bold transition active:translate-y-0.5 active:scale-95 disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
