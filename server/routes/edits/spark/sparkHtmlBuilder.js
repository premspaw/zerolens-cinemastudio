import { transformSync } from 'esbuild';

function cleanSparkSource(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/^```(?:tsx|jsx|typescript|javascript)?\s*\r?\n/i, '')
    .replace(/\r?\n```\s*$/, '')
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
}

function pretranspileSparkTsx(rawCode = '') {
  const cleaned = cleanSparkSource(rawCode);
  if (!cleaned) return { code: null, cleaned };
  try {
    const out = transformSync(cleaned, {
      loader: 'tsx',
      format: 'cjs',
      jsx: 'transform',
      jsxFactory: 'React.createElement',
      jsxFragment: 'React.Fragment',
      target: 'es2020',
      sourcefile: 'reel.tsx',
    });
    return { code: out.code || null, cleaned };
  } catch {
    return { code: null, cleaned };
  }
}

export function buildSparkRenderHtml({ sparkCode = '', duration = 15, fps = 30, background = '#0B0C10', ink = '#FFFFFF' } = {}) {
  const { code: precompiledJs, cleaned: cleanedSource } = pretranspileSparkTsx(sparkCode);
  const safeCode = JSON.stringify(precompiledJs || cleanedSource || '');
  const isPrecompiled = Boolean(precompiledJs);
  const usesThree = /\bTHREE\b|from\s+['"]three['"]|require\(\s*['"]three['"]\s*\)/.test(String(sparkCode || ''));
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Anton&family=Bangers&family=Montserrat:ital,wght@0,700;0,800;0,900;1,900&family=Poppins:wght@800;900&display=swap" rel="stylesheet">
  <script src="https://unpkg.com/react@18.3.1/umd/react.production.min.js"></script>
  <script>window.react = window.React;</script>
  <script src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/framer-motion@11.11.17/dist/framer-motion.js"></script>
  <script src="https://unpkg.com/lucide-react@0.468.0/dist/umd/lucide-react.min.js"></script>
  ${usesThree ? `<script>
  window.__SPARK_THREE_READY__ = import('https://unpkg.com/three@0.160.1/build/three.module.js')
    .catch(function(){ return import('https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.1/three.module.min.js'); })
    .then(function(mod){ window.THREE = mod; return mod; });
  </script>` : ''}
  ${isPrecompiled ? '' : '<script src="https://unpkg.com/@babel/standalone@7.24.0/babel.min.js"></script>'}
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${background};
      color: ${ink};
      font-family: 'Poppins', 'Montserrat', Inter, system-ui, sans-serif;
    }
    #stage-container {
      width: 100%;
      height: 100%;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    #root {
      width: 100%;
      height: 100%;
      position: absolute;
      top: 0;
      left: 0;
    }
    #root > * {
      width: 100% !important;
      height: 100% !important;
      max-width: none !important;
      max-height: none !important;
      margin: 0 !important;
    }
  </style>
