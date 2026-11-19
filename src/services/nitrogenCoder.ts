import type { ArgonAdaptiveBlueprint } from "./argonTechnician";

export interface NitrogenCompileOptions {
  /** Override canvas dimensions (defaults to 1080x1920 for 9:16, or 1920x1080 for 16:9) */
  width?: number;
  height?: number;
  /** Default sub-frame count for live preview (strictly 1 for 60fps anti-freeze) */
  liveSubFrames?: number;
}

const INLINE_GL3D_SOURCE = `window.GL3D = (function () {
  const M = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    look(e, c, up) { const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); },
    model(p, r, s) {
      const [rx, ry, rz] = r, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      const Ry = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1], Rx = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1], Rz = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
      let m = M.mul(M.mul(Ry, Rx), Rz); m = M.mul([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1], m); return M.mul(m, [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);
    },
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function create(width, height) {
    const cv = document.createElement('canvas'); cv.width = width; cv.height = height;
    const gl = cv.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: true, preserveDrawingBuffer: true });
    if (!gl) return null;
    const vs = \`#version 300 es
      in vec2 aP; uniform mat4 uVP, uM; uniform vec2 uS; out vec2 vUV; out vec3 vW;
      void main(){ vec4 w = uM * vec4((aP.x - 0.5) * uS.x, (0.5 - aP.y) * uS.y, 0.0, 1.0); vW = w.xyz; vUV = aP; gl_Position = uVP * w; }\`;
    const fs = \`#version 300 es
      precision highp float; in vec2 vUV; in vec3 vW; uniform sampler2D uT; uniform float uA, uB, uL, uFy, uRef, uFn, uFf, uSh, uShP; uniform vec3 uC, uFc; out vec4 o;
      void main(){ vec4 c = texture(uT, vUV, uB); c.rgb *= uL; c.rgb += vec3(uSh * max(0.0, 1.0 - abs(vUV.x * 0.65 + vUV.y * 0.35 - uShP) / 0.2)) * c.a;
        float f = clamp((distance(vW, uC) - uFn) / (uFf - uFn), 0.0, 1.0); c.rgb = mix(c.rgb, uFc * c.a, f * 0.9);
        float a = uA; if (uRef > 0.5) { a *= 0.2 * exp(-max(0.0, uFy - vW.y) / 160.0); }
        o = c * a; }\`;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'aP'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uVP', 'uM', 'uS', 'uT', 'uA', 'uB', 'uL', 'uFy', 'uRef', 'uFn', 'uFf', 'uC', 'uFc', 'uSh', 'uShP'].forEach(n => U[n] = gl.getUniformLocation(pr, n));
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    function texture(src) {
      const t = gl.createTexture(), o = { t, src, update() {
        gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); } };
      o.update(); return o;
    }
    function render(panels, opts) {
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const VP = M.mul(M.persp(opts.fov * Math.PI / 180, cv.width / cv.height, 10, 40000), M.look(opts.eye, opts.target, opts.up || [0, 1, 0]));
      gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uC, opts.eye); const fog = opts.fog || { near: 1e5, far: 2e5, color: [0, 0, 0] };
      gl.uniform1f(U.uFn, fog.near); gl.uniform1f(U.uFf, fog.far); gl.uniform3fv(U.uFc, fog.color); gl.uniform1f(U.uFy, opts.floorY ?? -1e6);
      const fwd = norm(sub(opts.target, opts.eye));
      const list = panels.filter(p => p && p.tex && (p.alpha ?? 1) > 0.002).map(p => { const z = dot(sub(p.pos, opts.eye), fwd); return { p, z, d: z - (p.bias || 0) }; }).sort((a, b) => b.d - a.d);
      const draw = (p, d, mirror) => {
        let m = M.model(p.pos, p.rot || [0, 0, 0], p.scale ?? 1);
        if (mirror) { const fy = opts.floorY; m = M.mul([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * fy, 0, 1], m); }
        const blur = Math.min(7, (p.blur ?? 0) + (opts.aperture || 0) * Math.abs(d - (opts.focus || d)) / Math.max(1, opts.focus || d));
        gl.uniformMatrix4fv(U.uM, false, m); gl.uniform2f(U.uS, p.w, p.h); gl.uniform1f(U.uA, p.alpha ?? 1); gl.uniform1f(U.uB, blur + (mirror ? 1.5 : 0));
        gl.uniform1f(U.uL, p.light ?? 1); gl.uniform1f(U.uRef, mirror ? 1 : 0); gl.uniform1f(U.uSh, mirror ? 0 : (p.sheen || 0)); gl.uniform1f(U.uShP, p.sheenPos ?? 0.5);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex.t); gl.uniform1i(U.uT, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      (opts.ground || []).forEach(p => { if (p && p.tex && (p.alpha ?? 1) > 0.002) draw(p, opts.focus || 1, false); });
      if (opts.floorY != null) list.forEach(({ p, z }) => { if (p.reflect !== false) draw(p, z, true); });
      list.forEach(({ p, z }) => draw(p, z, false));
      return cv;
    }
    function project(pt, opts) {
      const VP = M.mul(M.persp(opts.fov * Math.PI / 180, cv.width / cv.height, 10, 40000), M.look(opts.eye, opts.target, opts.up || [0, 1, 0]));
      const x = VP[0] * pt[0] + VP[4] * pt[1] + VP[8] * pt[2] + VP[12], y = VP[1] * pt[0] + VP[5] * pt[1] + VP[9] * pt[2] + VP[13], w = VP[3] * pt[0] + VP[7] * pt[1] + VP[11] * pt[2] + VP[15];
      return [(x / w * 0.5 + 0.5) * cv.width, (0.5 - y / w * 0.5) * cv.height];
    }
    return { gl, canvas: cv, texture, render, project };
  }
  return { create };
})();`;

