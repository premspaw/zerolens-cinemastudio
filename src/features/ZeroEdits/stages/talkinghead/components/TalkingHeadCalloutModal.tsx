"use client";

import React from "react";
import { createPortal } from "react-dom";
import { X, Check } from "lucide-react";
import { type TalkingHeadStudio } from "../hooks/useTalkingHeadStudio";

export function TalkingHeadCalloutModal({ studio }: { studio: TalkingHeadStudio }) {
  const {
    editingCallout,
    setEditingCallout,
    handleSaveCallout,
  } = studio;

  if (!editingCallout) return null;

  const modal = (
    <div className="fixed inset-0 z-[10052] bg-black/85 backdrop-blur-sm p-4 pb-20 flex flex-col items-center justify-center animate-fade-in">
          <div className="w-full max-w-[360px] bg-[#14161F] border border-white/20 rounded-2xl p-4 shadow-2xl flex flex-col gap-3 text-white">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold text-amber-400 uppercase">
                Edit Callout Badge
              </span>
              <button
                type="button"
                onClick={() => setEditingCallout(null)}
                className="text-white/60 hover:text-white"
              >
                <X size={14} />
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-white/70 font-bold uppercase">
                Title
              </label>
              <input
                type="text"
                value={editingCallout.title}
                onChange={(e) =>
                  setEditingCallout({ ...editingCallout, title: e.target.value })
                }
                className="bg-black/60 border border-white/20 rounded-lg px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-white/70 font-bold uppercase">
                Subtitle
              </label>
              <input
                type="text"
                value={editingCallout.subtitle}
                onChange={(e) =>
                  setEditingCallout({ ...editingCallout, subtitle: e.target.value })
                }
                className="bg-black/60 border border-white/20 rounded-lg px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingCallout(null)}
                className="px-3 py-1 rounded-lg bg-[#14161D]/10 hover:bg-[#14161D]/20 text-white text-[11px] font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCallout}
                className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-[11px] font-extrabold flex items-center gap-1 shadow-md"
              >
                <Check size={12} />
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </div>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
