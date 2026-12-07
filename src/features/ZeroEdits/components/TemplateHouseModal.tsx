"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { X, Check, Film, Loader2, Sparkles, RefreshCw, Play, Search } from "lucide-react";
import type { FormatType } from "../types";
import { getApiUrl } from "../../../config/apiConfig";
import { useAppStore } from "../../../store";
import { createSparkPreviewDocument } from "./spark-preview-document";

export interface TemplateHouseItem {
  id: FormatType | string;
  targetFormat?: FormatType;
  label: string;
  shortLabel: string;
  category: string;
  tagline: string;
  swatch: string;
  accent: string;
  demoDurationSec: number;
  samplePrompt: string;
  demoReady: boolean;
  trending?: boolean;
  r2Url?: string | null;
  demoVideoUrl: string;
  previewEndpoint: string;
  generateEndpoint: string;
}

interface TemplateHouseModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedFormat: FormatType | string;
  onSelectTemplate: (id: FormatType, samplePrompt?: string) => void;
}

const NEWSROOM_CLIENT_FALLBACK_ITEM: TemplateHouseItem = {
  id: "newsroom",
  targetFormat: "newsroom",
  label: "Newsroom Print",
  shortLabel: "Newsroom",
  category: "Editorial & Minimal",
  tagline: "Clean off-white newspaper broadsheet, deep red masthead & highlighter pans, serif title cards, linked key facts & source card.",
  swatch: "linear-gradient(135deg, #F7F4EB 0%, #FFFDF9 52%, #B91C1C 100%)",
  accent: "#B91C1C",
  demoDurationSec: 15,
  samplePrompt: "30-second clean newsroom explainer of People's Daily (19 November 2026) APEC CEO Summit Shenzhen Initiative",
  demoReady: false,
  demoVideoUrl: "/api/template-house/newsroom/demo.mp4",
  previewEndpoint: "/api/template-house/newsroom/preview",
  generateEndpoint: "/api/template-house/newsroom/generate",
};

