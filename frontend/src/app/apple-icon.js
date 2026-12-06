import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/**
 * Generates apple-touch-icon PNG dynamically from the icon.svg artwork.
 */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#ffffff',
          borderRadius: '40px',
        }}
      >
        <svg viewBox="0 0 40 40" width="144" height="144" fill="none">
          <path
            d="M20 6.5L8 16.5C7 17.3 6.5 18.5 6.5 19.8V30C6.5 32 8 33.5 10 33.5H30C32 33.5 33.5 32 33.5 30V19.8C33.5 18.5 33 17.3 32 16.5L20 6.5Z"
            stroke="#E00B41"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20 15C17.5 15 15.5 17 15.5 19.5C15.5 23 20 26.5 20 26.5C20 26.5 24.5 23 24.5 19.5C24.5 17 22.5 15 20 15Z"
            fill="#FF385C"
          />
          <circle cx="20" cy="19.5" r="1.8" fill="#ffffff" />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
