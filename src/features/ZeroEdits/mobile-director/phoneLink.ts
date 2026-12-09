import QRCode from "./qrEncoder.js";

/**
 * Builds the public mobile-record URL for a Director / Script Room session.
 * Priority:
 *  1. Runtime window.__ENV__.VITE_MOBILE_RECORD_ORIGIN (injected by server.js on Railway/production)
 *  2. Build-time import.meta.env.VITE_MOBILE_RECORD_ORIGIN
 *  3. Current browser origin
 */
export function phoneLink(id: string, { sameDevice = false, scriptAudio = false } = {}) {
  const runtimeOrigin =
    typeof window !== "undefined" ? (window as any).__ENV__?.VITE_MOBILE_RECORD_ORIGIN : "";
  const buildOrigin = import.meta.env.VITE_MOBILE_RECORD_ORIGIN || "";
  const browserOrigin = typeof window !== "undefined" ? window.location.origin : "https://www.zerolens.in";
  const origin = sameDevice ? browserOrigin : runtimeOrigin || buildOrigin || browserOrigin;
  const url = new URL("/mobile-record", origin);
  url.searchParams.set("session", id);
  if (scriptAudio) url.searchParams.set("scriptAudio", "1");
  return url.href;
}

export function qrImage(link: string) {
  const code = new QRCode(-1, 0);
  code.addData(link);
  code.make();
  const size = code.getModuleCount();
  const rows = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (code.isDark(y, x)) rows.push("M" + (x+4) + " " + (y+4) + "h1v1h-1z");
    }
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(size+8)+' '+(size+8)+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff"/><path fill="#000000" d="'+rows.join("")+'"/></svg>';
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
