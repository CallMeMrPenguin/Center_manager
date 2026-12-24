import React from 'react';

interface ZaloIconProps {
  size?: number;
  className?: string;
}

export const ZaloIcon: React.FC<ZaloIconProps> = ({ size = 16, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="44" height="44" rx="12" fill="#0068FF" />
    <path
      d="M24 10C15.7 10 9 15.8 9 23C9 26.8 10.9 30.2 14 32.6L12.6 38L18.4 35.1C20.2 35.7 22.1 36 24 36C32.3 36 39 30.2 39 23C39 15.8 32.3 10 24 10Z"
      fill="#FFFFFF"
    />
    <text
      x="24"
      y="26.5"
      textAnchor="middle"
      fill="#0068FF"
      fontSize="11.5"
      fontWeight="900"
      fontFamily="Arial, Helvetica, sans-serif"
      letterSpacing="-0.4"
    >
      Zalo
    </text>
  </svg>
);