const NEWSROOM_INLINE_PREVIEW_CODE = `import React from 'react';
export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const t = Math.max(0, Math.min(15, currentTime || 0));
  const phase = t < 3.5 ? 0 : t < 7 ? 1 : t < 12 ? 2 : 3;
  const p = phase === 0 ? t / 3.5 : phase === 1 ? (t - 3.5) / 3.5 : phase === 2 ? (t - 7) / 5 : (t - 12) / 3;
  return (
    <div style={{ width: '100%', height: '100%', background: '#F7F4EB', color: '#171614', fontFamily: 'Inter, sans-serif', overflow: 'hidden' }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <rect width="1080" height="1920" fill="#F7F4EB" />
        <rect x="52" y="72" width="976" height="1776" fill="#FFFDF9" stroke="rgba(23,22,20,0.18)" strokeWidth="2" />
        {phase === 0 && (
          <g transform={\`translate(540, \${960 - p * 180}) scale(\${1 + p * 0.14}) translate(-540, -960)\`}>
            <line x1="96" y1="146" x2="984" y2="146" stroke="#B91C1C" strokeWidth="6" />
            <text x="100" y="256" fill="#B91C1C" fontFamily="Georgia, serif" fontSize="92" fontWeight="800">人民日报</text>
            <text x="980" y="220" textAnchor="end" fill="#171614" fontSize="26" fontWeight="700">19 November 2026</text>
            <line x1="96" y1="290" x2="984" y2="290" stroke="#171614" strokeWidth="3" />
            <rect x="104" y="560" width={Math.max(0, Math.min(860, (p - 0.25) * 1150))} height="72" fill="rgba(185,28,28,0.18)" />
            <text x="112" y="610" fill="#171614" fontFamily="Georgia, serif" fontSize="42" fontWeight="700">二〇二六年亚太经合组织工商领导人峰会深圳倡议</text>
            {[0,1,2,3].map((c) => (
              <g key={c}>
                {Array.from({ length: 18 }).map((_, r) => (
                  <rect key={r} x={104 + c * 222} y={700 + r * 42} width={r % 5 === 4 ? 140 : 196} height="12" fill="rgba(23,22,20,0.12)" />
                ))}
              </g>
            ))}
          </g>
        )}
        {phase === 1 && (
          <g>
            <line x1="96" y1="170" x2="984" y2="170" stroke="#B91C1C" strokeWidth="5" />
            <rect x="96" y="340" width="888" height="520" fill="#FFFDF9" stroke="rgba(23,22,20,0.2)" strokeWidth="2" />
            <rect x="96" y="340" width="888" height="12" fill="#B91C1C" />
            <text x="140" y="430" fill="#B91C1C" fontSize="24" fontWeight="700" letterSpacing="2">ENGLISH HEADLINE</text>
            <text x="140" y="540" fill="#171614" fontFamily="Georgia, serif" fontSize="54" fontWeight="700">2026 APEC CEO Summit</text>
            <text x="140" y="612" fill="#171614" fontFamily="Georgia, serif" fontSize="54" fontWeight="700">Shenzhen Initiative</text>
            <line x1="140" y1="960" x2="300" y2="960" stroke="#B91C1C" strokeWidth="5" />
            <text x="140" y="1040" fill="#171614" fontSize="36" fontWeight="500">Turning Asia-Pacific community</text>
            <text x="140" y="1094" fill="#171614" fontSize="36" fontWeight="500">vision into concrete action.</text>
          </g>
        )}
        {phase === 2 && (
          <g>
            <text x="96" y="152" fill="#B91C1C" fontSize="24" fontWeight="700" letterSpacing="2">THREE KEY FACTS</text>
            <line x1="96" y1="176" x2="984" y2="176" stroke="#B91C1C" strokeWidth="4" />
            {['01 · Nov 17–18 in Shenzhen', '02 · Four Priority Areas & AI', '03 · 2015–2025 Connectivity'].map((label, idx) => {
              const show = p * 3 >= idx;
              if (!show) return null;
              const y = 260 + idx * 460;
              return (
                <g key={idx}>
                  <rect x="96" y={y} width="888" height="330" fill="#FFFDF9" stroke="#B91C1C" strokeWidth="2.5" />
                  <rect x="96" y={y} width="12" height="330" fill="#B91C1C" />
                  <text x="144" y={y + 130} fill="#171614" fontFamily="Georgia, serif" fontSize="44" fontWeight="700">{label}</text>
                  {idx < 2 && p * 3 >= idx + 0.8 && (
                    <g>
                      <line x1="540" y1={y + 340} x2="540" y2={y + 440} stroke="#B91C1C" strokeWidth="5" />
                      <polygon points={\`540,\${y + 452} 524,\${y + 426} 556,\${y + 426}\`} fill="#B91C1C" />
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        )}
        {phase === 3 && (
          <g>
            <line x1="200" y1="780" x2="880" y2="780" stroke="#B91C1C" strokeWidth="5" />
            <text x="540" y="900" textAnchor="middle" fill="#B91C1C" fontFamily="Georgia, serif" fontSize="64" fontWeight="800">人民日报</text>
            <text x="540" y="1010" textAnchor="middle" fill="#171614" fontFamily="Georgia, serif" fontSize="40" fontWeight="700">Source: People&apos;s Daily</text>
            <text x="540" y="1076" textAnchor="middle" fill="#5C5852" fontSize="32">19 November 2026</text>
          </g>
        )}
      </svg>
    </div>
  );
}`;

const CATEGORIES = ["Trending", "Character & Story", "Editorial & Minimal", "High Impact"];

const CURATED_TEMPLATE_ORDER = [
  "storyBeatReel",
  "toon3d",
  "stickman",
  "clay3d",
  "textMessage",
  "minimal",
  "mapStory",
  "paperCard",
  "vox",
  "appleKeynote",
  "kineticType",
] as const;

const CURATED_TEMPLATE_IDS = new Set<string>(CURATED_TEMPLATE_ORDER);

// Module-level caches so reopening Templates or switching categories is instant
let cachedTemplateCatalog: TemplateHouseItem[] | null = null;
let cachedTemplateCatalogAt = 0;
const CATALOG_STALE_MS = 60_000;
const previewCodeCache = new Map<string, string>();
const TRENDING_STORAGE_KEY = "zerolens_template_house_trending_v1";

