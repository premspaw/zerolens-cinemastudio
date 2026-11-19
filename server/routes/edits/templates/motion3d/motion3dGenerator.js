// ─────────────────────────────────────────────────────────────────────────────
// Z8 MOTION 3D GENERATOR — Prompt-Adaptive "Argon + Nitrogen" Engine (Server)
// Classifies user prompts into 4 Visual Archetypes (Physical 3D Product, Kinetic
// Retail Poster, Editorial/Medical Luxury, SaaS Spatial UI + Educational),
// extracts prompt-driven colors/glare/3D geometry, and compiles 60fps Three.js /
// gl3d.js / Kinetic Canvas scenes with ?alpha=1 transparent overlay support.
// ─────────────────────────────────────────────────────────────────────────────

const COLOR_WORD_MAP = {
  crimson: '#E4002B',
  red: '#E4002B',
  scarlet: '#DC2626',
  volt: '#CCFF00',
  lime: '#CCFF00',
  acid: '#D5FF40',
  gold: '#D4AF37',
  amber: '#FFB800',
  emerald: '#0D9488',
  teal: '#0D9488',
  cyan: '#00F0FF',
  blue: '#2563EB',
  cobalt: '#1D4ED8',
  indigo: '#4F46E5',
  purple: '#7C3AED',
  violet: '#8B5CF6',
  magenta: '#FF2A85',
  pink: '#EC4899',
  orange: '#F97316',
};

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
    return { gl, canvas: cv, texture, render };
  }
  return { create };
})();`;

export function classifyPromptArchetype(prompt = '', options = {}) {
  if (options.forceArchetype) {
    const engineMap = {
      PHYSICAL_3D_PRODUCT: 'THREEJS_HYBRID_POSTER',
      KINETIC_RETAIL_POSTER: 'KINETIC_POSTER',
      EDITORIAL_LUXURY: 'THREEJS_LUXURY_CAUSTIC',
      SAAS_SPATIAL_UI: 'GL3D_SAAS_PANEL',
    };
    return {
      archetype: options.forceArchetype,
      domainSubType: options.forceDomainSubType || 'product_promo',
      engine: engineMap[options.forceArchetype] || 'THREEJS_HYBRID_POSTER',
    };
  }
  const lower = String(prompt || '').toLowerCase();
  if (/\b(clinic|derma|skin|hair|dental|medical|doctor|pharma|hospital|serum|aesthetic|medspa|luxury|watch|rolex|jewelry|diamond|perfume|fragrance|real\s*estate|villa|penthouse|couture)\b/.test(lower)) {
    return { archetype: 'EDITORIAL_LUXURY', domainSubType: 'medical_luxury', engine: 'THREEJS_LUXURY_CAUSTIC' };
  }
  if (/\b(kfc|burger|pizza|chicken|bucket|coffee|espresso|soda|can|bottle|drink|beverage|gym|protein|whey|creatine|pre[\s-]?workout|supplement|tub|sneaker|shoe|headphone|earbud|gadget|camera|speaker|lipstick|skincare|cream|jar|box|package|unbox|food|snack)\b/.test(lower)) {
    return { archetype: 'PHYSICAL_3D_PRODUCT', domainSubType: 'product_promo', engine: 'THREEJS_HYBRID_POSTER' };
  }
  if (/\b(edu|educat|course|lesson|learn|study|explain|explainer|science|physics|biology|chemistry|math|history|classroom|tutorial|academy|curriculum|training|anatomy|cell|dna|solar)\b/.test(lower)) {
    const isSpatialEdu = /\b(code|algorithm|software|system|architecture|data|diagram|chart|ui)\b/.test(lower);
    return {
      archetype: isSpatialEdu ? 'SAAS_SPATIAL_UI' : 'PHYSICAL_3D_PRODUCT',
      domainSubType: 'educational',
      engine: isSpatialEdu ? 'GL3D_SAAS_PANEL' : 'THREEJS_HYBRID_POSTER',
    };
  }
  if (/\b(saas|software|app|web\s*app|dashboard|crm|fintech|analytics|workflow|api|sdk|developer|cloud|ai\s+tool|ai\s+agent|platform|zerolens|startup|ui|ux|interface|browser|terminal|automation)\b/.test(lower)) {
    return { archetype: 'SAAS_SPATIAL_UI', domainSubType: 'saas_ui', engine: 'GL3D_SAAS_PANEL' };
  }
  if (/\b(sale|discount|off|%\s*off|flash|offer|deal|promo|promotional|launch|drop|hype|event|festival|ticket|sports|stadium|black\s*friday|limited)\b/.test(lower)) {
    return { archetype: 'KINETIC_RETAIL_POSTER', domainSubType: 'retail_offer', engine: 'KINETIC_POSTER' };
  }
  return { archetype: 'PHYSICAL_3D_PRODUCT', domainSubType: 'product_promo', engine: 'THREEJS_HYBRID_POSTER' };
}

export function generateArgonAdaptiveBlueprint(userPrompt, audioTimestampsOrScript, isAlphaOverlay = false, options = {}) {
  const prompt = String(userPrompt || '3D Motion Showcase').trim();
  const lower = prompt.toLowerCase();
  const { archetype, domainSubType, engine } = classifyPromptArchetype(prompt, options);

  const hexMatches = prompt.match(/#[0-9a-fA-F]{6}\b/g);
  const explicitHex = hexMatches ? Array.from(new Set(hexMatches.map((h) => h.toUpperCase()))) : [];
  let kwColor = null;
  for (const [w, hex] of Object.entries(COLOR_WORD_MAP)) {
    if (new RegExp(`\\b${w}\\b`, 'i').test(lower)) { kwColor = hex; break; }
  }

  let primaryColor = '#E4002B';
  let secondaryColor = '#FFFFFF';
  let accentColor = '#FFB800';
  let darkVoid = '#140407';
  let glareType = 'SUNBURST_AND_RIM_SPECULAR';

  if (/\bkfc|chicken|burger|pizza|spice|chili\b/.test(lower)) {
    primaryColor = '#E4002B'; secondaryColor = '#FFFFFF'; accentColor = '#FFB800'; darkVoid = '#140407';
  } else if (/\bgym|protein|whey|creatine|supplement|fitness\b/.test(lower)) {
    primaryColor = '#CCFF00'; secondaryColor = '#F8FAFC'; accentColor = '#00F0FF'; darkVoid = '#08090C';
    glareType = 'ANISOTROPIC_METALLIC_RIM';
  } else if (domainSubType === 'medical_luxury' && /\bclinic|derma|skin|hair|medical|doctor|pharma|dental\b/.test(lower)) {
    primaryColor = '#0D9488'; secondaryColor = '#F8FAFC'; accentColor = '#D4AF37'; darkVoid = '#0B1316';
    glareType = 'CAUSTIC_GOLD_SWEEP';
  } else if (archetype === 'EDITORIAL_LUXURY') {
    primaryColor = '#D4AF37'; secondaryColor = '#FAF6F0'; accentColor = '#F3E5AB'; darkVoid = '#0C0A09';
    glareType = 'CAUSTIC_GOLD_SWEEP';
  } else if (domainSubType === 'educational') {
    primaryColor = '#2563EB'; secondaryColor = '#FFFDF7'; accentColor = '#F59E0B'; darkVoid = '#0F172A';
    glareType = 'ANISOTROPIC_METALLIC_RIM';
  } else if (archetype === 'SAAS_SPATIAL_UI') {
    primaryColor = '#38BDF8'; secondaryColor = '#F2F4F8'; accentColor = '#818CF8'; darkVoid = '#07080C';
    glareType = 'GLASS_SHEEN_BAND';
  } else if (archetype === 'KINETIC_RETAIL_POSTER') {
    primaryColor = '#FF2A85'; secondaryColor = '#FFE600'; accentColor = '#00E5FF'; darkVoid = '#0B0B10';
  }

  if (explicitHex[0]) primaryColor = explicitHex[0];
  else if (kwColor) primaryColor = kwColor;
  if (explicitHex[1]) accentColor = explicitHex[1];

  const priceMatch = prompt.match(/(?:[₹$€£]\s?\d+(?:[.,]\d+)?|\d+\s?%\s*(?:off)?)/i);
  const priceText = priceMatch
    ? priceMatch[0].toUpperCase()
    : domainSubType === 'medical_luxury' ? 'CLINICAL' : domainSubType === 'educational' ? '3 STEPS' : domainSubType === 'saas_ui' ? 'LIVE v2' : 'NEW DROP';

  let brandName = 'Z8 STUDIO';
  if (/\bkfc\b/i.test(prompt)) brandName = 'KFC BUCKET FEST';
  else if (/\bwhey|protein\b/i.test(prompt)) brandName = 'APEX WHEY PRO';
  else if (/\bclinic|derma|skin|hair\b/i.test(prompt)) brandName = 'DERMA AURA CLINIC';
  else if (/\bzerolens\b/i.test(prompt)) brandName = 'ZEROLENS AI';
  else {
    const words = prompt.replace(/[^a-zA-Z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !/^(the|for|and|with|sec|seconds|video|promo|promotion|ad|reel|make|create|about)$/i.test(w));
    if (words.length >= 2) brandName = `${words[0]} ${words[1]}`.toUpperCase();
    else if (words.length === 1) brandName = words[0].toUpperCase();
  }

  const hookWords = /\bkfc\b/i.test(lower)
    ? ['CRAVING', 'THE', 'CRUNCH?']
    : domainSubType === 'medical_luxury'
    ? ['CLINICAL', 'RADIANCE', 'REDEFINED']
    : domainSubType === 'educational'
    ? ['MASTER', 'THE', 'CONCEPT']
    : domainSubType === 'saas_ui'
    ? ['SHIP', '10X', 'FASTER']
    : domainSubType === 'retail_offer'
    ? ['FLASH', 'DROP', 'LIVE']
    : ['UNBOX', 'THE', 'ICON'];

  const showcaseTitle = /\bkfc\b/i.test(lower)
    ? 'HOT & CRISPY · 10 PC'
    : domainSubType === 'medical_luxury'
    ? 'DERMATOLOGIST LED PROTOCOL'
    : domainSubType === 'educational'
    ? 'VISUAL BREAKDOWN'
    : domainSubType === 'saas_ui'
    ? 'REAL-TIME WORKSPACE'
    : `${brandName} · STUDIO`;

  const ctaText = domainSubType === 'medical_luxury'
    ? 'BOOK CONSULTATION →'
    : domainSubType === 'educational'
    ? 'LEARN STEP BY STEP →'
    : domainSubType === 'saas_ui'
    ? 'START FREE TRIAL →'
    : `GET ${brandName} · ${priceText} →`;

  let heroModel = 'PRODUCT_HERO_BOX_ON_TURNTABLE_PODIUM';
  if (/\bkfc|bucket|chicken\b/.test(lower)) heroModel = 'CONICAL_STRIPED_BUCKET_WITH_CRISPY_TOPPINGS';
  else if (/\bprotein|whey|tub|gym\b/.test(lower)) heroModel = 'CYLINDRICAL_SUPPLEMENT_TUB_WITH_METALLIC_LID';
  else if (domainSubType === 'medical_luxury') heroModel = 'FROSTED_GLASS_CLINICAL_SERUM_PEDESTAL';
  else if (domainSubType === 'educational') heroModel = 'EDUCATIONAL_ORBITAL_KNOWLEDGE_PRISM';
  else if (archetype === 'SAAS_SPATIAL_UI') heroModel = 'GL3D_SUPERSAMPLED_SAAS_PANEL_STACK';
  else if (archetype === 'KINETIC_RETAIL_POSTER') heroModel = 'EXTRUDED_3D_PROMO_BADGE_AND_SLAB';

  const duration = Math.max(4, Number(options.durationSec) || 6);
  const customBeats = Array.isArray(options.beats) && options.beats.length > 0 ? options.beats : null;
  const beats = customBeats
    ? customBeats.map((b, i) => ({
        id: b.id || (i === 0 ? 'hook' : i === customBeats.length - 1 ? 'payoff' : `beat${i}`),
        tStart: Number(b.start ?? b.tStart ?? 0),
        tEnd: Number(b.end ?? b.tEnd ?? duration),
        bgTreatment: i === 0 ? 'DIAGONAL_SPEED_STRIPES' : i === customBeats.length - 1 ? 'BRAND_LOCKUP' : 'SUNBURST_GLARE',
        headline: String(b.headline || hookWords.join(' ')).toUpperCase(),
        subline: String(b.script || showcaseTitle),
        cameraMove: 'Continuous one-way 3D orbital camera sweep.',
      }))
    : [
        { id: 'hook', tStart: 0, tEnd: +(duration * 0.25).toFixed(2), bgTreatment: 'DIAGONAL_SPEED_STRIPES', headline: hookWords.join(' '), subline: brandName, cameraMove: 'Fast exponential push-in.' },
        { id: 'showcase', tStart: +(duration * 0.25).toFixed(2), tEnd: +(duration * 0.69).toFixed(2), bgTreatment: 'SUNBURST_GLARE', headline: showcaseTitle, subline: priceText, cameraMove: 'Continuous 360 turntable orbit.' },
        { id: 'payoff', tStart: +(duration * 0.69).toFixed(2), tEnd: duration, bgTreatment: 'BRAND_LOCKUP', headline: brandName, subline: ctaText, cameraMove: 'Dead-centre hero lockup.' },
      ];

  const t1 = beats[1]?.tStart ?? +(duration * 0.25).toFixed(2);
  const t2 = beats[beats.length - 1]?.tStart ?? +(duration * 0.69).toFixed(2);

  return {
    project: prompt.replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).slice(0, 4).join('_') || 'Z8_Motion_3D',
    userPrompt: prompt,
    archetype,
    domainSubType,
    engine,
    alphaOverlay: Boolean(isAlphaOverlay),
    aspectRatio: options.aspectRatio || '9:16',
    duration,
    fps: 24,
    scale: 2,
    theme: {
      brandName,
      hookWords,
      showcaseTitle,
      priceText,
      ctaText,
      primaryColor,
      secondaryColor,
      accentColor,
      darkVoid,
      glare: { type: glareType, intensity: 0.88, color: accentColor, rimLightColor: primaryColor, keyLightColor: '#FFF3E0' },
      typography: {
        headlineFont: archetype === 'EDITORIAL_LUXURY' ? 'Playfair Display' : archetype === 'SAAS_SPATIAL_UI' ? 'Inter' : 'Anton',
        bodyFont: 'Inter',
        monoFont: 'JetBrains Mono',
      },
    },
    geometry3D: {
      heroModel,
      particles: { count: 140, burstAt: t1 },
    },
    beats,
    events: [
      { name: 'hook.stomp', t: 0.05 },
      { name: 'hero.slam', t: 0.25 },
      { name: 'crunch.burst', t: t1 },
      { name: 'badge.pop', t: +(t1 + 0.3).toFixed(2) },
      { name: 'stripe.lock', t: t2 },
      { name: 'cta.stamp', t: +(t2 + 0.28).toFixed(2) },
      { name: 'end', t: duration },
    ],
  };
}

export function compileNitrogenScene(bp, options = {}) {
  const W = options.width || (bp.aspectRatio === '16:9' ? 1920 : 1080);
  const H = options.height || (bp.aspectRatio === '16:9' ? 1080 : 1920);
  const bpJson = JSON.stringify(bp).replace(/</g, '\\u003c');
  const isGl3d = bp.engine === 'GL3D_SAAS_PANEL' || bp.archetype === 'SAAS_SPATIAL_UI';
  const isKinetic = bp.engine === 'KINETIC_POSTER';
  const isLuxury = bp.archetype === 'EDITORIAL_LUXURY';

  if (isGl3d) {
    return `<!doctype html>
