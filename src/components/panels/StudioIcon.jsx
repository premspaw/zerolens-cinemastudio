import React, { useId } from 'react';

// A full-size silhouette, a recessed cut and a raised face share the same light.
const shapes = {
  edits: <>
    <path d="M2 10h20v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3Z"/>
    <g transform="rotate(-10 2 9)">
      <path d="M2 9V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v3Z"/>
      <path className="cut" d="m5 4 3 5h2.8l-3-5Zm8 0 3 5h2.8l-3-5Z"/>
    </g>
    <path className="cut" d="M10 12.3v6.4l5.6-3.2Z"/>
  </>,
  ai: <>
    <path d="M10 2C11.7 9.4 13.2 11 20 13c-6.8 1.6-8.5 3.3-10 9-1.6-5.7-3-7.4-9-9C7 11 8.6 9.4 10 2Z"/>
    <path className="facet" d="M10 2v11H1C7 11 8.6 9.4 10 2Zm0 11h10c-6.8 1.6-8.5 3.3-10 9Z"/>
    <path d="m19 1 1.2 3L23 5.2l-2.8 1.2L19 9.5l-1.3-3.1L15 5.2 17.7 4Z"/>
  </>,
  image: <>
    <rect x="2" y="3" width="20" height="17.5" rx="4"/>
    <rect className="cut" x="4.3" y="5.3" width="15.4" height="13" rx="2"/>
    <circle cx="8" cy="9" r="1.9"/>
    <path d="m4 16 4-3.5 3 2.4 4.6-5.3 4.5 5.2v4H4Z"/>
    <path className="facet" d="m15.6 9.6-1 9H8Z"/>
  </>,
  gallery: <>
    <rect x="2" y="2.5" width="9" height="9" rx="2.5"/>
    <rect x="13" y="2.5" width="9" height="9" rx="2.5"/>
    <rect x="2" y="13.5" width="9" height="9" rx="2.5"/>
    <rect x="13" y="13.5" width="9" height="9" rx="2.5"/>
    <circle className="cut" cx="6.5" cy="7" r="1.8"/>
    <path className="cut" d="m15.8 5.2 4 2.3-4 2.3Z"/>
  </>,
  ugc: <>
    <rect x="3" y="1.5" width="13.5" height="20" rx="3.5"/>
    <rect className="cut" x="5" y="4" width="9.5" height="13.5" rx="1.5"/>
    <path className="lit" strokeWidth="1.4" d="M9 19.4h2"/>
    <path className="cut" d="M7 10a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-5 3v-3a3 3 0 0 1-3-3Z"/>
    <path d="M8.5 10a1.7 1.7 0 0 1 1.7-1.7h9.6a1.7 1.7 0 0 1 1.7 1.7v6a1.7 1.7 0 0 1-1.7 1.7H15l-3.6 2v-2h-1.2A1.7 1.7 0 0 1 8.5 16Z"/>
    <path className="cut" d="M13.5 10.3v5.4l4.5-2.7Z"/>
  </>,
  avatar: <>
    <circle cx="12" cy="8" r="4.5"/>
    <path d="M4.5 20a7.6 6.3 0 0 1 15 0Z"/>
    <path className="lit" d="M2 7V4q0-2 2-2h3m10 0h3q2 0 2 2v3M2 16v3q0 2 2 2m18-5v3q0 2-2 2"/>
  </>,
  'living-avatar': <>
    <path d="M2 10a10 8 0 0 1 20 0v2a10 8 0 0 1-10 8H9l-5 2 1-4a9 8 0 0 1-3-6Z"/>
    <path className="cut" d="M5 10a7 5 0 0 1 14 0v2a7 5 0 0 1-14 0Z"/>
    <path className="lit" d="M9 10v2m6-2v2"/>
  </>,
  studio: <>
    <rect x="1.5" y="8" width="14" height="12.5" rx="3"/>
    <path d="m17 12 4.2-2.7q1.3-.9 1.3.8v8.4q0 1.7-1.3.8L17 16.6Z"/>
    <circle cx="5" cy="4.7" r="2.6"/><circle cx="12" cy="4.3" r="3"/>
    <path className="cut" d="M7 11v6l5-3Z"/>
  </>,
  'real-estate-studio': <>
    <path d="M1 10.7 11 2a1.5 1.5 0 0 1 2 0l10 8.7-1.9 2L12 5 2.9 12.7Z"/>
    <path d="m4.5 13 7.5-6.2 7.5 6.2v6a2 2 0 0 1-2 2H14v-7h-4v7H6.5a2 2 0 0 1-2-2Z"/>
  </>,
  marketing: <>
    <path d="M2 10q0-2 2-2h4v8H4q-2 0-2-2Zm7.5-2 10-5v18l-10-5ZM5 17h4l1 4H6Zm16-8q4 3 0 6Z"/>
    <path className="facet" d="m9.5 12 10-2v11l-10-5Z"/>
  </>,
  templates: <>
    <path d="M4 5.5 2.8 6q-1.6.6-1.2 2.5L4 19q.3 1.2 1.8 1.5L4.3 18ZM20 5.5l1.2.5q1.6.6 1.2 2.5L20 19q-.3 1.2-1.8 1.5l1.5-2.5Z"/>
    <rect x="6" y="1.5" width="12" height="21" rx="2.8"/>
    <path className="cut" d="M10 7.5v8l6-4Z"/>
    <path className="engrave" strokeWidth="1.5" d="M10 19h4"/>
  </>,
  remix: <>
    <path d="M12 2a10 10 0 0 1 8.8 5.2l1.8-1.4v5.7h-5.6l1.7-1.4A7 7 0 0 0 5.3 10.6L2.4 9.7A10 10 0 0 1 12 2Zm9.6 12.3A10 10 0 0 1 3.2 16.8l-1.8 1.4v-5.7H7l-1.7 1.4a7 7 0 0 0 13.4-.5Z"/>
    <path d="M9.6 8.3v7.4l6.2-3.7Z"/>
    <path className="cut" d="M11 10.7v2.6l2.2-1.3Z"/>
  </>,
  'brand-voice': <>
    <path d="M3 4 12 1l9 3v6c0 6-4 10-9 12-5-2-9-6-9-12Z"/>
    <path className="engrave" d="M7 10v2m3-5v8m4-9v10m3-7v4"/>
  </>,
  yourvoice: <>
    <rect x="7.5" y="1" width="9" height="13.5" rx="4.5"/>
    <path className="engrave" strokeWidth="1.5" d="M7.5 6h3m-3 3h3m3-3h3m-3 3h3"/>
    <path className="lit" strokeWidth="2.4" d="M4 10a8 8 0 0 0 16 0m-8 8v3m-3 0h6"/>
  </>,
  assets: <>
    <path d="M2 17V5a2 2 0 0 1 2-2h5l3 3h7q2 0 2 2v9Z"/>
    <path className="cut" d="M2 8h20v10H2Z"/>
    <path d="M1.5 11q0-1.4 1.5-1.4h18q1.5 0 1.5 1.4l-1.4 8q-.3 2-2.5 2H5.4q-2.2 0-2.5-2Z"/>
    <path className="engrave" d="M10 13h4"/>
  </>,
  learn: <>
    <path d="M1.5 4Q6 2 11 5v16q-5-3-9.5-1Zm21 0Q18 2 13 5v16q5-3 9.5-1Z"/>
    <path className="engrave" strokeWidth="1.5" d="m4.5 8 3.5.7m-3.5 3 3.5.7"/>
    <path className="cut" d="M16 4v9l2-2 2 1V3Z"/>
  </>,
  'mcp-connection': <>
    <circle cx="6.5" cy="12" r="4"/>
    <circle cx="17.5" cy="12" r="4"/>
    <rect x="9.5" y="10.4" width="5" height="3.2" rx="1.6"/>
    <circle className="cut" cx="6.5" cy="12" r="1.5"/>
    <circle className="cut" cx="17.5" cy="12" r="1.5"/>
  </>,
  admin: <>
    <path d="M2 4 12 1l10 3v6q0 8-10 12Q2 18 2 10Z"/>
    <path className="engrave" strokeWidth="2.6" d="m7 11 3.5 3.5 6.5-7"/>
  </>,
  settings: <>
    <path d="M9 1h6l.8 3 2 .9 3-.8 2.4 5-2.3 2v2l2.3 2-2.4 5-3-.9-2 .9L15 23H9l-.8-3-2-.9-3 .9-2.4-5 2.3-2v-2l-2.3-2 2.4-5 3 .9 2-.9Z"/>
    <circle className="cut" cx="12" cy="12" r="4.5"/>
  </>,
  credits: <>
    <path d="M13 1 3 14h8L9 23l12-14h-8l3-8Z"/>
    <path className="facet" d="M3 14h8l2-5Z"/>
  </>,
  more: <>
    <circle cx="5" cy="11.5" r="2.6"/><circle cx="12" cy="11.5" r="2.6"/><circle cx="19" cy="11.5" r="2.6"/>
  </>,
};

export function StudioIcon({ name, active, className }) {
  const id = useId();
  const face = `url(#${id})`;
  return (
    <svg aria-hidden="true" viewBox="0 0 24 25" className={`zl-glyph ${className}`}
      style={{ '--glyph-face': face }}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="8" y1="1" x2="13" y2="23">
          <stop stopColor={active ? '#f8ffbe' : 'var(--zl-pearl)'} />
          <stop offset=".45" stopColor={active ? 'var(--zl-accent)' : '#b3c1d5'} />
          <stop offset=".72" stopColor={active ? '#c6f238' : 'var(--zl-icon)'} />
          <stop offset="1" stopColor={active ? '#9fce16' : '#75859e'} />
        </linearGradient>
      </defs>
      <g fill={face} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {shapes[name]}
      </g>
    </svg>
  );
}
