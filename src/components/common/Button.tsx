import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'ccb-btn-sheen bg-white text-[#050507] font-bold hover:bg-[#E2E8F0] active:scale-[0.98] shadow-[0_6px_22px_rgba(255,255,255,0.12)] disabled:bg-[#27272A] disabled:text-[#71717A] disabled:shadow-none',
  secondary:
    'bg-[#13151B] text-[#F8FAFC] font-semibold border border-white/14 hover:bg-[#1A1D26] hover:border-white/28 active:scale-[0.98] disabled:opacity-45',
  ghost:
    'bg-transparent text-[#94A3B8] font-medium hover:text-white hover:bg-white/6 disabled:opacity-45',
  danger:
    'bg-[#F43F5E]/15 text-[#FDA4AF] font-semibold border border-[#F43F5E]/40 hover:bg-[#F43F5E]/25 hover:text-white active:scale-[0.98] disabled:opacity-45',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 text-xs rounded-lg gap-1.5',
  md: 'min-h-[44px] px-5 text-sm rounded-xl gap-2',
  lg: 'min-h-[50px] px-6 text-sm rounded-xl gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