<html lang="en" data-z8-nitrogen="1">
<head>
<meta charset="utf-8">
<title>${bp.project} · 3D Motion</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@600;700;800;900&display=swap" rel="stylesheet">
<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;font-family:'Inter',sans-serif}canvas#c{width:100%;height:100%;object-fit:cover;display:block}</style>
<script>${INLINE_GL3D_SOURCE}</script>
</head>
<body><canvas id="c"></canvas>
<script>
(function(){
  const BP = ${bpJson};
  const q = new URLSearchParams(location.search);
  const SCALE = Math.max(0.5, Math.min(2, parseFloat(q.get('scale') || '1')));
  const IS_ALPHA = q.get('alpha') === '1' || Boolean(BP.alphaOverlay);
  const W = parseInt(q.get('w') || '${W}', 10), H = parseInt(q.get('h') || '${H}', 10);
  const END = Math.max(2, Number(BP.duration) || 6);
  window.TOTAL = END; window.EVENTS = BP.events || [];
  let subFrames = q.has('sub') ? Math.max(1, parseInt(q.get('sub'), 10) || 1) : (q.has('t') ? 12 : 1);
  window.setMotionBlurSubFrames = n => { subFrames = Math.max(1, Math.min(12, Number(n) || 1)); };

  const cv = document.getElementById('c'); cv.width = Math.round(W * SCALE); cv.height = Math.round(H * SCALE);
  const MAIN = cv.getContext('2d');
  const ACC = document.createElement('canvas'); ACC.width = cv.width; ACC.height = cv.height;
  const ACTX = ACC.getContext('2d');
  let S3 = null; try { S3 = window.GL3D ? window.GL3D.create(cv.width, cv.height) : null; } catch (_) {}

  const clamp01 = v => Math.max(0, Math.min(1, v)), lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, a, b) => clamp01((t - a) / Math.max(0.001, b - a));
  const outExpo = k => (k = clamp01(k)) >= 1 ? 1 : 1 - Math.pow(2, -10 * k);
  const sine = k => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(k));
  const TS = 2;
  function makePanel(w, h, pad, draw) {
    const c = document.createElement('canvas'); c.width = (w + pad * 2) * TS; c.height = (h + pad * 2) * TS;
    const p = { c, w: w + pad * 2, h: h + pad * 2, tex: null, key: null };
    p.redraw = function(...args) {
      const key = JSON.stringify(args); if (key === p.key && (p.tex || !S3)) return p; p.key = key;
      const g = c.getContext('2d'); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,c.width,c.height);
      g.setTransform(TS,0,0,TS,pad*TS,pad*TS); draw(g, ...args);
      if (S3) { if (p.tex) p.tex.update(); else p.tex = S3.texture(c); }
      return p;
    };
    return p;
  }

  let card = null, chip = null;
  function ensureBuilt() {
    if (card) return;
    const primary = BP.theme.primaryColor || '#38BDF8', accent = BP.theme.accentColor || '#818CF8';
    const isEdu = BP.domainSubType === 'educational';
    card = makePanel(740, 860, 50, (g, k, idx) => {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 48 * TS; g.shadowOffsetY = 20 * TS;
      g.beginPath(); g.roundRect(0,0,740,860,34); g.fillStyle = '#111522'; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,0.16)'; g.stroke(); g.restore();
      g.fillStyle = primary; g.beginPath(); g.roundRect(42,42,175,36,18); g.fill();
      g.font = '800 18px Inter,sans-serif'; g.fillStyle = '#07080C'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(isEdu ? 'STEP 0' + (idx + 1) : 'LIVE SYSTEM', 130, 60);
      g.font = '800 46px Inter,sans-serif'; g.fillStyle = '#F8FAFC'; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText((BP.theme.brandName || 'Z8').slice(0, 18), 42, 106);
      const bars = [0.46, 0.74, 0.58, 0.92, 0.82];
      for (let i = 0; i < bars.length; i++) {
        const bx = 48 + i * 130, bh = Math.round(280 * bars[i] * k), by = 500 - bh;
        const grd = g.createLinearGradient(0, by, 0, 500); grd.addColorStop(0, primary); grd.addColorStop(1, accent);
        g.fillStyle = 'rgba(255,255,255,0.06)'; g.beginPath(); g.roundRect(bx,220,88,280,16); g.fill();
        g.fillStyle = grd; g.beginPath(); g.roundRect(bx,by,88,Math.max(16,bh),16); g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.roundRect(42,560,656,230,24); g.fill();
      g.font = '800 82px Inter,sans-serif'; g.fillStyle = primary; g.fillText('+' + Math.round(k * 340) + '%', 72, 606);
      g.font = '600 28px Inter,sans-serif'; g.fillStyle = '#CBD5E1'; g.fillText((BP.theme.showcaseTitle || '').slice(0, 32), 72, 712);
    }).redraw(1, 0);
    chip = makePanel(420, 160, 20, (g) => {
      g.beginPath(); g.roundRect(0,0,420,160,26); g.fillStyle = 'rgba(17,24,39,0.94)'; g.fill();
      g.lineWidth = 2.5; g.strokeStyle = primary; g.stroke();
      g.font = '800 32px Inter,sans-serif'; g.fillStyle = '#FFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(BP.theme.priceText || 'LIVE', 210, 80);
    }).redraw();
  }

  function renderPass(ctx, t) {
    ensureBuilt();
    const beats = BP.beats || [{ tStart: 0, tEnd: END, headline: BP.theme.brandName }];
    const activeIdx = Math.max(0, beats.findIndex((b, i) => t >= b.tStart && (t < b.tEnd || i === beats.length - 1)));
    const beat = beats[activeIdx] || beats[0];
    const kPull = outExpo(prog(t, 0, Math.min(1.6, END * 0.35)));
    const kOrbit = sine(prog(t, END * 0.2, END));
    const kMetric = outExpo(prog(t, 0.15, END * 0.72));
    card.redraw(Math.max(0.15, kMetric), activeIdx);

    ctx.save(); ctx.setTransform(SCALE,0,0,SCALE,0,0); ctx.clearRect(0,0,W,H);
    if (!IS_ALPHA) {
      ctx.fillStyle = BP.theme.darkVoid || '#07080C'; ctx.fillRect(0,0,W,H);
      const rg = ctx.createRadialGradient(W*0.5, H*0.48, 30, W*0.5, H*0.48, Math.max(W,H)*0.6);
      rg.addColorStop(0, (BP.theme.primaryColor || '#38BDF8') + '42'); rg.addColorStop(1, 'rgba(7,8,12,0)');
      ctx.fillStyle = rg; ctx.fillRect(0,0,W,H);
    }
    if (S3) {
      const baseD = W < H ? 1950 : 1450;
      const D = Math.exp(lerp(Math.log(baseD * 0.38), Math.log(baseD), kPull));
      const th = 0.36 * kOrbit;
      const outCv = S3.render([
        { tex: card.tex, w: card.w, h: card.h, pos: [0, -30, 0], rot: [0, -0.14*(1-kPull), 0], sheen: 0.38, sheenPos: prog(t, 0.3, END) },
        { tex: chip.tex, w: chip.w, h: chip.h, pos: [200, 310, 140], rot: [-0.08, -0.22, 0.04], bias: 18, sheen: 0.45, sheenPos: prog(t, 0.3, END) }
      ], { eye: [D*Math.sin(th), 110*Math.sin(th), D*Math.cos(th)], target: [0,0,0], fov: 36, focus: D, aperture: 0.18 });
      ctx.drawImage(outCv, 0, 0, W, H);
    } else {
      const sc = lerp(0.55, 0.92, kPull);
      ctx.save(); ctx.translate(W*0.5, H*0.52); ctx.scale(sc, sc);
      ctx.drawImage(card.c, -card.w/2, -card.h/2, card.w, card.h); ctx.restore();
    }
    const rise = outExpo(clamp01((t - beat.tStart) / 0.35));
    ctx.globalAlpha = rise; ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 ' + (W < H ? 62 : 72) + 'px Inter,sans-serif';
    ctx.fillText(String(beat.headline || '').slice(0, 30), W*0.5, H*0.14 + (1 - rise)*24, W*0.88);
    if (activeIdx === beats.length - 1) {
      const cp = outExpo(prog(t, beat.tStart + 0.15, END));
      ctx.globalAlpha = cp; ctx.fillStyle = BP.theme.primaryColor || '#38BDF8';
      const bw = Math.min(W*0.78, 640), bh = 86;
      ctx.beginPath(); ctx.roundRect(W*0.5 - bw/2, H*0.85, bw, bh, 43); ctx.fill();
      ctx.fillStyle = '#07080C'; ctx.font = '800 32px Inter,sans-serif';
      ctx.fillText(BP.theme.ctaText || 'START NOW →', W*0.5, H*0.85 + bh/2, bw - 32);
    }
    ctx.restore();
  }

  function render(t) {
    const st = Math.max(0, Math.min(END, Number(t) || 0));
    if (subFrames <= 1) { renderPass(MAIN, st); return; }
    ACTX.setTransform(1,0,0,1,0,0); ACTX.clearRect(0,0,cv.width,cv.height);
    for (let i = 0; i < subFrames; i++) {
      renderPass(MAIN, Math.max(0, st - (0.5/24)*(i/subFrames)));
      ACTX.globalAlpha = 1/(i+1); ACTX.drawImage(cv,0,0);
    }
    ACTX.globalAlpha = 1; MAIN.setTransform(1,0,0,1,0,0); MAIN.clearRect(0,0,cv.width,cv.height); MAIN.drawImage(ACC,0,0);
  }
  window.renderAt = render; window.renderFrame = render; window.ready = true;
  if (q.has('t')) { render(parseFloat(q.get('t') || '0')); }
  else if (!q.has('render')) {
    let s0 = null;
    function loop(ts) { if (s0 === null) s0 = ts; render(((ts - s0)/1000) % END); requestAnimationFrame(loop); }
    requestAnimationFrame(loop);
  }
})();
</script></body></html>`;
  }

  return `<!doctype html>
