import React from 'react';

interface ProTorkLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'full' | 'icon' | 'horizontal';
  lightMode?: boolean;
}

export const ProTorkLogo: React.FC<ProTorkLogoProps> = ({
  className = '',
  size = 'md',
  variant = 'full',
  lightMode = false,
}) => {
  const heightMap = {
    sm: 'h-6 sm:h-7',
    md: 'h-[30px]',
    lg: 'h-12 sm:h-14',
    xl: 'h-14 sm:h-16',
  };

  const iconSizes = {
    sm: 'w-10 h-6 sm:w-11 sm:h-7',
    md: 'w-12 h-[30px]',
    lg: 'w-20 h-12 sm:w-24 sm:h-14',
    xl: 'w-24 h-14 sm:w-28 sm:h-16',
  };

  const fillWordmark = lightMode ? '#09090b' : '#FFFFFF';

  return (
    <div className={`inline-flex items-center space-x-2.5 select-none max-w-full ${heightMap[size]} ${className}`}>
      {/* Official Pro Tork Emblem */}
      <div className={`relative flex items-center justify-center shrink-0 ${iconSizes[size]}`}>
        <img
          src="/assets/aistudio/image_9701b1f8.png"
          alt="Pro Tork"
          className={`w-full h-full object-contain ${lightMode ? '' : 'mix-blend-screen'}`}
        />
      </div>

      {variant !== 'icon' && (
        <svg
          viewBox="0 0 385 68"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-full w-auto shrink-0"
          aria-label="PRO TORK Racing Development"
        >
          {/* PRO TORK (Eurostile-style Wide Slanted Racing Wordmark) */}
          <g transform="translate(14, 10) skewX(-16)" fill={fillWordmark} fillRule="evenodd">
            {/* P */}
            <path d="M 0 0 H 35 Q 42 0 42 7 V 16 Q 42 23 35 23 H 10 V 34 H 0 Z M 10 7.5 H 30 Q 32.5 7.5 32.5 10 V 13 Q 32.5 15.5 30 15.5 H 10 Z" />
            {/* R */}
            <path
              transform="translate(49, 0)"
              d="M 0 0 H 35 Q 42 0 42 7 V 15 Q 42 21 35 22 L 42 34 H 31 L 24 22 H 10 V 34 H 0 Z M 10 7.5 H 30 Q 32.5 7.5 32.5 10 V 12.5 Q 32.5 15 30 15 H 10 Z"
            />
            {/* O */}
            <path
              transform="translate(98, 0)"
              d="M 8 0 H 36 Q 44 0 44 8 V 26 Q 44 34 36 34 H 8 Q 0 34 0 26 V 8 Q 0 0 8 0 Z M 12 8 H 32 Q 34 8 34 10 V 24 Q 34 26 32 26 H 12 Q 10 26 10 24 V 10 Q 10 8 12 8 Z"
            />
            {/* T */}
            <path transform="translate(158, 0)" d="M 0 0 H 44 V 8 H 27 V 34 H 17 V 8 H 0 Z" />
            {/* O */}
            <path
              transform="translate(209, 0)"
              d="M 8 0 H 36 Q 44 0 44 8 V 26 Q 44 34 36 34 H 8 Q 0 34 0 26 V 8 Q 0 0 8 0 Z M 12 8 H 32 Q 34 8 34 10 V 24 Q 34 26 32 26 H 12 Q 10 26 10 24 V 10 Q 10 8 12 8 Z"
            />
            {/* R */}
            <path
              transform="translate(260, 0)"
              d="M 0 0 H 35 Q 42 0 42 7 V 15 Q 42 21 35 22 L 42 34 H 31 L 24 22 H 10 V 34 H 0 Z M 10 7.5 H 30 Q 32.5 7.5 32.5 10 V 12.5 Q 32.5 15 30 15 H 10 Z"
            />
            {/* K */}
            <path
              transform="translate(309, 0)"
              d="M 0 0 H 10 V 14 L 29 0 H 42 L 21 16 L 43 34 H 30 L 10 18 V 34 H 0 Z"
            />
          </g>

          {/* TM superscript */}
          <text
            x="368"
            y="16"
            fill={fillWordmark}
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="800"
            fontSize="7"
          >
            TM
          </text>

          {/* RACING DEVELOPMENT */}
          <g transform="translate(358, 59) scale(1.16, 0.9) skewX(-16)">
            <text
              x="0"
              y="0"
              textAnchor="end"
              fill={fillWordmark}
              fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
              fontWeight="800"
              fontSize="11"
              letterSpacing="1.8"
            >
              RACING DEVELOPMENT
            </text>
          </g>
        </svg>
      )}
    </div>
  );
};
