import React from 'react';
import { cn } from '../../../lib/utils';

/**
 * Purpose-built lightweight 3D beveled SVG studio icons for every SidePanel tab.
 * Zero WebGL overhead — pure GPU-composited gradients, specular highlights, and soft shadows.
 */

export function PhotoStack3DIcon({ className, compact = false }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', compact ? 'size-7' : 'size-10', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s3d_photo_back" x1="8" y1="6" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B4256" />
          <stop offset="100%" stopColor="#161923" />
        </linearGradient>
        <linearGradient id="s3d_photo_front" x1="10" y1="10" x2="38" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A2F3D" />
          <stop offset="50%" stopColor="#151821" />
          <stop offset="100%" stopColor="#0B0D13" />
        </linearGradient>
        <linearGradient id="s3d_photo_mtn" x1="14" y1="22" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C8F135" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="s3d_lime_orb" x1="27" y1="26" x2="43" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6FF70" />
          <stop offset="55%" stopColor="#C8F135" />
          <stop offset="100%" stopColor="#7FA310" />
        </linearGradient>
      </defs>
      <g transform="rotate(-10 22 24)">
        <rect x="7" y="9" width="24" height="24" rx="6" fill="url(#s3d_photo_back)" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      </g>
      <rect x="12" y="11" width="26" height="26" rx="7" fill="url(#s3d_photo_front)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
      <path d="M16 12.5H34" stroke="rgba(255,255,255,0.45)" strokeWidth="1" strokeLinecap="round" />
      <circle cx="20.5" cy="19" r="2.3" fill="#FDE047" />
      <path d="M15.5 31L21.5 24.2L25.5 28.4L29 24.8L34.5 31H15.5Z" fill="url(#s3d_photo_mtn)" />
      <circle cx="35.5" cy="34.5" r="8.5" fill="url(#s3d_lime_orb)" stroke="#0A0C10" strokeWidth="2" />
      <path d="M35.5 31V38M32 34.5H39" stroke="#090B0E" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function VideoReel3DIcon({ className, compact = false }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', compact ? 'size-7' : 'size-10', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s3d_vid_body" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="55%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#070B14" />
        </linearGradient>
        <linearGradient id="s3d_cyan_orb" x1="26" y1="24" x2="44" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="55%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#0E7490" />
        </linearGradient>
      </defs>
      <rect x="7" y="10" width="32" height="24" rx="7" fill="url(#s3d_vid_body)" stroke="rgba(103,232,249,0.35)" strokeWidth="1.2" />
      <path d="M12 11.5H34" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeLinecap="round" />
      {/* Film sprocket holes */}
      <rect x="10.5" y="14" width="3" height="2.5" rx="0.8" fill="rgba(103,232,249,0.45)" />
      <rect x="10.5" y="20.5" width="3" height="2.5" rx="0.8" fill="rgba(103,232,249,0.45)" />
      <rect x="10.5" y="27" width="3" height="2.5" rx="0.8" fill="rgba(103,232,249,0.45)" />
      {/* Play triangle */}
      <path d="M21 17.5L29.5 22L21 26.5V17.5Z" fill="#67E8F9" />
      {/* 3D Cyan Plus Medallion */}
      <circle cx="35.5" cy="33.5" r="8.5" fill="url(#s3d_cyan_orb)" stroke="#070B14" strokeWidth="2" />
      <path d="M35.5 30V37M32 33.5H39" stroke="#04121A" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function KeyframeStart3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-9 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s3d_kf_start" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B2466" />
          <stop offset="55%" stopColor="#1A1230" />
          <stop offset="100%" stopColor="#0C0916" />
        </linearGradient>
        <linearGradient id="s3d_kf_diamond" x1="16" y1="14" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DDD6FE" />
          <stop offset="55%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect x="7" y="9" width="34" height="30" rx="8" fill="url(#s3d_kf_start)" stroke="rgba(167,139,250,0.45)" strokeWidth="1.2" />
      <path d="M13 10.5H35" stroke="rgba(255,255,255,0.42)" strokeWidth="1" strokeLinecap="round" />
      {/* Timeline bar */}
      <rect x="13" y="31.5" width="22" height="2.4" rx="1.2" fill="rgba(255,255,255,0.14)" />
      <rect x="13" y="31.5" width="8" height="2.4" rx="1.2" fill="#A78BFA" />
      {/* Start Keyframe Play/Diamond */}
      <path d="M21 15.5L30.5 21.5L21 27.5V15.5Z" fill="url(#s3d_kf_diamond)" />
      <rect x="16" y="16" width="2.5" height="11" rx="1.2" fill="#EDE9FE" />
    </svg>
  );
}

export function KeyframeEnd3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-9 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s3d_kf_end" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#12384C" />
          <stop offset="55%" stopColor="#0D1D2B" />
          <stop offset="100%" stopColor="#070D14" />
        </linearGradient>
        <linearGradient id="s3d_kf_end_gem" x1="16" y1="14" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="55%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#0891B2" />
        </linearGradient>
      </defs>
      <rect x="7" y="9" width="34" height="30" rx="8" fill="url(#s3d_kf_end)" stroke="rgba(34,211,238,0.45)" strokeWidth="1.2" />
      <path d="M13 10.5H35" stroke="rgba(255,255,255,0.42)" strokeWidth="1" strokeLinecap="round" />
      {/* Timeline bar filled to end */}
      <rect x="13" y="31.5" width="22" height="2.4" rx="1.2" fill="rgba(255,255,255,0.14)" />
      <rect x="27" y="31.5" width="8" height="2.4" rx="1.2" fill="#22D3EE" />
      {/* End Keyframe Diamond + Stop Bar */}
      <path d="M23 15L29.5 21.5L23 28L16.5 21.5L23 15Z" fill="url(#s3d_kf_end_gem)" />
      <rect x="31" y="16" width="2.5" height="11" rx="1.2" fill="#CFFAFE" />
    </svg>
  );
}

