// HyperFrames-style deterministic seekable timeline driver for Edit Table HTML cards.
// Drives spring overshoot entrances (back.out), smooth exits, staggered steps,
// clip-path wipes, SVG draw-on paths, and deterministic data-count-to number counters.
export function setCardTime([t, d]) {
  const unit = (v) => Math.min(1, Math.max(0, v));
  const easeOutCubic = (v) => 1 - (1 - unit(v)) ** 3;
  // GSAP back.out(1.45) spring curve for crisp HyperFrames motion-graphic entrances
  const backOut = (v) => {
    const x = unit(v) - 1;
    const c1 = 1.45;
    const c3 = c1 + 1;
    return 1 + c3 * x * x * x + c1 * x * x;
  };

  // Compress the entrance on short selections and hold the resolved diagram.
  const phase = t / Math.min(1.6, d / 2.4);
  const exitFade = unit((d - t) / Math.min(0.24, d / 5));
  const enter = easeOutCubic(phase / 0.3) * exitFade;
  const spring = backOut(phase / 0.38) * exitFade;
  const draw = easeOutCubic((t - Math.min(0.14, d * 0.1)) / Math.min(1.35, d * 0.52));
  const wipe = easeOutCubic((t - Math.min(0.18, d * 0.1)) / Math.min(0.65, d * 0.3));

  const values = {
    enter,
    spring,
    exit: exitFade,
    draw,
    wipe,
    p: unit(t / d),
    s1: easeOutCubic((phase - 0.12) / 0.28) * exitFade,
    s2: easeOutCubic((phase - 0.36) / 0.28) * exitFade,
    s3: easeOutCubic((phase - 0.62) / 0.28) * exitFade,
    s4: easeOutCubic((phase - 0.88) / 0.28) * exitFade,
    s5: easeOutCubic((phase - 1.14) / 0.28) * exitFade,
  };

  const root = document.documentElement;
  for (const [key, value] of Object.entries(values)) {
    root.style.setProperty(`--${key}`, value.toFixed(4));
  }

  // Deterministic HyperFrames number count-up (no setInterval / Date.now)
  if (typeof document !== 'undefined' && document.querySelectorAll) {
    const counters = document.querySelectorAll('[data-count-to]');
    for (let i = 0; i < counters.length; i++) {
      const el = counters[i];
      const target = Number(el.getAttribute('data-count-to'));
      if (!Number.isFinite(target)) continue;
      const prefix = el.getAttribute('data-prefix') || '';
      const suffix = el.getAttribute('data-suffix') || '';
      const decimals = Number(el.getAttribute('data-decimals') || 0);
      const val = target * draw;
      el.textContent = `${prefix}${decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString()}${suffix}`;
    }
  }
}
