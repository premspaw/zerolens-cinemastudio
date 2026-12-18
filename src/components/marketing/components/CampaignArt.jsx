import React from 'react';

export function CampaignArt() {
  return (
    <svg aria-hidden="true" width="44" height="32" viewBox="0 0 66 48"
      fill="#fffaf0" stroke="#191820" strokeWidth="2.4" strokeLinejoin="round">
      <rect x="8" y="7" width="35" height="33" rx="5" fill="#c8f135" transform="rotate(-12 25 23)" />
      <g transform="rotate(7 33 25)">
        <rect x="16" y="9" width="36" height="34" rx="5" />
        <path d="M21 33l9-12 7 8 4-4 6 8z" fill="#a490ff" />
        <circle cx="40" cy="18" r="3.5" fill="#ffc856" />
        <path d="M22 38h14" strokeLinecap="round" />
      </g>
      <path className="campaign-glint" fill="#c8f135" d="M54 1q1 10 10 11-9 1-10 11-1-10-10-11Q53 11 54 1Z" />
    </svg>
  );
}