export function SubjectPortrait3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-9 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s3d_subj_bg" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A331C" />
          <stop offset="55%" stopColor="#141812" />
          <stop offset="100%" stopColor="#090B09" />
        </linearGradient>
        <linearGradient id="s3d_subj_fig" x1="16" y1="14" x2="32" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6FF70" />
          <stop offset="100%" stopColor="#94B816" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="32" height="32" rx="9" fill="url(#s3d_subj_bg)" stroke="rgba(200,241,53,0.42)" strokeWidth="1.2" />
      <path d="M14 9.5H34" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeLinecap="round" />
      {/* Subject head & shoulders */}
      <circle cx="24" cy="19.5" r="4.8" fill="url(#s3d_subj_fig)" />
      <path d="M15.5 34.5C15.5 29.6 19.3 26.5 24 26.5C28.7 26.5 32.5 29.6 32.5 34.5" stroke="url(#s3d_subj_fig)" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function MotionDriver3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-9 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s3d_drv_bg" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#143342" />
          <stop offset="55%" stopColor="#0D1924" />
          <stop offset="100%" stopColor="#070C12" />
        </linearGradient>
        <linearGradient id="s3d_drv_play" x1="18" y1="15" x2="34" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      {/* Motion trail ghost frame */}
      <rect x="6" y="12" width="26" height="24" rx="7" fill="rgba(34,211,238,0.12)" stroke="rgba(34,211,238,0.25)" strokeWidth="1" />
      {/* Main motion driver frame */}
      <rect x="11" y="9" width="31" height="30" rx="8" fill="url(#s3d_drv_bg)" stroke="rgba(34,211,238,0.48)" strokeWidth="1.2" />
      <path d="M16 10.5H37" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeLinecap="round" />
      {/* Kinetic speed lines + play */}
      <path d="M16 20H20M15 24H19M16 28H20" stroke="#67E8F9" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M23.5 18L33.5 24L23.5 30V18Z" fill="url(#s3d_drv_play)" />
    </svg>
  );
}

export function VideoRemix3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-10 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="s3d_rmx_bg" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#292D3B" />
          <stop offset="55%" stopColor="#141720" />
          <stop offset="100%" stopColor="#090B10" />
        </linearGradient>
        <linearGradient id="s3d_rmx_spark" x1="27" y1="24" x2="43" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6FF70" />
          <stop offset="55%" stopColor="#C8F135" />
          <stop offset="100%" stopColor="#84CC16" />
        </linearGradient>
      </defs>
      <rect x="7" y="10" width="32" height="25" rx="7.5" fill="url(#s3d_rmx_bg)" stroke="rgba(200,241,53,0.4)" strokeWidth="1.2" />
      <path d="M12 11.5H34" stroke="rgba(255,255,255,0.42)" strokeWidth="1" strokeLinecap="round" />
      {/* Play icon inside frame */}
      <path d="M19.5 17.5L28.5 22.5L19.5 27.5V17.5Z" fill="#E6FF70" />
      {/* 3D Magic Sparkle Medallion */}
      <circle cx="35.5" cy="34" r="8.5" fill="url(#s3d_rmx_spark)" stroke="#090B10" strokeWidth="2" />
      <path d="M35.5 29.5L36.7 32.8L40 34L36.7 35.2L35.5 38.5L34.3 35.2L31 34L34.3 32.8L35.5 29.5Z" fill="#090B10" />
    </svg>
  );
}

function Mode3DImageIcon({ src, alt, ring, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex size-10 shrink-0 overflow-hidden rounded-xl ring-1 bg-neutral-950 shadow-[0_6px_16px_rgba(0,0,0,0.65)]',
        ring,
        className
      )}
    >
      <img
        src={src}
        alt={alt}
        loading="eager"
        decoding="async"
        className="size-full object-cover scale-[1.18] select-none pointer-events-none"
      />
    </span>
  );
}

export function CinemaLens3DIcon({ className }) {
  return (
    <Mode3DImageIcon
      src="/media/cinema/modes/cinema-camera.jpg?v=2"
      alt="Cinema"
      ring="ring-[#c8f135]/45"
      className={className}
    />
  );
}

export function MultiRefStack3DIcon({ className }) {
  return (
    <Mode3DImageIcon
      src="/media/cinema/modes/drama-mode.jpg?v=2"
      alt="Drama"
      ring="ring-rose-400/45"
      className={className}
    />
  );
}

export function SeedanceSlate3DIcon({ className }) {
  return (
    <Mode3DImageIcon
      src="/media/cinema/modes/seedance-mode.jpg?v=2"
      alt="Seedance"
      ring="ring-amber-300/45"
      className={className}
    />
  );
}

export function TransitionMorph3DIcon({ className }) {
  return (
    <Mode3DImageIcon
      src="/media/cinema/modes/transition-mode.jpg?v=2"
      alt="Transition"
      ring="ring-violet-400/45"
      className={className}
    />
  );
}

export function VideoEdit3DIcon({ className }) {
  return (
    <Mode3DImageIcon
      src="/media/cinema/modes/edit-mode.jpg?v=2"
      alt="Edit"
      ring="ring-emerald-300/45"
      className={className}
    />
  );
}

export function MotionRig3DIcon({ className }) {
  return (
    <Mode3DImageIcon
      src="/media/cinema/modes/motion.webp"
      alt="Motion"
      ring="ring-rose-400/45"
      className={className}
    />
  );
}
