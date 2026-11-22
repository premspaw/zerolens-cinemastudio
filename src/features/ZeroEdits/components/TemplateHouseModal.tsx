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

const CATEGORIES = ["All", "3D Motion", "Character & Story", "Editorial & Minimal", "High Impact", "Generative"];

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
  onSelect,
  onDemoGenerated,
}: {
  item: TemplateHouseItem;
  isSelected: boolean;
  isAdmin: boolean;
  onSelect: () => void;
  onDemoGenerated: (id: FormatType | string) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [previewCode, setPreviewCode] = useState<string>("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [renderingMp4, setRenderingMp4] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const showStoredMp4 = (item.demoReady || Boolean(item.r2Url)) && !videoFailed;
  const resolvedVideoSrc = item.r2Url || getApiUrl(`${item.demoVideoUrl}?v=2`);

  useEffect(() => {
    if (!isVisible || showStoredMp4 || previewCode) return;
    let cancelled = false;
    setLoadingPreview(true);
    fetch(getApiUrl(item.previewEndpoint))
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.data?.previewCode) {
          setPreviewCode(String(json.data.previewCode));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isVisible, showStoredMp4, previewCode, item.previewEndpoint]);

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
      <div className="relative w-full aspect-[9/16] rounded-[11px] sm:rounded-[14px] overflow-hidden border border-[#2A2E3D] bg-[#0A0B0E]">
        {showStoredMp4 ? (
          <video
            src={resolvedVideoSrc}
            autoPlay
            loop
            muted
            playsInline
            onError={() => setVideoFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : srcDoc ? (
          <iframe
            title={`${item.label} 6s demo preview`}
            srcDoc={srcDoc}
            sandbox="allow-scripts"
            className="w-full h-full border-0 pointer-events-none"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 sm:gap-2 text-[#C0C2B8] p-2 text-center">
            <Loader2 size={16} className="animate-spin text-[#D5FF40]" />
            <span className="font-mono text-[9px] uppercase tracking-wider">Loading demo…</span>
          </div>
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
  const [items, setItems] = useState<TemplateHouseItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [category, setCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [warmingAll, setWarmingAll] = useState(false);

  const loadCatalog = async () => {
    setLoading(true);
    setCatalogError(null);
    try {
      const res = await fetch(getApiUrl("/api/template-house"));
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data?.templates)) {
        setItems(json.data.templates);
      } else {
        setCatalogError("Could not load templates. Please retry.");
      }
    } catch {
      setCatalogError("Could not reach template server. Please retry.");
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
  const filtered = items.filter((it) => {
    const matchesCat = category === "All" || it.category === category;
    const matchesQuery =
      !q ||
      it.label.toLowerCase().includes(q) ||
      it.tagline.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q) ||
      it.samplePrompt.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const handleWarmAll = async () => {
    if (warmingAll) return;
    setWarmingAll(true);
    try {
      await fetch(getApiUrl("/api/template-house/generate-all"), { method: "POST" });
      await loadCatalog();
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

        {/* Category Filter Bar + Public Search + Admin Cache Action */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-4 sm:px-6 py-2 border-b border-[#1E2230] overflow-x-auto scrollbar-none bg-[#0F1219]">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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

          <div className="flex items-center gap-2 ml-auto shrink-0">
            <div className="relative">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#C0C2B8]/70 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates..."
                className="h-7 w-36 sm:w-44 rounded-full bg-[#171B26] border border-[#2A2E3D] focus:border-[#D5FF40]/60 pl-7 pr-3 text-[11px] text-white placeholder:text-[#C0C2B8]/60 outline-none"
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

        {/* Visual Cards Grid */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 custom-scrollbar">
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
                onClick={loadCatalog}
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
                  isSelected={selectedFormat === item.id || (Boolean(item.targetFormat) && selectedFormat === item.targetFormat && item.id === "motion3d")}
                  onSelect={() => {
                    onSelectTemplate((item.targetFormat || item.id) as FormatType, item.samplePrompt);
                    onClose();
                  }}
                  onDemoGenerated={(id) =>
                    setItems((prev) =>
                      prev.map((p) => (p.id === id ? { ...p, demoReady: true } : p))
                    )
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

