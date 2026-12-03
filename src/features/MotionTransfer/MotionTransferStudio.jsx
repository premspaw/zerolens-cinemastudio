import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Video,
  Sparkles,
  Play,
  Pause,
  Download,
  RefreshCw,
  Check,
  AlertCircle,
  Loader2,
  Trash2,
  Columns,
  SplitSquareHorizontal,
  ChevronDown,
  ChevronUp,
  Shield,
  Square,
  Plus,
  UploadCloud,
  ScanLine,
  Wand2,
  Film,
  Package,
  Coins,
  ArrowRight,
  SlidersHorizontal,
  ClipboardPaste,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { ensureSignedInOrRedirect } from '../../utils/authRedirect';
import { getApiUrl } from '../../config/apiConfig';
import { useShorts } from '../../hooks/useShorts';
import { canAccessStudioFeature, FEATURE_MIN_TIER } from '../../config/planTiers';
import {
  SubjectPortrait3DIcon,
} from '../../components/cinemaStudio/sidepanel/Studio3DIcons';

/* ── Custom 3D Beveled SVG Icons & Code-Drawn Visual Illustrations ── */
function SourceVideo3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-9 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mt3d_src_bg" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B3C5E" />
          <stop offset="55%" stopColor="#0E2036" />
          <stop offset="100%" stopColor="#070E18" />
        </linearGradient>
        <linearGradient id="mt3d_src_ring" x1="14" y1="14" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="50%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="mt3d_src_play" x1="20" y1="18" x2="31" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="34" height="34" rx="11" fill="url(#mt3d_src_bg)" stroke="rgba(56,189,248,0.55)" strokeWidth="1.25" />
      <path d="M14 8.5H34" stroke="rgba(255,255,255,0.45)" strokeWidth="1" strokeLinecap="round" />
      {/* Glowing 3D Lens Ring */}
      <circle cx="24" cy="24" r="10.5" fill="#071220" stroke="url(#mt3d_src_ring)" strokeWidth="2.1" />
      {/* Play Prism Inside Lens */}
      <path d="M21.5 19.3L29.2 24L21.5 28.7V19.3Z" fill="url(#mt3d_src_play)" />
      {/* Subtle Live Rec Dot */}
      <circle cx="34.5" cy="13.5" r="2" fill="#38BDF8" />
    </svg>
  );
}

function Location3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-9 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mt3d_loc_bg" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#133848" />
          <stop offset="55%" stopColor="#0C1E29" />
          <stop offset="100%" stopColor="#070E14" />
        </linearGradient>
        <linearGradient id="mt3d_loc_pin" x1="17" y1="13" x2="31" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="55%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="32" height="32" rx="9" fill="url(#mt3d_loc_bg)" stroke="rgba(34,211,238,0.45)" strokeWidth="1.2" />
      <path d="M14 9.5H34" stroke="rgba(255,255,255,0.38)" strokeWidth="1" strokeLinecap="round" />
      <path
        d="M24 14C19.86 14 16.5 17.36 16.5 21.5C16.5 27.1 24 34.5 24 34.5C24 34.5 31.5 27.1 31.5 21.5C31.5 17.36 28.14 14 24 14Z"
        fill="url(#mt3d_loc_pin)"
      />
      <circle cx="24" cy="21.3" r="3" fill="#07131B" />
    </svg>
  );
}

function MotionOrb3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-9 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mt3d_mot_bg" x1="7" y1="7" x2="41" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A3614" />
          <stop offset="55%" stopColor="#141B0B" />
          <stop offset="100%" stopColor="#090D06" />
        </linearGradient>
        <linearGradient id="mt3d_mot_arc" x1="13" y1="13" x2="35" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EEFF99" />
          <stop offset="55%" stopColor="#D5FF40" />
          <stop offset="100%" stopColor="#84B810" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="34" height="34" rx="11" fill="url(#mt3d_mot_bg)" stroke="rgba(213,255,64,0.55)" strokeWidth="1.25" />
      <path d="M14 8.5H34" stroke="rgba(255,255,255,0.42)" strokeWidth="1" strokeLinecap="round" />
      <path
        d="M32.5 18.5A10 10 0 0 0 15 19.5M15.5 29.5A10 10 0 0 0 33 28.5"
        stroke="url(#mt3d_mot_arc)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M31.5 13.5L33.5 19.5L27.5 19.5" stroke="#EEFF99" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 34.5L14.5 28.5L20.5 28.5" stroke="#D5FF40" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="24" r="3.4" fill="url(#mt3d_mot_arc)" />
    </svg>
  );
}

function DirectorSpark3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-9 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mt3d_spk_bg" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2F214D" />
          <stop offset="55%" stopColor="#171128" />
          <stop offset="100%" stopColor="#0B0814" />
        </linearGradient>
        <linearGradient id="mt3d_spk_star" x1="16" y1="14" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5FF9C" />
          <stop offset="55%" stopColor="#C8F135" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="32" height="32" rx="9" fill="url(#mt3d_spk_bg)" stroke="rgba(196,181,253,0.45)" strokeWidth="1.2" />
      <path d="M14 9.5H34" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeLinecap="round" />
      <path
        d="M24 14L26.6 21.4L34 24L26.6 26.6L24 34L21.4 26.6L14 24L21.4 21.4L24 14Z"
        fill="url(#mt3d_spk_star)"
      />
    </svg>
  );
}

