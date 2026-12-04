import React from 'react';
import { useNoelStore } from '../../stores/noelStore';
import { NoelSantaHatSvg } from './NoelOverlay';

interface BrandLogoProps {
  showSubtitle?: boolean;
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  showSubtitle = true,
  compact = false,
}) => {
  const isNoel = useNoelStore((s) => s.isNoel);

  return (
    <>
      <span className="relative inline-flex items-center justify-center flex-shrink-0 -rotate-6 group-hover:rotate-[8deg] group-hover:scale-105 transition-transform duration-300 ease-out">
        {isNoel && (
          <NoelSantaHatSvg
            className={`${
              compact ? 'w-7 h-5 -top-3' : 'w-8 h-6 -top-3.5'
            } absolute left-1/2 -translate-x-1/2 pointer-events-none z-10 drop-shadow-xs`}
          />
        )}
        <span
          aria-hidden="true"
          className={`grid place-items-center ${
            compact ? 'w-11 h-11' : 'w-11 h-11 sm:w-12 sm:h-12'
          } rounded-full border-2 border-primary bg-canvas text-ink-deep overflow-hidden`}
        >
        <svg
          viewBox="-60 -150 120 120"
          width="44"
          height="44"
          className={compact ? 'w-10 h-10' : 'w-10 h-10 sm:w-11 sm:h-11'}
        >
          <g
            fill="none"
            stroke="currentColor"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d="M-30 -108 C-40 -116 -44 -128 -40 -142 C-32 -133 -22 -126 -13 -118 Z"
              className="fill-canvas stroke-primary"
            />
            <path
              d="M18 -118 C26 -128 36 -134 47 -137 C45 -124 41 -114 32 -105 Z"
              className="fill-canvas stroke-primary"
            />
            <path
              d="M-47 -28 C-56 -56 -56 -74 -44 -94 C-34 -114 -14 -122 2 -122 C22 -122 42 -112 50 -92 C60 -72 58 -54 50 -28 Z"
              className="fill-canvas stroke-primary"
            />
            <circle cx="-16" cy="-97" r="5" fill="currentColor" stroke="none" />
            <circle cx="14" cy="-99" r="5" fill="currentColor" stroke="none" />
            <path d="M-11 -84 C-5 -79 5 -79 11 -85" />
          </g>
          {/* Ký tự N dạng sticker viền kép to, rõ nét bên trong khung tròn logo */}
          <g transform="translate(-26, -77) scale(1.18)">
            <path
              d="M9 34 V10 H17 L27 23.5 V10 H35 V34 H27 L17 20.5 V34 Z"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="8.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d="M9 34 V10 H17 L27 23.5 V10 H35 V34 H27 L17 20.5 V34 Z"
              className="fill-canvas stroke-canvas"
              strokeWidth="4.8"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d="M9 34 V10 H17 L27 23.5 V10 H35 V34 H27 L17 20.5 V34 Z"
              fill="currentColor"
            />
          </g>
        </svg>
        </span>
      </span>
      <div className="flex flex-col min-w-0">
        <span
          className={`${
            compact ? 'text-lg' : 'text-base sm:text-lg'
          } font-bold tracking-tight text-ink-deep leading-none`}
        >
          Next<span className="text-primary">Gen</span>
        </span>
        {showSubtitle && (
          <span className="text-[10px] text-steel font-medium hidden sm:block mt-0.5 truncate">
            Thiết bị di động chính hãng
          </span>
        )}
      </div>
    </>
  );
};