function compileGl3dSaasHtml(bp: ArgonAdaptiveBlueprint, width: number, height: number): string {
  const bpJson = JSON.stringify(bp).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${bp.project} · Z8 Spatial 3D Motion</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700;800;900&family=JetBrains+Mono:wght@600;700&display=swap" rel="stylesheet">
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: transparent; display: flex; align-items: center; justify-content: center; font-family: 'Inter', system-ui, sans-serif; }
  canvas#c { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>
<script>${INLINE_GL3D_SOURCE}</script>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  const BP = ${bpJson};
  const q = new URLSearchParams(location.search);
  const SCALE = Math.max(0.5, Math.min(2, parseFloat(q.get('scale') || '1')));
  const IS_ALPHA = q.get('alpha') === '1' || Boolean(BP.alphaOverlay);
  const W = parseInt(q.get('w') || '${width}', 10);
  const H = parseInt(q.get('h') || '${height}', 10);
  const END = Math.max(2, Number(BP.duration) || 5);

  window.TOTAL = END;
  window.EVENTS = BP.events || [];
  let subFrames = q.has('sub') ? Math.max(1, parseInt(q.get('sub'), 10) || 1) : (q.has('t') ? 12 : 1);
  window.setMotionBlurSubFrames = function(n) { subFrames = Math.max(1, Math.min(12, Number(n) || 1)); };

  const cv = document.getElementById('c');
  cv.width = Math.round(W * SCALE);
  cv.height = Math.round(H * SCALE);
  const MAIN = cv.getContext('2d');
  const ACC = document.createElement('canvas');
  ACC.width = cv.width; ACC.height = cv.height;
  const ACTX = ACC.getContext('2d');

  let S3 = null;
  try { S3 = window.GL3D ? window.GL3D.create(cv.width, cv.height) : null; } catch (_) { S3 = null; }

  const clamp01 = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, a, b) => clamp01((t - a) / Math.max(0.001, b - a));
  const outExpo = k => (k = clamp01(k)) >= 1 ? 1 : 1 - Math.pow(2, -10 * k);
  const sine = k => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(k));

  const T = {};
  const TS = 2;
  function makePanel(w, h, pad, draw) {
    const c = document.createElement('canvas');
    c.width = (w + pad * 2) * TS; c.height = (h + pad * 2) * TS;
    const p = { c, w: w + pad * 2, h: h + pad * 2, tex: null, key: null };
    p.redraw = function(...args) {
      const key = JSON.stringify(args);
      if (key === p.key && (p.tex || !S3)) return p;
      p.key = key;
      const g = c.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      g.setTransform(TS, 0, 0, TS, pad * TS, pad * TS);
      draw(g, ...args);
      if (S3) {
        if (p.tex) p.tex.update();
        else p.tex = S3.texture(c);
      }
      return p;
    };
    return p;
  }

  let built = false;
  function ensureBuilt() {
    if (built) return;
    built = true;
    const primary = BP.theme.primaryColor || '#38BDF8';
    const accent = BP.theme.accentColor || '#818CF8';
    const isEdu = BP.domainSubType === 'educational';

    T.heroCard = makePanel(740, 860, 50, (g, metricPct, stepIdx) => {
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 48 * TS; g.shadowOffsetY = 20 * TS;
      g.beginPath(); g.roundRect(0, 0, 740, 860, 34);
      g.fillStyle = '#111522'; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,0.16)'; g.stroke();
      g.restore();

      // Top bar
      g.fillStyle = primary;
      g.beginPath(); g.roundRect(42, 42, 160, 34, 17); g.fill();
      g.font = '800 18px Inter, system-ui, sans-serif';
      g.fillStyle = '#07080C'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(isEdu ? 'MODULE 0' + (stepIdx + 1) : 'LIVE TELEMETRY', 122, 59);

      // Headline inside panel
      g.font = '800 48px Inter, system-ui, sans-serif';
      g.fillStyle = '#F8FAFC'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText(BP.theme.brandName.slice(0, 18), 42, 106);

      // Animated data chart / progress bars
      const bars = [0.45, 0.72, 0.58, 0.91, 0.84];
      for (let i = 0; i < bars.length; i++) {
        const bx = 48 + i * 130;
        const bh = Math.round(280 * bars[i] * metricPct);
        const by = 500 - bh;
        const grd = g.createLinearGradient(0, by, 0, 500);
        grd.addColorStop(0, primary); grd.addColorStop(1, accent);
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.beginPath(); g.roundRect(bx, 220, 88, 280, 16); g.fill();
        g.fillStyle = grd;
        g.beginPath(); g.roundRect(bx, by, 88, Math.max(16, bh), 16); g.fill();
      }

      // Metric counter pill
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.beginPath(); g.roundRect(42, 560, 656, 230, 24); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2; g.stroke();
      g.font = '800 84px Inter, system-ui, sans-serif';
      g.fillStyle = primary; g.textAlign = 'left';
      g.fillText('+' + Math.round(metricPct * 340) + '%', 72, 606);
      g.font = '600 28px Inter, system-ui, sans-serif';
      g.fillStyle = '#CBD5E1';
      g.fillText(BP.theme.showcaseTitle.slice(0, 32), 72, 712);
    }).redraw(1, 0);

    T.floatingChip = makePanel(440, 170, 20, (g) => {
      g.beginPath(); g.roundRect(0, 0, 440, 170, 26);
      g.fillStyle = 'rgba(17, 24, 39, 0.94)'; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = primary; g.stroke();
      g.font = '800 32px Inter, system-ui, sans-serif';
      g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(BP.theme.priceText || 'LIVE', 220, 85);
    }).redraw();
  }

  function renderPass(ctx, t) {
    ensureBuilt();
    const b0 = BP.beats[0] || { tStart: 0, tEnd: END * 0.3 };
    const b1 = BP.beats[1] || { tStart: END * 0.3, tEnd: END * 0.7 };
    const b2 = BP.beats[2] || { tStart: END * 0.7, tEnd: END };

    const kPull = outExpo(prog(t, b0.tStart, b0.tEnd));
    const kOrbit = sine(prog(t, b1.tStart, END));
    const kMetric = outExpo(prog(t, b0.tStart + 0.2, b2.tStart));
    const sheenSweep = prog(t, b1.tStart, END);
    const activeIdx = t < b1.tStart ? 0 : (t < b2.tStart ? 1 : 2);
    const beat = BP.beats[activeIdx] || BP.beats[0];

    T.heroCard.redraw(Math.max(0.15, kMetric), activeIdx);

    ctx.save();
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (!IS_ALPHA) {
      ctx.fillStyle = BP.theme.darkVoid || '#07080C';
      ctx.fillRect(0, 0, W, H);
      const rg = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.45, Math.max(W, H) * 0.6);
      rg.addColorStop(0, (BP.theme.primaryColor || '#38BDF8') + '40');
      rg.addColorStop(1, 'rgba(7,8,12,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }

    if (S3) {
      const baseD = W < H ? 1950 : 1450;
      const D = Math.exp(lerp(Math.log(baseD * 0.35), Math.log(baseD), kPull));
      const th = 0.38 * kOrbit * (t >= b2.tStart ? lerp(1, 0.15, outExpo(prog(t, b2.tStart, END))) : 1);
      const eye = [D * Math.sin(th), 120 * Math.sin(th), D * Math.cos(th)];
      const camOpts = {
        eye, target: [0, 0, 0], fov: 36, focus: D, aperture: 0.18,
        fog: { near: 2600, far: 6800, color: [0.027, 0.031, 0.047] },
      };
      const panels = [
        { tex: T.heroCard.tex, w: T.heroCard.w, h: T.heroCard.h, pos: [0, -30, 0], rot: [0, -0.14 * (1 - kPull), 0], sheen: 0.38, sheenPos: sheenSweep },
        { tex: T.floatingChip.tex, w: T.floatingChip.w, h: T.floatingChip.h, pos: [210, 320, 140], rot: [-0.08, -0.22, 0.04], bias: 18, sheen: 0.45, sheenPos: sheenSweep },
      ];
      const outCanvas = S3.render(panels, camOpts);
      ctx.drawImage(outCanvas, 0, 0, W, H);
    } else {
      // Deterministic 2D perspective fallback if WebGL2 unavailable
      const sc = lerp(0.55, 0.92, kPull);
      ctx.save();
      ctx.translate(W * 0.5, H * 0.52);
      ctx.scale(sc, sc);
      ctx.drawImage(T.heroCard.c, -T.heroCard.w / 2, -T.heroCard.h / 2, T.heroCard.w, T.heroCard.h);
      ctx.restore();
    }

    // Word-by-word clean rise headline (top safe zone)
    const words = String(beat.headline || '').split(/\\s+/).filter(Boolean).slice(0, 5);
    const beatT = t - beat.tStart;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fontSize = W < H ? 64 : 74;
    ctx.font = '900 ' + fontSize + 'px Inter, system-ui, sans-serif';
    const lineText = words.join(' ');
    const rise = outExpo(clamp01(beatT / 0.35));
    ctx.globalAlpha = rise;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(lineText, W * 0.5, H * 0.14 + (1 - rise) * 28, W * 0.86);

    if (activeIdx === BP.beats.length - 1) {
      const ctaP = outExpo(prog(t, beat.tStart + 0.2, END));
      ctx.globalAlpha = ctaP;
      ctx.fillStyle = BP.theme.primaryColor || '#38BDF8';
      const bw = Math.min(W * 0.78, 640), bh = 86;
      ctx.beginPath(); ctx.roundRect(W * 0.5 - bw / 2, H * 0.85, bw, bh, 43); ctx.fill();
      ctx.fillStyle = '#07080C';
      ctx.font = '800 32px Inter, system-ui, sans-serif';
      ctx.fillText(BP.theme.ctaText || 'GET STARTED →', W * 0.5, H * 0.85 + bh / 2);
    }
    ctx.restore();
  }

  function render(t) {
    const safeT = Math.max(0, Math.min(END, Number(t) || 0));
    if (subFrames <= 1) {
      renderPass(MAIN, safeT);
      return;
    }
    const shutter = 0.5 / 24;
    ACTX.setTransform(1, 0, 0, 1, 0, 0);
    ACTX.clearRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < subFrames; i++) {
      const st = Math.max(0, safeT - shutter * (i / subFrames));
      renderPass(MAIN, st);
      ACTX.globalAlpha = 1 / (i + 1);
      ACTX.drawImage(cv, 0, 0);
    }
    ACTX.globalAlpha = 1;
    MAIN.setTransform(1, 0, 0, 1, 0, 0);
    MAIN.clearRect(0, 0, cv.width, cv.height);
    MAIN.drawImage(ACC, 0, 0);
  }

  window.renderAt = render;
  window.renderFrame = render;
  window.ready = true;

  if (q.has('t')) {
    render(parseFloat(q.get('t') || '0'));
  } else {
    let startTs = null;
    function loop(ts) {
      if (startTs === null) startTs = ts;
      const elapsed = ((ts - startTs) / 1000) % END;
      render(elapsed);
      requestAnimationFrame(loop);
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(loop));
    } else {
      requestAnimationFrame(loop);
    }
  }
})();
</script>
</body>
</html>`;
}

function compileThreeHybridOrPosterHtml(bp: ArgonAdaptiveBlueprint, width: number, height: number): string {
  const bpJson = JSON.stringify(bp).replace(/</g, "\\u003c");
  const isKineticOnly = bp.engine === "KINETIC_POSTER";
  const isLuxury = bp.archetype === "EDITORIAL_LUXURY";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${bp.project} · Z8 3D Motion</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@600;700;800;900&family=Playfair+Display:wght@700;800;900&display=swap" rel="stylesheet">
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: transparent; display: flex; align-items: center; justify-content: center; font-family: 'Inter', system-ui, sans-serif; }
  canvas#c { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>
${isKineticOnly ? "" : '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'}
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  const BP = ${bpJson};
  const q = new URLSearchParams(location.search);
  const SCALE = Math.max(0.5, Math.min(2, parseFloat(q.get('scale') || '1')));
  const IS_ALPHA = q.get('alpha') === '1' || Boolean(BP.alphaOverlay);
  const W = parseInt(q.get('w') || '${width}', 10);
  const H = parseInt(q.get('h') || '${height}', 10);
  const END = Math.max(2, Number(BP.duration) || 5);
  const IS_LUXURY = ${isLuxury};
  const IS_KINETIC = ${isKineticOnly};

  window.TOTAL = END;
  window.EVENTS = BP.events || [];
  let subFrames = q.has('sub') ? Math.max(1, parseInt(q.get('sub'), 10) || 1) : (q.has('t') ? 12 : 1);
  window.setMotionBlurSubFrames = function(n) { subFrames = Math.max(1, Math.min(12, Number(n) || 1)); };

  const cv = document.getElementById('c');
  cv.width = Math.round(W * SCALE);
  cv.height = Math.round(H * SCALE);
  const MAIN = cv.getContext('2d');
  const ACC = document.createElement('canvas');
  ACC.width = cv.width; ACC.height = cv.height;
  const ACTX = ACC.getContext('2d');

  const clamp01 = v => Math.max(0, Math.min(1, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, a, b) => clamp01((t - a) / Math.max(0.001, b - a));
  const outExpo = k => (k = clamp01(k)) >= 1 ? 1 : 1 - Math.pow(2, -10 * k);
  const outBack = k => { k = clamp01(k); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };

  // Deterministic particle table (140 items)
  const P_COUNT = Math.min(160, Math.max(60, Number(BP.geometry3D?.particles?.count) || 140));
  const PARTICLES = [];
  for (let i = 0; i < P_COUNT; i++) {
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 1.7) * 28461.123;
    const s3 = Math.sin(i * 45.164 + 3.1) * 19283.419;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);
    PARTICLES.push({
      ang: r1 * Math.PI * 2,
      spd: 260 + r2 * 640,
      size: 6 + r3 * 16,
      rotSpd: (r1 - 0.5) * 10,
      kind: i % 3,
    });
  }

  // Offscreen Three.js WebGL Stage (when THREE is available & WebGL initializes cleanly)
  let glCanvas = null, renderer = null, scene3D = null, camera3D = null, heroGroup = null, badgeGroup = null;
  function initThree() {
    if (IS_KINETIC || typeof window.THREE === 'undefined') return;
    try {
      glCanvas = document.createElement('canvas');
      glCanvas.width = cv.width; glCanvas.height = cv.height;
      renderer = new window.THREE.WebGLRenderer({ canvas: glCanvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(cv.width, cv.height, false);
      scene3D = new window.THREE.Scene();
      camera3D = new window.THREE.PerspectiveCamera(38, W / H, 0.1, 100);

      scene3D.add(new window.THREE.AmbientLight(0xffffff, IS_LUXURY ? 0.65 : 0.78));
      const keyLight = new window.THREE.DirectionalLight(BP.theme.glare?.keyLightColor || '#FFF3E0', 1.85);
      keyLight.position.set(5, 8, 7);
      scene3D.add(keyLight);
      const rimLight = new window.THREE.PointLight(BP.theme.glare?.rimLightColor || BP.theme.primaryColor, 3.4, 28);
      rimLight.position.set(-6, 4, -4);
      scene3D.add(rimLight);

      heroGroup = new window.THREE.Group();
      scene3D.add(heroGroup);

      // 2048x1024 360-degree wrap-around CanvasTexture label
      const texCv = document.createElement('canvas');
      texCv.width = 2048; texCv.height = 1024;
      const tg = texCv.getContext('2d');
      const heroType = String(BP.geometry3D?.heroModel || '');
      if (IS_LUXURY) {
        const lg = tg.createLinearGradient(0, 0, 2048, 1024);
        lg.addColorStop(0, BP.theme.darkVoid || '#0C0A09');
        lg.addColorStop(0.5, '#1F2937');
        lg.addColorStop(1, BP.theme.darkVoid || '#0C0A09');
        tg.fillStyle = lg; tg.fillRect(0, 0, 2048, 1024);
        tg.fillStyle = BP.theme.primaryColor; tg.fillRect(0, 390, 2048, 240);
      } else {
        const stripes = 16, sw = texCv.width / stripes;
        for (let i = 0; i < stripes; i++) {
          tg.fillStyle = i % 2 === 0 ? BP.theme.primaryColor : (BP.theme.secondaryColor || '#FFFFFF');
          tg.fillRect(i * sw, 0, sw + 2, texCv.height);
        }
        tg.fillStyle = BP.theme.primaryColor;
        tg.beginPath(); tg.roundRect(624, 210, 800, 600, 48); tg.fill();
        tg.lineWidth = 18; tg.strokeStyle = BP.theme.secondaryColor || '#FFFFFF'; tg.stroke();
      }
      tg.font = '900 175px Anton, Impact, sans-serif';
      tg.fillStyle = '#FFFFFF'; tg.textAlign = 'center'; tg.textBaseline = 'middle';
      tg.fillText((BP.theme.brandName || 'Z8').split(' ').slice(0, 2).join(' '), 1024, 512);

      const tex = new window.THREE.CanvasTexture(texCv);
      const mat = new window.THREE.MeshStandardMaterial({
        map: tex,
        roughness: IS_LUXURY ? 0.16 : 0.28,
        metalness: IS_LUXURY ? 0.72 : 0.15,
        side: window.THREE.DoubleSide,
      });

      if (/BUCKET/.test(heroType)) {
        const body = new window.THREE.Mesh(new window.THREE.CylinderGeometry(1.75, 1.25, 3.0, 64, 1, true), mat);
        heroGroup.add(body);
        const rim = new window.THREE.Mesh(new window.THREE.TorusGeometry(1.75, 0.09, 16, 64), new window.THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.25 }));
        rim.rotation.x = Math.PI / 2; rim.position.y = 1.5; heroGroup.add(rim);
        // Sculptural crispy pieces inside rim
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const piece = new window.THREE.Mesh(
            new window.THREE.DodecahedronGeometry(0.42 + (i % 3) * 0.08, 1),
            new window.THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.65 })
          );
          piece.position.set(Math.cos(a) * 0.72, 1.48 + (i % 2) * 0.22, Math.sin(a) * 0.72);
          piece.scale.set(1.2, 0.85, 1.0);
          heroGroup.add(piece);
        }
      } else if (/PRISM|EDUCATIONAL/.test(heroType)) {
        const core = new window.THREE.Mesh(new window.THREE.OctahedronGeometry(1.6, 0), mat);
        heroGroup.add(core);
        const ring1 = new window.THREE.Mesh(new window.THREE.TorusGeometry(2.35, 0.08, 18, 64), new window.THREE.MeshStandardMaterial({ color: BP.theme.accentColor, metalness: 0.6, roughness: 0.2 }));
        ring1.rotation.x = 0.75; heroGroup.add(ring1);
        const ring2 = new window.THREE.Mesh(new window.THREE.TorusGeometry(2.75, 0.06, 18, 64), new window.THREE.MeshStandardMaterial({ color: BP.theme.primaryColor, metalness: 0.5, roughness: 0.2 }));
        ring2.rotation.y = 0.9; heroGroup.add(ring2);
      } else if (IS_LUXURY || /SERUM|CHRONO|PEDESTAL/.test(heroType)) {
        const bottle = new window.THREE.Mesh(new window.THREE.CylinderGeometry(1.05, 1.15, 2.75, 64), mat);
        heroGroup.add(bottle);
        const cap = new window.THREE.Mesh(new window.THREE.CylinderGeometry(0.55, 0.62, 0.85, 48), new window.THREE.MeshStandardMaterial({ color: BP.theme.accentColor || '#D4AF37', metalness: 0.92, roughness: 0.14 }));
        cap.position.y = 1.75; heroGroup.add(cap);
        const halo = new window.THREE.Mesh(new window.THREE.TorusGeometry(2.2, 0.06, 20, 72), new window.THREE.MeshStandardMaterial({ color: BP.theme.accentColor || '#D4AF37', metalness: 0.9, roughness: 0.12 }));
        halo.rotation.x = Math.PI / 2.3; heroGroup.add(halo);
      } else {
        // Cylinder tub / beverage can / product box
        const body = new window.THREE.Mesh(new window.THREE.CylinderGeometry(1.45, 1.45, 2.95, 64), mat);
        heroGroup.add(body);
        const lid = new window.THREE.Mesh(new window.THREE.CylinderGeometry(1.52, 1.52, 0.45, 64), new window.THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.7, roughness: 0.25 }));
        lid.position.y = 1.62; heroGroup.add(lid);
      }

      // Secondary extruded starburst / metric ring prop
      badgeGroup = new window.THREE.Group();
      const coinMesh = new window.THREE.Mesh(
        new window.THREE.CylinderGeometry(0.95, 0.95, 0.22, 16),
        new window.THREE.MeshStandardMaterial({ color: BP.theme.accentColor || '#FFB800', metalness: 0.8, roughness: 0.2 })
      );
      coinMesh.rotation.x = Math.PI / 2;
      badgeGroup.add(coinMesh);
      badgeGroup.position.set(1.85, -1.25, 1.1);
      scene3D.add(badgeGroup);
    } catch (_) {
      renderer = null;
    }
  }
  initThree();

  function drawSunburstGlare(ctx, cx, cy, maxR, t, color, count) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.45);
    const rays = count || 14;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      const grd = ctx.createLinearGradient(0, 0, maxR, 0);
      grd.addColorStop(0, color + '88');
      grd.addColorStop(1, color + '00');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(maxR, -maxR * 0.08);
      ctx.lineTo(maxR, maxR * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function renderPass(ctx, t) {
    const b0 = BP.beats[0] || { tStart: 0, tEnd: END * 0.25 };
    const b1 = BP.beats[1] || { tStart: END * 0.25, tEnd: END * 0.69 };
    const b2 = BP.beats[2] || { tStart: END * 0.69, tEnd: END };
    const activeIdx = t < b1.tStart ? 0 : (t < b2.tStart ? 1 : 2);
    const beat = BP.beats[activeIdx] || BP.beats[0];
    const beatT = t - beat.tStart;

    ctx.save();
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const primary = BP.theme.primaryColor || '#E4002B';
    const secondary = BP.theme.secondaryColor || '#FFFFFF';
    const accent = BP.theme.accentColor || '#FFB800';
    const voidCol = BP.theme.darkVoid || '#140407';

    // 1. Prompt-Adaptive Background Flood (skipped in ?alpha=1 transparent overlay mode!)
    if (!IS_ALPHA) {
      if (activeIdx === 0) {
        ctx.fillStyle = IS_LUXURY ? voidCol : primary;
        ctx.fillRect(0, 0, W, H);
        // Diagonal kinetic speed stripes
        ctx.save();
        ctx.globalAlpha = IS_LUXURY ? 0.12 : 0.22;
        ctx.fillStyle = IS_LUXURY ? accent : secondary;
        const drift = (t * 280) % 180;
        for (let x = -H; x < W + H; x += 180) {
          ctx.beginPath();
          ctx.moveTo(x + drift, 0); ctx.lineTo(x + drift + 70, 0);
          ctx.lineTo(x + drift - H * 0.35 + 70, H); ctx.lineTo(x + drift - H * 0.35, H);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      } else if (activeIdx === 1) {
        ctx.fillStyle = voidCol;
        ctx.fillRect(0, 0, W, H);
        drawSunburstGlare(ctx, W * 0.5, H * 0.52, Math.max(W, H) * 0.85, t, accent, 16);
      } else {
        if (IS_LUXURY) {
          ctx.fillStyle = voidCol;
          ctx.fillRect(0, 0, W, H);
          // Caustic warm gold sweep
          const sweepX = lerp(-W * 0.4, W * 1.4, outExpo(prog(t, b2.tStart, END)));
          const lg = ctx.createLinearGradient(sweepX - 240, 0, sweepX + 240, H);
          lg.addColorStop(0, 'rgba(212,175,55,0)');
          lg.addColorStop(0.5, accent + '44');
          lg.addColorStop(1, 'rgba(212,175,55,0)');
          ctx.fillStyle = lg;
          ctx.fillRect(0, 0, W, H);
        } else {
          // Iconic brand vertical stripes wipe
          const wipe = outExpo(prog(t, b2.tStart, b2.tStart + 0.35));
          const cols = 11, cw = W / cols;
          for (let i = 0; i < cols; i++) {
            ctx.fillStyle = i % 2 === 0 ? primary : secondary;
            ctx.fillRect(i * cw, 0, cw + 1, H * wipe);
          }
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.fillRect(0, 0, W, H);
        }
      }
    } else {
      // Transparent alpha mode: subtle radial glare aura around 3D hero only
      drawSunburstGlare(ctx, W * 0.5, H * 0.52, Math.min(W, H) * 0.42, t, accent, 12);
    }

    // 2. 3D Hero Render (Three.js or software 3D fallback)
    const slamK = outBack(prog(t, 0.0, 0.65));
    const orbitRot = prog(t, b1.tStart, b2.tStart) * Math.PI * 2;
    const settleK = activeIdx === 2 ? outExpo(prog(t, b2.tStart, b2.tStart + 0.4)) : 0;

    if (renderer && scene3D && camera3D && heroGroup) {
      const zDist = activeIdx === 0 ? lerp(11.5, 7.6, outExpo(prog(t, b0.tStart, b0.tEnd))) : (activeIdx === 1 ? 7.2 : lerp(7.2, 8.2, settleK));
      camera3D.position.set(0, activeIdx === 0 ? lerp(-1.2, 0.35, slamK) : 0.4, zDist);
      camera3D.lookAt(0, 0, 0);

      heroGroup.scale.setScalar(Math.max(0.01, slamK * (W < H ? 0.92 : 1.08)));
      heroGroup.position.y = activeIdx === 0 ? lerp(-3.5, 0, slamK) : Math.sin(t * 3.2) * 0.12;
      heroGroup.rotation.y = activeIdx === 0 ? -0.35 + t * 0.6 : (activeIdx === 1 ? orbitRot : 0.28 * (1 - settleK));
      heroGroup.rotation.x = activeIdx === 1 ? 0.18 * Math.sin(t * 2.5) : 0.12;

      if (badgeGroup) {
        const bPop = outBack(prog(t, b1.tStart + 0.25, b1.tStart + 0.7));
        badgeGroup.scale.setScalar(Math.max(0.001, bPop));
        badgeGroup.rotation.y = t * 2.4;
      }
      renderer.render(scene3D, camera3D);
      ctx.drawImage(glCanvas, 0, 0, W, H);
    } else {
      // Deterministic 2D-projected 3D cylinder/badge fallback so frames are never blank without WebGL
      ctx.save();
      ctx.translate(W * 0.5, H * 0.52 + (1 - slamK) * 320);
      ctx.scale(slamK, slamK);
      ctx.rotate(Math.sin(t * 2.2) * 0.08);
      const bw = Math.min(W, H) * 0.34, bh = bw * 1.18;
      ctx.fillStyle = primary;
      ctx.beginPath(); ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 28); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = secondary; ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 ' + Math.round(bw * 0.24) + 'px Anton, Impact, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((BP.theme.brandName || 'Z8').split(' ')[0], 0, 0);
      ctx.restore();
    }

    // 3. Burst Particles (at showcase beat)
    const burstStart = Number(BP.geometry3D?.particles?.burstAt) || b1.tStart;
    if (t >= burstStart) {
      const bt = t - burstStart;
      const cx = W * 0.5, cy = H * 0.52;
      for (let i = 0; i < PARTICLES.length; i++) {
        const p = PARTICLES[i];
        const dist = bt * p.spd;
        if (dist > Math.max(W, H) * 0.9) continue;
        const px = cx + Math.cos(p.ang) * dist;
        const py = cy + Math.sin(p.ang) * dist + 140 * bt * bt;
        const alpha = clamp01(1 - bt / 1.8);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(px, py);
        ctx.rotate(bt * p.rotSpd);
        ctx.fillStyle = p.kind === 0 ? accent : (p.kind === 1 ? primary : secondary);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.72);
        ctx.restore();
      }
    }

    // 4. Kinetic Typography & Rotated Price/Badge Stamps
    const headFont = BP.theme.typography?.headlineFont === 'Playfair Display'
      ? "'Playfair Display', Georgia, serif"
      : "'Anton', Impact, sans-serif";
    const headSize = W < H ? 84 : 96;
    const popK = outBack(clamp01(beatT / 0.28));

    ctx.save();
    ctx.translate(W * 0.5, H * 0.16);
    ctx.scale(lerp(0.82, 1, popK), lerp(0.82, 1, popK));
    ctx.globalAlpha = clamp01(beatT / 0.16);
    ctx.font = '900 ' + headSize + 'px ' + headFont;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(String(beat.headline || '').slice(0, 28), 0, 0, W * 0.88);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(beat.headline || '').slice(0, 28), 0, 0, W * 0.88);
    ctx.restore();

    // Rotated Price / Metric Sticker (Beat 2+)
    if (t >= b1.tStart + 0.15) {
      const stkK = outBack(prog(t, b1.tStart + 0.15, b1.tStart + 0.45));
      ctx.save();
      ctx.translate(W * 0.76, H * 0.68);
      ctx.rotate(-0.14);
      ctx.scale(stkK, stkK);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.roundRect(-120, -52, 240, 104, 22); ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = '#111111'; ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.font = '900 44px Anton, Impact, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(BP.theme.priceText || 'NEW', 0, 2);
      ctx.restore();
    }

    // Payoff CTA Stamp (Beat 3)
    if (activeIdx === 2) {
      const ctaK = outBack(prog(t, b2.tStart + 0.2, b2.tStart + 0.55));
      ctx.save();
      ctx.translate(W * 0.5, H * 0.86);
      ctx.scale(ctaK, ctaK);
      const cw = Math.min(W * 0.84, 760), ch = 92;
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 46); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = '#111111'; ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.font = '900 34px Inter, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(BP.theme.ctaText || BP.theme.brandName, 0, 2, cw - 40);
      ctx.restore();
    }

    ctx.restore();
  }

  function render(t) {
    const safeT = Math.max(0, Math.min(END, Number(t) || 0));
    if (subFrames <= 1) {
      renderPass(MAIN, safeT);
      return;
    }
    const shutter = 0.5 / 24;
    ACTX.setTransform(1, 0, 0, 1, 0, 0);
    ACTX.clearRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < subFrames; i++) {
      const st = Math.max(0, safeT - shutter * (i / subFrames));
      renderPass(MAIN, st);
      ACTX.globalAlpha = 1 / (i + 1);
      ACTX.drawImage(cv, 0, 0);
    }
    ACTX.globalAlpha = 1;
    MAIN.setTransform(1, 0, 0, 1, 0, 0);
    MAIN.clearRect(0, 0, cv.width, cv.height);
    MAIN.drawImage(ACC, 0, 0);
  }

  window.renderAt = render;
  window.renderFrame = render;
  window.ready = true;

  if (q.has('t')) {
    render(parseFloat(q.get('t') || '0'));
  } else {
    let startTs = null;
    function loop(ts) {
      if (startTs === null) startTs = ts;
      const elapsed = ((ts - startTs) / 1000) % END;
      render(elapsed);
      requestAnimationFrame(loop);
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(loop));
    } else {
      requestAnimationFrame(loop);
    }
  }
})();
</script>
</body>
</html>`;
}

/**
 * Nitrogen Coder: Compiles an ArgonAdaptiveBlueprint into a self-contained HTML5
 * Three.js / gl3d.js / Kinetic Poster animation adhering to the 60fps live preview,
 * 12x export shutter blur, and ?alpha=1 transparent overlay contract.
 */
export function compileNitrogenScene(
  argonBlueprint: ArgonAdaptiveBlueprint,
  options?: NitrogenCompileOptions
): string {
  const defaultW = argonBlueprint.aspectRatio === "16:9" ? 1920 : 1080;
  const defaultH = argonBlueprint.aspectRatio === "16:9" ? 1080 : 1920;
  const width = options?.width || defaultW;
  const height = options?.height || defaultH;

  if (argonBlueprint.engine === "GL3D_SAAS_PANEL" || argonBlueprint.archetype === "SAAS_SPATIAL_UI") {
    return compileGl3dSaasHtml(argonBlueprint, width, height);
  }

  return compileThreeHybridOrPosterHtml(argonBlueprint, width, height);
}

