import React from 'react';

function Wave({ x, y, bars, color = '#1b1920' }) {
  return (
    <g stroke={color} strokeWidth="4">
      {bars.map((h, i) => (
        <path key={i} d={`M${x + i * 7} ${y - h / 2}v${h}`} />
      ))}
    </g>
  );
}
function Mic() {
  return (
    <>
      <rect x="42" y="9" width="29" height="44" rx="14" fill="currentColor" />
      <path d="M35 35a21.5 24 0 0 0 43 0M56 59v10m-12 0h24" stroke="currentColor" fill="none" />
      <path d="M43 24h10m-10 7h10m-10 7h10M70 24h-7m7 7h-7m7 7h-7" fill="none" />
      <path d="M50 17q4-5 10-3" stroke="white" />
    </>
  );
}
export default function VoiceArt({ mode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 80"
      stroke="#191820"
      strokeWidth="2.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="#fffaf0"
    >
      <ellipse cx="60" cy="70" rx="41" ry="4" fill="#000" opacity=".3" stroke="none" />
      {mode === 'tts' && (
        <>
          <g transform="rotate(-10 44 40)">
            <path d="M19 8h41l13 14v42H19z" />
            <path d="M60 8v15h13M29 24h20M29 33h32M29 42h22M29 51h12" fill="none" />
          </g>
          <path
            d="M65 27h29q14 0 14 15v5q0 13-15 13h-9L68 71V60h-3q-14 0-14-14v-5q0-14 14-14Z"
            fill="currentColor"
          />
          <Wave x={62} y={44} bars={[4, 12, 23, 10, 16, 5]} />
        </>
      )}
      {mode === 'clone' && (
        <>
          <g transform="translate(26 -2) rotate(13 56 40)" opacity=".65">
            <Mic />
          </g>
          <g transform="translate(-14 1) rotate(-10 56 40)">
            <Mic />
          </g>
          <path d="M14 11v12M8 17h12M105 45v8m-4-4h8" stroke="currentColor" />
        </>
      )}
      {mode === 'voice-changer' && (
        <>
          <g transform="rotate(-7 40 30)">
            <path d="M10 12h61v37H38L24 60V49H10z" />
            <Wave x={20} y={30} bars={[4, 14, 23, 11, 17, 7]} />
          </g>
          <g transform="rotate(7 80 45)">
            <path d="M49 29h61v33H98v10L83 62H49z" fill="currentColor" />
            <Wave x={59} y={45} bars={[6, 17, 9, 23, 13, 5, 9]} />
          </g>
          <path d="M78 10q14-2 20 9l-9-1m9 1 1-9" fill="none" stroke="currentColor" />
        </>
      )}
      {mode === 'audio-isolation' && (
        <>
          <path d="M9 40l5 6 5-20 4 30 3-17 5 6 4-12" fill="none" stroke="#eeebe3" />
          <circle cx="60" cy="41" r="28" fill="currentColor" />
          <Wave x={39} y={41} bars={[4, 17, 31, 10, 22, 12, 5]} />
          <path d="M91 5Q90 21 76 22q14 1 15 16 1-15 16-16Q92 21 91 5Zm10 39 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
        </>
      )}
      {mode === 'sfx' && (
        <>
          <path
            fill="currentColor"
            d="M14 32l22-3L30 8l22 13L65 4l5 19 32-13-14 23 24 8-26 8 9 20-27-12-16 17-4-18-31 10 14-18L6 45l17-6z"
          />
          <path d="M62 17 40 43h15l-4 22 27-32H63z" />
        </>
      )}
    </svg>
  );
}
