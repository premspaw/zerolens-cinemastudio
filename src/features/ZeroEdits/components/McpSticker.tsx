import React from "react";
import { ArrowUpRight, PlugZap } from "lucide-react";
import { cn } from "../../../lib/utils";

/** Keep the current project, including any local clips and undo history, in this tab. */
export default function McpSticker({ className }: { className?: string }) {
  return (
    <a
      href="/mcp-connection"
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "group inline-flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border border-[#D5FF40]/35 bg-[#D5FF40]/[0.08] px-2.5 py-1 text-left text-[#D5FF40] hover:border-[#D5FF40]/80 hover:bg-[#D5FF40]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF40]",
        className
      )}
    >
      <span className="grid size-7 shrink-0 -rotate-6 place-items-center rounded-[9px] bg-[#D5FF40] text-[#0A0B0E] shadow-[0_2px_0_#799412] motion-safe:transition-transform motion-safe:group-hover:rotate-0">
        <PlugZap className="size-4" aria-hidden="true" />
      </span>
      <span className="flex-1">
        <span className="block text-xs font-bold leading-4">Connect to MCP</span>
        <span className="block text-[10.5px] leading-4 text-[#C0C2B8]">Edit with ChatGPT or Claude</span>
      </span>
      <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
      <span className="sr-only">Open MCP settings in a new tab</span>
    </a>
  );
}
