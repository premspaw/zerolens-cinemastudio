"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";

interface InstagramPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function InstagramPlanModal({ isOpen, onClose }: InstagramPlanModalProps) {
  if (!isOpen) return null;

  return (
    <motion.div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0A0B0E]/85 p-3 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="instagram-api-plan-title"
        initial={{ y: 14, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 10, scale: 0.98 }}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[24px] border border-[#2A2E3D] bg-[#14161D] p-5 shadow-2xl sm:p-6 text-white"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#D5FF40]">
              Official Connection Plan
            </p>
            <h2 id="instagram-api-plan-title" className="mt-1 text-xl font-bold text-white">
              What Meta lets Z see
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Instagram API plan"
            className="grid h-8 w-8 place-items-center rounded-full border border-[#2A2E3D] text-[#C0C2B8] hover:border-[#D5FF40] hover:text-white transition"
          >
            <X size={15} />
          </button>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-[#C0C2B8]">
          Meta’s Instagram API is designed for authorized Professional accounts (Business or Creator). It provides your connected account’s media and insights, plus certain public hashtag results and basic metadata/metrics for other Professional accounts. Z analyzes this verified data.
        </p>

        <div className="mt-4 rounded-[16px] border border-[#2A2E3D] bg-[#0A0B0E] p-3.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-[#D5FF40]">
            What this means for “trending”
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-[#C0C2B8]">
            Meta’s documented API offers scoped hashtag and media discovery rather than an arbitrary scraped feed. We rank the results we are permitted to fetch for selected niche hashtags and compare them against your own reel insights.
          </p>
        </div>

        <div className="mt-4">
          <p className="text-[9px] font-bold uppercase tracking-wider text-[#D5FF40]">
            To connect officially
          </p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[10px] leading-relaxed text-[#C0C2B8]">
            <li>Use an Instagram Business or Creator account and create a Meta developer app.</li>
            <li>Configure Meta OAuth and request only the permissions this feature requires.</li>
            <li>Store the Instagram token securely on the server, never exposing client tokens.</li>
          </ol>
        </div>

        <p className="mt-3 rounded-[12px] border border-[#2A2E3D] bg-[#0A0B0E] p-2.5 text-[9px] leading-relaxed text-[#C0C2B8]">
          Z’s AI model keys are completely separate from Instagram authorization. No unauthorized scraping is performed; all data follows Meta Developer policies.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <a
            href="https://www.postman.com/meta/instagram/collection/6yqw8pt/instagram-api"
            target="_blank"
            rel="noreferrer"
            className="rounded-full bg-[#D5FF40] px-4 py-2 text-[9px] font-bold text-[#0A0B0E] hover:bg-[#C0EC2B] transition"
          >
            Meta’s Official API Collection <ArrowRight size={10} className="ml-1 inline" />
          </a>
          <a
            href="https://developers.facebook.com/docs/instagram-platform/"
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-[#2A2E3D] bg-[#0A0B0E] px-3 py-2 text-[9px] font-bold text-[#C0C2B8] hover:text-white transition"
          >
            Instagram Platform Docs <ArrowRight size={10} className="ml-1 inline" />
          </a>
          <button
            onClick={onClose}
            className="ml-auto rounded-full border border-[#2A2E3D] bg-[#1C1F2B] px-3.5 py-2 text-[9px] font-bold text-white hover:border-[#D5FF40] transition"
          >
            Got it
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

