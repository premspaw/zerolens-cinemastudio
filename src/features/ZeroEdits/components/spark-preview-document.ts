interface PreviewDocumentOptions {
  code: string;
  duration: number;
  background: string;
  ink: string;
  previewId: string;
  fps?: number;
  externalSync?: boolean;
  stageWidth?: number;
  stageHeight?: number;
}

export function cleanAnimationSource(code: string) {
  let cleaned = code.trim()
    .replace(/^```(?:tsx|jsx|typescript|javascript|html)?\s*\r?\n/i, "")
    .replace(/\r?\n```\s*$/, "")
    // Repair the faults LLMs most often emit into generated TSX: smart quotes
    // and invisible zero-width characters both break Babel's parser.
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(new RegExp("[\\u200B-\\u200D\\uFEFF]", "g"), "")
    // Repair unescaped single quotes inside single-quoted strings (e.g. 'HE DOESN'T' -> 'HE DOESN\'T')
    .replace(/([a-zA-Z])'([a-zA-Z])/g, (_m, a, b) => a + "\\'" + b)
    // Fix unescaped JS template literal expressions placed inside string quotes in JSX attributes:
    // e.g. transform="translate(30,-32) rotate(${Math.sin(t * 2) * 10})" -> transform={`translate(30,-32) rotate(${Math.sin(t * 2) * 10})`}
    .replace(/\b([a-zA-Z0-9_-]+)=(['"])((?:(?!\2)[\s\S])*?\$\{[^'"]*?\}(?:(?!\2)[\s\S])*?)\2/g, (_m, attr, _q, val) => `${attr}={\`${val}\`}`)
    // Fix premature .map(...).join(...) on point arrays that are subsequently accessed via .map()
    .replace(/\.map\(\s*p\s*=>\s*p\.join\([^)]+\)\s*\)\.join\([^)]+\);/g, ';')
    .trim();
  if (/^\s*<!doctype\s+html/i.test(cleaned) || /<script\s+id=["']storyboard["']/i.test(cleaned)) {
    return cleaned;
  }
  const usesClayKit = /\b(ClayDefs|ClayText|PillCaption|ClayCounter|WaveLayer|GroundShadow)\b/.test(cleaned);
  const hasClayImportOrDecl = /\bfrom\s+['"][^'"]*clay-kit['"]|\bfunction\s+ClayDefs\b|\bconst\s+ClayDefs\b/.test(cleaned);
  if (usesClayKit && !hasClayImportOrDecl) {
    cleaned = `import { ClayDefs, ClayText, PillCaption, ClayCounter, WaveLayer, GroundShadow, clamp, easeOutBack, easeInOut, easeOut, prog, fract, rnd, spring, scroll, drift } from './clay-kit';\n${cleaned}`;
  }
  if (cleaned && !/\bimport\s+React\b/.test(cleaned)) {
    return `import React from 'react';\n${cleaned}`;
  }
  return cleaned;
}

function scriptValue(value: unknown) {
  const json = JSON.stringify(value === undefined ? null : value);
  return (json || 'null').replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export function createSparkPreviewDocument(options: PreviewDocumentOptions) {
  const swGuardScript = `<script>(function(){try{Object.defineProperty(Navigator.prototype,'serviceWorker',{get:function(){return undefined;},configurable:true});}catch(_){}})();</script>`;
  const trimmedCode = (options.code || '').trim();
  if (/^\s*<!doctype\s+html/i.test(trimmedCode) || /<script\s+id=["']storyboard["']/i.test(trimmedCode)) {
    const fullBleedFix = `<style>#wrap{width:100vw!important;height:100vh!important;overflow:hidden!important;}#stage{flex-shrink:0!important;width:100%!important;height:100%!important;transform:none!important;}#stage canvas,canvas#c{width:100%!important;height:100%!important;object-fit:cover!important;}#caps,.cap{display:none!important;}html.spark-paused *,html.spark-paused *::before,html.spark-paused *::after{animation-play-state:paused!important;transition:none!important;}</style>`;
    const rafPauseGateScript = `<script>(function(){
      var nativeRAF=window.requestAnimationFrame.bind(window);
      var nativeCAF=window.cancelAnimationFrame.bind(window);
      window.__SPARK_NATIVE_RAF__=nativeRAF;
      window.__SPARK_PAUSED__=false;
      var pendingQueue=[];
      var nextFakeId=1;
      var activeMap=new Map();
      window.requestAnimationFrame=function(cb){
        var id=nextFakeId++;
        var entry={cb:cb,nativeId:0,cancelled:false};
        activeMap.set(id,entry);
        if(window.__SPARK_PAUSED__){pendingQueue.push(id);return id;}
        entry.nativeId=nativeRAF(function(ts){
          activeMap.delete(id);
          if(!entry.cancelled&&typeof entry.cb==='function'){entry.cb(ts);}
        });
        return id;
      };
      window.cancelAnimationFrame=function(id){
        var entry=activeMap.get(id);
        if(entry){entry.cancelled=true;if(entry.nativeId)nativeCAF(entry.nativeId);activeMap.delete(id);}
      };
      window.__SPARK_SET_PAUSED__=function(paused){
        var next=Boolean(paused);
        window.__SPARK_PAUSED__=next;
        try{document.documentElement.classList.toggle('spark-paused',next);}catch(_){}
        try{document.querySelectorAll('video,audio').forEach(function(m){if(next&&!m.paused)m.pause();});}catch(_){}
        try{document.querySelectorAll('svg').forEach(function(s){if(next&&s.pauseAnimations)s.pauseAnimations();else if(!next&&s.unpauseAnimations)s.unpauseAnimations();});}catch(_){}
        if(!next&&pendingQueue.length){
          var toFlush=pendingQueue.splice(0,pendingQueue.length);
          toFlush.forEach(function(id){
            var entry=activeMap.get(id);
            if(entry&&!entry.cancelled){
              entry.nativeId=nativeRAF(function(ts){
                activeMap.delete(id);
                if(!entry.cancelled&&typeof entry.cb==='function'){entry.cb(ts);}
              });
            }
          });
        }
      };
    })();</script>`;
    const bridgeScript = `${fullBleedFix}${swGuardScript}<script>(function(){
      var pid=${scriptValue(options.previewId)};
      var dur=Math.max(1,Number(${scriptValue(options.duration)})||6);
      var fps=Number(${scriptValue(options.fps || 30)})||30;
      var extSync=${scriptValue(Boolean(options.externalSync))};
      var playing=!extSync;
      var curT=0;
      var lastTs=0;
      var hostRAF=window.__SPARK_NATIVE_RAF__||window.requestAnimationFrame.bind(window);
      function callRender(t){
        var fn=window.renderAt||window.renderFrame;
        if(typeof fn==='function'){try{fn(t);}catch(_){}}
      }
      window.addEventListener('message',function(ev){
        if(ev.source!==window.parent||!ev.data||ev.data.previewId!==pid)return;
        if(ev.data.type==='SET_PLAYING'){
          playing=!extSync&&Boolean(ev.data.isPlaying);
          if(window.__SPARK_SET_PAUSED__)window.__SPARK_SET_PAUSED__(!playing);
          lastTs=performance.now();
          callRender(curT);
        }else if(ev.data.type==='SEEK'){
          var nt=Number(ev.data.time);
          if(Number.isFinite(nt)){curT=Math.max(0,Math.min(dur,nt));callRender(curT);}
        }else if(ev.data.type==='STEP_FRAME'){
          var tf=Number(ev.data.frame);
          if(Number.isFinite(tf)){playing=false;if(window.__SPARK_SET_PAUSED__)window.__SPARK_SET_PAUSED__(true);curT=Math.max(0,Math.min(dur,tf/fps));callRender(curT);window.parent.postMessage({type:'FRAME_RENDERED',previewId:pid,frame:tf,currentTime:curT},'*');}
        }else if(ev.data.type==='CAPTURE_FRAME'){
          var rt=Number(ev.data.time),cf=Number(ev.data.frame);
          playing=false;
          if(window.__SPARK_SET_PAUSED__)window.__SPARK_SET_PAUSED__(true);
          curT=Number.isFinite(rt)?Math.max(0,Math.min(dur,rt)):(Number.isFinite(cf)?Math.max(0,Math.min(dur,cf/fps)):curT);
          callRender(curT);
          var cv=document.getElementById('c');
          var dataUrl=cv&&typeof cv.toDataURL==='function'?cv.toDataURL('image/png'):'';
          window.parent.postMessage({type:'SPARK_FRAME_CAPTURED',previewId:pid,frame:cf,currentTime:curT,svgDataUrl:dataUrl},'*');
        }
      });
      window.addEventListener('load',function(){
        if(window.parent){window.parent.postMessage({type:'SPARK_MOUNTED',previewId:pid},'*');}
        if(extSync){callRender(0);}
        else{
          lastTs=performance.now();
          var lastPostTs=0;
          function pulse(now){
            if(playing){
              curT=(curT+Math.max(0,(now-lastTs)/1000))%dur;
              if(window.parent && now-lastPostTs>=150){
                lastPostTs=now;
                window.parent.postMessage({type:'SPARK_TIME_UPDATE',previewId:pid,currentTime:curT,isPlaying:playing},'*');
              }
            }
            lastTs=now;
            hostRAF(pulse);
          }
          hostRAF(pulse);
        }
      });
    })();</script>`;
    const withHeadGate = trimmedCode.includes('<head>')
      ? trimmedCode.replace('<head>', `<head>${rafPauseGateScript}`)
      : `${rafPauseGateScript}${trimmedCode}`;
    return withHeadGate.includes('</body>')
      ? withHeadGate.replace('</body>', `${bridgeScript}</body>`)
      : `${withHeadGate}\n${bridgeScript}`;
  }
  const cleanedCode = cleanAnimationSource(options.code || '');
  const usesThree = /\bTHREE\b|from\s+['"]three['"]|require\(\s*['"]three['"]\s*\)/.test(cleanedCode);
  return `<!doctype html>
<html style=" background: transparent !important; background-color: transparent !important;"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${swGuardScript}
<!-- Problem E Security: Restrictive Content Security Policy boundary -->
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-eval' 'unsafe-inline' 'self' https://unpkg.com https://cdnjs.cloudflare.com; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src data: blob: https:; media-src data: blob:; connect-src 'self' https://unpkg.com https://cdnjs.cloudflare.com data: blob:;">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Bangers&family=Montserrat:ital,wght@0,700;0,800;0,900;1,900&family=Poppins:wght@800;900&display=swap" rel="stylesheet">
<style>
* { box-sizing: border-box; }
html.spark-paused *, html.spark-paused *::before, html.spark-paused *::after {
  animation-play-state: paused !important;
  transition: none !important;
}
html, body {
  
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: transparent !important;
  background-color: transparent !important;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: Inter, system-ui, sans-serif;
}
#stage-container {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
#root {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 390px;
  height: 693px;
  transform: translate(-50%, -50%);
  transform-origin: center center;
  overflow: hidden;
}
#root > * {
  width: 100% !important;
  height: 100% !important;
  min-width: 100% !important;
  min-height: 100% !important;
  max-width: none !important;
  max-height: none !important;
  margin: 0 !important;
  border-radius: 0 !important;
}
</style>
<script>
const PREVIEW_ID = ${scriptValue(options.previewId)};
let previewFailed = false;
let animationFrameId = 0;
function sendPreviewMessage(type, data) {
  window.parent.postMessage(Object.assign({ type: type, previewId: PREVIEW_ID }, data || {}), '*');
}
function failPreview(error) {
  if (previewFailed) return;
  previewFailed = true;
  cancelAnimationFrame(animationFrameId);
  sendPreviewMessage('SPARK_RENDER_ERROR', { message: error && error.message ? error.message : String(error) });
}
window.addEventListener('error', function(event) {
  const source = event.filename || '';
  const scriptPath = source.split(/[?#]/)[0];
  const injectedScript = scriptPath === 'all.iife.js' || scriptPath.endsWith('/all.iife.js') || /^(?:chrome|moz|safari)-extension:/.test(source);
  const sandboxServiceWorker = /service.?worker/i.test(event.message || '') && /sandbox|allow-same-origin/i.test(event.message || '');
  if (injectedScript && sandboxServiceWorker) {
    event.preventDefault();
    return;
  }
  if (event.target && event.target.tagName === 'SCRIPT' && event.target.dataset.sparkRuntime) {
    failPreview(new Error('Could not load ' + event.target.dataset.sparkRuntime + '. Check the connection and retry the preview.'));
  } else if (event.message) {
    failPreview(event.error || new Error(event.message));
  }
}, true);
window.addEventListener('unhandledrejection', function(event) { failPreview(event.reason); });
</script>
<script data-spark-runtime="React" src="https://unpkg.com/react@18.3.1/umd/react.production.min.js"></script>
<script>window.react = window.React;</script>
<script data-spark-runtime="React DOM" src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"></script>
<script data-spark-runtime="Framer Motion" src="https://unpkg.com/framer-motion@11.11.17/dist/framer-motion.js"></script>
<script data-spark-runtime="Lucide icons" src="https://unpkg.com/lucide-react@0.468.0/dist/umd/lucide-react.min.js"></script>
${usesThree ? `<script>
window.__SPARK_THREE_READY__ = import('https://unpkg.com/three@0.160.1/build/three.module.js')
  .catch(function(){ return import('https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.1/three.module.min.js'); })
  .then(function(mod){ window.THREE = mod; return mod; });
</script>` : ''}
<script data-spark-runtime="the animation compiler" src="https://unpkg.com/@babel/standalone@7.24.0/babel.min.js"></script>
</head><body style=" background: transparent !important; background-color: transparent !important;"><div id="stage-container"><div id="root"></div></div>
<script>
(function() {
  if (previewFailed) return;
  // Polyfill String.prototype array methods if generated animation code calls .map / .filter on string tokens
  try {
    if (typeof String.prototype.map !== 'function') {
      String.prototype.map = function(fn) {
        return this.trim().split(/\s+/).map(fn);
      };
    }
    if (typeof String.prototype.filter !== 'function') {
      String.prototype.filter = function(fn) {
        return this.trim().split(/\s+/).filter(fn);
      };
    }
    if (typeof String.prototype.forEach !== 'function') {
      String.prototype.forEach = function(fn) {
        return this.trim().split(/\s+/).forEach(fn);
      };
    }
    // Polyfill Number.prototype methods if generated animation code calls p.range(a, b) or p.clamp(min, max)
    if (typeof Number.prototype.range !== 'function') {
      Number.prototype.range = function(a, b) {
        var v = this.valueOf();
        if (a === undefined) a = 0;
        if (b === undefined) b = 1;
        if (b <= a) return v >= a ? 1 : 0;
        return Math.min(1, Math.max(0, (v - a) / (b - a)));
      };
    }
    if (typeof Number.prototype.clamp !== 'function') {
      Number.prototype.clamp = function(min, max) {
        var v = this.valueOf();
        if (min === undefined) min = 0;
        if (max === undefined) max = 1;
        return Math.min(max, Math.max(min, v));
      };
    }
    if (typeof Number.prototype.progress !== 'function') {
      Number.prototype.progress = function(a, b) {
        return this.range(a, b);
      };
    }
  } catch(e) {}
  // Guard SVG Element attributes against NaN / undefined / unparsed template literal values
  try {
    function sanitizeAttrValue(name, val) {
      const isBad = val === 'NaN' || (typeof val === 'number' && Number.isNaN(val)) || val === 'undefined' || val === undefined || val === null;
      if (isBad) {
        if (name === 'transform') return 'none';
        if (name === 'd') return 'M0,0';
        if (name === 'fill' || name === 'stroke') return 'none';
        return '0';
      }
      if (typeof val === 'string' && val.indexOf(String.fromCharCode(36) + '{') !== -1) {
        var cleaned = val.replace(/\$\{[^}]*\}/g, '0');
        if (name === 'transform' && !/^(matrix|translate|scale|rotate|skewX|skewY|none)\b/.test(cleaned)) {
          return 'none';
        }
        return cleaned;
      }
      return val;
    }
    const origSetAttr = SVGElement.prototype.setAttribute;
    SVGElement.prototype.setAttribute = function(name, val) {
      return origSetAttr.call(this, name, sanitizeAttrValue(name, val));
    };
    const origSetAttrNS = SVGElement.prototype.setAttributeNS;
    SVGElement.prototype.setAttributeNS = function(ns, name, val) {
      return origSetAttrNS.call(this, ns, name, sanitizeAttrValue(name, val));
    };
  } catch(e) {}

  const rawCode = ${scriptValue(cleanedCode)};
  const rawDuration = Number(${scriptValue(options.duration)});
  const TOTAL_DURATION = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 15;
  const FPS = Number(${scriptValue(options.fps || 60)}) || 60;
  const EXTERNAL_SYNC = Boolean(${scriptValue(Boolean(options.externalSync))});
  const EXPLICIT_STAGE_W = Number(${scriptValue(options.stageWidth || 0)});
  const EXPLICIT_STAGE_H = Number(${scriptValue(options.stageHeight || 0)});
  const hasExplicit1080Markers = (/\b1080(?:px)?\b/.test(rawCode) && /\b1920(?:px)?\b/.test(rawCode))
    || /\bMasterReel\b/.test(rawCode)
    || /\bBEAT_SCENES\b/.test(rawCode)
    || /(?:left|width)\s*:\s*(?:4[0-9]{2}|[5-9]\d{2}|10\d{2})\b/.test(rawCode);
  const isExplicit1080 = (EXPLICIT_STAGE_W === 1080 && EXPLICIT_STAGE_H === 1920) || hasExplicit1080Markers;
  const COMP_WIDTH = EXPLICIT_STAGE_W > 0 ? EXPLICIT_STAGE_W : (isExplicit1080 ? 1080 : 390);
  const COMP_HEIGHT = EXPLICIT_STAGE_H > 0 ? EXPLICIT_STAGE_H : (isExplicit1080 ? 1920 : 693);

  const containerEl = document.getElementById('stage-container');
  const rootEl = document.getElementById('root');
  rootEl.style.width = COMP_WIDTH + 'px';
  rootEl.style.height = COMP_HEIGHT + 'px';
  rootEl.style.background = ${scriptValue(options.background)};
  rootEl.style.color = ${scriptValue(options.ink)};

  function updateScale() {
    if (!containerEl || !rootEl) return;
    const cw = containerEl.clientWidth || window.innerWidth;
    const ch = containerEl.clientHeight || window.innerHeight;
    if (!cw || !ch) {
      requestAnimationFrame(updateScale);
      return;
    }
    const scale = Math.max(0.05, Math.min(cw / COMP_WIDTH, ch / COMP_HEIGHT));
    rootEl.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
  }
  window.addEventListener('resize', updateScale);
  document.addEventListener('visibilitychange', function() {
    if (!document.hidden) updateScale();
  });
  if (typeof ResizeObserver !== 'undefined' && containerEl) {
    new ResizeObserver(updateScale).observe(containerEl);
  }
  updateScale();
  requestAnimationFrame(updateScale);

  const FORBIDDEN_HUD_KEYWORDS = [
    'mulberry32',
    'organic surface',
    'telemetry',
    '60 fps',
    '60fps',
    '30 fps',
    '30fps',
    'fbm',
    'parallax',
    'seed //',
    'scene 0',
    'beat 0',
    '01 / hook',
    '02 / context',
    '03 / climax',
    '04 / payoff'
  ];

  function isTechnicalHudText(rawText) {
    const t = String(rawText || '').trim().toLowerCase();
    if (!t || t.length > 90) return false;
    for (var k = 0; k < FORBIDDEN_HUD_KEYWORDS.length; k++) {
      if (t.indexOf(FORBIDDEN_HUD_KEYWORDS[k]) !== -1) return true;
    }
    return t.indexOf('s / ') !== -1 || t.indexOf('fps') !== -1;
  }

  function scrubTechnicalHudOverlayNodes() {
    if (!rootEl) return;
    rootEl.querySelectorAll('span, div, p, small, label, text, tspan').forEach(function(el) {
      if (!(el instanceof Element)) return;
      // Only inspect leaf or near-leaf text badges/pills so we never hide a container holding SVG artwork
      if (el.querySelector('svg, canvas, img, video')) return;
      if (el.children.length > 2) return;
      const txt = (el.textContent || '').trim();
      if (isTechnicalHudText(txt)) {
        if (el instanceof HTMLElement || el instanceof SVGElement) {
          el.style.display = 'none';
        }
      }
    });
  }

  function normalizeFullBleedStage() {
    if (!rootEl) return;
    scrubTechnicalHudOverlayNodes();
    const topEl = rootEl.firstElementChild;
    if (!(topEl instanceof HTMLElement)) return;
    // Never distort explicit 1080x1920 MasterReel / TalkingHead overlay stages or positioned boxes
    if (isExplicit1080 || topEl.getAttribute('data-master-stage') === '1') return;
    // If the LLM wrapped a single inner "phone frame" inside an outer centering div,
    // unwrap/expand the inner phone frame so it fills 100% of the preview area.
    const children = Array.from(topEl.children).filter(function(el) {
      return el instanceof HTMLElement && getComputedStyle(el).position !== 'absolute';
    });
    if (children.length === 1 && children[0] instanceof HTMLElement) {
      const inner = children[0];
      const st = inner.style;
      const cs = getComputedStyle(inner);
      const hasPhoneConstraint =
        Boolean(st.maxWidth || st.aspectRatio || (st.width && st.width !== '100%')) ||
        (cs.maxWidth && cs.maxWidth !== 'none' && parseFloat(cs.maxWidth) <= 560) ||
        (inner.clientWidth > 0 && inner.clientWidth < topEl.clientWidth * 0.92 && inner.clientHeight > topEl.clientHeight * 0.45);
      if (hasPhoneConstraint) {
        topEl.style.padding = '0px';
        inner.style.width = '100%';
        inner.style.height = '100%';
        inner.style.maxWidth = 'none';
        inner.style.maxHeight = 'none';
        inner.style.borderRadius = '0px';
        inner.style.margin = '0px';
      }
    }
  }

  let layerEditMode = false;
  let layerOffsets = {};
  let deletedLayers = {};
  let hideCaptions = false;
  let selectedLayerKey = null;
  let activeLayerDrag = null;
  let wasPlayingBeforeLayerEdit = false;

  function getLayerPath(element) {
    const path = [];
    let node = element;
    while (node && node !== rootEl) {
      const parent = node.parentNode;
      if (!parent) return null;
      path.unshift(Array.prototype.indexOf.call(parent.childNodes, node));
      node = parent;
    }
    return node === rootEl ? path : null;
  }

  function getNodeFromKey(key) {
    if (!key) return null;
    let node = rootEl;
    const indices = String(key).split('.').map(Number);
    for (let i = 0; i < indices.length; i++) {
      if (!node || !node.childNodes || indices[i] >= node.childNodes.length) return null;
      node = node.childNodes[indices[i]];
    }
    return node;
  }

  function hideLayerNode(node) {
    if (!node) return;
    if (node.style) {
      node.style.display = 'none';
      node.style.visibility = 'hidden';
      node.style.pointerEvents = 'none';
    }
    if (node.setAttribute) {
      node.setAttribute('display', 'none');
      node.setAttribute('visibility', 'hidden');
    }
  }

  function showLayerNode(node) {
    if (!node) return;
    if (node.style) {
      node.style.display = '';
      node.style.visibility = '';
      node.style.pointerEvents = '';
    }
    if (node.removeAttribute) {
      node.removeAttribute('display');
      node.removeAttribute('visibility');
    }
  }

  function applyLayerOffsets() {
    const hasActiveOffsets = Object.keys(layerOffsets).length > 0;
    const hasDeletedLayers = Object.keys(deletedLayers).length > 0;
    if (!layerEditMode && !hideCaptions && !hasActiveOffsets && !hasDeletedLayers) {
      return;
    }
    if (layerEditMode) {
      rootEl.querySelectorAll('*').forEach(function(node) {
        if (!node.style) return;
        const isStageWrapper = node.hasAttribute && node.hasAttribute('data-master-stage');
        if (node.dataset.editPtr !== '1') {
          node.dataset.prevPtr = node.style.pointerEvents || '';
          node.dataset.editPtr = '1';
        }
        node.style.pointerEvents = isStageWrapper ? 'none' : 'auto';
        node.style.cursor = isStageWrapper ? '' : 'grab';
        if (!selectedLayerKey || getLayerPath(node)?.join('.') !== selectedLayerKey) {
          if (node.style.outline && node.style.outline.indexOf('00F0FF') !== -1) {
            node.style.outline = '';
            node.style.outlineOffset = '';
          }
        }
      });
    } else if (rootEl.dataset.hadLayerCursor === '1') {
      rootEl.querySelectorAll('*').forEach(function(node) {
        if (!node.style) return;
        node.style.cursor = '';
        if (node.dataset.editPtr === '1') {
          node.style.pointerEvents = node.dataset.prevPtr || '';
          delete node.dataset.prevPtr;
          delete node.dataset.editPtr;
        }
        if (node.style.outline && node.style.outline.indexOf('00F0FF') !== -1) {
          node.style.outline = '';
          node.style.outlineOffset = '';
        }
      });
      delete rootEl.dataset.hadLayerCursor;
    }
    if (layerEditMode) {
      rootEl.dataset.hadLayerCursor = '1';
    }

    // 1. Translation offsets
    Object.keys(layerOffsets).forEach(function(key) {
      const node = getNodeFromKey(key);
      if (node && node.style) {
        const offset = layerOffsets[key];
        node.style.translate = offset.x + 'px ' + offset.y + 'px';
      }
    });

    // 2. Hide deleted layers
    Object.keys(deletedLayers).forEach(function(key) {
      if (deletedLayers[key]) {
        const node = getNodeFromKey(key);
        if (node) hideLayerNode(node);
      }
    });

    // 2b. Hide all caption / subtitle / headline overlays when hideCaptions is enabled
    if (hideCaptions) {
      const stageRect = rootEl.getBoundingClientRect();
      rootEl.querySelectorAll('div, p, h1, h2, h3, h4, h5, h6, span, text').forEach(function(node) {
        if (!node || !node.parentElement) return;
        const tag = (node.tagName || '').toUpperCase();
        if (tag === 'TEXT') {
          const txt = (node.textContent || '').trim();
          if (txt.split(/\s+/).length >= 3 || (node.getAttribute('class') || '').match(/caption|subtitle|headline/i)) {
            hideLayerNode(node);
          }
          return;
        }
        // Only hide pure text/caption overlay containers (never containers holding <svg>, <canvas>, <img>, <video>)
        if (node.querySelector('svg, canvas, img, video')) return;
        const txt = (node.innerText || node.textContent || '').trim();
        if (!txt) return;
        const cls = String(node.className || '');
        const hasCaptionAttr = node.hasAttribute('data-caption') || node.hasAttribute('data-subtitle') || /caption|subtitle|headline|lyrics/i.test(cls);
        const cs = window.getComputedStyle ? window.getComputedStyle(node) : null;
        const isOverlayPos = cs && (cs.position === 'absolute' || cs.position === 'fixed');
        const rect = node.getBoundingClientRect();
        const isBottomOrTopBand = stageRect.height > 0 && (rect.top > stageRect.top + stageRect.height * 0.58 || rect.bottom < stageRect.top + stageRect.height * 0.25);
        if (hasCaptionAttr || (isOverlayPos && isBottomOrTopBand && txt.length >= 4)) {
          hideLayerNode(node);
        }
      });
    }

    // 3. Selection outline
    if (layerEditMode && selectedLayerKey && !deletedLayers[selectedLayerKey]) {
      const selNode = getNodeFromKey(selectedLayerKey);
      if (selNode && selNode.style) {
        selNode.style.outline = '2px dashed #00F0FF';
        selNode.style.outlineOffset = '4px';
      }
    }
  }

  function findEditableLayer(target) {
    let node = target instanceof Element ? target : target && target.parentElement;
    if (!node || node === rootEl || node === document.body) return null;

    const directTag = (node.tagName || '').toUpperCase();
    const isDirectLeaf = directTag === 'SPAN' || directTag === 'B' || directTag === 'STRONG' ||
      directTag === 'EM' || directTag === 'TEXT' || directTag === 'TSPAN' || directTag === 'IMG' ||
      directTag === 'IMAGE' || directTag === 'BUTTON';
    if (isDirectLeaf) return node;

    while (node && node !== rootEl && node !== document.body) {
      const currentTag = (node.tagName || '').toUpperCase();
      let hasDirectText = false;
      for (let i = 0; i < node.childNodes.length; i++) {
        if (node.childNodes[i].nodeType === 3 && node.childNodes[i].textContent.trim().length > 0) {
          hasDirectText = true;
          break;
        }
      }
      const isText = currentTag === 'P' || currentTag === 'H1' || currentTag === 'H2' ||
        currentTag === 'H3' || currentTag === 'H4' || currentTag === 'H5' || currentTag === 'H6' ||
        currentTag === 'TEXT' || currentTag === 'TSPAN' || hasDirectText;
      const isMediaOrGroup = currentTag === 'IMG' || currentTag === 'IMAGE' || currentTag === 'SVG' ||
        currentTag === 'G' || currentTag === 'CANVAS' || currentTag === 'VIDEO' ||
        (node.parentElement && node.parentElement.hasAttribute && node.parentElement.hasAttribute('data-master-stage')) ||
        (node.style && node.style.backgroundImage && node.style.backgroundImage !== 'none');

      if (isText || isMediaOrGroup) return node;
      node = node.parentElement;
    }
    return null;
  }

  function getLayerDescription(node) {
    if (!node) return 'Item';
    const text = (node.innerText || node.textContent || '').trim().replace(/\\s+/g, ' ');
    if (text.length > 0) {
      return text.length > 20 ? text.slice(0, 20) + '…' : text;
    }
    const tag = (node.tagName || '').toLowerCase();
    if (tag === 'img' || tag === 'image') return 'Image';
    if (tag === 'svg') return 'SVG';
    if (tag === 'g') return 'Group';
    if (tag === 'path') return 'Shape';
    return tag ? ('<' + tag + '>') : 'Item';
  }

  function deleteSelectedLayer() {
    if (!selectedLayerKey) return;
    const keyToDelete = selectedLayerKey;
    deletedLayers[keyToDelete] = true;
    const node = getNodeFromKey(keyToDelete);
    if (node) {
      node.style.outline = '';
      node.style.outlineOffset = '';
      hideLayerNode(node);
    }
    selectedLayerKey = null;
    applyLayerOffsets();
    sendPreviewMessage('SPARK_LAYER_DELETED', {
      key: keyToDelete,
      deletedLayers: deletedLayers,
      positions: layerOffsets
    });
    sendPreviewMessage('SPARK_LAYER_SELECTED', { key: null, text: '' });
  }

  document.addEventListener('pointerdown', function(event) {
    if (!layerEditMode || event.button !== 0) return;
    const node = findEditableLayer(event.target);
    const path = node && getLayerPath(node);
    if (!node || !path || !path.length) {
      if (selectedLayerKey) {
        const oldSel = getNodeFromKey(selectedLayerKey);
        if (oldSel && oldSel.style) {
          oldSel.style.outline = '';
          oldSel.style.outlineOffset = '';
        }
        selectedLayerKey = null;
        sendPreviewMessage('SPARK_LAYER_SELECTED', { key: null, text: '' });
      }
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const key = path.join('.');

    if (selectedLayerKey && selectedLayerKey !== key) {
      const oldSel = getNodeFromKey(selectedLayerKey);
      if (oldSel && oldSel.style) {
        oldSel.style.outline = '';
        oldSel.style.outlineOffset = '';
      }
    }
    selectedLayerKey = key;
    const desc = getLayerDescription(node);
    sendPreviewMessage('SPARK_LAYER_SELECTED', { key: key, text: desc });

    const base = layerOffsets[key] || { x: 0, y: 0 };
    activeLayerDrag = {
      node: node,
      key: key,
      startX: event.clientX,
      startY: event.clientY,
      hasMoved: false,
      baseX: base.x,
      baseY: base.y,
      scale: rootEl.getBoundingClientRect().width / COMP_WIDTH || 1
    };
    node.style.outline = '2px dashed #00F0FF';
    node.style.outlineOffset = '4px';
  }, true);

  document.addEventListener('pointermove', function(event) {
    if (!activeLayerDrag) return;
    event.preventDefault();
    const drag = activeLayerDrag;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      drag.hasMoved = true;
    }
    const offset = {
      x: Math.round(drag.baseX + dx / drag.scale),
      y: Math.round(drag.baseY + dy / drag.scale)
    };
    layerOffsets[drag.key] = offset;
    drag.node.style.translate = offset.x + 'px ' + offset.y + 'px';
  }, true);

  document.addEventListener('pointerup', function() {
    if (!activeLayerDrag) return;
    const drag = activeLayerDrag;
    activeLayerDrag = null;
    if (drag.hasMoved) {
      sendPreviewMessage('SPARK_LAYER_POSITIONS', { positions: layerOffsets, deletedLayers: deletedLayers });
    }
  }, true);

  window.addEventListener('keydown', function(event) {
    if (!layerEditMode) return;
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (selectedLayerKey) {
        event.preventDefault();
        event.stopPropagation();
        deleteSelectedLayer();
      }
    } else if (event.key === 'Escape') {
      if (selectedLayerKey) {
        const oldSel = getNodeFromKey(selectedLayerKey);
        if (oldSel && oldSel.style) {
          oldSel.style.outline = '';
          oldSel.style.outlineOffset = '';
        }
        selectedLayerKey = null;
        sendPreviewMessage('SPARK_LAYER_SELECTED', { key: null, text: '' });
      }
    }
  }, true);

  window.addEventListener('message', function(event) {
    if (!event.data || event.data.previewId !== PREVIEW_ID) return;
    if (event.data.type === 'EDIT_LAYERS') {
      const enabled = Boolean(event.data.enabled);
      if (enabled && !layerEditMode) {
        wasPlayingBeforeLayerEdit = isPlaying;
        isPlaying = false;
        sendTime();
      } else if (!enabled && layerEditMode) {
        if (selectedLayerKey) {
          const oldSel = getNodeFromKey(selectedLayerKey);
          if (oldSel && oldSel.style) {
            oldSel.style.outline = '';
            oldSel.style.outlineOffset = '';
          }
          selectedLayerKey = null;
        }
        isPlaying = wasPlayingBeforeLayerEdit;
        sendTime();
      }
      layerEditMode = enabled;
      document.body.style.cursor = layerEditMode ? 'default' : '';
      applyLayerOffsets();
    } else if (event.data.type === 'SET_LAYER_POSITIONS') {
      if (event.data.positions) layerOffsets = event.data.positions;
      if (event.data.deletedLayers) deletedLayers = event.data.deletedLayers;
      applyLayerOffsets();
    } else if (event.data.type === 'DELETE_SELECTED_LAYER') {
      deleteSelectedLayer();
    } else if (event.data.type === 'DESELECT_LAYER') {
      if (selectedLayerKey) {
        const oldSel = getNodeFromKey(selectedLayerKey);
        if (oldSel && oldSel.style) {
          oldSel.style.outline = '';
          oldSel.style.outlineOffset = '';
        }
        selectedLayerKey = null;
        sendPreviewMessage('SPARK_LAYER_SELECTED', { key: null, text: '' });
      }
    } else if (event.data.type === 'SET_HIDE_CAPTIONS') {
      hideCaptions = Boolean(event.data.hide);
      if (!hideCaptions) {
        rootEl.querySelectorAll('*').forEach(showLayerNode);
      }
      applyLayerOffsets();
    } else if (event.data.type === 'RESTORE_ALL_LAYERS') {
      deletedLayers = {};
      layerOffsets = {};
      hideCaptions = false;
      selectedLayerKey = null;
      rootEl.querySelectorAll('*').forEach(showLayerNode);
      applyLayerOffsets();
      sendPreviewMessage('SPARK_LAYER_POSITIONS', { positions: {}, deletedLayers: {} });
      sendPreviewMessage('SPARK_LAYER_SELECTED', { key: null, text: '' });
    }
  });

  let currentTime = 0;
  let isPlaying = EXTERNAL_SYNC ? false : true;
  let lastTime = performance.now();
  let lastMessageTime = -Infinity;
  let rootInstance;
  let ComponentToRender;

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
    if (name === 'lucide-react') return window.LucideReact;
    if (name === 'three') return window.THREE;
    if (name === './clay-kit' || name === 'clay-kit' || name.indexOf('clay-kit') !== -1) return window.ClayKit;
    throw new Error('The preview does not support the imported module "' + name + '". Regenerate using the supported animation libraries.');
  }

  function sendTime() {
    sendPreviewMessage('SPARK_TIME_UPDATE', { currentTime: currentTime, isPlaying: isPlaying });
  }

  let lastNormalizedTopEl = null;
  let lastRenderCostMs = 0;
  let lastTickRenderAt = 0;

  function renderFrame(forceSync) {
    if (previewFailed || !rootInstance) return;
    try {
      const t0 = performance.now();
      const safeTime = Number.isFinite(currentTime) && currentTime >= 0 ? Math.min(TOTAL_DURATION, currentTime) : 0;
      const safeFrame = Math.floor(safeTime * FPS);
      const element = React.createElement(RuntimeBoundary, null,
        React.createElement(ComponentToRender, {
          duration: TOTAL_DURATION,
          currentTime: safeTime,
          time: safeTime,
          fps: FPS,
          frame: safeFrame,
          width: COMP_WIDTH,   // Exactly 1080px virtual composition
          height: COMP_HEIGHT, // Exactly 1920px virtual composition
          isPlaying: isPlaying
        })
      );
      if (forceSync && window.ReactDOM && typeof window.ReactDOM.flushSync === 'function') {
        ReactDOM.flushSync(function() {
          rootInstance.render(element);
        });
      } else {
        rootInstance.render(element);
      }
      const topEl = rootEl ? rootEl.firstElementChild : null;
      if (topEl && topEl !== lastNormalizedTopEl) {
        lastNormalizedTopEl = topEl;
        normalizeFullBleedStage();
      }
      applyLayerOffsets();
      lastRenderCostMs = performance.now() - t0;
    } catch (error) { failPreview(error); }
  }

  function tick(now) {
    if (previewFailed) return;
    if (!EXTERNAL_SYNC && isPlaying) {
      const minInterval = Math.max(1000 / Math.max(1, Math.min(30, FPS)), Math.min(120, lastRenderCostMs * 1.6));
      if (now - lastTickRenderAt >= minInterval) {
        const delta = Math.max(0, now - lastTime) / 1000;
        currentTime = (currentTime + delta) % TOTAL_DURATION;
        if (!Number.isFinite(currentTime) || currentTime < 0) currentTime = 0;
        lastTime = now;
        lastTickRenderAt = now;
        renderFrame(false);
        if (now - lastMessageTime >= 150) { sendTime(); lastMessageTime = now; }
      }
    } else {
      lastTime = now;
    }
    if (!previewFailed && !EXTERNAL_SYNC) animationFrameId = requestAnimationFrame(tick);
  }

  let RuntimeBoundary;
  function mountAnimation() {
    try {
      if (!rawCode) throw new Error('No animation code was returned. Retry Spark to generate the video.');
      if (!window.React || !window.ReactDOM || !window.Babel || !(window.Motion || window.FramerMotion) || !window.LucideReact) {
        throw new Error('An animation dependency failed to load. Retry the preview.');
      }
      RuntimeBoundary = class extends React.Component {
        constructor(props) { super(props); this.state = { failed: false }; }
        static getDerivedStateFromError() { return { failed: true }; }
        componentDidCatch(error) { failPreview(error); }
        render() { return this.state.failed ? null : this.props.children; }
      };
      const transformed = Babel.transform(rawCode, {
        presets: [['env', { modules: 'commonjs', targets: { chrome: '115' } }], ['react', { runtime: 'classic' }], 'typescript'],
        compact: true,
        filename: 'animation.tsx'
      }).code;
      const animationModule = { exports: {} };
      new Function('React', 'require', 'module', 'exports', transformed + '\\n//# sourceURL=spark-animation.js')(window.React, requireModule, animationModule, animationModule.exports);
      ComponentToRender = animationModule.exports.default || animationModule.exports.SparkStoryReel || animationModule.exports.GeneratedComponent || animationModule.exports.GeneratedReel || animationModule.exports.FullReel;
      if (!ComponentToRender) throw new Error('No exported animation component was found. Retry Spark.');
      rootInstance = ReactDOM.createRoot(rootEl);
      renderFrame(true);
      if (!previewFailed) {
        updateScale();
        sendPreviewMessage('SPARK_MOUNTED');
        lastTime = performance.now();
        if (!EXTERNAL_SYNC) {
          animationFrameId = requestAnimationFrame(tick);
        }
      }
    } catch (error) { failPreview(error); }
  }
  if (window.__SPARK_THREE_READY__ && typeof window.__SPARK_THREE_READY__.then === 'function') {
    window.__SPARK_THREE_READY__.then(mountAnimation, function(err) {
      failPreview(err || new Error('Could not load Three.js 3D engine. Check connection and retry.'));
    });
  } else {
    mountAnimation();
  }

  function buildSerializedRootSvgDataUrl() {
    if (!rootEl) return '';
    try {
      // Three.js / WebGL / 2D Canvas capture:
      // Return raw canvas PNG fast ONLY when there are no SVG or HTML text overlays alongside the canvas.
      const liveCanvases = Array.from(rootEl.querySelectorAll('canvas'));
      const liveSvgs = Array.from(rootEl.querySelectorAll('svg'));
      const hasText = (rootEl.textContent || '').trim().length > 0;
      if (liveCanvases.length === 1 && liveSvgs.length === 0 && !hasText) {
        const liveCanvas = liveCanvases[0];
        if (liveCanvas && typeof liveCanvas.toDataURL === 'function' && liveCanvas.width > 0 && liveCanvas.height > 0) {
          try {
            const canvasPng = liveCanvas.toDataURL('image/png');
            if (canvasPng && canvasPng.startsWith('data:image/png')) {
              return canvasPng;
            }
          } catch (_) {}
        }
      }
      if (liveSvgs.length === 0 && !hasText && liveCanvases.length === 0) return '';

      const rootRect = rootEl.getBoundingClientRect();
      const scaleX = rootRect.width > 0 ? COMP_WIDTH / rootRect.width : 1;
      const scaleY = rootRect.height > 0 ? COMP_HEIGHT / rootRect.height : 1;

      // Determine whether the scene is a pure full-stage SVG (no HTML card chrome/text outside <svg>).
      // Mixed HTML+SVG cards (editorial cards, UI glass, kinetic badges, pills) MUST serialize via
      // <foreignObject> so div backgrounds, borders, transforms, and typography are never dropped.
      let hasNonSvgText = false;
      if (liveSvgs.length > 0) {
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
        let n = walker.nextNode();
        while (n) {
          if ((n.nodeValue || '').trim().length > 0 && !(n.parentElement && n.parentElement.closest('svg'))) {
            hasNonSvgText = true;
            break;
          }
          n = walker.nextNode();
        }
      }
      const hasFullStageSvg = liveSvgs.some(function(svgNode) {
        const r = svgNode.getBoundingClientRect();
        return r.width * scaleX >= COMP_WIDTH * 0.7 || r.height * scaleY >= COMP_HEIGHT * 0.7;
      });

      if (liveSvgs.length > 0 && !hasNonSvgText && hasFullStageSvg && liveCanvases.length === 0) {
        const masterStage = rootEl.querySelector('[data-master-stage]');
        const stageOpacity = masterStage && masterStage instanceof HTMLElement && masterStage.style.opacity
          ? masterStage.style.opacity
          : '1';
        const serializer = new XMLSerializer();
        const nestedFragments = liveSvgs.map(function(svgNode) {
          const r = svgNode.getBoundingClientRect();
          const x = Math.round((r.left - rootRect.left) * scaleX);
          const y = Math.round((r.top - rootRect.top) * scaleY);
          const w = Math.max(1, Math.round(r.width * scaleX)) || COMP_WIDTH;
          const h = Math.max(1, Math.round(r.height * scaleY)) || COMP_HEIGHT;
          const svgClone = svgNode.cloneNode(true);
          svgClone.setAttribute('x', String(x));
          svgClone.setAttribute('y', String(y));
          svgClone.setAttribute('width', String(w));
          svgClone.setAttribute('height', String(h));
          if (!svgClone.getAttribute('viewBox')) svgClone.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
          svgClone.setAttribute('overflow', 'visible');
          return serializer.serializeToString(svgClone);
        }).join('');
        const pureSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + COMP_WIDTH + '" height="' + COMP_HEIGHT + '" viewBox="0 0 ' + COMP_WIDTH + ' ' + COMP_HEIGHT + '"><g opacity="' + stageOpacity + '" style="font-family:Poppins,Montserrat,Inter,sans-serif;">' + nestedFragments + '</g></svg>';
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pureSvg);
      }

      const clone = rootEl.cloneNode(true);
      if (clone instanceof HTMLElement) {
        clone.style.position = 'relative';
        clone.style.left = '0px';
        clone.style.top = '0px';
        clone.style.transform = 'none';
        clone.style.width = COMP_WIDTH + 'px';
        clone.style.height = COMP_HEIGHT + 'px';
        clone.style.background = 'transparent';
        clone.querySelectorAll('img[src^="http"], image[href^="http"], script, link').forEach(function(n) { n.remove(); });
        // Rasterize any live Three.js / 2D <canvas> elements into data-URI <img> nodes inside the clone
        const clonedCanvases = Array.from(clone.querySelectorAll('canvas'));
        clonedCanvases.forEach(function(cNode, idx) {
          const srcCanvas = liveCanvases[idx];
          if (!srcCanvas || typeof srcCanvas.toDataURL !== 'function' || !cNode.parentNode) return;
          try {
            const dataUri = srcCanvas.toDataURL('image/png');
            if (dataUri && dataUri.startsWith('data:image/png')) {
              const img = document.createElement('img');
              img.setAttribute('src', dataUri);
              img.setAttribute('style', cNode.getAttribute('style') || 'width:100%;height:100%;display:block;');
              cNode.parentNode.replaceChild(img, cNode);
            }
          } catch (_) {}
        });
      }
      const headStyles = Array.from(document.head.querySelectorAll('style'))
        .map(function(st) {
          const css = (st.textContent || '').replace(/\]\]>/g, '');
          return '<style xmlns="http://www.w3.org/1999/xhtml"><![CDATA[' + css + ']]></style>';
        })
        .join('');
      const xhtml = new XMLSerializer().serializeToString(clone);
      const svgMarkup = '<svg xmlns="http://www.w3.org/2000/svg" width="' + COMP_WIDTH + '" height="' + COMP_HEIGHT + '" viewBox="0 0 ' + COMP_WIDTH + ' ' + COMP_HEIGHT + '"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:' + COMP_WIDTH + 'px;height:' + COMP_HEIGHT + 'px;position:relative;overflow:hidden;background:transparent;">' + headStyles + xhtml + '</div></foreignObject></svg>';
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgMarkup);
    } catch (_) {
      return '';
    }
  }

  function applyIframePauseState(playingNow) {
    const paused = !playingNow;
    try { document.documentElement.classList.toggle('spark-paused', paused); } catch (_) {}
    try {
      document.querySelectorAll('video, audio').forEach(function(m) {
        if (paused && !m.paused) m.pause();
      });
    } catch (_) {}
    try {
      document.querySelectorAll('svg').forEach(function(s) {
        if (paused && typeof s.pauseAnimations === 'function') s.pauseAnimations();
        else if (!paused && typeof s.unpauseAnimations === 'function') s.unpauseAnimations();
      });
    } catch (_) {}
  }

  window.addEventListener('message', function(event) {
    if (event.source !== window.parent || !event.data || event.data.previewId !== PREVIEW_ID || previewFailed) return;
    if (event.data.type === 'SET_PLAYING') {
      updateScale();
      isPlaying = EXTERNAL_SYNC ? false : Boolean(event.data.isPlaying);
      applyIframePauseState(isPlaying);
      lastTime = performance.now();
      renderFrame();
      if (!EXTERNAL_SYNC) sendTime();
    } else if (event.data.type === 'SEEK') {
      updateScale();
      const requestedTime = Number(event.data.time);
      const nextTime = Number.isFinite(requestedTime) ? Math.max(0, Math.min(TOTAL_DURATION, requestedTime)) : 0;
      if (Math.abs(nextTime - currentTime) >= 0.0005 || !EXTERNAL_SYNC) {
        currentTime = nextTime;
        lastTime = performance.now();
        renderFrame();
      }
      if (!EXTERNAL_SYNC) sendTime();
    } else if (event.data.type === 'STEP_FRAME') {
      const targetFrame = Number(event.data.frame);
      if (Number.isFinite(targetFrame)) {
        isPlaying = false;
        currentTime = Math.max(0, Math.min(TOTAL_DURATION, targetFrame / FPS));
        lastTime = performance.now();
        renderFrame(true);
        sendPreviewMessage('FRAME_RENDERED', { frame: targetFrame, currentTime: currentTime });
      }
    } else if (event.data.type === 'CAPTURE_FRAME') {
      const requestedTime = Number(event.data.time);
      const targetFrame = Number(event.data.frame);
      isPlaying = false;
      currentTime = Number.isFinite(requestedTime)
        ? Math.max(0, Math.min(TOTAL_DURATION, requestedTime))
        : (Number.isFinite(targetFrame) ? Math.max(0, Math.min(TOTAL_DURATION, targetFrame / FPS)) : currentTime);
      lastTime = performance.now();
      // React 18 createRoot().render() is async unless wrapped in ReactDOM.flushSync.
      // Flush synchronously so rootEl reflects the exact target frame before serialization.
      if (window.ReactDOM && typeof window.ReactDOM.flushSync === 'function') {
        try {
          renderFrame(true);
        } catch (_) {
          renderFrame(false);
        }
        sendPreviewMessage('SPARK_FRAME_CAPTURED', {
          frame: targetFrame,
          currentTime: currentTime,
          svgDataUrl: buildSerializedRootSvgDataUrl()
        });
      } else {
        renderFrame();
        requestAnimationFrame(function() {
          sendPreviewMessage('SPARK_FRAME_CAPTURED', {
            frame: targetFrame,
            currentTime: currentTime,
            svgDataUrl: buildSerializedRootSvgDataUrl()
          });
        });
      }
    }
  });

  window.addEventListener('pagehide', function() { cancelAnimationFrame(animationFrameId); });
})();
</script></body></html>`;
}