function readCachedTrendingSnapshot(): { ids: Set<string>; updatedAtMs: number; pending: boolean } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(TRENDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.ids)) {
      return {
        ids: new Set(
          parsed.ids
            .map((x: any) => String(x || "").trim())
            .filter((id: string) => Boolean(id) && CURATED_TEMPLATE_IDS.has(id))
        ),
        updatedAtMs: Number(parsed.updatedAtMs) || 0,
        pending: Boolean(parsed.pending),
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCachedTrendingSnapshot(
  ids: Iterable<string>,
  updatedAtIso?: string | null,
  pending = false
) {
  if (typeof window === "undefined") return;
  try {
    const parsedMs = updatedAtIso ? Date.parse(updatedAtIso) : NaN;
    window.localStorage.setItem(
      TRENDING_STORAGE_KEY,
      JSON.stringify({
        ids: Array.from(ids),
        updatedAtMs: Number.isFinite(parsedMs) ? parsedMs : Date.now(),
        pending,
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function TemplateHouseIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Roof */}
      <path
        d="M3 10.5L12 3L21 10.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* House Body */}
      <path
        d="M5.2 9.5V19.2C5.2 20.1941 6.00589 21 7 21H17C17.9941 21 18.8 20.1941 18.8 19.2V9.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 2x2 Reel Gallery Grid Inside House */}
      <rect x="8.2" y="11.2" width="3.1" height="3.1" rx="0.8" fill="currentColor" />
      <rect x="12.7" y="11.2" width="3.1" height="3.1" rx="0.8" fill="currentColor" opacity="0.75" />
      <rect x="8.2" y="15.5" width="3.1" height="3.1" rx="0.8" fill="currentColor" opacity="0.75" />
      <rect x="12.7" y="15.5" width="3.1" height="3.1" rx="0.8" fill="currentColor" />
    </svg>
  );
}

function TemplateDemoCard({
  item,
  isSelected,
  isAdmin,
  scrollRootRef,
  onSelect,
  onDemoGenerated,
  onToggleTrending,
}: {
  item: TemplateHouseItem;
  isSelected: boolean;
  isAdmin: boolean;
  scrollRootRef: React.RefObject<HTMLDivElement | null>;
  onSelect: () => void;
  onDemoGenerated: (id: FormatType | string) => void;
  onToggleTrending: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasEnteredView, setHasEnteredView] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [previewCode, setPreviewCode] = useState<string>(() => previewCodeCache.get(String(item.id)) || "");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [renderingMp4, setRenderingMp4] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setHasEnteredView(true);
      setIsInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        setIsInView(visible);
        if (visible) setHasEnteredView(true);
      },
      { root: scrollRootRef.current || null, rootMargin: "100px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRootRef]);

  const showStoredMp4 = (item.demoReady || Boolean(item.r2Url)) && !videoFailed;
  const resolvedVideoSrc = item.r2Url || getApiUrl(`${item.demoVideoUrl}?v=2`);

  // Play video only while in viewport; pause immediately when scrolled off-screen
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !showStoredMp4 || !hasEnteredView) return;
    if (isInView) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [isInView, showStoredMp4, hasEnteredView, videoReady]);

  useEffect(() => {
    if (!hasEnteredView || showStoredMp4 || previewCode) return;
    const cached = previewCodeCache.get(String(item.id));
    if (cached) {
      setPreviewCode(cached);
      return;
    }
    let cancelled = false;
    setLoadingPreview(true);
    fetch(getApiUrl(item.previewEndpoint))
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled) {
          if (json?.data?.previewCode) {
            const code = String(json.data.previewCode);
            previewCodeCache.set(String(item.id), code);
            setPreviewCode(code);
          } else if (item.id === "newsroom") {
            previewCodeCache.set(String(item.id), NEWSROOM_INLINE_PREVIEW_CODE);
            setPreviewCode(NEWSROOM_INLINE_PREVIEW_CODE);
          }
        }
      })
      .catch(() => {
        if (!cancelled && item.id === "newsroom") {
          previewCodeCache.set(String(item.id), NEWSROOM_INLINE_PREVIEW_CODE);
          setPreviewCode(NEWSROOM_INLINE_PREVIEW_CODE);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasEnteredView, showStoredMp4, previewCode, item.id, item.previewEndpoint]);

  const srcDoc = useMemo(() => {
    if (!previewCode) return "";
    return createSparkPreviewDocument({
      code: previewCode,
      duration: item.demoDurationSec || 6,
      background: "#0A0B0E",
      ink: "#FFFFFF",
      previewId: `tpl-house-${item.id}`,
      fps: 30,
      externalSync: false,
    });
  }, [previewCode, item.id, item.demoDurationSec]);

  const handleSaveDemoMp4 = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (renderingMp4) return;
    setRenderingMp4(true);
    setVideoFailed(false);
    try {
      const res = await fetch(getApiUrl(item.generateEndpoint), { method: "POST" });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onDemoGenerated(item.id);
      }
    } catch {
      // Leave live interactive preview running cleanly
    } finally {
      setRenderingMp4(false);
    }
  };

  return (
    <div
      ref={cardRef}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group relative flex flex-col rounded-[14px] sm:rounded-[18px] border p-1 sm:p-1.5 text-left transition cursor-pointer ${
        isSelected
          ? "border-[#D5FF40] bg-[#191E2A] shadow-[0_0_0_1px_rgba(213,255,64,0.45),0_16px_36px_rgba(0,0,0,0.55)]"
          : "border-[#2A2E3D] bg-[#14161D] hover:border-[#D5FF40]/45 hover:bg-[#181B25]"
      }`}
    >
      {/* 9:16 Auto-Looping 6s Demo Stage — title & Use This button overlaid directly on the video */}
      <div
        className="relative w-full aspect-[9/16] rounded-[11px] sm:rounded-[14px] overflow-hidden border border-[#2A2E3D] bg-[#0A0B0E]"
        style={{ backgroundImage: item.swatch }}
      >
        {showStoredMp4 ? (
          hasEnteredView ? (
            <>
              {!videoReady && (
                <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 text-[#C0C2B8]">
                  <Loader2 size={14} className="animate-spin text-[#D5FF40]" />
                </div>
              )}
              <video
                ref={videoRef}
                src={resolvedVideoSrc}
                preload="metadata"
                loop
                muted
                playsInline
                onLoadedData={() => setVideoReady(true)}
                onError={() => setVideoFailed(true)}
                className={`w-full h-full object-cover transition-opacity duration-200 ${videoReady ? "opacity-100" : "opacity-0"}`}
              />
            </>
          ) : (
            <div className="w-full h-full bg-black/45" />
          )
        ) : srcDoc && isInView ? (
          <iframe
            title={`${item.label} 6s demo preview`}
            srcDoc={srcDoc}
            sandbox="allow-scripts"
            className="w-full h-full border-0 pointer-events-none"
          />
        ) : loadingPreview ? (
          <div className="w-full h-full bg-black/55 flex flex-col items-center justify-center gap-1.5 sm:gap-2 text-[#C0C2B8] p-2 text-center">
            <Loader2 size={16} className="animate-spin text-[#D5FF40]" />
            <span className="font-mono text-[9px] uppercase tracking-wider">Loading demo…</span>
          </div>
        ) : (
          <div className="w-full h-full bg-black/45" />
        )}

        {/* Top overlay pills */}
        <div className="pointer-events-none absolute top-1.5 left-1.5 right-1.5 sm:top-2 sm:left-2 sm:right-2 flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/75 backdrop-blur-md px-1.5 py-0.5 sm:px-2 font-mono text-[8px] sm:text-[9px] font-bold text-white border border-white/15">
            <Play size={7} className="text-[#D5FF40] fill-[#D5FF40]" />
            {item.demoDurationSec}s
          </span>
          {showStoredMp4 ? (
            <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 sm:px-2 font-mono text-[8px] sm:text-[9px] font-semibold text-emerald-200 backdrop-blur-md">
              MP4 Ready
            </span>
          ) : isAdmin ? (
            <button
              type="button"
              onClick={handleSaveDemoMp4}
              disabled={renderingMp4}
              title="Render & cache 6s MP4 video on server"
              className="pointer-events-auto inline-flex items-center gap-1 rounded-full bg-black/75 hover:bg-black/95 border border-white/20 px-1.5 py-0.5 sm:px-2 font-mono text-[8px] sm:text-[9px] font-semibold text-[#D5FF40] transition"
            >
              {renderingMp4 ? <Loader2 size={8} className="animate-spin" /> : <Film size={8} />}
              <span>{renderingMp4 ? "Saving…" : "Save MP4"}</span>
            </button>
          ) : (
            <span className="rounded-full bg-black/65 border border-white/15 px-1.5 py-0.5 sm:px-2 font-mono text-[8px] sm:text-[9px] font-semibold text-white/80 backdrop-blur-md">
              Live Preview
            </span>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleTrending();
              }}
              title={item.trending ? "Remove from Trending" : "Add to Trending"}
              aria-pressed={Boolean(item.trending)}
              className={`pointer-events-auto absolute top-8 left-1.5 sm:left-2 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 sm:px-2 font-mono text-[8px] sm:text-[9px] font-bold border backdrop-blur-md transition cursor-pointer ${
                item.trending
                  ? "bg-amber-400 text-[#0A0B0E] border-amber-300"
                  : "bg-black/70 text-white/80 border-white/20 hover:text-amber-300"
              }`}
            >
              <span>{item.trending ? "★ Trending" : "☆ Add Trending"}</span>
            </button>
          )}
        </div>

        {/* Bottom Overlay on the Video Itself: Template Title + Use This Button */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent pt-8 pb-2 px-2 sm:px-2.5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
                style={{ background: item.swatch }}
              />
              <h3 className="font-['Space_Grotesk',sans-serif] text-[11.5px] sm:text-[13px] font-bold text-white truncate drop-shadow">
                {item.label}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className={`w-full h-7 sm:h-7.5 rounded-[8px] font-mono text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider transition flex items-center justify-center gap-1 shadow-lg ${
              isSelected
                ? "bg-[#D5FF40] text-[#0A0B0E]"
                : "bg-white/15 hover:bg-[#D5FF40] text-white hover:text-[#0A0B0E] backdrop-blur-md border border-white/25 hover:border-[#D5FF40]"
            }`}
          >
            {isSelected ? (
              <>
                <Check size={10} />
                <span>Selected</span>
              </>
            ) : (
              <span>Use This</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TemplateHouseModal({
  isOpen,
  onClose,
  selectedFormat,
  onSelectTemplate,
}: TemplateHouseModalProps) {
  const userProfile = useAppStore((s: any) => s.userProfile);
  const storeIsAdmin = useAppStore((s: any) => s.isAdmin);
  const isAdmin = Boolean(storeIsAdmin || userProfile?.email === "premspaw@gmail.com");
  const [items, setItems] = useState<TemplateHouseItem[]>(() => cachedTemplateCatalog || []);
  const [loading, setLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [category, setCategory] = useState("Trending");
  const [searchQuery, setSearchQuery] = useState("");
  const [warmingAll, setWarmingAll] = useState(false);
  const scrollRootRef = useRef<HTMLDivElement>(null);

  const loadCatalog = async (forceRefresh = false) => {
    const hasFreshCache =
      !forceRefresh &&
      cachedTemplateCatalog &&
      cachedTemplateCatalog.length > 0 &&
      Date.now() - cachedTemplateCatalogAt < CATALOG_STALE_MS;

    if (cachedTemplateCatalog && cachedTemplateCatalog.length > 0 && items.length === 0) {
      setItems(cachedTemplateCatalog);
    }
    if (hasFreshCache) return;

    if (!cachedTemplateCatalog || cachedTemplateCatalog.length === 0) {
      setLoading(true);
    }
    setCatalogError(null);
    try {
      const res = await fetch(getApiUrl("/api/template-house"), {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data?.templates)) {
        const rawServerList: TemplateHouseItem[] = json.data.templates;
        const serverList = rawServerList
          .filter((t) => CURATED_TEMPLATE_IDS.has(String(t.id)))
          .sort(
            (a, b) =>
              CURATED_TEMPLATE_ORDER.indexOf(String(a.id) as any) -
              CURATED_TEMPLATE_ORDER.indexOf(String(b.id) as any)
          );
        const serverUpdatedMs = json.data?.trendingUpdatedAt
          ? Date.parse(String(json.data.trendingUpdatedAt))
          : 0;
        const localSnap = readCachedTrendingSnapshot();
        const useLocalSnapshot =
          Boolean(localSnap) &&
          (!Number.isFinite(serverUpdatedMs) ||
            serverUpdatedMs === 0 ||
            (Boolean(localSnap?.pending) && Date.now() - (localSnap?.updatedAtMs || 0) < 30_000));

        const nextList = useLocalSnapshot && localSnap
          ? serverList.map((t) => ({ ...t, trending: localSnap.ids.has(String(t.id)) }))
          : serverList;

        if (!useLocalSnapshot) {
          const serverTrendingIds = nextList.filter((t) => t.trending).map((t) => String(t.id));
          writeCachedTrendingSnapshot(serverTrendingIds, json.data?.trendingUpdatedAt || null);
        }

        cachedTemplateCatalog = nextList;
        cachedTemplateCatalogAt = Date.now();
        setItems(nextList);
      } else if (!cachedTemplateCatalog) {
        setItems([]);
        setCatalogError("Could not load template catalog. Please retry.");
      }
    } catch {
      if (!cachedTemplateCatalog) {
        setItems([]);
        setCatalogError("Could not reach template server. Please retry.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void loadCatalog();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = searchQuery.trim().toLowerCase();
  // Trending = admin-picked shelf. Until something is picked, show everything; search spans all.
  const hasTrending = items.some((it) => it.trending);
  const filtered = items.filter((it) => {
    const matchesCat =
      Boolean(q) ||
      (category === "Trending" ? it.trending || !hasTrending : it.category === category);
    const matchesQuery =
      !q ||
      it.label.toLowerCase().includes(q) ||
      it.tagline.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q) ||
      it.samplePrompt.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const handleToggleTrending = async (id: FormatType | string, next: boolean) => {
    setItems((prev) => {
      const updated = prev.map((p) => (p.id === id ? { ...p, trending: next } : p));
      cachedTemplateCatalog = updated;
      writeCachedTrendingSnapshot(
        updated.filter((p) => p.trending).map((p) => String(p.id)),
        null,
        true
      );
      return updated;
    });
    try {
      const res = await fetch(getApiUrl(`/api/template-house/${encodeURIComponent(String(id))}/trending`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ trending: next }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) throw new Error("save failed");
      if (Array.isArray(json?.data?.trendingIds)) {
        writeCachedTrendingSnapshot(json.data.trendingIds, json.data.trendingUpdatedAt || null, false);
      }
    } catch {
      setItems((prev) => {
        const reverted = prev.map((p) => (p.id === id ? { ...p, trending: !next } : p));
        cachedTemplateCatalog = reverted;
        writeCachedTrendingSnapshot(
          reverted.filter((p) => p.trending).map((p) => String(p.id)),
          null,
          false
        );
        return reverted;
      });
    }
  };

  const handleWarmAll = async () => {
    if (warmingAll) return;
    setWarmingAll(true);
    try {
      await fetch(getApiUrl("/api/template-house/generate-all"), { method: "POST" });
      await loadCatalog(true);
    } catch {
      // ignore
    } finally {
      setWarmingAll(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 backdrop-blur-md p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92dvh] flex flex-col rounded-[24px] border border-[#32384D] bg-[#0D0F14] text-white shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* Header — single compact row, X button never wraps */}
        <div className="flex items-center justify-between gap-2.5 flex-nowrap px-4 sm:px-6 py-3 border-b border-[#232838] bg-[#12151D]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#D5FF40]/15 border border-[#D5FF40]/40 grid place-items-center text-[#D5FF40] shrink-0">
              <TemplateHouseIcon className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-['Space_Grotesk',sans-serif] text-sm sm:text-lg font-bold text-white truncate">
                Templates
              </h2>
              <p className="text-[10.5px] sm:text-xs text-[#C0C2B8] truncate">
                Pick a template look first, then type your prompt in the chat bar to generate.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Templates"
            className="w-8 h-8 rounded-full border border-[#2A2E3D] bg-[#181B25] hover:bg-[#232838] grid place-items-center text-[#C0C2B8] hover:text-white transition shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Category Filter Bar + Search — fixed (never scrolls/clips under the video cards).
            Chips scroll sideways on their own row; search + admin actions sit on a separate row on mobile. */}
        <div className="relative z-30 shrink-0 flex flex-col sm:flex-row sm:items-center gap-2 px-4 sm:px-6 py-2 border-b border-[#1E2230] bg-[#0F1219]">
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none min-w-0 flex-1 pb-0.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`h-7 px-2.5 sm:px-3 rounded-full font-mono text-[10px] sm:text-[10.5px] font-bold whitespace-nowrap transition shrink-0 cursor-pointer ${
                    active
                      ? "bg-[#D5FF40] text-[#0A0B0E]"
                      : "bg-[#171B26] text-[#C0C2B8] hover:text-white border border-[#2A2E3D]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 sm:ml-auto shrink-0">
            <div className="relative flex-1 sm:flex-none">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#C0C2B8]/70 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates..."
                className="h-7 w-full sm:w-44 rounded-full bg-[#171B26] border border-[#2A2E3D] focus:border-[#D5FF40]/60 pl-7 pr-3 text-[11px] text-white placeholder:text-[#C0C2B8]/60 outline-none"
              />
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={handleWarmAll}
                disabled={warmingAll}
                title="Re-verify and cache all MP4 demos"
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-[#2A2E3D] bg-[#181B25] hover:border-[#D5FF40]/45 font-mono text-[9.5px] font-semibold text-[#C0C2B8] hover:text-white transition shrink-0 cursor-pointer"
              >
                {warmingAll ? <Loader2 size={11} className="animate-spin text-[#D5FF40]" /> : <RefreshCw size={11} />}
                <span>{warmingAll ? "Syncing…" : "Sync MP4s"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Visual Cards Grid — own scroll area + isolated stacking so videos/iframes can't overlap the filter bar */}
        <div
          ref={scrollRootRef}
          className="relative z-0 isolate flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 custom-scrollbar"
        >
          {loading && items.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2 text-[#C0C2B8]">
              <Loader2 size={24} className="animate-spin text-[#D5FF40]" />
              <span className="font-mono text-xs">Loading Templates…</span>
            </div>
          ) : catalogError && items.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#C0C2B8]">
              <span className="font-mono text-xs text-rose-300">{catalogError}</span>
              <button
                type="button"
                onClick={() => loadCatalog(true)}
                className="px-3.5 py-1.5 rounded-full bg-[#D5FF40] text-[#0A0B0E] font-mono text-xs font-bold cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-3.5">
              {filtered.map((item) => (
                <TemplateDemoCard
                  key={item.id}
                  item={item}
                  isAdmin={isAdmin}
                  scrollRootRef={scrollRootRef}
                  isSelected={selectedFormat === item.id || (Boolean(item.targetFormat) && selectedFormat === item.targetFormat && item.id === "motion3d")}
                  onSelect={() => {
                    onSelectTemplate((item.targetFormat || item.id) as FormatType, item.samplePrompt);
                    onClose();
                  }}
                  onDemoGenerated={(id) =>
                    setItems((prev) => {
                      const updated = prev.map((p) => (p.id === id ? { ...p, demoReady: true } : p));
                      cachedTemplateCatalog = updated;
                      return updated;
                    })
                  }
                  onToggleTrending={() => handleToggleTrending(item.id, !item.trending)}
                />
              ))}
              {filtered.length === 0 && (
                <div className="col-span-full py-16 text-center font-mono text-xs text-[#C0C2B8]">
                  No templates here yet.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

