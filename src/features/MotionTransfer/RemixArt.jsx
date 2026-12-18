import React from 'react';

function Portrait({ after }) {
  return (
    <g>
      {after && <path d="M11 55Q-2 44 7 28Q4 5 26 4Q50 4 47 27Q57 47 42 55Z" fill="#392632" />}
      <path d="M2 65Q4 43 26 43T50 65Z" fill={after ? 'currentColor' : '#84889c'} />
      <path d="M20 38v10q6 10 12 0V38" fill={after ? '#bc6e48' : '#ffc998'} />
      <path d="M11 22Q12 6 26 6T41 22V28Q40 42 26 44Q12 42 11 28Z" fill={after ? '#e79966' : '#ffd0a0'} />
      {after ? (
        <path d="M10 26Q6 6 25 5Q45 4 43 26Q30 21 28 12Q24 22 10 26Z" fill="#392632" />
      ) : (
        <path d="M10 26Q1 14 11 10Q17-1 34 6Q50 5 42 26L36 16Q24 22 15 17Z" fill="#43485d" />
      )}
      <path d="M20 27v2m12-2v2m-10 6q4 4 8 0" fill="none" />
      {after ? (
        <path d="M11 33v5m31-5v5" stroke="#ffe28a" strokeWidth="3" />
      ) : (
        <g fill="#ffffff50">
          <circle cx="19" cy="28" r="6" />
          <circle cx="33" cy="28" r="6" />
        </g>
      )}
      <path d="M12 59v6m28-6v6" fill="none" />
    </g>
  );
}

function Landscape({ after }) {
  return (
    <g>
      <rect width="54" height="62" rx="7" fill={after ? 'currentColor' : '#a2aec5'} />
      <circle cx="37" cy="17" r="9" fill={after ? '#ffd074' : '#ffedc8'} />
      {after ? (
        <g>
          <path d="M1 38L17 19L29 36L38 28L53 43V52H1Z" fill="#478d91" />
          <path d="M10 27L17 19L24 29L17 26L15 29Z" fill="#fff8eb" />
          <path d="M1 40Q25 48 53 39V55Q53 61 47 61H7Q1 61 1 55Z" fill="#3383ba" />
          <path d="M11 47h16m3 5h14m-26 3h6" stroke="#fff8eb" />
        </g>
      ) : (
        <g>
          <path d="M1 55V24h13V13h12v23h11v-8h16v27q0 6-7 6H7q-6 0-6-6Z" fill="#505870" />
          <path d="M6 32h3m-3 7h3m10-18h2m-2 8h2m-2 8h2m22 0h4m-4 7h4M9 51h16" stroke="#ffecb9" />
        </g>
      )}
    </g>
  );
}

function Product({ after }) {
  return (
    <g>
      <ellipse cx="27" cy="58" rx="22" ry="4" fill="#16161a" opacity=".5" />
      {after ? (
        <g>
          <rect x="20" y="3" width="14" height="18" rx="3" fill="#ffedc8" />
          <rect x="17" y="14" width="20" height="8" rx="2" fill="#af662a" />
          <path d="M17 21h20q9 4 9 13v17q0 7-7 7H15q-7 0-7-7V34q0-9 9-13Z" fill="currentColor" />
          <path d="M27 26q2 10 12 12-10 2-12 13-2-11-12-13 10-2 12-12Z" fill="#fff9e6" />
          <path d="M14 30v4m26 10v8" stroke="white" />
        </g>
      ) : (
        <g>
          <rect x="12" y="6" width="30" height="52" rx="6" fill="#a7b2c9" />
          <rect x="11" y="4" width="32" height="7" rx="3" fill="#e5e9f0" />
          <path d="M12 26L42 16V38L12 48Z" fill="#fff5e3" />
          <path d="M21 34l12-4" />
        </g>
      )}
    </g>
  );
}

export default function RemixArt({ kind }) {
  const Sketch = { person: Portrait, location: Landscape, object: Product }[kind];
  return (
    <svg
      className="rm-art"
      viewBox="0 0 164 84"
      aria-hidden="true"
      stroke="#1b1822"
      strokeWidth="2.2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g transform="translate(5 12) rotate(-6 26 30)">
        <Sketch after={false} />
      </g>
      <path d="M64 42H97M86 31l11 11-11 11" fill="none" stroke="currentColor" strokeWidth="5" />
      <g transform="translate(104 9) rotate(6 26 30)">
        <Sketch after />
      </g>
      <path d="M99 4q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10Z" fill="#fff8df" stroke="none" />
    </svg>
  );
}

export function FilmArt() {
  return (
    <svg
      viewBox="0 0 116 84"
      width="90"
      aria-hidden="true"
      stroke="#19191e"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g transform="rotate(-8 56 42)">
        <rect x="14" y="20" width="82" height="54" rx="7" fill="#828999" />
        <rect x="20" y="13" width="82" height="54" rx="7" fill="#d5ff62" />
        <path d="M21 23h80M21 57h80M30 18h61M30 62h61" strokeDasharray="5 6" />
        <path d="M54 29v22l19-11Z" fill="#fffbe9" />
      </g>
    </svg>
  );
}