function ObjectCube3DIcon({ className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn('size-9 shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mt3d_obj_bg" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3D2912" />
          <stop offset="55%" stopColor="#1F160C" />
          <stop offset="100%" stopColor="#0E0A07" />
        </linearGradient>
        <linearGradient id="mt3d_obj_top" x1="16" y1="14" x2="32" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="32" height="32" rx="9" fill="url(#mt3d_obj_bg)" stroke="rgba(251,191,36,0.45)" strokeWidth="1.2" />
      <path d="M14 9.5H34" stroke="rgba(255,255,255,0.38)" strokeWidth="1" strokeLinecap="round" />
      <path d="M24 14.5L33 19.5L24 24.5L15 19.5L24 14.5Z" fill="url(#mt3d_obj_top)" />
      <path d="M15 19.5L24 24.5V34.5L15 29.5V19.5Z" fill="#D97706" />
      <path d="M33 19.5L24 24.5V34.5L33 29.5V19.5Z" fill="#B45309" />
    </svg>
  );
}

/* ── Code-Drawn Visual Illustrations for Zero-Text Upload Tiles ── */
function PersonFigureGraphic({ accent = '#D5FF40', secondary = false }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="size-12 shrink-0" aria-hidden="true">
      {/* Framing Corners */}
      <path d="M12 18V12H18M46 12H52V18M52 46V52H46M18 52H12V46" stroke={accent} strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      {/* Head */}
      <circle cx="32" cy="22" r="7.5" fill={accent} fillOpacity={secondary ? '0.18' : '0.26'} stroke={accent} strokeWidth="1.8" />
      {/* Torso / Jacket Silhouette */}
      <path
        d="M17.5 48.5C18.3 39.6 24.1 34.5 32 34.5C39.9 34.5 45.7 39.6 46.5 48.5"
        fill={accent}
        fillOpacity={secondary ? '0.14' : '0.2'}
        stroke={accent}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Collar / Outfit V-Detail */}
      <path d="M27.5 35.2L32 41.5L36.5 35.2" stroke={accent} strokeOpacity="0.75" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SceneLandscapeGraphic() {
  return (
    <svg viewBox="0 0 64 44" fill="none" className="w-12 h-9 shrink-0" aria-hidden="true">
      <rect x="4" y="4" width="56" height="36" rx="7" fill="#22D3EE" fillOpacity="0.08" stroke="#22D3EE" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle cx="45" cy="14" r="4" fill="#67E8F9" fillOpacity="0.85" />
      <path d="M8 36L23 19L35 31L43 23L56 36H8Z" fill="#22D3EE" fillOpacity="0.24" stroke="#67E8F9" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function PropItemGraphic() {
  return (
    <svg viewBox="0 0 64 44" fill="none" className="w-12 h-9 shrink-0" aria-hidden="true">
      <ellipse cx="32" cy="35" rx="16" ry="4" fill="#FBBF24" fillOpacity="0.16" stroke="#FBBF24" strokeOpacity="0.4" strokeWidth="1.2" />
      <path d="M32 9L44 15.5L32 22L20 15.5L32 9Z" fill="#FDE68A" fillOpacity="0.85" />
      <path d="M20 15.5L32 22V33.5L20 27V15.5Z" fill="#F59E0B" fillOpacity="0.75" />
      <path d="M44 15.5L32 22V33.5L44 27V15.5Z" fill="#D97706" fillOpacity="0.85" />
    </svg>
  );
}

const ADMIN_ENGINE_OPTIONS = [
  {
    id: 'seedance_pro',
    label: 'Seedance 2.5',
    tag: 'Best',
    shortDesc: 'Best detail & identity lock',
    subtext: 'Highest detail & identity lock · up to 30s',
    resolutions: ['480p', '720p', '1080p'],
  },
  {
    id: 'seedance_lite',
    label: 'Seedance 2.0 Fast',
    tag: 'Fast',
    shortDesc: 'Quick drafts & low cost',
    subtext: 'Quick drafts & lowest Shorts cost · up to 15s',
    resolutions: ['480p', '720p'],
  },
  {
    id: 'magi_2',
    label: 'Magi 2',
    tag: 'Cinema',
    shortDesc: 'Smooth cinematic motion',
    subtext: 'Fluid cinematic camera & body physics · up to 30s',
    resolutions: ['720p', '1080p'],
  },
  {
    id: 'gemini_omni',
    label: 'Gemini Omni 1.2',
    tag: 'Studio',
    shortDesc: 'Vertex balanced edit',
    subtext: 'Vertex balanced scene & object edit · up to 30s',
    resolutions: ['720p', '1080p'],
  },
];

/* ── 5 Connected Steps (Clean Single-Line Labels, Final = Finished) ── */
const PIPELINE_NODES = [
  {
    id: 'upload',
    label: 'Upload',
    Icon: UploadCloud,
    orbActive: 'from-sky-400 via-cyan-500 to-blue-600 shadow-[0_0_24px_rgba(34,211,238,0.45)] border-cyan-300',
    ringColor: 'border-t-cyan-300 border-r-cyan-400/40',
  },
  {
    id: 'scan',
    label: 'Scan',
    Icon: ScanLine,
    orbActive: 'from-violet-400 via-purple-500 to-indigo-600 shadow-[0_0_24px_rgba(167,139,250,0.45)] border-violet-300',
    ringColor: 'border-t-violet-300 border-r-violet-400/40',
  },
  {
    id: 'scene',
    label: 'Swap',
    Icon: Wand2,
    orbActive: 'from-[#E5FF72] via-[#C8F135] to-[#7FA310] shadow-[0_0_24px_rgba(200,241,53,0.45)] border-[#EAFF8A]',
    ringColor: 'border-t-[#EAFF8A] border-r-[#C8F135]/40',
    darkIcon: true,
  },
  {
    id: 'render',
    label: 'Make Video',
    Icon: Film,
    orbActive: 'from-amber-300 via-amber-500 to-orange-600 shadow-[0_0_24px_rgba(245,158,11,0.45)] border-amber-200',
    ringColor: 'border-t-amber-200 border-r-amber-400/40',
    darkIcon: true,
  },
  {
    id: 'finished',
    label: 'Finished',
    Icon: Download,
    orbActive: 'from-emerald-300 via-emerald-500 to-teal-600 shadow-[0_0_24px_rgba(16,185,129,0.45)] border-emerald-200',
    ringColor: 'border-t-emerald-200 border-r-emerald-400/40',
    darkIcon: true,
  },
];

function mapStageToFiveNodeIndex(stage, status) {
  if (status === 'completed') return 5;
  switch (stage) {
    case 'uploading':
      return 0;
    case 'analyzing_motion':
      return 1;
    case 'generating_assets':
    case 'compiling_prompt':
      return 2;
    case 'rendering':
      return 3;
    case 'restoring_audio':
      return 4;
    default:
      return 0;
  }
}

async function getAuthHeaders() {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export default function MotionTransferStudio() {
  const showToast = useAppStore((s) => s.showToast);
  const setShowingAuthModal = useAppStore((s) => s.setShowingAuthModal);
  const userProfile = useAppStore((s) => s.userProfile);
  const storeIsAdmin = useAppStore((s) => s.isAdmin);
  const isAdmin = Boolean(
    storeIsAdmin ||
      userProfile?.role === 'admin' ||
      userProfile?.email === 'premspaw@gmail.com' ||
      userProfile?.email === 'support@zerolens.in'
  );

  const { shorts, refresh: refreshShorts } = useShorts();
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const openProjectVault = useAppStore((s) => s.openProjectVault);
  const hasMotionTransferAccess = canAccessStudioFeature('motion_transfer', userProfile, isAdmin);

  // Studio Mode Tab (Remix-style: 'motion' | 'object') & Gallery Filter
  const [studioTab, setStudioTab] = useState('motion');
  const [showObjectExtras, setShowObjectExtras] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('all');

  // Mobile responsive view toggle ('create' | 'stage')
  const [mobileView, setMobileView] = useState('create');

  // Unified Inputs (Mix & Match Character + Location + Object in one pass!)
  const [sourceVideo, setSourceVideo] = useState(null);
  const [videoScan, setVideoScan] = useState(null);
  const [isScanningVideo, setIsScanningVideo] = useState(false);
  const [characterPhotos, setCharacterPhotos] = useState([]);
  const [character2Photos, setCharacter2Photos] = useState([]);
  const [locationPhotos, setLocationPhotos] = useState([]);
  const [objectPhotos, setObjectPhotos] = useState([]);
  const [locationBrief, setLocationBrief] = useState('');
  const [creativeBrief, setCreativeBrief] = useState('');
  const [showExtraNote, setShowExtraNote] = useState(false);
  const [isCharacterSheet, setIsCharacterSheet] = useState(false);
  const [showSecondPerson, setShowSecondPerson] = useState(false);

  // Admin-only Engine Override (Default for everyone: Seedance 2.5, 720p, source-matched ratio & duration)
  const [engine, setEngine] = useState('seedance_pro');
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [resolution, setResolution] = useState('720p');
  const [resMenuOpen, setResMenuOpen] = useState(false);

  // Job & Polling
  const [activeJob, setActiveJob] = useState(null);
  const [recentJobs, setRecentJobs] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [editablePrompt, setEditablePrompt] = useState('');
  const [openDrawer, setOpenDrawer] = useState(null);

  // Synchronized comparison player
  const [compareMode, setCompareMode] = useState('side-by-side');
  const [splitPercent, setSplitPercent] = useState(50);
  const [isPlaying, setIsPlaying] = useState(false);

  const srcVideoRef = useRef(null);
  const outVideoRef = useRef(null);
  const videoInputRef = useRef(null);
  const charInputRef = useRef(null);
  const char2InputRef = useRef(null);
  const locInputRef = useRef(null);
  const objInputRef = useRef(null);
  const engineDropdownRef = useRef(null);
  const resDropdownRef = useRef(null);
  const promptTextareaRef = useRef(null);
  const promptCardRef = useRef(null);
  const promptBlurTimerRef = useRef(null);
  const [isPromptFocused, setIsPromptFocused] = useState(false);

  const scrollPromptIntoMobileView = () => {
    setTimeout(() => {
      try {
        promptCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (_) {
        // Ignore scrollIntoView errors on unsupported browsers
      }
    }, 120);
  };

  const handlePromptFocus = () => {
    if (promptBlurTimerRef.current) {
      clearTimeout(promptBlurTimerRef.current);
      promptBlurTimerRef.current = null;
    }
    setIsPromptFocused(true);
    scrollPromptIntoMobileView();
  };

  const handlePromptBlur = () => {
    if (promptBlurTimerRef.current) clearTimeout(promptBlurTimerRef.current);
    promptBlurTimerRef.current = setTimeout(() => {
      setIsPromptFocused(false);
    }, 160);
  };

  const handlePastePrompt = async () => {
    try {
      if (!navigator?.clipboard?.readText) {
        promptTextareaRef.current?.focus();
        showToast?.('Long-press inside the prompt box to paste.', 'info');
        return;
      }
      const clipText = await navigator.clipboard.readText();
      if (!clipText || !clipText.trim()) {
        showToast?.('Clipboard is empty.', 'info');
        return;
      }
      setCreativeBrief((prev) => (prev && prev.trim() ? `${prev.trim()} ${clipText.trim()}` : clipText.trim()));
      showToast?.('Prompt pasted!', 'success');
    } catch {
      promptTextareaRef.current?.focus();
      showToast?.('Tap inside the box and choose Paste.', 'info');
    }
  };

  useEffect(() => {
    if (!isPromptFocused || typeof window === 'undefined' || !window.visualViewport) return;
    const onViewportResize = () => {
      try {
        promptCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (_) {
        // Ignore scrollIntoView errors on unsupported browsers
      }
    };
    window.visualViewport.addEventListener('resize', onViewportResize);
    return () => window.visualViewport.removeEventListener('resize', onViewportResize);
  }, [isPromptFocused]);

  useEffect(() => () => {
    if (promptBlurTimerRef.current) clearTimeout(promptBlurTimerRef.current);
  }, []);

  useEffect(() => {
    const el = promptTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextH = Math.min(280, Math.max(76, el.scrollHeight));
    el.style.height = `${nextH}px`;
  }, [creativeBrief]);

  useEffect(() => {
    if (!engineMenuOpen && !resMenuOpen) return;
    const onDown = (e) => {
      if (engineDropdownRef.current && !engineDropdownRef.current.contains(e.target)) {
        setEngineMenuOpen(false);
      }
      if (resDropdownRef.current && !resDropdownRef.current.contains(e.target)) {
        setResMenuOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setEngineMenuOpen(false);
        setResMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [engineMenuOpen, resMenuOpen]);

  useEffect(() => {
    refreshShorts?.();
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const r = await fetch(getApiUrl('/api/motion-transfer/jobs'), { headers });
        const d = await r.json();
        if (d?.ok && Array.isArray(d.jobs)) {
          setRecentJobs(d.jobs);
        }
      } catch {
        // ignore if signed out
      }
    })();
  }, [refreshShorts]);

  // Poll active job (auto-stops on 404 or 5 consecutive errors)
  useEffect(() => {
    if (!activeJob?.id) return;
    if (['completed', 'failed', 'canceled'].includes(activeJob.status)) return;

    let consecutiveErrors = 0;
    const timer = setInterval(async () => {
      try {
        const headers = await getAuthHeaders();
        const resp = await fetch(getApiUrl(`/api/motion-transfer/jobs/${activeJob.id}`), { headers });
        if (resp.status === 404) {
          clearInterval(timer);
          setActiveJob((prev) =>
            prev ? { ...prev, status: 'failed', error: 'Job expired on server. Click Retry Render to run fresh.' } : null
          );
          return;
        }
        if (!resp.ok) {
          consecutiveErrors += 1;
          if (consecutiveErrors >= 5) {
            clearInterval(timer);
            setActiveJob((prev) =>
              prev ? { ...prev, status: 'failed', error: `Status check failed (HTTP ${resp.status}). Stopped.` } : null
            );
          }
          return;
        }
        const data = await resp.json();
        consecutiveErrors = 0;
        if (data?.ok && data.job) {
          setActiveJob(data.job);
          if (data.job.compiled_prompt && !editablePrompt) {
            setEditablePrompt(data.job.compiled_prompt);
          }
          if (data.job.status === 'completed') {
            showToast?.('Motion Transfer complete! Saved to your R2 gallery.', 'success');
            refreshShorts?.();
            setRecentJobs((prev) => [data.job, ...prev.filter((j) => j.id !== data.job.id)].slice(0, 15));
          } else if (data.job.status === 'failed') {
            showToast?.(data.job.error || 'Render failed. Shorts refunded.', 'error');
            refreshShorts?.();
          }
        }
      } catch {
        consecutiveErrors += 1;
        if (consecutiveErrors >= 5) {
          clearInterval(timer);
          setActiveJob((prev) =>
            prev ? { ...prev, status: 'failed', error: 'Connection lost. Stopped polling.' } : null
          );
        }
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [activeJob?.id, activeJob?.status, editablePrompt, refreshShorts, showToast]);

  const maxDurationForEngine =
    engine === 'seedance_lite' || (engine === 'magi_2' && resolution === '720p') ? 15 : 30;
  const matchedDuration = useMemo(() => {
    const srcDur = Math.round(Number(sourceVideo?.duration || 8));
    return Math.max(4, Math.min(maxDurationForEngine, srcDur));
  }, [sourceVideo?.duration, maxDurationForEngine]);

  const estimatedShorts = useMemo(() => {
    const activeEng = isAdmin ? engine : 'seedance_pro';
    const activeRes = resolution;
    const perSecMap =
      activeEng === 'magi_2'
        ? { '720p': 12, '1080p': 51 }
        : activeEng === 'seedance_lite'
        ? { '480p': 12, '720p': 25 }
        : activeEng === 'gemini_omni'
        ? { '720p': 24, '1080p': 36 }
        : { '480p': 25, '720p': 42, '1080p': 75 };
    const perSec = perSecMap[activeRes] || 42;
    return Math.ceil(matchedDuration * perSec + 28);
  }, [isAdmin, engine, resolution, matchedDuration]);

  const handleSourceVideoPick = (file) => {
    if (!file) return;
    if (file.size > 200 * 1024 * 1024) {
      showToast?.('Source video must be under 200 MB.', 'error');
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    const probeEl = document.createElement('video');
    probeEl.preload = 'metadata';
    probeEl.src = previewUrl;
    probeEl.onloadedmetadata = () => {
      const dur = Number(probeEl.duration || 0);
      if (dur < 4 || dur > 30.5) {
        showToast?.(`Source video must be 4 to 30 seconds (detected ${dur.toFixed(1)}s).`, 'error');
        URL.revokeObjectURL(previewUrl);
        return;
      }
      setSourceVideo({
        file,
        previewUrl,
        duration: Number(dur.toFixed(1)),
        width: probeEl.videoWidth,
        height: probeEl.videoHeight,
        hasAudio: true,
      });

      if (!hasMotionTransferAccess || file.size > 28 * 1024 * 1024) {
        // Optional pre-scan is skipped for >28 MB mobile clips so we never hit Cloud Run's 32 MB HTTP/1.1 limit
        setIsScanningVideo(false);
        return;
      }
      setVideoScan(null);
      setCharacter2Photos([]);
      setIsScanningVideo(true);
      (async () => {
        try {
          const headers = await getAuthHeaders();
          if (!headers.Authorization) {
            setIsScanningVideo(false);
            return;
          }
          const scanForm = new FormData();
          const safeFilename = (file.name && String(file.name).trim()) || 'source_video.mp4';
          scanForm.append('source_video', file, safeFilename);
          const scanResp = await fetch(getApiUrl('/api/motion-transfer/scan-video'), {
            method: 'POST',
            headers,
            body: scanForm,
          });
          const scanData = await scanResp.json().catch(() => null);
          if (scanResp.ok && scanData?.ok && scanData.scan) {
            setVideoScan(scanData.scan);
          } else if (!scanResp.ok) {
            console.debug('[MotionTransfer] Optional pre-scan skipped:', scanResp.status, scanData?.error || '');
          }
        } catch {
          // non-fatal
        } finally {
          setIsScanningVideo(false);
        }
      })();
    };
    probeEl.onerror = () => {
      showToast?.('Could not read video file. Upload a valid MP4 or MOV.', 'error');
      URL.revokeObjectURL(previewUrl);
    };
  };

  const handlePhotoAdd = (files, target) => {
    const list = Array.from(files || []);
    const limit = target === 'location' ? 3 : target === 'character2' || target === 'object' ? 4 : 8;
    const setter =
      target === 'location'
        ? setLocationPhotos
        : target === 'character2'
        ? setCharacter2Photos
        : target === 'object'
        ? setObjectPhotos
        : setCharacterPhotos;
    setter((prev) => {
      const next = [...prev];
      for (const file of list) {
        if (next.length >= limit) break;
        if (file.size > 10 * 1024 * 1024) {
          showToast?.(`${file.name} exceeds 10 MB limit.`, 'error');
          continue;
        }
        next.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
        });
      }
      return next;
    });
  };

  const handlePickFromProjectBox = (target, initialCategory) => {
    openProjectVault?.(initialCategory, async (item) => {
      if (!item?.url) return;
      const limit = target === 'location' ? 3 : target === 'character2' || target === 'object' ? 4 : 8;
      const setter =
        target === 'location'
          ? setLocationPhotos
          : target === 'character2'
          ? setCharacter2Photos
          : target === 'object'
          ? setObjectPhotos
          : setCharacterPhotos;

      let hydratedFile = null;
      try {
        const res = await fetch(item.url);
        if (res.ok) {
          const blob = await res.blob();
          const ext = (blob.type && blob.type.split('/')[1]) || 'png';
          const safeName = String(item.name || target).replace(/[^a-zA-Z0-9_-]/g, '_') || target;
          hydratedFile = new File([blob], `${safeName}.${ext}`, { type: blob.type || 'image/png' });
        }
      } catch {
        // Server will hydrate remoteUrl directly if browser CORS blocks fetch
      }

      setter((prev) => {
        if (prev.length >= limit) return prev;
        if (prev.some((existing) => existing.previewUrl === item.url)) return prev;
        return [
          ...prev,
          {
            id: `vault_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            file: hydratedFile,
            remoteUrl: item.url,
            previewUrl: item.url,
            name: item.name || '',
          },
        ];
      });

      if (
        target === 'character' &&
        (item.category === 'character_sheet' || /sheet|turnaround|3-view/i.test(item.name || ''))
      ) {
        setIsCharacterSheet(true);
      }

      if (target === 'location' && item.name) {
        setLocationBrief((prev) => (prev.trim() ? prev : item.name));
      }
    });
  };

  const hasAnySwapInput =
    characterPhotos.length > 0 ||
    locationPhotos.length > 0 ||
    objectPhotos.length > 0 ||
    Boolean(locationBrief.trim()) ||
    Boolean(creativeBrief.trim());

  const insertPromptTag = (tag) => {
    setCreativeBrief((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return `${tag} `;
      return `${trimmed} ${tag} `;
    });
  };

  const handleGenerate = async (overrideOpts = {}) => {
    if (!ensureSignedInOrRedirect({ returnTab: 'motion-transfer' })) {
      return;
    }
    if (!hasMotionTransferAccess) {
      const rule = FEATURE_MIN_TIER.motion_transfer;
      showToast?.(`${rule.label} is unlocked exclusively on ${rule.planName} (${rule.priceInr} / ${rule.priceUsd}) and above.`, 'error');
      setActiveTab?.('pricing');
      return;
    }
    const activeEngine = isAdmin ? (overrideOpts.engine || engine) : 'seedance_pro';
    const activeResolution = overrideOpts.resolution || resolution || '720p';

    if (!sourceVideo?.file) {
      showToast?.('Drop a 4 to 30 second source video first.', 'error');
      return;
    }
    if (!hasAnySwapInput) {
      showToast?.('Add a Character, Location, or Object photo — or write a prompt describing what you want.', 'error');
      return;
    }

    const headers = await getAuthHeaders();
    if (!headers.Authorization) {
      ensureSignedInOrRedirect({ userProfile: null, isAdmin: false, returnTab: 'motion-transfer' });
      return;
    }

    setIsSubmitting(true);
    try {
      const form = new FormData();
      form.append('source_video', sourceVideo.file);
      characterPhotos.forEach((p) => {
        if (p.file) form.append('character_images', p.file);
        else if (p.remoteUrl) form.append('character_image_urls', p.remoteUrl);
      });
      character2Photos.forEach((p) => {
        if (p.file) form.append('character_2_images', p.file);
        else if (p.remoteUrl) form.append('character_2_image_urls', p.remoteUrl);
      });
      locationPhotos.forEach((p) => {
        if (p.file) form.append('location_images', p.file);
        else if (p.remoteUrl) form.append('location_image_urls', p.remoteUrl);
      });
      objectPhotos.forEach((p) => {
        if (p.file) form.append('object_images', p.file);
        else if (p.remoteUrl) form.append('object_image_urls', p.remoteUrl);
      });
      if (locationBrief.trim()) form.append('location_brief', locationBrief.trim());
      if (videoScan?.character_count) {
        form.append('detected_character_count', String(videoScan.character_count));
      }
      if (videoScan?.characters?.[0]?.description) {
        form.append('character_1_desc', videoScan.characters[0].description);
      }
      if (videoScan?.characters?.[1]?.description) {
        form.append('character_2_desc', videoScan.characters[1].description);
      }

      const inferredMode =
        studioTab === 'object'
          ? 'object_swap'
          : characterPhotos.length === 0 && objectPhotos.length > 0
          ? 'object_swap'
          : locationPhotos.length > 0 || locationBrief.trim()
          ? 'location_swap'
          : 'motion_transfer';

      form.append('mode', inferredMode);
      form.append('engine', activeEngine);
      form.append('aspect_ratio', 'auto');
      form.append('resolution', activeResolution);
      form.append('duration', String(matchedDuration));
      form.append('is_character_sheet', String(isCharacterSheet));
      if (creativeBrief.trim()) form.append('creative_brief', creativeBrief.trim());

      const resp = await fetch(getApiUrl('/api/motion-transfer/jobs'), {
        method: 'POST',
        headers,
        body: form,
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Failed to start video generation.');
      }

      setActiveJob(data.job);
      setEditablePrompt('');
      setOpenDrawer(null);
      setMobileView('stage');
      refreshShorts?.();
      showToast?.('Video generation started!', 'success');
    } catch (err) {
      showToast?.(err.message || 'Could not start video generation.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegenerate = async (opts = {}) => {
    if (!activeJob?.id) return;
    const targetEngine = isAdmin ? (opts.engine || engine || activeJob.engine) : 'seedance_pro';
    const targetRes = opts.resolution || resolution || activeJob.resolution || '720p';
    setIsRegenerating(true);
    try {
      const headers = {
        ...(await getAuthHeaders()),
        'Content-Type': 'application/json',
      };
      const resp = await fetch(getApiUrl(`/api/motion-transfer/jobs/${activeJob.id}/regenerate`), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: editablePrompt || activeJob.compiled_prompt,
          engine: targetEngine,
          resolution: targetRes,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 404 && sourceVideo?.file && hasAnySwapInput) {
        showToast?.('Starting fresh render with your uploaded files...', 'info');
        setIsRegenerating(false);
        await handleGenerate({ engine: targetEngine, resolution: targetRes });
        return;
      }
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || 'Retry failed.');
      }
      setActiveJob(data.job);
      refreshShorts?.();
      showToast?.('Resumed from Render stage (saved plates reused)!', 'success');
    } catch (err) {
      showToast?.(err.message || 'Could not retry render.', 'error');
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleDownloadVideo = async (url, filename = 'zerolens-motion-transfer.mp4') => {
    if (!url || isDownloading) return;
    setIsDownloading(true);
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('Fallback to direct link');
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      showToast?.('Download started!', 'success');
    } catch {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setIsDownloading(false);
    }
  };

  const syncPlayToggle = () => {
    const s = srcVideoRef.current;
    const o = outVideoRef.current;
    if (!s && !o) return;
    if (isPlaying) {
      s?.pause();
      o?.pause();
      setIsPlaying(false);
    } else {
      if (s && o) o.currentTime = s.currentTime;
      s?.play().catch(() => {});
      o?.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const activeEngineSpec = ADMIN_ENGINE_OPTIONS.find((e) => e.id === engine) || ADMIN_ENGINE_OPTIONS[0];
  const isRunning = Boolean(activeJob && !['completed', 'failed', 'canceled'].includes(activeJob.status));
  const activeFiveIdx = activeJob ? mapStageToFiveNodeIndex(activeJob.stage, activeJob.status) : -1;
  const canResumeRender = Boolean(
    activeJob &&
      activeJob.status === 'failed' &&
      ((activeJob.compiled_prompt && activeJob.source_video_url) || (sourceVideo?.file && hasAnySwapInput))
  );

  const hasSecondPersonSlot =
    showSecondPerson || videoScan?.character_count >= 2 || character2Photos.length > 0;

  const isObjectTab = studioTab === 'object';

  const filteredRecentJobs = useMemo(() => {
    if (historyFilter === 'all') return recentJobs;
    if (historyFilter === 'object') {
      return recentJobs.filter((j) => j.mode === 'object_swap');
    }
    return recentJobs.filter((j) => j.mode !== 'object_swap');
  }, [recentJobs, historyFilter]);

  const activeSummaryChips = [
    characterPhotos.length > 0 && 'Person 1',
    character2Photos.length > 0 && 'Person 2',
    (locationPhotos.length > 0 || locationBrief.trim()) && 'Location',
    objectPhotos.length > 0 && 'Object',
  ].filter(Boolean);

  return (
    <div className="h-full w-full flex flex-col lg:flex-row bg-[#06070B] text-[#F4F4F6] overflow-hidden relative select-none font-sans">
      {/* Floating Top-Right Credits Pill (Desktop, matches Remix Studio) */}
      <div
        className="hidden lg:flex absolute top-3 right-4 z-30 items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#090B10]/85 backdrop-blur-xl border border-white/[0.1] shadow-[0_8px_24px_rgba(0,0,0,0.55)] text-xs text-zinc-300 tabular-nums"
        title="Total Shorts Credits"
      >
        <Coins className="size-3.5 text-[#D5FF40] shrink-0" />
        <span className="font-bold text-white">{shorts ?? 0}</span>
        <span className="text-[11px] text-zinc-400">Shorts</span>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/quicktime,.mp4,.mov"
        className="hidden"
        onChange={(e) => handleSourceVideoPick(e.target.files?.[0])}
      />
      <input
        ref={charInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handlePhotoAdd(e.target.files, 'character')}
      />
      <input
        ref={char2InputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handlePhotoAdd(e.target.files, 'character2')}
      />
      <input
        ref={locInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handlePhotoAdd(e.target.files, 'location')}
      />
      <input
        ref={objInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handlePhotoAdd(e.target.files, 'object')}
      />

      {/* ══════════════════════════════════════════════════════════════
          LEFT PANEL: REMIX-STYLE MOTION / OBJECT TABS + SLOTS + FIXED CTA
         ══════════════════════════════════════════════════════════════ */}
      <aside
        className={cn(
          'w-full lg:w-[400px] xl:w-[435px] flex-1 min-h-0 lg:flex-none lg:shrink-0 lg:h-full flex flex-col border-r border-white/[0.08] bg-[#0B0D12] overflow-hidden',
          mobileView === 'stage' && 'hidden lg:flex'
        )}
      >
        {/* 1. FIXED TOP HEADER: REMIX-STYLE MODE TABS + MOBILE STAGE BUTTON + SOURCE VIDEO */}
        <div
          className={cn(
            'shrink-0 p-3 pb-2.5 border-b border-white/[0.08] bg-[#0B0D12] z-10 space-y-2.5',
            isPromptFocused && 'hidden lg:block'
          )}
        >
          {/* Mode Pill Toggle (Motion | Object Swap) + Compact Mobile Stage Button */}
          <div className="flex items-center gap-1.5">
            <div className="grid flex-1 grid-cols-2 gap-1 bg-black/55 p-1 rounded-xl border border-white/[0.1]">
              <button
                type="button"
                onClick={() => setStudioTab('motion')}
                className={cn(
                  'flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11.5px] font-bold transition-all cursor-pointer',
                  !isObjectTab
                    ? 'bg-zinc-800/95 text-white border border-[#D5FF40]/35 shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
                    : 'text-zinc-400 hover:text-white border border-transparent'
                )}
              >
                <MotionOrb3DIcon className="size-5" />
                <span>Motion</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('object')}
                className={cn(
                  'flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11.5px] font-bold transition-all cursor-pointer',
                  isObjectTab
                    ? 'bg-zinc-800/95 text-white border border-amber-400/40 shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
                    : 'text-zinc-400 hover:text-white border border-transparent'
                )}
              >
                <ObjectCube3DIcon className="size-5" />
                <span>Object Swap</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileView('stage')}
              aria-label="Open Motion Control Stage & Gallery"
              className="lg:hidden shrink-0 inline-flex items-center gap-1.5 h-[38px] px-3 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06,0_6px_16px_rgba(200,241,53,0.28)] active:translate-y-[2px] active:shadow-[0_1px_0_#5C7A06] transition-all cursor-pointer"
            >
              <Video className="size-3.5 stroke-[2.4]" />
              <span>Stage</span>
              {isRunning && <span className="size-2 rounded-full bg-emerald-700 animate-ping" />}
              {recentJobs.length > 0 && (
                <span className="rounded-md bg-[#08090C] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-[#D5FF40] tabular-nums leading-none">
                  {recentJobs.length}
                </span>
              )}
            </button>
          </div>

          {!hasMotionTransferAccess && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#c8f135]/35 bg-[#c8f135]/[0.07] px-3 py-2 text-xs">
              <div className="min-w-0">
                <p className="font-extrabold text-[#c8f135]">Studio Master Exclusive (₹2,499+)</p>
                <p className="text-[11px] text-zinc-300 truncate">Unlock Motion, Object &amp; Scene Control</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab?.('pricing')}
                className="shrink-0 rounded-lg bg-[#c8f135] px-2.5 py-1.5 text-[11px] font-extrabold text-black hover:bg-[#d6f556] cursor-pointer"
              >
                Upgrade
              </button>
            </div>
          )}

          {/* Card 1: Source Reference Video */}
          <div className="rounded-2xl bg-neutral-900/75 border border-white/[0.08] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <SourceVideo3DIcon className="size-7" />
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block leading-tight">
                    {isObjectTab ? 'Scene Video' : 'Reference Video'}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[10px] font-mono font-semibold text-zinc-400 tabular-nums shrink-0">
                  {sourceVideo ? `${sourceVideo.duration}s` : '4–30s'}
                </span>
              </div>

              {sourceVideo && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Replace source video"
                    onClick={() => videoInputRef.current?.click()}
                    className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer transition"
                  >
                    <RefreshCw className="size-3" /> Change
                  </button>
                  <button
                    type="button"
                    aria-label="Clear source video"
                    onClick={() => {
                      setSourceVideo(null);
                      setVideoScan(null);
                      setCharacter2Photos([]);
                    }}
                    className="p-1 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 border border-white/[0.08] hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 cursor-pointer transition"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              )}
            </div>

            {!sourceVideo ? (
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="w-full h-24 sm:h-26 rounded-xl border border-dashed border-white/[0.12] hover:border-[#c8f135]/55 bg-black/55 hover:bg-black/75 flex flex-col items-center justify-center gap-1 transition cursor-pointer group px-3 text-center"
              >
                <div className="size-8 rounded-xl bg-white/[0.05] border border-white/[0.1] group-hover:border-[#c8f135]/45 flex items-center justify-center group-hover:scale-105 transition">
                  <UploadCloud className="size-4 text-[#c8f135]" />
                </div>
                <span className="text-xs font-semibold text-zinc-200 group-hover:text-white">
                  {isObjectTab ? 'Add a video to swap objects' : 'Add a reference video to extract motion'}
                </span>
                <span className="text-[10px] text-zinc-500">MP4 or MOV · 4–30 seconds</span>
              </button>
            ) : (
              <div className="space-y-1.5">
                <div className="relative h-28 w-full rounded-xl overflow-hidden bg-black border border-white/[0.1]">
                  <video src={sourceVideo.previewUrl} controls muted className="w-full h-full object-contain" />
                </div>
                <div className="flex items-center justify-between gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-zinc-400 font-mono tabular-nums">
                    {sourceVideo.width}×{sourceVideo.height}
                  </span>
                  {isScanningVideo ? (
                    <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-zinc-300 flex items-center gap-1">
                      <Loader2 className="size-3 animate-spin text-[#c8f135]" /> Scanning
                    </span>
                  ) : videoScan?.character_count ? (
                    <span className="px-2 py-0.5 rounded-md bg-[#c8f135]/15 border border-[#c8f135]/30 text-[#d9ff52] font-bold tabular-nums">
                      {videoScan.character_count === 1 ? '1 Person' : `${videoScan.character_count} People`}
                    </span>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Middle Controls: Mode-Aware Motion & Object Swap Cards */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 pb-24 lg:pb-3 space-y-2.5 custom-scrollbar">

          {/* ── OBJECT SWAP TAB: DEDICATED FULL-WIDTH OBJECT / PRODUCT CARD ── */}
          {isObjectTab && (
            <div className="rounded-2xl bg-neutral-900/75 border border-amber-400/20 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ObjectCube3DIcon className="size-7" />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white block leading-tight">Replacement Object</span>
                    <span className="text-[10px] text-zinc-400">Product, prop, or item ({objectPhotos.length}/4)</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePickFromProjectBox('object', 'prop')}
                    title="Pick Prop / Object from Project Box"
                    className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-[#c8f135]/15 border border-white/[0.1] hover:border-[#c8f135]/40 text-[#d9ff52] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                  >
                    <Package className="size-3 text-[#c8f135]" />
                    <span>Box</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => objInputRef.current?.click()}
                    title="Upload Object Photo"
                    className="px-2 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                  >
                    <Plus className="size-3" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {objectPhotos.length === 0 ? (
                <button
                  type="button"
                  onClick={() => objInputRef.current?.click()}
                  className="w-full rounded-xl border border-dashed border-white/[0.12] hover:border-amber-400/55 bg-black/55 hover:bg-black/75 py-4 px-3 flex flex-col items-center justify-center gap-1.5 transition cursor-pointer group text-center"
                >
                  <div className="group-hover:scale-105 transition-transform">
                    <PropItemGraphic />
                  </div>
                  <span className="text-xs font-semibold text-zinc-200 group-hover:text-white">
                    Upload product, bottle, gadget, or prop
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    Preserves hands, grip, reflections &amp; original lighting
                  </span>
                </button>
              ) : (
                <div className="grid grid-cols-4 gap-1.5">
                  {objectPhotos.map((p) => (
                    <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border border-amber-400/30 bg-black">
                      <img src={p.previewUrl} alt="Object" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        aria-label="Remove object photo"
                        onClick={() => setObjectPhotos((prev) => prev.filter((item) => item.id !== p.id))}
                        className="absolute top-0.5 right-0.5 p-1 rounded bg-black/80 text-white hover:bg-rose-500 cursor-pointer"
                      >
                        <Trash2 className="size-2.5" />
                      </button>
                    </div>
                  ))}
                  {objectPhotos.length < 4 && (
                    <button
                      type="button"
                      aria-label="Add another object photo"
                      onClick={() => objInputRef.current?.click()}
                      className="aspect-square rounded-lg border border-dashed border-white/[0.15] hover:border-amber-400/60 bg-black/40 flex items-center justify-center text-zinc-400 hover:text-amber-300 cursor-pointer transition"
                    >
                      <Plus className="size-4" />
                    </button>
                  )}
                </div>
              )}

              {/* Optional Extras Toggle (Mix in Person or Location even in Object Swap) */}
              <button
                type="button"
                onClick={() => setShowObjectExtras((v) => !v)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.07] text-[10.5px] font-semibold text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
              >
                <span>Also swap Person or Location (optional)</span>
                {showObjectExtras ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
              </button>
            </div>
          )}

          {/* 2. SLOT A: PERSON (Primary in Motion tab; optional in Object Swap tab) */}
          {(!isObjectTab || showObjectExtras) && (
          <div className="rounded-2xl bg-neutral-900/75 border border-white/[0.08] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <SubjectPortrait3DIcon className="size-7" />
                <span className="text-xs font-bold text-white">Person</span>
                {characterPhotos.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#c8f135]/15 text-[#d9ff52] text-[10px] font-mono font-bold tabular-nums">
                    {characterPhotos.length}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handlePickFromProjectBox('character', 'character_sheet')}
                  title="Pick Character Sheet or Character from Project Box"
                  className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-[#c8f135]/15 border border-white/[0.1] hover:border-[#c8f135]/40 text-[#d9ff52] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  <Package className="size-3 text-[#c8f135]" />
                  <span>Box</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsCharacterSheet((v) => !v)}
                  title="Toggle 3-View Sheet"
                  className={cn(
                    'px-2 py-1 rounded-lg border text-[10px] font-bold transition cursor-pointer',
                    isCharacterSheet
                      ? 'bg-[#c8f135] text-black border-[#c8f135]'
                      : 'bg-white/[0.05] text-zinc-400 border-white/[0.08] hover:text-white hover:border-white/[0.18]'
                  )}
                >
                  3-View
                </button>
                {!hasSecondPersonSlot && (
                  <button
                    type="button"
                    onClick={() => setShowSecondPerson(true)}
                    className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 hover:text-white text-[10px] font-bold cursor-pointer transition"
                  >
                    +2nd
                  </button>
                )}
              </div>
            </div>

            {/* Person Cards */}
            <div className={cn('grid gap-2', hasSecondPersonSlot ? 'grid-cols-2' : 'grid-cols-1')}>
              <div className="rounded-xl border border-white/[0.08] bg-black/55 p-2">
                {characterPhotos.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => charInputRef.current?.click()}
                    className="w-full py-2 flex flex-col items-center justify-center gap-1 rounded-lg hover:bg-white/[0.03] transition cursor-pointer group"
                  >
                    <div className="relative group-hover:scale-105 transition-transform">
                      <PersonFigureGraphic accent="#c8f135" />
                      <span className="absolute -bottom-0.5 -right-0.5 size-4 rounded-full bg-[#c8f135] text-black flex items-center justify-center shadow">
                        <Plus className="size-3 stroke-[3]" />
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-zinc-300 group-hover:text-white">
                      {hasSecondPersonSlot ? 'Person 1' : 'Add Person'}
                    </span>
                  </button>
                ) : (
                  <div className="space-y-1.5">
                    <div className={cn('grid gap-1.5', hasSecondPersonSlot ? 'grid-cols-2' : 'grid-cols-4')}>
                      {characterPhotos.map((p) => (
                        <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border border-white/[0.14] bg-black">
                          <img src={p.previewUrl} alt="Person 1" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            aria-label="Remove person photo"
                            onClick={() => setCharacterPhotos((prev) => prev.filter((item) => item.id !== p.id))}
                            className="absolute top-0.5 right-0.5 p-1 rounded bg-black/80 text-white hover:bg-rose-500 transition cursor-pointer"
                          >
                            <Trash2 className="size-2.5" />
                          </button>
                        </div>
                      ))}
                      {characterPhotos.length < 8 && (
                        <button
                          type="button"
                          aria-label="Add another person photo"
                          onClick={() => charInputRef.current?.click()}
                          className="aspect-square rounded-lg border border-dashed border-white/[0.15] hover:border-[#c8f135]/60 bg-black/40 flex items-center justify-center text-zinc-400 hover:text-[#c8f135] cursor-pointer transition"
                        >
                          <Plus className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {hasSecondPersonSlot && (
                <div className="rounded-xl border border-white/[0.08] bg-black/55 p-2 relative">
                  <div className="absolute top-1.5 right-1.5 flex items-center gap-1 z-10">
                    <button
                      type="button"
                      title="Pick Person 2 from Project Box"
                      onClick={() => handlePickFromProjectBox('character2', 'character_sheet')}
                      className="px-1.5 py-0.5 rounded bg-white/[0.06] hover:bg-[#c8f135]/15 border border-white/[0.1] text-[#d9ff52] text-[9.5px] font-bold flex items-center gap-0.5 cursor-pointer"
                    >
                      <Package className="size-2.5 text-[#c8f135]" /> Box
                    </button>
                    {character2Photos.length === 0 && !(videoScan?.character_count >= 2) && (
                      <button
                        type="button"
                        aria-label="Hide second person slot"
                        onClick={() => setShowSecondPerson(false)}
                        className="p-0.5 rounded text-zinc-500 hover:text-white cursor-pointer"
                      >
                        <Trash2 className="size-2.5" />
                      </button>
                    )}
                  </div>
                  {character2Photos.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => char2InputRef.current?.click()}
                      className="w-full py-2 flex flex-col items-center justify-center gap-1 rounded-lg hover:bg-white/[0.03] transition cursor-pointer group"
                    >
                      <div className="relative group-hover:scale-105 transition-transform">
                        <PersonFigureGraphic accent="#a1a1aa" secondary />
                        <span className="absolute -bottom-0.5 -right-0.5 size-4 rounded-full bg-zinc-200 text-black flex items-center justify-center shadow">
                          <Plus className="size-3 stroke-[3]" />
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-zinc-300 group-hover:text-white">Person 2</span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      {character2Photos.map((p) => (
                        <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border border-white/[0.14] bg-black">
                          <img src={p.previewUrl} alt="Person 2" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            aria-label="Remove person 2 photo"
                            onClick={() => setCharacter2Photos((prev) => prev.filter((item) => item.id !== p.id))}
                            className="absolute top-0.5 right-0.5 p-1 rounded bg-black/80 text-white hover:bg-rose-500 cursor-pointer"
                          >
                            <Trash2 className="size-2.5" />
                          </button>
                        </div>
                      ))}
                      {character2Photos.length < 4 && (
                        <button
                          type="button"
                          aria-label="Add another person 2 photo"
                          onClick={() => char2InputRef.current?.click()}
                          className="aspect-square rounded-lg border border-dashed border-white/[0.15] hover:border-[#c8f135]/60 bg-black/40 flex items-center justify-center text-zinc-400 hover:text-[#c8f135] cursor-pointer"
                        >
                          <Plus className="size-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          )}

          {/* 3 & 4. SLOTS B & C: LOCATION + OBJECT SIDE BY SIDE */}
          {(!isObjectTab || showObjectExtras) && (
          <div className={cn('grid gap-2.5', isObjectTab ? 'grid-cols-1' : 'grid-cols-2')}>
            {/* LOCATION */}
            <div className="rounded-2xl bg-neutral-900/75 border border-white/[0.08] p-2.5 flex flex-col justify-between gap-2 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Location3DIcon className="size-6" />
                  <span className="text-[11.5px] font-bold text-white truncate">Location</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePickFromProjectBox('location', 'location')}
                    title="Pick Location from Project Box"
                    className="px-1.5 py-0.5 rounded-lg bg-white/[0.06] hover:bg-[#c8f135]/15 border border-white/[0.1] hover:border-[#c8f135]/40 text-[#d9ff52] text-[10px] font-bold flex items-center gap-0.5 cursor-pointer transition"
                  >
                    <Package className="size-2.5 text-[#c8f135]" />
                    <span>Box</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => locInputRef.current?.click()}
                    title="Upload Location Photo"
                    className="p-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer transition"
                  >
                    <Plus className="size-3" />
                  </button>
                </div>
              </div>

              {locationPhotos.length === 0 ? (
                <button
                  type="button"
                  onClick={() => locInputRef.current?.click()}
                  className="w-full rounded-xl border border-dashed border-white/[0.1] hover:border-[#c8f135]/45 bg-black/55 py-2 px-2 flex flex-col items-center justify-center gap-1 transition cursor-pointer group"
                >
                  <div className="group-hover:scale-105 transition-transform">
                    <SceneLandscapeGraphic />
                  </div>
                  <span className="text-[10.5px] font-semibold text-zinc-300 group-hover:text-white">Add Scene</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {locationPhotos.map((p) => (
                    <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border border-white/[0.14] bg-black">
                      <img src={p.previewUrl} alt="Location" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        aria-label="Remove location photo"
                        onClick={() => setLocationPhotos((prev) => prev.filter((item) => item.id !== p.id))}
                        className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/80 text-white hover:bg-rose-500 cursor-pointer"
                      >
                        <Trash2 className="size-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <input
                type="text"
                value={locationBrief}
                onChange={(e) => setLocationBrief(e.target.value)}
                placeholder="Place (optional)"
                className="w-full rounded-lg bg-black/60 border border-white/[0.08] focus:border-[#c8f135]/55 px-2 py-1 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none"
              />
            </div>

            {/* OBJECT (shown alongside Location in Motion tab; Object Swap tab uses dedicated card above) */}
            {!isObjectTab && (
            <div className="rounded-2xl bg-neutral-900/75 border border-white/[0.08] p-2.5 flex flex-col justify-between gap-2 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ObjectCube3DIcon className="size-6" />
                  <span className="text-[11.5px] font-bold text-white truncate">Object</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePickFromProjectBox('object', 'prop')}
                    title="Pick Prop / Object from Project Box"
                    className="px-1.5 py-0.5 rounded-lg bg-white/[0.06] hover:bg-[#c8f135]/15 border border-white/[0.1] hover:border-[#c8f135]/40 text-[#d9ff52] text-[10px] font-bold flex items-center gap-0.5 cursor-pointer transition"
                  >
                    <Package className="size-2.5 text-[#c8f135]" />
                    <span>Box</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => objInputRef.current?.click()}
                    title="Upload Object Photo"
                    className="p-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer transition"
                  >
                    <Plus className="size-3" />
                  </button>
                </div>
              </div>

              {objectPhotos.length === 0 ? (
                <button
                  type="button"
                  onClick={() => objInputRef.current?.click()}
                  className="w-full flex-1 rounded-xl border border-dashed border-white/[0.1] hover:border-[#c8f135]/45 bg-black/55 py-2 px-2 flex flex-col items-center justify-center gap-1 transition cursor-pointer group"
                >
                  <div className="group-hover:scale-105 transition-transform">
                    <PropItemGraphic />
                  </div>
                  <span className="text-[10.5px] font-semibold text-zinc-300 group-hover:text-white">Add Object</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 flex-1 content-start">
                  {objectPhotos.map((p) => (
                    <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden border border-white/[0.14] bg-black">
                      <img src={p.previewUrl} alt="Object" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        aria-label="Remove object photo"
                        onClick={() => setObjectPhotos((prev) => prev.filter((item) => item.id !== p.id))}
                        className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/80 text-white hover:bg-rose-500 cursor-pointer"
                      >
                        <Trash2 className="size-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}
          </div>
          )}

          {/* 5. SCENE PROMPT BOX (With 3D Icon & Mode-Aware Tags) */}
          <div
            ref={promptCardRef}
            className="rounded-2xl bg-neutral-900/75 border border-white/[0.08] p-2.5 space-y-2 scroll-mt-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <DirectorSpark3DIcon className="size-6 shrink-0" />
                <span className="text-xs font-bold text-white truncate">Prompt Instructions</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handlePastePrompt}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.07] hover:bg-[#c8f135]/15 border border-white/[0.12] hover:border-[#c8f135]/40 text-[10.5px] font-bold text-[#d9ff52] transition cursor-pointer active:scale-95"
                  title="Paste prompt from clipboard"
                >
                  <ClipboardPaste className="size-3" />
                  <span>Paste</span>
                </button>
                {isPromptFocused && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setIsPromptFocused(false);
                      promptTextareaRef.current?.blur();
                    }}
                    className="lg:hidden inline-flex items-center px-2.5 py-1 rounded-lg bg-[#c8f135] text-black text-[10.5px] font-extrabold transition cursor-pointer active:scale-95"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => insertPromptTag('@Video')}
                className={cn(
                  'px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer',
                  sourceVideo
                    ? 'bg-[#c8f135]/12 border-[#c8f135]/40 text-[#d9ff52] hover:bg-[#c8f135]/20'
                    : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
                )}
              >
                @Video
              </button>
              <button
                type="button"
                onClick={() => insertPromptTag('@Person')}
                className={cn(
                  'px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer',
                  characterPhotos.length > 0
                    ? 'bg-[#c8f135]/12 border-[#c8f135]/40 text-[#d9ff52] hover:bg-[#c8f135]/20'
                    : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
                )}
              >
                @Person
              </button>
              {(hasSecondPersonSlot || character2Photos.length > 0) && (
                <button
                  type="button"
                  onClick={() => insertPromptTag('@Person2')}
                  className={cn(
                    'px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer',
                    character2Photos.length > 0
                      ? 'bg-[#c8f135]/12 border-[#c8f135]/40 text-[#d9ff52] hover:bg-[#c8f135]/20'
                      : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
                  )}
                >
                  @Person2
                </button>
              )}
              <button
                type="button"
                onClick={() => insertPromptTag('@Location')}
                className={cn(
                  'px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer',
                  locationPhotos.length > 0 || locationBrief.trim()
                    ? 'bg-[#c8f135]/12 border-[#c8f135]/40 text-[#d9ff52] hover:bg-[#c8f135]/20'
                    : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
                )}
              >
                @Location
              </button>
              <button
                type="button"
                onClick={() => insertPromptTag('@Object')}
                className={cn(
                  'px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer',
                  objectPhotos.length > 0
                    ? 'bg-[#c8f135]/12 border-[#c8f135]/40 text-[#d9ff52] hover:bg-[#c8f135]/20'
                    : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
                )}
              >
                @Object
              </button>
            </div>

            <textarea
              ref={promptTextareaRef}
              rows={3}
              value={creativeBrief}
              onChange={(e) => setCreativeBrief(e.target.value)}
              onFocus={handlePromptFocus}
              onBlur={handlePromptBlur}
              placeholder={
                isObjectTab
                  ? 'Describe the object swap (e.g. Replace the bottle in @Video with @Object, keep natural hand grip and reflections)...'
                  : 'Describe what you want (e.g. Transfer @Video motion to @Person in @Location holding @Object)...'
              }
              className="w-full min-h-[84px] max-h-[280px] overflow-y-auto custom-scrollbar rounded-xl bg-black/60 border border-white/[0.08] focus:border-[#c8f135]/55 px-2.5 py-2 text-[16px] sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none resize-none leading-relaxed transition-[height] duration-150"
            />
          </div>
        </div>

        {/* ── PINNED BOTTOM ACTION DOCK (Cinema Studio SidePanelFooter Style) ── */}
        <div
          className={cn(
            'shrink-0 p-3 border-t border-white/[0.08] bg-[#090A0D] space-y-2 z-20',
            isPromptFocused && 'hidden lg:block'
          )}
        >
          {/* 1. TOP ROW: Active Swap Chips + Shorts Balance (Above Model & Resolution) */}
          <div className="flex items-center justify-between gap-2 text-[10.5px] px-0.5">
            <div className="flex items-center gap-1 flex-wrap min-w-0">
              {activeSummaryChips.map((chip) => (
                <span key={chip} className="px-1.5 py-0.5 rounded bg-white/[0.07] text-neutral-200 font-semibold">
                  +{chip}
                </span>
              ))}
            </div>
            <span className="font-mono text-[11px] font-bold text-neutral-400 tabular-nums shrink-0">
              Shorts: <span className="text-[#D5FF40]">{shorts ?? 0}⚡</span>
            </span>
          </div>

          {/* 2. MIDDLE ROW (Directly Above Generate Button): Model Selection + Resolution Drop-Up */}
          <div className="flex items-center gap-1.5">
            {isAdmin ? (
              <div ref={engineDropdownRef} className="relative flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setResMenuOpen(false);
                    setEngineMenuOpen((v) => !v);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#111520] border border-amber-400/30 hover:border-amber-400/60 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Shield className="size-3 text-amber-300 shrink-0" />
                    <span className="text-[11px] font-bold text-white shrink-0">{activeEngineSpec.label}</span>
                    <span className="text-[10px] text-neutral-400 truncate">· {activeEngineSpec.shortDesc}</span>
                  </div>
                  <ChevronUp className={cn('size-3.5 text-neutral-400 shrink-0 transition-transform', engineMenuOpen && 'rotate-180')} />
                </button>

                <AnimatePresence>
                  {engineMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.14 }}
                      className="absolute left-0 right-0 bottom-full mb-2 z-50 rounded-2xl bg-[#0E111A] border border-white/[0.15] p-1.5 shadow-2xl space-y-1"
                    >
                      {ADMIN_ENGINE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setEngine(opt.id);
                            if (!opt.resolutions.includes(resolution)) {
                              setResolution(opt.resolutions.includes('720p') ? '720p' : opt.resolutions[0]);
                            }
                            setEngineMenuOpen(false);
                          }}
                          className={cn(
                            'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left border transition cursor-pointer',
                            engine === opt.id
                              ? 'bg-amber-500/15 border-amber-400/40 text-white'
                              : 'border-transparent hover:bg-white/[0.06] text-neutral-300'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11.5px] font-bold truncate">{opt.label}</span>
                              {opt.tag && (
                                <span className="px-1.5 py-0.5 rounded bg-white/[0.08] text-[9px] font-extrabold uppercase tracking-wide text-[#D5FF40] shrink-0">
                                  {opt.tag}
                                </span>
                              )}
                            </div>
                            <div className="text-[9.5px] text-neutral-400 truncate">{opt.subtext}</div>
                          </div>
                          {engine === opt.id && <Check className="size-3.5 text-amber-300 shrink-0" />}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#111520]/80 border border-white/[0.08] text-[11px] font-bold text-white truncate">
                Seedance 2.5 <span className="font-normal text-neutral-400">· Best detail &amp; identity lock</span>
              </div>
            )}

            {/* Resolution Drop-Up (720p Default) */}
            <div ref={resDropdownRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEngineMenuOpen(false);
                  setResMenuOpen((v) => !v);
                }}
                className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#111520] border border-[#C8F135]/35 hover:border-[#C8F135]/70 text-white text-[11px] font-extrabold tabular-nums cursor-pointer min-w-[78px]"
              >
                <span className="text-[#D5FF40]">{resolution}</span>
                <ChevronUp className={cn('size-3.5 text-neutral-400 transition-transform', resMenuOpen && 'rotate-180')} />
              </button>

              <AnimatePresence>
                {resMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.13 }}
                    className="absolute right-0 bottom-full mb-2 z-50 min-w-[96px] rounded-2xl bg-[#0E111A] border border-white/[0.15] p-1.5 shadow-2xl space-y-1"
                  >
                    {(isAdmin ? activeEngineSpec.resolutions || ['480p', '720p', '1080p'] : ['480p', '720p', '1080p']).map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => {
                          setResolution(res);
                          setResMenuOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-bold tabular-nums border transition cursor-pointer',
                          resolution === res
                            ? 'bg-[#C8F135]/15 border-[#C8F135]/45 text-[#E6FF70]'
                            : 'border-transparent hover:bg-white/[0.06] text-neutral-300'
                        )}
                      >
                        <span>{res}</span>
                        {resolution === res && <Check className="size-3 text-[#D5FF40]" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Cinema Studio Sleek Primary CTA */}
          <button
            type="button"
            disabled={isSubmitting || !sourceVideo || !hasAnySwapInput}
            onClick={() => handleGenerate()}
            className={cn(
              'w-full h-12 px-5 rounded-2xl text-sm font-bold tracking-tight flex items-center justify-center gap-2.5 transition-all active:scale-[0.99] select-none',
              !isSubmitting && sourceVideo && hasAnySwapInput
                ? 'bg-[#c8f135] hover:bg-[#d6f556] text-black shadow-[0_8px_24px_rgba(200,241,53,0.22)] cursor-pointer'
                : 'bg-white/[0.08] text-neutral-500 border border-white/[0.06] cursor-not-allowed shadow-none'
            )}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Starting</span>
              </>
            ) : (
              <>
                <Sparkles className="size-4 fill-current" />
                <span>{isObjectTab ? 'Swap Object in Video' : 'Generate Motion Video'}</span>
                <span className="px-2 py-0.5 rounded-full bg-black/15 font-mono text-xs font-extrabold tabular-nums">
                  {estimatedShorts}⚡
                </span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* ══════════════════════════════════════════════════════════════
          RIGHT STAGE: BIG H1 HERO BANNER + PIPELINE + OUTPUT + GALLERY
         ══════════════════════════════════════════════════════════════ */}
      <main
        className={cn(
          'flex-1 min-w-0 min-h-0 lg:h-full overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 space-y-3.5 pb-28 lg:pb-6 custom-scrollbar bg-[#07080C] relative',
          mobileView === 'create' && 'hidden lg:block'
        )}
      >
        {/* Mobile Back to Controls Bar (Matches Remix Studio) */}
        <div className="flex lg:hidden items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileView('create')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAFF8A]/70 bg-gradient-to-b from-[#DDFB58] via-[#C8F135] to-[#94BC12] text-[#08090C] text-[11.5px] font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_3px_0_#5C7A06] active:translate-y-[2px] transition-all cursor-pointer"
          >
            <span>← Controls</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
              {recentJobs.length} {recentJobs.length === 1 ? 'video' : 'videos'}
            </span>
            <span className="px-2 py-1 rounded-lg bg-[#11141E] border border-white/[0.09] font-mono text-[11px] font-extrabold text-[#D5FF40] tabular-nums">
              {shorts ?? 0}⚡
            </span>
          </div>
        </div>

        {/* 0. BIG RIGHT-SIDE HERO BANNER WITH H1 (Full Showcase when idle; Compact H1 Banner when rendering/viewing output) */}
        {!activeJob?.final_export_url && !activeJob?.source_meta?.shots?.[0]?.swappedFirstFrameUrl && !isRunning ? (
          <section className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-gradient-to-b from-[#101420] via-[#0B0D14] to-[#08090E] px-5 py-8 sm:px-8 sm:py-10 lg:py-12 text-center shadow-[0_20px_50px_rgba(0,0,0,0.55)]">
            {/* Ambient Lime Glow + 3D Perspective Floor Grid (Matches ZeroLens Studio Hero Standard) */}
            <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[220px] rounded-full bg-[#D5FF40]/[0.08] blur-[90px]" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 overflow-hidden opacity-45">
              <div
                className="w-full h-full"
                style={{
                  transform: 'perspective(740px) rotateX(68deg)',
                  backgroundImage:
                    'linear-gradient(to right, rgba(213,255,64,0.34) 1px, transparent 1px), linear-gradient(to bottom, rgba(213,255,64,0.24) 1px, transparent 1px)',
                  backgroundSize: '52px 52px',
                  maskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                  WebkitMaskImage: 'radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)',
                }}
              />
            </div>

            <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center">
              <div className="inline-flex items-center gap-2 pl-2 pr-3.5 py-1 rounded-full bg-[#121622]/95 border border-[#D5FF40]/35 shadow-[0_6px_20px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)]">
                {isObjectTab ? <ObjectCube3DIcon className="size-6" /> : <MotionOrb3DIcon className="size-6" />}
                <span className="text-[11px] font-extrabold tracking-wide uppercase text-[#D5FF40]">
                  {isObjectTab ? 'Motion & Object Control' : 'Motion Control Studio'}
                </span>
              </div>

              <h1 className="mt-4 text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.08] text-white text-balance">
                {isObjectTab ? (
                  <>
                    Motion &amp; Object Control
                    <span className="block text-[#D5FF40] mt-1">Swap Any Object. Keep Every Frame Real.</span>
                  </>
                ) : (
                  <>
                    Motion Control
                    <span className="block text-[#D5FF40] mt-1">Transfer Any Move. Own Every Frame.</span>
                  </>
                )}
              </h1>

              <p className="mt-3.5 text-xs sm:text-sm lg:text-[15px] font-medium text-[#CBD5E1] max-w-xl leading-relaxed text-pretty">
                {isObjectTab
                  ? 'Drop any 4–30s clip and seamlessly replace held products, props, or items with your own brand assets while locking original hands, reflections, lighting, and camera motion.'
                  : 'Upload any 4–30s reference clip and transfer its exact body choreography, facial timing, and camera trajectory onto your own character, product, or scene — with original audio preserved.'}
              </p>

              {/* 3 Tactile 3D Beveled Capability Cards */}
              <div className="mt-6 w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
                {[
                  {
                    num: '01',
                    Icon3D: SourceVideo3DIcon,
                    title: isObjectTab ? 'Upload Scene Video' : 'Upload Reference Video',
                    sub: '4–30s clip locks camera path, lighting & original audio',
                  },
                  {
                    num: '02',
                    Icon3D: isObjectTab ? ObjectCube3DIcon : SubjectPortrait3DIcon,
                    title: isObjectTab ? 'Attach Replacement Object' : 'Add Person, Scene or Prop',
                    sub: isObjectTab
                      ? 'Drop product shots or pick from Project Box'
                      : 'Swap 1–2 characters, relocate scenes, or swap held objects',
                  },
                  {
                    num: '03',
                    Icon3D: DirectorSpark3DIcon,
                    title: 'Direct & Render Video',
                    sub: 'Tag @Video, @Person & @Object for frame-locked output',
                  },
                ].map((step, idx) => {
                  const StepIcon3D = step.Icon3D;
                  return (
                    <div
                      key={step.num}
                      className="p-3.5 rounded-2xl bg-gradient-to-b from-[#161B28]/95 to-[#0D1018]/95 border border-white/[0.09] shadow-[0_5px_0_#06080D,0_14px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.09)]"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <StepIcon3D className="size-7" />
                          <span className="text-[11px] font-mono font-bold text-[#D5FF40] tabular-nums">
                            {step.num}
                          </span>
                        </div>
                        {idx < 2 && <ArrowRight className="size-3.5 text-white/25 hidden sm:block" />}
                      </div>
                      <p className="mt-2 text-xs font-bold text-white">{step.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#8E95A8] leading-snug">{step.sub}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-0.5 lg:pr-32">
            <div className="flex items-center gap-2.5 min-w-0">
              {isObjectTab ? <ObjectCube3DIcon className="size-8" /> : <MotionOrb3DIcon className="size-8" />}
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white leading-tight truncate">
                  {isObjectTab ? 'Motion & Object Control' : 'Motion Control'}
                </h1>
                <p className="text-[11px] text-zinc-400 truncate">
                  {isObjectTab
                    ? 'Frame-locked object replacement with preserved lighting & audio'
                    : 'Frame-locked character, scene & object motion transfer'}
                </p>
              </div>
            </div>
          </div>
        )}
        {/* 1. COMPACT 5-CIRCLE CONNECTED ANIMATED PROGRESS */}
        <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-neutral-900/70 px-4 py-3 space-y-2.5">
          {/* Top Status Row (Zero "Pipeline" Label — Only Active Step/Status or Attached Asset Chips) */}
          {(isRunning ||
            activeJob?.status === 'completed' ||
            activeJob?.status === 'failed' ||
            sourceVideo ||
            characterPhotos.length > 0 ||
            locationPhotos.length > 0 ||
            Boolean(locationBrief.trim()) ||
            objectPhotos.length > 0 ||
            Boolean(creativeBrief.trim())) && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {(isRunning || activeJob?.status === 'completed' || activeJob?.status === 'failed') ? (
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-[#D5FF40] shadow-[0_0_8px_#D5FF40]" />
                  <h2 className="text-xs font-extrabold text-white">
                    {activeJob?.status === 'completed'
                      ? 'Finished'
                      : activeJob?.status === 'failed'
                      ? 'Paused · Try Again'
                      : PIPELINE_NODES[Math.min(4, Math.max(0, activeFiveIdx))]?.label}
                  </h2>
                </div>
              ) : (
                <span />
              )}

              {isRunning ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveJob((prev) => (prev ? { ...prev, status: 'canceled', error: 'Stopped by user.' } : null));
                    showToast?.('Stopped tracking active job.', 'info');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  <Square className="size-2.5 fill-current" /> Stop
                </button>
              ) : (
                <div className="flex items-center gap-1 flex-wrap text-[10px]">
                  {sourceVideo && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-400/15 text-sky-200 font-bold">@Video</span>
                  )}
                  {characterPhotos.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-[#C8F135]/15 text-[#E5FF73] font-bold">
                      @Person{isCharacterSheet ? ' · 3-View' : ''}
                    </span>
                  )}
                  {(locationPhotos.length > 0 || locationBrief.trim()) && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-400/15 text-cyan-200 font-bold">@Location</span>
                  )}
                  {objectPhotos.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-200 font-bold">@Object</span>
                  )}
                  {creativeBrief.trim() && (
                    <span className="px-1.5 py-0.5 rounded bg-white/10 text-neutral-200 font-bold">+Prompt</span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 5 Sculpted Glass-Ring Orbs Fused Directly Into Continuous Neon Conduit */}
          <div className="relative pt-1 pb-0.5">
            <div className="pointer-events-none absolute left-[10%] right-[10%] top-[23px] sm:top-[25px] -translate-y-1/2 h-[6px] rounded-full bg-[#060911] border border-white/[0.1] shadow-[inset_0_1px_4px_rgba(0,0,0,0.95)] overflow-hidden z-0">
              <motion.div
                initial={false}
                animate={{
                  width:
                    activeJob?.status === 'completed'
                      ? '100%'
                      : activeFiveIdx > 0
                      ? `${Math.min(100, (activeFiveIdx / (PIPELINE_NODES.length - 1)) * 100)}%`
                      : isRunning
                      ? '12%'
                      : '0%',
                }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-[#C8F135] to-emerald-400 shadow-[0_0_16px_rgba(200,241,53,0.7)]"
              />

              <motion.div
                animate={{ x: ['-40%', '340%'] }}
                transition={{ duration: isRunning ? 1.5 : 3.8, repeat: Infinity, ease: 'linear' }}
                className={cn(
                  'absolute top-0 bottom-0 w-1/3 rounded-full bg-gradient-to-r from-transparent to-transparent',
                  isRunning ? 'via-[#E8FF85]' : 'via-sky-400/35'
                )}
              />
            </div>

            <div className="grid grid-cols-5 relative z-10">
              {PIPELINE_NODES.map((node, idx) => {
                const NodeIcon = node.Icon;
                const isDone = activeJob && (activeJob.status === 'completed' || idx < activeFiveIdx);
                const isCurrent = isRunning && idx === activeFiveIdx;
                const isFailed = activeJob?.status === 'failed' && idx === activeFiveIdx;

                return (
                  <div key={node.id} className="flex flex-col items-center text-center">
                    <div className="relative p-[2.5px] rounded-full bg-gradient-to-b from-[#20273B] to-[#080B12] ring-1 ring-white/[0.12] shadow-[0_6px_16px_rgba(0,0,0,0.75)]">
                      {isCurrent && (
                        <>
                          <motion.span
                            animate={{ rotate: 360 }}
                            transition={{ duration: 2.1, repeat: Infinity, ease: 'linear' }}
                            className={cn(
                              'absolute -inset-1 rounded-full border-2 border-transparent',
                              node.ringColor
                            )}
                          />
                          <motion.span
                            animate={{ rotate: -360 }}
                            transition={{ duration: 3.6, repeat: Infinity, ease: 'linear' }}
                            className="absolute -inset-2 rounded-full border border-dashed border-[#D5FF40]/35"
                          />
                        </>
                      )}

                      <motion.div
                        animate={isCurrent ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                        transition={isCurrent ? { duration: 1.5, repeat: Infinity } : { duration: 0.2 }}
                        className={cn(
                          'relative size-8 sm:size-9 rounded-full border flex items-center justify-center transition-colors shadow-[inset_0_2px_3px_rgba(255,255,255,0.32),inset_0_-4px_8px_rgba(0,0,0,0.45)]',
                          isDone
                            ? 'bg-gradient-to-b from-emerald-300 via-emerald-500 to-teal-700 border-emerald-200/90 text-black shadow-[0_0_20px_rgba(16,185,129,0.5)]'
                            : isCurrent
                            ? cn('bg-gradient-to-b', node.orbActive, node.darkIcon ? 'text-black' : 'text-white')
                            : isFailed
                            ? 'bg-gradient-to-b from-rose-400 via-rose-600 to-rose-800 border-rose-300 text-white shadow-[0_0_20px_rgba(244,63,94,0.5)]'
                            : 'bg-gradient-to-b from-[#1D2438] via-[#121726] to-[#0A0D16] border-white/[0.14] text-neutral-300'
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 w-4 h-1 rounded-full bg-white/25 blur-[1px]"
                        />

                        {isDone ? (
                          idx === PIPELINE_NODES.length - 1 ? (
                            <Download className="size-3.5 sm:size-4 stroke-[2.6] relative z-10" />
                          ) : (
                            <Check className="size-3.5 sm:size-4 stroke-[2.8] relative z-10" />
                          )
                        ) : isFailed ? (
                          <AlertCircle className="size-3.5 sm:size-4 relative z-10" />
                        ) : (
                          <NodeIcon className="size-3.5 sm:size-4 relative z-10" />
                        )}
                      </motion.div>
                    </div>

                    <span
                      className={cn(
                        'mt-1.5 text-[10px] font-extrabold tracking-tight leading-tight',
                        isDone
                          ? 'text-emerald-300'
                          : isCurrent
                          ? 'text-white drop-shadow-[0_0_8px_rgba(213,255,64,0.45)]'
                          : isFailed
                          ? 'text-rose-300'
                          : 'text-neutral-400'
                      )}
                    >
                      {node.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Error + 1-Click Resume From Render Banner */}
          {activeJob?.error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="size-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-rose-100">{activeJob.error}</p>
                  {activeJob.credits_refunded && (
                    <p className="text-[11px] text-neutral-300 mt-0.5">
                      Shorts credits were automatically refunded.
                    </p>
                  )}
                </div>
              </div>

              {canResumeRender && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isRegenerating}
                    onClick={() => handleRegenerate()}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#E5FF72] to-[#94BC12] text-black text-xs font-extrabold shadow-[0_3px_0_#5C7A06] active:translate-y-[1px] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={cn('size-3.5', isRegenerating && 'animate-spin')} />
                    <span>Try Again</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={isRegenerating}
                      onClick={() => handleRegenerate({ engine: 'gemini_omni', resolution: '720p' })}
                      className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[11px] font-bold border border-white/15 cursor-pointer"
                    >
                      Try Studio
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 2. COMPACT CINEMA VIDEO OUTPUT + LIVE SWAPPED FRAME 1 PREVIEW (Shown when rendering or completed) */}
        {(activeJob?.final_export_url || activeJob?.source_meta?.shots?.[0]?.swappedFirstFrameUrl) && (
        <section className="rounded-2xl border border-white/[0.08] bg-neutral-900/70 p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold text-white">Output</h2>

            {activeJob?.final_export_url && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCompareMode('side-by-side')}
                  className={cn(
                    'px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 border cursor-pointer transition',
                    compareMode === 'side-by-side'
                      ? 'bg-[#C8F135]/15 border-[#C8F135]/60 text-[#D5FF40]'
                      : 'bg-white/[0.04] border-white/[0.1] text-neutral-400 hover:text-white'
                  )}
                >
                  <Columns className="size-3.5" /> Side-by-Side
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode('split')}
                  className={cn(
                    'px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 border cursor-pointer transition',
                    compareMode === 'split'
                      ? 'bg-[#C8F135]/15 border-[#C8F135]/60 text-[#D5FF40]'
                      : 'bg-white/[0.04] border-white/[0.1] text-neutral-400 hover:text-white'
                  )}
                >
                  <SplitSquareHorizontal className="size-3.5" /> Split Wipe
                </button>
                <button
                  type="button"
                  onClick={syncPlayToggle}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white/[0.08] hover:bg-white/[0.14] text-white border border-white/[0.12] flex items-center gap-1 cursor-pointer"
                >
                  {isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Sync Play'}</span>
                </button>
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ y: 1 }}
                  disabled={isDownloading}
                  onClick={() =>
                    handleDownloadVideo(activeJob.final_export_url, `zerolens-motion-${activeJob.id}.mp4`)
                  }
                  className="px-3 py-1 rounded-xl border border-[#EAFF8A]/75 bg-gradient-to-b from-[#E5FF72] via-[#C8F135] to-[#94BC12] text-black text-xs font-extrabold shadow-[0_3px_0_#5C7A06] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isDownloading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  <span>Download</span>
                </motion.button>
              </div>
            )}
          </div>

          {activeJob?.final_export_url ? (
            compareMode === 'side-by-side' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div className="rounded-xl overflow-hidden border border-white/[0.1] bg-black">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase text-neutral-400 border-b border-white/[0.08]">
                    Original
                  </div>
                  <video
                    ref={srcVideoRef}
                    src={activeJob.source_video_url || sourceVideo?.previewUrl}
                    controls
                    muted
                    loop
                    className="w-full max-h-[340px] object-contain bg-black"
                  />
                </div>
                <div className="rounded-xl overflow-hidden border border-[#C8F135]/45 bg-black shadow-[0_0_24px_rgba(200,241,53,0.12)]">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase text-[#D5FF40] border-b border-white/[0.08]">
                    Finished
                  </div>
                  <video
                    ref={outVideoRef}
                    src={activeJob.final_export_url}
                    controls
                    loop
                    className="w-full max-h-[340px] object-contain bg-black"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative rounded-xl overflow-hidden border border-white/[0.12] bg-black aspect-video max-h-[360px] mx-auto">
                  <video
                    ref={outVideoRef}
                    src={activeJob.final_export_url}
                    loop
                    className="w-full h-full object-contain"
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                  >
                    <video
                      ref={srcVideoRef}
                      src={activeJob.source_video_url || sourceVideo?.previewUrl}
                      muted
                      loop
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#D5FF40] pointer-events-none"
                    style={{ left: `${splitPercent}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={splitPercent}
                  onChange={(e) => setSplitPercent(Number(e.target.value))}
                  className="w-full accent-[#C8F135] cursor-pointer"
                />
              </div>
            )
          ) : activeJob?.source_meta?.shots?.[0]?.swappedFirstFrameUrl ? (
            <div className="rounded-xl overflow-hidden border border-[#C8F135]/35 bg-black p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10.5px] px-1">
                <span className="font-bold text-[#D5FF40]">Swapped Frame 1 Locked · Rendering Motion...</span>
                <Loader2 className="size-3.5 text-[#D5FF40] animate-spin" />
              </div>
              <img
                src={activeJob.source_meta.shots[0].swappedFirstFrameUrl}
                alt="Swapped first frame preview"
                className="w-full max-h-[280px] object-contain rounded-lg bg-black"
              />
            </div>
          ) : null}
        </section>
        )}

        {/* 3. USER'S SAVED VIDEOS (With Remix-Style Filter Pills) */}
        {recentJobs.length > 0 && (
          <section className="rounded-2xl border border-white/[0.08] bg-neutral-900/70 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
              <div className="flex items-center gap-2">
                <SourceVideo3DIcon className="size-6" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-200">
                  Motion Control Gallery ({filteredRecentJobs.length})
                </h3>
              </div>

              <div className="flex items-center gap-1 bg-black/45 p-1 rounded-xl border border-white/10">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'motion', label: 'Motion' },
                  { id: 'object', label: 'Object Swap' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHistoryFilter(f.id)}
                    className={cn(
                      'px-2.5 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer',
                      historyFilter === f.id
                        ? 'bg-[#D5FF40] text-black shadow-sm'
                        : 'text-zinc-400 hover:text-white'
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
              {filteredRecentJobs.slice(0, 10).map((j) => (
                <div
                  key={j.id}
                  onClick={() => setActiveJob(j)}
                  className={cn(
                    'rounded-xl border p-1.5 cursor-pointer transition group',
                    activeJob?.id === j.id
                      ? 'border-[#C8F135]/60 bg-[#C8F135]/10'
                      : 'border-white/[0.08] bg-[#07090F] hover:border-white/25'
                  )}
                >
                  <div className="relative aspect-video rounded-lg overflow-hidden bg-black mb-1.5">
                    {j.final_export_url ? (
                      <video src={j.final_export_url} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-500">
                        {j.status}
                      </div>
                    )}
                    <span
                      className={cn(
                        'absolute top-1 left-1 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider',
                        j.mode === 'object_swap'
                          ? 'bg-amber-400 text-black'
                          : 'bg-[#D5FF40] text-black'
                      )}
                    >
                      {j.mode === 'object_swap' ? 'Object' : 'Motion'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10.5px] px-0.5">
                    <span className="font-bold text-white tabular-nums">{j.duration_sec || 5}s</span>
                    {j.final_export_url && (
                      <button
                        type="button"
                        aria-label="Download saved video"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadVideo(j.final_export_url, `zerolens-motion-${j.id}.mp4`);
                        }}
                        className="p-1 rounded-md bg-white/10 hover:bg-[#C8F135] hover:text-black text-neutral-200 transition cursor-pointer"
                      >
                        <Download className="size-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. ADMIN-ONLY STAGE OUTPUTS & TELEMETRY (100% Hidden From Normal Users) */}
        {isAdmin && activeJob && (
          <section className="rounded-3xl border border-amber-400/25 bg-amber-500/[0.03] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-amber-300">
              <Shield className="size-4" /> Admin Stage Outputs
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0D14] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenDrawer(openDrawer === 'assets' ? null : 'assets')}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-neutral-200 cursor-pointer"
              >
                <span>Generated Character Sheet &amp; Clean Plates</span>
                {openDrawer === 'assets' ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </button>
              {openDrawer === 'assets' && (
                <div className="px-4 pb-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[...(activeJob.character_sheets || []), ...(activeJob.environment_plates || [])].map((url, idx) => (
                    <a key={idx} href={url} target="_blank" rel="noopener noreferrer" className="rounded-xl overflow-hidden border border-white/10 bg-black block">
                      <img src={url} alt={`Stage asset ${idx + 1}`} className="w-full h-28 object-cover" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0D14] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenDrawer(openDrawer === 'prompt' ? null : 'prompt')}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-neutral-200 cursor-pointer"
              >
                <span>Compiled Director Prompt</span>
                {openDrawer === 'prompt' ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </button>
              {openDrawer === 'prompt' && (
                <div className="px-4 pb-4 space-y-2">
                  <textarea
                    rows={5}
                    value={editablePrompt || activeJob.compiled_prompt || ''}
                    onChange={(e) => setEditablePrompt(e.target.value)}
                    className="w-full rounded-xl bg-black/70 border border-white/10 p-3 text-xs font-mono text-neutral-200 focus:outline-none focus:border-amber-400/60"
                  />
                  <button
                    type="button"
                    disabled={isRegenerating}
                    onClick={() => handleRegenerate({ engine, resolution })}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-black text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    Re-Render With Edited Prompt ({activeEngineSpec.label})
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0D14] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenDrawer(openDrawer === 'json' ? null : 'json')}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-neutral-200 cursor-pointer"
              >
                <span>Motion &amp; Forensics Telemetry JSON</span>
                {openDrawer === 'json' ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </button>
              {openDrawer === 'json' && (
                <pre className="px-4 pb-4 text-[10.5px] font-mono text-neutral-400 overflow-x-auto max-h-64">
                  {JSON.stringify(
                    {
                      motion: activeJob.motion_analysis,
                      forensics: activeJob.subject_forensics,
                      models: activeJob.model_snapshot,
                    },
                    null,
                    2
                  )}
                </pre>
              )}
            </div>
          </section>
        )}

        {/* Mobile Floating "Motion Controls" Action Button (Matches Remix Studio) */}
        {mobileView === 'stage' && (
          <button
            type="button"
            onClick={() => setMobileView('create')}
            className="lg:hidden fixed bottom-24 right-4 z-40 px-4 py-2.5 rounded-full bg-[#D5FF40] text-black font-black text-xs uppercase tracking-wider shadow-[0_0_25px_rgba(213,255,64,0.45)] border border-[#D5FF40] flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
          >
            <SlidersHorizontal className="size-3.5 stroke-[2.5]" />
            <span>Motion Controls</span>
          </button>
        )}
      </main>
    </div>
  );
}
