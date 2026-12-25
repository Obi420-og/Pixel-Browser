import { useId } from 'react';

export function PixelMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  const gradientId = `pixel-mark-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="6" x2="33" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e8e2ff" />
          <stop offset="0.3" stopColor="#b39cff" />
          <stop offset="0.68" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="#0d0d17" />
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10.5"
        stroke="rgba(255,255,255,0.13)"
        strokeWidth="1"
      />
      <g fill={`url(#${gradientId})`}>
        <rect x="10" y="9" width="4" height="4" rx="1.15" />
        <rect x="15" y="9" width="4" height="4" rx="1.15" />
        <rect x="20" y="9" width="4" height="4" rx="1.15" />
        <rect x="25" y="9" width="4" height="4" rx="1.15" />
        <rect x="10" y="14" width="4" height="4" rx="1.15" />
        <rect x="25" y="14" width="4" height="4" rx="1.15" />
        <rect x="10" y="19" width="4" height="4" rx="1.15" />
        <rect x="15" y="19" width="4" height="4" rx="1.15" />
        <rect x="20" y="19" width="4" height="4" rx="1.15" />
        <rect x="25" y="19" width="4" height="4" rx="1.15" />
        <rect x="10" y="24" width="4" height="4" rx="1.15" />
        <rect x="10" y="29" width="4" height="4" rx="1.15" />
      </g>
      <rect x="30" y="29" width="4" height="4" rx="1.15" fill="#22d3ee" fillOpacity="0.95" />
    </svg>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return <span className={`wordmark ${className}`}>pixel</span>;
}