</head>
<body>
  <div id="stage-container"><div id="root"></div></div>
  <script>
    const clayKit = {
      clamp: function(v, a, b) { if (a === undefined) a = 0; if (b === undefined) b = 1; var min = Math.min(a, b), max = Math.max(a, b); return Math.min(max, Math.max(min, Number.isFinite(v) ? v : min)); },
      easeOutBack: function(x) { var c = 1.70158, c3 = c + 1, u = clayKit.clamp(x); return 1 + c3 * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); },
      easeInOut: function(x) { var u = clayKit.clamp(x); return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; },
      easeOut: function(x) { var u = clayKit.clamp(x); return 1 - Math.pow(1 - u, 3); },
      prog: function(t, start, dur) { if (!dur || dur <= 0) return 1; return clayKit.clamp(((Number.isFinite(t) ? t : 0) - start) / dur); },
      fract: function(x) { return x - Math.floor(x); },
      rnd: function(i) { var f = Math.sin(i * 12.9898) * 43758.5453; return f - Math.floor(f); },
      spring: function(x, k, f) { if (k === undefined) k = 6; if (f === undefined) f = 18; var safeX = Number.isFinite(x) ? x : 0; return Math.exp(-k * safeX) * Math.cos(f * safeX); },
      scroll: function(t, speed, tile) { if (!tile || tile <= 0) return 0; return -(((Number.isFinite(t) ? t : 0) * speed) % tile); },
      drift: function(t, x0, speed, W, w) { var span = W + 2 * w; if (span <= 0) return x0; return (((((x0 - (Number.isFinite(t) ? t : 0) * speed) % span) + span) % span) - w); },
      WaveLayer: function(props) {
        var t = props.t === undefined ? 0 : props.t, y = props.y, tile = props.tile || 160, count = props.count || 9, speed = props.speed, fill = props.fill, stroke = props.stroke, depth = props.depth || 420;
        var dx = clayKit.scroll(t, speed, tile);
        var paths = [];
        for (var k = 0; k < count; k++) {
          paths.push(React.createElement('path', {
            key: k,
            transform: 'translate(' + (k * tile) + ' 0)',
            d: 'M0,0 Q' + (tile / 4) + ',' + (-tile * 0.35) + ' ' + (tile / 2) + ',0 T' + tile + ',0 L' + tile + ',' + depth + ' L0,' + depth + ' Z',
            fill: fill,
            stroke: stroke,
            strokeWidth: 14,
            strokeLinejoin: 'round'
          }));
        }
        return React.createElement('g', { transform: 'translate(' + dx + ' ' + y + ')' }, paths);
      },
      ClayText: function(props) {
        var x = props.x, y = props.y, size = props.size, children = props.children, scale = props.scale === undefined ? 1 : props.scale, rot = props.rot || 0, fill = props.fill || '#FFF6E8', stroke = props.stroke || '#3E2723';
        if (scale <= 0.01) return null;
        return React.createElement('g', {
          transform: 'translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + scale + ')',
          filter: 'url(#softShadow)'
        }, React.createElement('text', {
          textAnchor: 'middle',
          dominantBaseline: 'central',
          fontFamily: 'Poppins, Montserrat, sans-serif',
          fontWeight: 800,
          fontSize: size,
          fill: fill,
          stroke: stroke,
          strokeWidth: size * 0.2,
          strokeLinejoin: 'round',
          paintOrder: 'stroke fill'
        }, children));
      },
      PillCaption: function(props) {
        var x = props.x, y = props.y, size = props.size, text = props.text, scale = props.scale === undefined ? 1 : props.scale, rot = props.rot || 0, pill = props.pill || '#E8644A', pillStroke = props.pillStroke || '#8C2F1B';
        if (scale <= 0.01) return null;
        var safeText = String(text || '');
        var w = safeText.length * size * 0.66 + size * 0.9, h = size * 1.35;
        return React.createElement('g', {
          transform: 'translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + scale + ')',
          filter: 'url(#softShadow)'
        },
          React.createElement('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: h / 2, fill: pill, stroke: pillStroke, strokeWidth: size * 0.1 }),
          React.createElement('text', {
            textAnchor: 'middle',
            dominantBaseline: 'central',
            fontFamily: 'Poppins, Montserrat, sans-serif',
            fontWeight: 800,
            fontSize: size,
            fill: '#FFF6E8',
            stroke: pillStroke,
            strokeWidth: size * 0.12,
            strokeLinejoin: 'round',
            paintOrder: 'stroke fill'
          }, safeText)
        );
      },
      ClayCounter: function(props) {
        var x = props.x, y = props.y, label = props.label || '', p = props.p === undefined ? 0 : props.p, target = props.target === undefined ? 0 : props.target, scale = props.scale === undefined ? 1 : props.scale, fill = props.fill || '#F0A22C';
        var safeTarget = Number.isFinite(target) ? target : 0;
        var safeP = Number.isFinite(p) ? p : 0;
        var n = Math.round(safeTarget * clayKit.easeOut(safeP));
        return React.createElement('g', {
          transform: 'translate(' + x + ' ' + y + ') scale(' + scale + ')',
          filter: 'url(#softShadow)'
        },
          React.createElement(clayKit.ClayText, { x: 0, y: 0, size: 120 }, n.toLocaleString('en-US') + ' ' + label),
          React.createElement('rect', { x: -390, y: 96, width: 780, height: 54, rx: 27, fill: '#B98A66', opacity: 0.55 }),
          React.createElement('rect', { x: -390, y: 96, width: Math.max(0, 780 * clayKit.easeOut(safeP)), height: 54, rx: 27, fill: fill, stroke: '#3E2723', strokeWidth: 8 })
        );
      },
      GroundShadow: function(props) {
        var x = props.x, y = props.y, w = props.w, height = props.height === undefined ? 0 : props.height, maxHeight = props.maxHeight || 600, color = props.color || '#1A1030';
        var safeHeight = Number.isFinite(height) ? height : 0;
        var k = 1 - 0.45 * clayKit.clamp(safeHeight / (maxHeight || 600));
        return React.createElement('ellipse', { cx: x, cy: y, rx: w * k, ry: w * 0.12 * k, fill: color, opacity: 0.3 * k, filter: 'url(#blur14)' });
      },
      ClayDefs: function() {
        return React.createElement('defs', null,
          React.createElement('filter', { id: 'softShadow', x: '-20%', y: '-20%', width: '140%', height: '160%' },
            React.createElement('feDropShadow', { dx: 0, dy: 14, stdDeviation: 10, floodColor: '#0F0A19', floodOpacity: 0.42 })
          ),
          React.createElement('filter', { id: 'blur14' },
            React.createElement('feGaussianBlur', { stdDeviation: 14 })
          )
        );
      }
    };
    clayKit.default = clayKit;
    clayKit.__esModule = true;
    window.ClayKit = clayKit;
    Object.keys(clayKit).forEach(function(key) {
      if (typeof window[key] === 'undefined') window[key] = clayKit[key];
    });

    function requireModule(name) {
      if (name === 'react') return window.React;
      if (name === 'react-dom' || name === 'react-dom/client') return window.ReactDOM;
      if (name === 'framer-motion' || name === 'motion' || name === 'motion/react') return window.Motion || window.FramerMotion;
      if (name === 'lucide-react') return window.LucideReact || window.lucideReact || {};
      if (name === 'three') return window.THREE;
      if (name === './clay-kit' || name === 'clay-kit' || name.indexOf('clay-kit') !== -1) return window.ClayKit;
      return {};
    }

    function bootSparkReel() {
      try {
        const rawCode = ${safeCode};
        const transformed = ${isPrecompiled}
          ? rawCode
          : Babel.transform(
              rawCode.trim()
                .replace(new RegExp('^' + String.fromCharCode(96, 96, 96) + '(?:tsx|jsx|typescript|javascript)?\\\\s*\\\\r?\\\\n', 'i'), '')
                .replace(new RegExp('\\\\r?\\\\n' + String.fromCharCode(96, 96, 96) + '\\\\s*$', ''), '')
                .replace(/[\\u201C\\u201D\\u201E]/g, '"')
                .replace(/[\\u2018\\u2019]/g, "'")
                .replace(new RegExp("[\\\\u200B-\\\\u200D\\\\uFEFF]", "g"), "")
                .trim(),
              {
                presets: [['env', { modules: 'commonjs' }], ['react', { runtime: 'classic' }], 'typescript'],
                filename: 'reel.tsx'
              }
            ).code;

        const module = { exports: {} };
        new Function('React', 'require', 'module', 'exports', transformed)(window.React, requireModule, module, module.exports);
        const ComponentToRender = module.exports.default || module.exports.GeneratedReel || module.exports.FullReel || module.exports.SparkStoryReel || module.exports.GeneratedComponent;
        if (!ComponentToRender) throw new Error('No exported React component found.');

        const root = ReactDOM.createRoot(document.getElementById('root'));
        const TOTAL_DURATION = ${Number(duration) || 15};

        window.renderFrame = function(timeSec) {
          const safeTime = Number.isFinite(timeSec) ? Math.max(0, Math.min(TOTAL_DURATION, timeSec)) : 0;
          ReactDOM.flushSync(() => {
            root.render(React.createElement(ComponentToRender, {
              currentTime: safeTime,
              time: safeTime,
              duration: TOTAL_DURATION,
              fps: ${Number(fps) || 30},
              width: 1080,
              height: 1920,
              isPlaying: false
            }));
          });
        };

        window.renderFrame(0);
        window.__SPARK_READY__ = true;
      } catch (err) {
        console.error('[SparkRenderHtml Error]', err);
        window.__SPARK_ERROR__ = err.message || String(err);
      }
    }

    if (window.__SPARK_THREE_READY__ && typeof window.__SPARK_THREE_READY__.then === 'function') {
      window.__SPARK_THREE_READY__.then(bootSparkReel, function(err) {
        window.__SPARK_ERROR__ = (err && err.message) || 'Failed to load Three.js for render';
      });
    } else {
      bootSparkReel();
    }
  </script>
</body>
</html>`;
}
