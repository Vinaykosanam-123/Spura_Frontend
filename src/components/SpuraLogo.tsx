import React from 'react';

export interface SpuraLogoProps {
  variant?: 'full' | 'icon';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  badge?: string;
  className?: string;
}

const FULL_HEIGHT_CLS: Record<NonNullable<SpuraLogoProps['size']>, string> = {
  sm: 'h-7 w-auto',
  md: 'h-9 w-auto',
  lg: 'h-11 w-auto',
  xl: 'h-14 w-auto',
};

const ICON_SIZE_CLS: Record<NonNullable<SpuraLogoProps['size']>, string> = {
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
  xl: 'h-12 w-12',
};

export default function SpuraLogo({
  variant = 'full',
  size = 'md',
  badge,
  className = '',
}: SpuraLogoProps) {
  const isIcon = variant === 'icon';
  const darkSrc = isIcon ? '/spura-icon.png' : '/spura-logo.png';
  const lightSrc = isIcon ? '/spura-icon-light.png' : '/spura-logo-light.png';
  const dimCls = isIcon ? ICON_SIZE_CLS[size] : FULL_HEIGHT_CLS[size];

  return (
    <span className={`inline-flex items-center gap-2 shrink-0 select-none ${className}`.trim()}>
      {/* Dark mode logo (white & metallic silver chevrons + vibrant amber-orange apex) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={darkSrc}
        alt="SPURA — Code | Practice | Placement"
        className={`hidden dark:block object-contain ${dimCls}`}
        draggable={false}
      />
      {/* Light mode logo (carbon-slate chevrons & wordmark + vibrant amber-orange apex) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={lightSrc}
        alt="SPURA — Code | Practice | Placement"
        className={`block dark:hidden object-contain ${dimCls}`}
        draggable={false}
      />
      {badge ? (
        <span className="hidden sm:inline-block text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
          {badge}
        </span>
      ) : null}
    </span>
  );
}
