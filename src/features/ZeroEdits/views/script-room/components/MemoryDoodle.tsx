"use client";

import React from "react";

export function MemoryDoodle({
  category,
  className = "h-7 w-7 text-[#D5FF40]",
}: {
  category: string;
  className?: string;
}) {
  const shared = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2.1,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      {category === "work" ? (
        <>
          <path {...shared} d="M9 9c7-3 14-2 19 1v29c-5-4-12-4-19-1zM28 10c4-3 8-3 12-1v29c-4-2-8-2-12 1" />
          <path {...shared} d="M13 16c4-1 8-1 11 1M13 22c4-1 8-1 11 1M32 17l5-2M32 23l5-2" />
        </>
      ) : category === "travel" ? (
        <>
          <circle {...shared} cx="35" cy="12" r="5" />
          <path {...shared} d="M5 37l12-15 8 9 6-7 12 13zM7 41c10-3 24 4 35-1" />
          <path {...shared} d="M9 12c4-3 8-3 11 0" />
        </>
      ) : category === "personal" ? (
        <>
          <circle {...shared} cx="23" cy="16" r="7" />
          <path {...shared} d="M10 39c1-8 6-12 13-12s12 4 14 12" />
          <path {...shared} d="M35 13c3-4 9-1 7 4l-7 7-6-7c-2-4 3-7 6-4z" />
        </>
      ) : category === "family" ? (
        <>
          <path {...shared} d="M6 23L24 8l18 15M11 21v19h26V21" />
          <circle {...shared} cx="20" cy="27" r="3" />
          <circle {...shared} cx="29" cy="27" r="3" />
          <path {...shared} d="M15 37c1-4 3-6 5-6s4 2 5 6M25 37c1-4 2-6 4-6s4 2 5 6" />
        </>
      ) : category === "relationships" ? (
        <>
          <path {...shared} d="M24 39S7 29 9 18c1-8 11-9 15-2 4-7 14-6 15 2 2 11-15 21-15 21z" />
          <path {...shared} d="M5 12c2-3 5-4 8-3M35 7c3 0 6 2 8 5" />
        </>
      ) : (
        <>
          <path {...shared} d="M24 7l4 11 12 1-9 8 3 12-10-7-10 7 3-12-9-8 12-1z" />
          <path {...shared} d="M7 6l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
        </>
      )}
    </svg>
  );
}

