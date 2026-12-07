import { SITE_HOST } from './seo';

export const OG_ALT = 'Livio PG Near Me | Verified Paying Guest, Hostel & Co-Living';
export const OG_SIZE = { width: 1200, height: 630 };

export function OgImageBody() {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '72px',
        background:
          'linear-gradient(135deg, #0f172a 0%, #1e293b 45%, #4c1d95 100%)',
        color: '#ffffff',
        fontFamily: 'Inter, sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '72px',
            height: '72px',
            borderRadius: '20px',
            background: '#ffffff',
          }}
        >
          <svg viewBox="0 0 40 40" width="56" height="56" fill="none">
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
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '34px', fontWeight: 800 }}>Livio</span>
          <span style={{ fontSize: '22px', color: '#fda4af', fontWeight: 600 }}>
            PG Near Me
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <span style={{ fontSize: '76px', fontWeight: 800, lineHeight: 1.05 }}>
          Find a PG Near Me
        </span>
        <span style={{ fontSize: '32px', color: '#cbd5e1', fontWeight: 500 }}>
          Verified Paying Guest, Hostel &amp; Co-Living Stays
        </span>
        <div style={{ display: 'flex', gap: '14px', marginTop: '8px' }}>
          {['PG for Boys', 'PG for Girls', 'Student PG', 'Coliving PG'].map(
            (tag) => (
              <span
                key={tag}
                style={{
                  fontSize: '22px',
                  fontWeight: 600,
                  padding: '10px 22px',
                  borderRadius: '999px',
                  background: 'rgba(255,255,255,0.12)',
                  border: '1px solid rgba(255,255,255,0.25)',
                }}
              >
                {tag}
              </span>
            )
          )}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '24px',
          color: '#94a3b8',
          fontWeight: 600,
        }}
      >
        <span>{SITE_HOST}</span>
        <span>Search. Compare. Move in.</span>
      </div>
    </div>
  );
}