<html lang="en" data-z8-nitrogen="1">
<head>
<meta charset="utf-8">
<title>${bp.project} · 3D Motion</title>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@600;800;900&family=Playfair+Display:wght@700;900&display=swap" rel="stylesheet">
<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;font-family:'Inter',sans-serif}canvas#c{width:100%;height:100%;object-fit:cover;display:block}</style>
${isKinetic ? '' : '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'}
</head>
<body><canvas id="c"></canvas>
<script>
(function(){
  const BP = ${bpJson};
  const q = new URLSearchParams(location.search);
  const SCALE = Math.max(0.5, Math.min(2, parseFloat(q.get('scale') || '1')));
  const IS_ALPHA = q.get('alpha') === '1' || Boolean(BP.alphaOverlay);
  const W = parseInt(q.get('w') || '${W}', 10), H = parseInt(q.get('h') || '${H}', 10);
  const END = Math.max(2, Number(BP.duration) || 6);
  const IS_LUXURY = ${isLuxury};
  const IS_KINETIC = ${isKinetic};
  window.TOTAL = END; window.EVENTS = BP.events || [];
  let subFrames = q.has('sub') ? Math.max(1, parseInt(q.get('sub'), 10) || 1) : (q.has('t') ? 12 : 1);
  window.setMotionBlurSubFrames = n => { subFrames = Math.max(1, Math.min(12, Number(n) || 1)); };

  const cv = document.getElementById('c'); cv.width = Math.round(W * SCALE); cv.height = Math.round(H * SCALE);
  const MAIN = cv.getContext('2d');
  const ACC = document.createElement('canvas'); ACC.width = cv.width; ACC.height = cv.height;
  const ACTX = ACC.getContext('2d');

  const clamp01 = v => Math.max(0, Math.min(1, v)), lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, a, b) => clamp01((t - a) / Math.max(0.001, b - a));
  const outExpo = k => (k = clamp01(k)) >= 1 ? 1 : 1 - Math.pow(2, -10 * k);
  const outBack = k => { k = clamp01(k); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };

  const PARTICLES = [];
  for (let i = 0; i < 140; i++) {
    const r1 = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const r2 = (Math.sin(i * 78.233 + 1.7) * 28461.123) % 1;
    PARTICLES.push({ ang: Math.abs(r1) * Math.PI * 2, spd: 260 + Math.abs(r2) * 620, size: 7 + (i % 5) * 3, rotSpd: (r1 - 0.5) * 9, kind: i % 3 });
  }

  let glCanvas = null, renderer = null, scene3D = null, camera3D = null, heroGroup = null, badgeGroup = null;
  if (!IS_KINETIC && typeof window.THREE !== 'undefined') {
    try {
      glCanvas = document.createElement('canvas'); glCanvas.width = cv.width; glCanvas.height = cv.height;
      renderer = new window.THREE.WebGLRenderer({ canvas: glCanvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(cv.width, cv.height, false);
      scene3D = new window.THREE.Scene();
      camera3D = new window.THREE.PerspectiveCamera(38, W / H, 0.1, 100);
      scene3D.add(new window.THREE.AmbientLight(0xffffff, 0.75));
      const kl = new window.THREE.DirectionalLight(0xfff3e0, 1.85); kl.position.set(5, 8, 7); scene3D.add(kl);
      const rl = new window.THREE.PointLight(BP.theme.primaryColor || '#E4002B', 3.4, 28); rl.position.set(-6, 4, -4); scene3D.add(rl);
      heroGroup = new window.THREE.Group(); scene3D.add(heroGroup);

      const tc = document.createElement('canvas'); tc.width = 1024; tc.height = 512;
      const tg = tc.getContext('2d');
      if (IS_LUXURY) {
        tg.fillStyle = BP.theme.darkVoid || '#0C0A09'; tg.fillRect(0,0,1024,512);
        tg.fillStyle = BP.theme.primaryColor; tg.fillRect(0,190,1024,132);
      } else {
        for (let i = 0; i < 16; i++) { tg.fillStyle = i%2===0 ? BP.theme.primaryColor : (BP.theme.secondaryColor||'#FFF'); tg.fillRect(i*64,0,65,512); }
        tg.fillStyle = BP.theme.primaryColor; tg.beginPath(); tg.roundRect(312,100,400,312,28); tg.fill();
        tg.lineWidth = 10; tg.strokeStyle = '#FFF'; tg.stroke();
      }
      tg.font = '900 92px Anton,Impact,sans-serif'; tg.fillStyle = '#FFF'; tg.textAlign = 'center'; tg.textBaseline = 'middle';
      tg.fillText((BP.theme.brandName || 'Z8').split(' ').slice(0,2).join(' '), 512, 256);
      const mat = new window.THREE.MeshStandardMaterial({ map: new window.THREE.CanvasTexture(tc), roughness: IS_LUXURY ? 0.16 : 0.28, metalness: IS_LUXURY ? 0.72 : 0.15, side: window.THREE.DoubleSide });
      const hm = String(BP.geometry3D?.heroModel || '');
      if (/BUCKET/.test(hm)) {
        heroGroup.add(new window.THREE.Mesh(new window.THREE.CylinderGeometry(1.75, 1.25, 3.0, 48, 1, true), mat));
        for (let i = 0; i < 8; i++) {
          const a = (i/8)*Math.PI*2;
          const p = new window.THREE.Mesh(new window.THREE.DodecahedronGeometry(0.42, 1), new window.THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.65 }));
          p.position.set(Math.cos(a)*0.72, 1.48+(i%2)*0.2, Math.sin(a)*0.72); heroGroup.add(p);
        }
      } else if (/PRISM|EDUCATIONAL/.test(hm)) {
        heroGroup.add(new window.THREE.Mesh(new window.THREE.OctahedronGeometry(1.6, 0), mat));
        const r1 = new window.THREE.Mesh(new window.THREE.TorusGeometry(2.35, 0.08, 16, 48), new window.THREE.MeshStandardMaterial({ color: BP.theme.accentColor, metalness: 0.6, roughness: 0.2 }));
        r1.rotation.x = 0.75; heroGroup.add(r1);
      } else if (IS_LUXURY || /SERUM|PEDESTAL/.test(hm)) {
        heroGroup.add(new window.THREE.Mesh(new window.THREE.CylinderGeometry(1.05, 1.15, 2.75, 48), mat));
        const cap = new window.THREE.Mesh(new window.THREE.CylinderGeometry(0.55, 0.62, 0.85, 32), new window.THREE.MeshStandardMaterial({ color: BP.theme.accentColor || '#D4AF37', metalness: 0.9, roughness: 0.14 }));
        cap.position.y = 1.75; heroGroup.add(cap);
      } else {
        heroGroup.add(new window.THREE.Mesh(new window.THREE.CylinderGeometry(1.45, 1.45, 2.95, 48), mat));
      }
      badgeGroup = new window.THREE.Group();
      const coin = new window.THREE.Mesh(new window.THREE.CylinderGeometry(0.9, 0.9, 0.2, 16), new window.THREE.MeshStandardMaterial({ color: BP.theme.accentColor || '#FFB800', metalness: 0.8, roughness: 0.2 }));
      coin.rotation.x = Math.PI/2; badgeGroup.add(coin); badgeGroup.position.set(1.8, -1.2, 1.0); scene3D.add(badgeGroup);
    } catch (_) { renderer = null; }
  }

  function drawSunburst(ctx, cx, cy, maxR, t, color, count) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.45);
    for (let i = 0; i < count; i++) {
      ctx.save(); ctx.rotate((i/count)*Math.PI*2);
      const grd = ctx.createLinearGradient(0,0,maxR,0); grd.addColorStop(0, color + '88'); grd.addColorStop(1, color + '00');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(maxR,-maxR*0.08); ctx.lineTo(maxR,maxR*0.08); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }

  function renderPass(ctx, t) {
    const beats = BP.beats || [{ tStart: 0, tEnd: END, headline: BP.theme.brandName }];
    const activeIdx = Math.max(0, beats.findIndex((b, i) => t >= b.tStart && (t < b.tEnd || i === beats.length - 1)));
    const beat = beats[activeIdx] || beats[0];
    const b1Start = beats[1]?.tStart ?? END * 0.25;
    const bLastStart = beats[beats.length - 1]?.tStart ?? END * 0.69;
    const primary = BP.theme.primaryColor || '#E4002B', secondary = BP.theme.secondaryColor || '#FFFFFF', accent = BP.theme.accentColor || '#FFB800', voidCol = BP.theme.darkVoid || '#140407';

    ctx.save(); ctx.setTransform(SCALE,0,0,SCALE,0,0); ctx.clearRect(0,0,W,H);
    if (!IS_ALPHA) {
      if (activeIdx === 0) {
        ctx.fillStyle = IS_LUXURY ? voidCol : primary; ctx.fillRect(0,0,W,H);
        ctx.save(); ctx.globalAlpha = IS_LUXURY ? 0.12 : 0.22; ctx.fillStyle = IS_LUXURY ? accent : secondary;
        const drift = (t * 280) % 180;
        for (let x = -H; x < W + H; x += 180) {
          ctx.beginPath(); ctx.moveTo(x+drift,0); ctx.lineTo(x+drift+70,0); ctx.lineTo(x+drift-H*0.35+70,H); ctx.lineTo(x+drift-H*0.35,H); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      } else if (activeIdx < beats.length - 1) {
        ctx.fillStyle = voidCol; ctx.fillRect(0,0,W,H);
        drawSunburst(ctx, W*0.5, H*0.52, Math.max(W,H)*0.85, t, accent, 16);
      } else if (IS_LUXURY) {
        ctx.fillStyle = voidCol; ctx.fillRect(0,0,W,H);
        const sx = lerp(-W*0.3, W*1.3, outExpo(prog(t, bLastStart, END)));
        const lg = ctx.createLinearGradient(sx-220,0,sx+220,H); lg.addColorStop(0,'rgba(212,175,55,0)'); lg.addColorStop(0.5,accent+'44'); lg.addColorStop(1,'rgba(212,175,55,0)');
        ctx.fillStyle = lg; ctx.fillRect(0,0,W,H);
      } else {
        const wipe = outExpo(prog(t, bLastStart, bLastStart + 0.35)), cw = W / 11;
        for (let i = 0; i < 11; i++) { ctx.fillStyle = i%2===0 ? primary : secondary; ctx.fillRect(i*cw, 0, cw+1, H*wipe); }
        ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fillRect(0,0,W,H);
      }
    } else {
      drawSunburst(ctx, W*0.5, H*0.52, Math.min(W,H)*0.42, t, accent, 12);
    }

    const slamK = outBack(prog(t, 0, 0.65)), orbitRot = prog(t, b1Start, bLastStart) * Math.PI * 2;
    if (renderer && scene3D && camera3D && heroGroup) {
      camera3D.position.set(0, activeIdx === 0 ? lerp(-1.2, 0.35, slamK) : 0.4, activeIdx === 0 ? lerp(11.5, 7.6, outExpo(prog(t, 0, b1Start))) : 7.4);
      camera3D.lookAt(0,0,0);
      heroGroup.scale.setScalar(Math.max(0.01, slamK * (W < H ? 0.92 : 1.08)));
      heroGroup.position.y = activeIdx === 0 ? lerp(-3.2, 0, slamK) : Math.sin(t * 3.2) * 0.12;
      heroGroup.rotation.y = activeIdx === 0 ? -0.35 + t * 0.6 : (activeIdx < beats.length - 1 ? orbitRot : 0.25);
      if (badgeGroup) { badgeGroup.scale.setScalar(Math.max(0.001, outBack(prog(t, b1Start + 0.2, b1Start + 0.65)))); badgeGroup.rotation.y = t * 2.4; }
      renderer.render(scene3D, camera3D); ctx.drawImage(glCanvas, 0, 0, W, H);
    } else {
      ctx.save(); ctx.translate(W*0.5, H*0.52 + (1 - slamK)*280); ctx.scale(slamK, slamK); ctx.rotate(Math.sin(t*2.2)*0.08);
      const bw = Math.min(W,H)*0.34, bh = bw*1.18;
      ctx.fillStyle = primary; ctx.beginPath(); ctx.roundRect(-bw*0.5,-bh*0.5,bw,bh,28); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = secondary; ctx.stroke();
      ctx.fillStyle = '#FFF'; ctx.font = '900 ' + Math.round(bw*0.24) + 'px Anton,Impact,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((BP.theme.brandName || 'Z8').split(' ')[0], 0, 0); ctx.restore();
    }

    if (t >= b1Start) {
      const bt = t - b1Start;
      for (let i = 0; i < PARTICLES.length; i++) {
        const p = PARTICLES[i], dist = bt * p.spd; if (dist > Math.max(W,H)*0.85) continue;
        const px = W*0.5 + Math.cos(p.ang)*dist, py = H*0.52 + Math.sin(p.ang)*dist + 130*bt*bt;
        ctx.save(); ctx.globalAlpha = clamp01(1 - bt/1.8); ctx.translate(px, py); ctx.rotate(bt*p.rotSpd);
        ctx.fillStyle = p.kind===0 ? accent : (p.kind===1 ? primary : secondary);
        ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size*0.72); ctx.restore();
      }
    }

    const headFont = BP.theme.typography?.headlineFont === 'Playfair Display' ? "'Playfair Display',Georgia,serif" : "'Anton',Impact,sans-serif";
    const popK = outBack(clamp01((t - beat.tStart) / 0.28));
    ctx.save(); ctx.translate(W*0.5, H*0.16); ctx.scale(lerp(0.84,1,popK), lerp(0.84,1,popK));
    ctx.globalAlpha = clamp01((t - beat.tStart)/0.16); ctx.font = '900 ' + (W < H ? 80 : 94) + 'px ' + headFont;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(String(beat.headline || '').slice(0, 28), 0, 0, W*0.88);
    ctx.fillStyle = '#FFF'; ctx.fillText(String(beat.headline || '').slice(0, 28), 0, 0, W*0.88); ctx.restore();

    if (t >= b1Start + 0.15) {
      const stkK = outBack(prog(t, b1Start + 0.15, b1Start + 0.45));
      ctx.save(); ctx.translate(W*0.76, H*0.68); ctx.rotate(-0.14); ctx.scale(stkK, stkK);
      ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(-120,-52,240,104,22); ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = '#111'; ctx.stroke();
      ctx.fillStyle = '#111'; ctx.font = '900 42px Anton,Impact,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(BP.theme.priceText || 'NEW', 0, 2); ctx.restore();
    }

    if (activeIdx === beats.length - 1) {
      const ctaK = outBack(prog(t, bLastStart + 0.18, bLastStart + 0.5));
      ctx.save(); ctx.translate(W*0.5, H*0.86); ctx.scale(ctaK, ctaK);
      const cw = Math.min(W*0.84, 760), ch = 92;
      ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(-cw/2,-ch/2,cw,ch,46); ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = '#111'; ctx.stroke();
      ctx.fillStyle = '#111'; ctx.font = '900 34px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(BP.theme.ctaText || BP.theme.brandName, 0, 2, cw - 40); ctx.restore();
    }
    ctx.restore();
  }

  function render(t) {
    const st = Math.max(0, Math.min(END, Number(t) || 0));
    if (subFrames <= 1) { renderPass(MAIN, st); return; }
    ACTX.setTransform(1,0,0,1,0,0); ACTX.clearRect(0,0,cv.width,cv.height);
    for (let i = 0; i < subFrames; i++) {
      renderPass(MAIN, Math.max(0, st - (0.5/24)*(i/subFrames)));
      ACTX.globalAlpha = 1/(i+1); ACTX.drawImage(cv,0,0);
    }
    ACTX.globalAlpha = 1; MAIN.setTransform(1,0,0,1,0,0); MAIN.clearRect(0,0,cv.width,cv.height); MAIN.drawImage(ACC,0,0);
  }
  window.renderAt = render; window.renderFrame = render; window.ready = true;
  if (q.has('t')) { render(parseFloat(q.get('t') || '0')); }
  else if (!q.has('render')) {
    let s0 = null;
    function loop(ts) { if (s0 === null) s0 = ts; render(((ts - s0)/1000) % END); requestAnimationFrame(loop); }
    requestAnimationFrame(loop);
  }
})();
</script></body></html>`;
}

export function buildMotion3dTsxFromBlueprint(bp) {
  const serializedBp = JSON.stringify(bp);
  return `import React, { useEffect, useRef } from 'react';

