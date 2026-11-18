"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { X, Check, Film, Loader2, Sparkles, RefreshCw, Play } from "lucide-react";
import type { FormatType } from "../types";
import { getApiUrl } from "../../../config/apiConfig";
import { createSparkPreviewDocument } from "./spark-preview-document";

export interface TemplateHouseItem {
  id: FormatType;
  label: string;
  shortLabel: string;
  category: string;
  tagline: string;
  swatch: string;
  accent: string;
  demoDurationSec: number;
  samplePrompt: string;
  demoReady: boolean;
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

const CATEGORIES = ["All", "Character & Story", "Editorial & Minimal", "High Impact", "Generative"];

function TemplateDemoCard({
  item,
  isSelected,
  onSelect,
  onDemoGenerated,
}: {
  item: TemplateHouseItem;
  isSelected: boolean;
  onSelect: () => void;
  onDemoGenerated: (id: FormatType) => void;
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

  const showStoredMp4 = item.demoReady && !videoFailed;

  useEffect(() => {
    if (!isVisible || showStoredMp4 || previewCode || loadingPreview) return;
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
  }, [isVisible, showStoredMp4, previewCode, loadingPreview, item.previewEndpoint]);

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
      className={`group relative flex flex-col rounded-[16px] sm:rounded-[20px] border p-2 sm:p-2.5 text-left transition cursor-pointer ${
        isSelected
          ? "border-[#D5FF40] bg-[#191E2A] shadow-[0_0_0_1px_rgba(213,255,64,0.4),0_18px_40px_rgba(0,0,0,0.5)]"
          : "border-[#2A2E3D] bg-[#14161D] hover:border-[#D5FF40]/45 hover:bg-[#181B25]"
      }`}
    >
      {/* 9:16 Auto-Looping 6s Demo Stage (compact on mobile so multiple fit comfortably) */}
      <div className="relative w-full max-h-[168px] sm:max-h-none mx-auto aspect-[9/16] rounded-[10px] sm:rounded-[14px] overflow-hidden border border-[#2A2E3D] bg-[#0A0B0E]">
        {showStoredMp4 ? (
          <video
            src={getApiUrl(item.demoVideoUrl)}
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
          ) : (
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
          )}
        </div>
      </div>

      {/* Explanation + Sample Topic + Choose CTA */}
      <div className="mt-1.5 sm:mt-2.5 flex flex-col flex-1 justify-between gap-1.5 sm:gap-2 px-0.5">
        <div>
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full shrink-0 border border-white/20"
                style={{ background: item.swatch }}
              />
              <h3 className="font-['Space_Grotesk',sans-serif] text-[11px] sm:text-[13px] font-bold text-white truncate">
                {item.label}
              </h3>
            </div>
            {isSelected && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#D5FF40] px-1.5 py-0.5 font-mono text-[8px] sm:text-[9px] font-bold text-[#0A0B0E] shrink-0">
                <Check size={9} /> Active
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[9.5px] sm:text-[11px] leading-tight sm:leading-snug text-[#C0C2B8] line-clamp-2">
            {item.tagline}
          </p>
          {item.samplePrompt && (
            <div className="mt-1 px-1.5 py-0.5 rounded bg-[#0A0B0E]/80 border border-[#232736] font-mono text-[8px] sm:text-[9px] text-[#A6ABB9] truncate" title={item.samplePrompt}>
              <span className="text-[#D5FF40]">Prompt:</span> {item.samplePrompt}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          className={`w-full h-7 sm:h-8 rounded-[8px] sm:rounded-[10px] font-mono text-[9px] sm:text-[10.5px] font-bold uppercase tracking-wider transition ${
            isSelected
              ? "bg-[#D5FF40] text-[#0A0B0E]"
              : "bg-[#1F2433] text-white hover:bg-[#D5FF40] hover:text-[#0A0B0E] border border-[#2A2E3D]"
          }`}
        >
          {isSelected ? "Selected ✓" : "Generate Now"}
        </button>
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
  const [items, setItems] = useState<TemplateHouseItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState("All");
  const [warmingAll, setWarmingAll] = useState(false);

  const loadCatalog = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/template-house"));
      const json = await res.json().catch(() => null);
      if (json?.success && Array.isArray(json.data?.templates)) {
        setItems(json.data.templates);
      }
    } catch {
      // keep existing items on transient failure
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

  const filtered =
    category === "All" ? items : items.filter((it) => it.category === category);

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
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#232838] bg-[#12151D]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#D5FF40]/15 border border-[#D5FF40]/35 grid place-items-center text-[#D5FF40] shrink-0">
              <Sparkles size={17} />
            </span>
            <div className="min-w-0">
              <h2 className="font-['Space_Grotesk',sans-serif] text-base sm:text-lg font-bold text-white truncate">
                Template House · Visual 6s Demos
              </h2>
              <p className="text-[11px] sm:text-xs text-[#C0C2B8] truncate">
                Watch each template's 6-second animation loop before choosing — no guessing from text labels.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleWarmAll}
              disabled={warmingAll}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[#2A2E3D] bg-[#181B25] hover:border-[#D5FF40]/45 font-mono text-[10px] font-semibold text-[#C0C2B8] hover:text-white transition"
            >
              {warmingAll ? <Loader2 size={12} className="animate-spin text-[#D5FF40]" /> : <RefreshCw size={12} />}
              <span>{warmingAll ? "Caching MP4s…" : "Cache All MP4s"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Template House"
              className="w-8 h-8 rounded-full border border-[#2A2E3D] bg-[#181B25] hover:bg-[#232838] grid place-items-center text-[#C0C2B8] hover:text-white transition"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 border-b border-[#1E2230] overflow-x-auto scrollbar-none bg-[#0F1219]">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`h-7 px-3 rounded-full font-mono text-[10.5px] font-bold whitespace-nowrap transition shrink-0 ${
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

        {/* Visual Cards Grid */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 custom-scrollbar">
          {loading && items.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2 text-[#C0C2B8]">
              <Loader2 size={24} className="animate-spin text-[#D5FF40]" />
              <span className="font-mono text-xs">Loading Template House…</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-3.5">
              {filtered.map((item) => (
                <TemplateDemoCard
                  key={item.id}
                  item={item}
                  isSelected={selectedFormat === item.id}
                  onSelect={() => {
                    onSelectTemplate(item.id, item.samplePrompt);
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