const BP = ${serializedBp};
const W = 1080;
const H = 1920;

function clamp01(v: number) { return Math.max(0, Math.min(1, v)); }
function lerp(a: number, b: number, k: number) { return a + (b - a) * k; }
function prog(t: number, a: number, b: number) { return clamp01((t - a) / Math.max(0.001, b - a)); }
function outExpo(k: number) { const c = clamp01(k); return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c); }
function outBack(k: number) { const c = clamp01(k); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2); }

export default function GeneratedReel({ currentTime = 0 }: { currentTime?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const threeRef = useRef<any>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const t = Math.max(0, Math.min(BP.duration || 6, Number(currentTime) || 0));
    const beats = BP.beats || [];
    const activeIdx = Math.max(0, beats.findIndex((b: any, i: number) => t >= b.tStart && (t < b.tEnd || i === beats.length - 1)));
    const beat = beats[activeIdx] || { tStart: 0, tEnd: BP.duration || 6, headline: BP.theme.brandName };
    const b1Start = beats[1]?.tStart ?? (BP.duration || 6) * 0.25;
    const bLastStart = beats[beats.length - 1]?.tStart ?? (BP.duration || 6) * 0.69;

    const primary = BP.theme.primaryColor || '#E4002B';
    const secondary = BP.theme.secondaryColor || '#FFFFFF';
    const accent = BP.theme.accentColor || '#FFB800';
    const voidCol = BP.theme.darkVoid || '#140407';
    const isLuxury = BP.archetype === 'EDITORIAL_LUXURY';
    const isSaas = BP.archetype === 'SAAS_SPATIAL_UI';

    ctx.clearRect(0, 0, W, H);
    if (isSaas) {
      ctx.fillStyle = voidCol;
      ctx.fillRect(0, 0, W, H);
      const rg = ctx.createRadialGradient(W * 0.5, H * 0.48, 30, W * 0.5, H * 0.48, 900);
      rg.addColorStop(0, primary + '44'); rg.addColorStop(1, 'rgba(7,8,12,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    } else if (activeIdx === 0) {
      ctx.fillStyle = isLuxury ? voidCol : primary;
      ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = isLuxury ? 0.14 : 0.22; ctx.fillStyle = isLuxury ? accent : secondary;
      const drift = (t * 280) % 180;
      for (let x = -H; x < W + H; x += 180) {
        ctx.beginPath(); ctx.moveTo(x + drift, 0); ctx.lineTo(x + drift + 70, 0); ctx.lineTo(x + drift - H * 0.35 + 70, H); ctx.lineTo(x + drift - H * 0.35, H); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    } else if (activeIdx < beats.length - 1) {
      ctx.fillStyle = voidCol;
      ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(W * 0.5, H * 0.52); ctx.rotate(t * 0.45);
      for (let i = 0; i < 16; i++) {
        ctx.save(); ctx.rotate((i / 16) * Math.PI * 2);
        const grd = ctx.createLinearGradient(0, 0, 1200, 0);
        grd.addColorStop(0, accent + '88'); grd.addColorStop(1, accent + '00');
        ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1200, -96); ctx.lineTo(1200, 96); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else {
      const wipe = outExpo(prog(t, bLastStart, bLastStart + 0.35));
      const cw = W / 11;
      for (let i = 0; i < 11; i++) {
        ctx.fillStyle = isLuxury ? voidCol : (i % 2 === 0 ? primary : secondary);
        ctx.fillRect(i * cw, 0, cw + 1, H * wipe);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(0, 0, W, H);
    }

    // Three.js WebGL stage when window.THREE is loaded, else deterministic 3D projection
    const slamK = outBack(prog(t, 0, 0.65));
    const orbitRot = prog(t, b1Start, bLastStart) * Math.PI * 2;
    const THREE_LIB = (typeof window !== 'undefined' ? (window as any).THREE : null);
    if (THREE_LIB && !isSaas) {
      try {
        if (!threeRef.current) {
          const glCv = document.createElement('canvas'); glCv.width = W; glCv.height = H;
          const renderer = new THREE_LIB.WebGLRenderer({ canvas: glCv, alpha: true, antialias: true, preserveDrawingBuffer: true });
          renderer.setSize(W, H, false);
          const scene = new THREE_LIB.Scene();
          const camera = new THREE_LIB.PerspectiveCamera(38, W / H, 0.1, 100);
          scene.add(new THREE_LIB.AmbientLight(0xffffff, 0.78));
          const kl = new THREE_LIB.DirectionalLight(0xfff3e0, 1.8); kl.position.set(5, 8, 7); scene.add(kl);
          const rl = new THREE_LIB.PointLight(primary, 3.2, 28); rl.position.set(-6, 4, -4); scene.add(rl);
          const group = new THREE_LIB.Group(); scene.add(group);
          const tc = document.createElement('canvas'); tc.width = 1024; tc.height = 512;
          const tg = tc.getContext('2d')!;
          for (let i = 0; i < 16; i++) { tg.fillStyle = i % 2 === 0 ? primary : secondary; tg.fillRect(i * 64, 0, 65, 512); }
          tg.fillStyle = primary; tg.fillRect(312, 100, 400, 312);
          tg.font = '900 92px Anton,Impact,sans-serif'; tg.fillStyle = '#FFF'; tg.textAlign = 'center'; tg.textBaseline = 'middle';
          tg.fillText((BP.theme.brandName || 'Z8').split(' ')[0], 512, 256);
          const mat = new THREE_LIB.MeshStandardMaterial({ map: new THREE_LIB.CanvasTexture(tc), roughness: 0.25, metalness: isLuxury ? 0.72 : 0.15, side: THREE_LIB.DoubleSide });
          group.add(new THREE_LIB.Mesh(new THREE_LIB.CylinderGeometry(1.55, 1.25, 2.95, 48), mat));
          threeRef.current = { glCv, renderer, scene, camera, group };
        }
        const st3 = threeRef.current;
        st3.camera.position.set(0, activeIdx === 0 ? lerp(-1.2, 0.35, slamK) : 0.4, activeIdx === 0 ? lerp(11.5, 7.6, outExpo(prog(t, 0, b1Start))) : 7.4);
        st3.camera.lookAt(0, 0, 0);
        st3.group.scale.setScalar(Math.max(0.01, slamK));
        st3.group.rotation.y = activeIdx === 0 ? -0.35 + t * 0.6 : (activeIdx < beats.length - 1 ? orbitRot : 0.25);
        st3.renderer.render(st3.scene, st3.camera);
        ctx.drawImage(st3.glCv, 0, 0, W, H);
      } catch (_) {}
    } else if (isSaas) {
      const pull = outExpo(prog(t, 0, b1Start));
      ctx.save(); ctx.translate(W * 0.5, H * 0.52); ctx.scale(lerp(0.6, 0.94, pull), lerp(0.6, 0.94, pull));
      ctx.fillStyle = '#111522'; ctx.beginPath(); ctx.roundRect(-360, -400, 720, 800, 34); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = primary; ctx.stroke();
      const bars = [0.46, 0.74, 0.58, 0.92, 0.82];
      for (let i = 0; i < bars.length; i++) {
        const bh = Math.round(280 * bars[i] * outExpo(prog(t, 0.15, bLastStart)));
        ctx.fillStyle = primary; ctx.beginPath(); ctx.roundRect(-290 + i * 124, 120 - bh, 84, Math.max(20, bh), 14); ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.save(); ctx.translate(W * 0.5, H * 0.52 + (1 - slamK) * 260); ctx.scale(slamK, slamK); ctx.rotate(Math.sin(t * 2.2) * 0.08);
      ctx.fillStyle = primary; ctx.beginPath(); ctx.roundRect(-190, -230, 380, 460, 28); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = secondary; ctx.stroke();
      ctx.fillStyle = '#FFF'; ctx.font = '900 72px Anton,Impact,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((BP.theme.brandName || 'Z8').split(' ')[0], 0, 0);
      ctx.restore();
    }

    // Burst particles
    if (t >= b1Start) {
      const bt = t - b1Start;
      for (let i = 0; i < 120; i++) {
        const r1 = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const r2 = (Math.sin(i * 78.233 + 1.7) * 28461.123) % 1;
        const dist = bt * (260 + Math.abs(r2) * 600);
        if (dist > 950) continue;
        const px = W * 0.5 + Math.cos(Math.abs(r1) * Math.PI * 2) * dist;
        const py = H * 0.52 + Math.sin(Math.abs(r1) * Math.PI * 2) * dist + 130 * bt * bt;
        ctx.save(); ctx.globalAlpha = clamp01(1 - bt / 1.8); ctx.fillStyle = i % 2 === 0 ? accent : primary;
        ctx.fillRect(px - 6, py - 6, 12, 9); ctx.restore();
      }
    }

    // Headline + CTA
    const popK = outBack(clamp01((t - beat.tStart) / 0.28));
    ctx.save(); ctx.translate(W * 0.5, H * 0.16); ctx.scale(lerp(0.84, 1, popK), lerp(0.84, 1, popK));
    ctx.font = '900 78px Anton,Impact,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(String(beat.headline || '').slice(0, 28), 0, 0, W * 0.88);
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(String(beat.headline || '').slice(0, 28), 0, 0, W * 0.88);
    ctx.restore();

    if (activeIdx === beats.length - 1) {
      const ctaK = outBack(prog(t, bLastStart + 0.18, bLastStart + 0.5));
      ctx.save(); ctx.translate(W * 0.5, H * 0.86); ctx.scale(ctaK, ctaK);
      ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(-360, -46, 720, 92, 46); ctx.fill();
      ctx.fillStyle = '#111111'; ctx.font = '900 34px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(BP.theme.ctaText || BP.theme.brandName, 0, 2, 680);
      ctx.restore();
    }
  }, [currentTime]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden', background: BP.theme.darkVoid || '#08090C' }}>
      <canvas ref={canvasRef} width={W} height={H} style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }} />
    </div>
  );
}
`;
}

export function buildMotion3dFallbackCode({
  beats = [],
  storyboard = null,
  duration = 6,
  topic = '',
  forceArchetype = null,
  forceDomainSubType = null,
  alphaOverlay = false,
  asHtml = false,
} = {}) {
  const prompt = topic || storyboard?.title || '3D Motion Showcase';
  const bp = generateArgonAdaptiveBlueprint(prompt, '', alphaOverlay, {
    durationSec: duration,
    aspectRatio: storyboard?.aspectRatio === '16:9' ? '16:9' : '9:16',
    beats,
    forceArchetype,
    forceDomainSubType,
  });
  return asHtml ? compileNitrogenScene(bp) : buildMotion3dTsxFromBlueprint(bp);
}

export function buildMotion3dPromptContext(prompt = '', duration = 6) {
  const bp = generateArgonAdaptiveBlueprint(prompt, '', false, { durationSec: duration });
  return `### VISUAL SYSTEM: Z8 3D MOTION (ARGON TECHNICIAN + NITROGEN CODER)
- **DETECTED ARCHETYPE**: \`${bp.archetype}\` (${bp.domainSubType}) -> Engine: \`${bp.engine}\`
- **NEVER FORCE A GENERIC SAAS UI CARD** unless \`archetype === 'SAAS_SPATIAL_UI'\`.
- **PROMPT-EXTRACTED THEME & GLARE**:
  - Primary: \`${bp.theme.primaryColor}\`, Secondary: \`${bp.theme.secondaryColor}\`, Accent: \`${bp.theme.accentColor}\`, Dark Void: \`${bp.theme.darkVoid}\`
  - Glare Rig: \`${bp.theme.glare.type}\` (Rim \`${bp.theme.glare.rimLightColor}\`, Key \`${bp.theme.glare.keyLightColor}\`)
  - 3D Hero Geometry: \`${bp.geometry3D.heroModel}\` + \`${bp.geometry3D.particles.count}\` burst particles
- **EXECUTION RULES**:
  - Use \`window.THREE\` (Three.js) or 2D/WebGL2 Canvas inside React/TSX (\`GeneratedReel({ currentTime })\`) driven purely by \`currentTime\`.
  - Keep 100% full-bleed 9:16 stage with continuous one-way camera motion, sunburst/caustic/sheen glare, and clean kinetic typography.`;
}
