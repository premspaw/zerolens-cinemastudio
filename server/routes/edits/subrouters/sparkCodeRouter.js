import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  handleAiDecide,
  handleGenerateStoryboard,
  handleGenerateSparkCode,
  handleGetCodeProviders,
  handleCompareSparkCode,
  handleAudioStory,
  handleProceduralStory,
  handleProceduralStoryMedia,
  handleVoiceover,
  logGenerationLog,
  getActiveBrain,
  setActiveBrain,
  AVAILABLE_BRAINS,
} from '../../editsPipelineA.js';
import { callUnifiedDirectorLLM } from '../shared/llm.js';
import { buildPipelineATemplateCode } from '../spark/templateFallback.js';
import { EDITS_PIPELINES, getEditsPipeline } from '../pipelineRegistry.js';
import { scanAllZAnimatorSkills, loadZAnimatorMemory, trainZAnimatorMemory } from '../../zAnimatorBrain.js';
import { handleStoryBeatReel } from '../storyteller/storyBeatReelHandler.js';
import { validateUploadedMediaBeforeJob } from '../shared/media.js';
import { streamFileWithRange } from './renderExportRouter.js';

export function createSparkCodeRouter(ctx) {
  const router = express.Router();
  const {
    deps, storage, consumeCredits, upload, EDITS_ASYNC_JOBS, isAsyncJobRequest, runAsyncEditsJob, loadEditsJob,
    STORYBANK_DIR, PROJECTS_DIR, PROJECTS_INDEX_FILE, SESSIONS_FILE, CREATOR_CONTEXT_FILE, PERSONAL_MD_FILE, USER_JSON_DIR, RUNS_ROOT,
    ensureDirs, cleanReelsUserId, reelsUserId, resolveVerifiedReelsUserId, isSafeProjectId, reelsDbPath, scriptsDbPath,
    r2JsonReady, userDiskFile, readUserJson, writeUserJson, sanitizeAndFilterReels, readUserReels,
    DEFAULT_META_API_KEY, META_MODELS, getMetaBaseUrl, getModelApiKey, callMetaChat, parseJsonFromText,
    memorySessions, scheduleSessionsFlush, getSession, sendTake,
  } = ctx;

  const buildFallbackBeats = (topic, totalSeconds = 15) => {
    const cleanTopic = String(topic || 'ZeroEdits Story').trim();
    const beatCount = totalSeconds >= 30 ? 5 : 4;
    const step = +(totalSeconds / beatCount).toFixed(1);
    const phases = [
      { label: 'THE HOOK', tone: 'tension', camera: 'Snap Zoom 1.18x', motion: 'Spring Scale Kinetic Pop' },
      { label: 'THE PROBLEM', tone: 'proof', camera: 'Slow Push-In', motion: 'Split Card Slide-Up' },
      { label: 'THE MECHANISM', tone: 'shift', camera: 'Dynamic Pan', motion: 'Neon Highlight Sweep' },
      { label: 'THE BREAKTHROUGH', tone: 'action', camera: 'Locked Center', motion: '3D Card Flip & Glow' },
      { label: 'THE PAYOFF', tone: 'action', camera: 'Punch Out', motion: 'Final Brand Lockup' },
    ];
    return Array.from({ length: beatCount }, (_, idx) => {
      const p = phases[idx] || phases[phases.length - 1];
      const start = +(idx * step).toFixed(1);
      const end = idx === beatCount - 1 ? totalSeconds : +((idx + 1) * step).toFixed(1);
      const durNum = +(end - start).toFixed(1);
      return {
        id: idx + 1,
        label: p.label,
        start,
        end,
        durNum,
        duration: `${durNum}s`,
        headline: idx === 0 ? cleanTopic.slice(0, 48).toUpperCase() : `${p.label}: ${cleanTopic.slice(0, 32)}`,
        script:
          idx === 0
            ? `Most people get "${cleanTopic}" completely backwards. Watch what happens when you flip the sequence.`
            : idx === 1
            ? `The real bottleneck isn't speed—it's how each visual beat connects to the spoken hook.`
            : idx === 2
            ? `By locking the narrative rhythm first, every frame and kinetic callout lands with precision.`
            : `That is how you turn "${cleanTopic}" into a high-retention vertical reel in seconds.`,
        visualDesc: `${p.motion} on dark obsidian #0A0B0E stage with #D5FF40 neon lime accents`,
        motion: p.motion,
        camera: p.camera,
        tone: p.tone,
      };
    });
  };

  router.post('/ai-decide', async (req, res) => {
    return handleAiDecide(req, res, deps);
  });

  router.get('/edits/jobs/:jobId', async (req, res) => {
    const job = EDITS_ASYNC_JOBS.get(req.params.jobId) || (loadEditsJob ? await loadEditsJob(req.params.jobId) : null);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found or expired. Please retry.',
      });
    }
    return res.json({
      success: true,
      jobId: job.jobId,
      stage: job.stage,
      progressText: job.progressText || '',
      status: job.status,
      httpStatus: job.httpStatus,
      result: job.result,
      error: job.error,
      elapsedMs: (job.status === 'running' ? Date.now() : job.updatedAt) - job.createdAt,
      timings: job.timings,
    });
  });

  router.post('/generate', async (req, res, next) => {
    try {
      const body = req.body || {};
      // Pass through to Veo/Omni if this is an image-to-video or model-specific request from another studio
      if (body.image || body.model || body.motionPrompt || body.nodeId) {
        return next();
      }
      if (isAsyncJobRequest(req) && body.chainSilentAnimation === true &&
          body.voiceEnabled === false && body.voiceoverEnabled === false && body.soundEffectsEnabled === false) {
        return runAsyncEditsJob(req, res, 'storyboard', async (jobReq, jobRes, job) => {
          const capture = () => ({
            statusCode: 200, payload: null,
            status(code) { this.statusCode = code; return this; },
            json(payload) { this.payload = payload; return this; },
          });
          const plan = capture();
          await handleGenerateStoryboard(jobReq, plan, deps);
          job.timings = { storyboardMs: Date.now() - job.createdAt };
          if (!plan.payload?.success) return jobRes.status(plan.statusCode || 500).json(plan.payload);
          const data = plan.payload.data;
          const duration = parseFloat(data.timing || body.timing) || 15;
          const beats = data.beats.map(b => ({ ...b, tone: b.tone || 'tension', motionBeats: b.motionBeats ?? b.motion_beats }));
          const format = data.format || body.format;
          const storyboard = { ...data.storyboard, duration, beats, format, theme: data.theme,
            characterBible: data.characterBible || data.storyboard?.characterBible || null };
          job.stage = 'animation';
          const codeStart = Date.now();
          const code = capture();
          const codeReq = Object.create(jobReq);
          codeReq.body = {
            storyboard,
            beats,
            duration,
            timing: Math.round(duration) + 's',
            format,
            engine: body.engine,
            theme: data.theme,
            topic: body.prompt,
            userScript: body.userScript || '',
            customStyleMode: Boolean(body.customStyleMode),
            customStyle: body.customStyle || storyboard?.customStyle || undefined,
            referenceImage: body.referenceImage || undefined,
            referenceFrames: Array.isArray(body.referenceFrames) ? body.referenceFrames : undefined,
          };
          try {
            await handleGenerateSparkCode(codeReq, code, deps);
          } catch (err) {
            code.payload = { success: false, error: err.message };
          }
          job.timings.animationMs = Date.now() - codeStart;
          return jobRes.json({ ...plan.payload, animationResult: code.payload || { success: false, error: 'Animation generation returned no result.' }, timings: job.timings });
        });
      }
      if (isAsyncJobRequest(req)) {
        return runAsyncEditsJob(req, res, 'generate', (jobReq, jobRes) =>
          handleGenerateStoryboard(jobReq, jobRes, deps)
        );
      }
      return await handleGenerateStoryboard(req, res, deps);
    } catch (err) {
      console.error('[EDITS-API] /generate error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 5. Code Generation & Spark Live Runner (/api/code) — Meta muse-spark-1.3
  // ──────────────────────────────────────────────────────────────────────────
  // Visual direction per template/format. The client always sends `format`
  // (clay3d, paperCard, anime, …) — it must steer the generated animation,
  // otherwise every template renders as the same caption card.
  const FORMAT_DIRECTIONS = {
    clay3d: 'CLAY 3D (plasticine stop-motion): warm cream world (#FBE8D3 bg, #FFFDF7 clay cards, coral #E76F51 + amber #F4A261 accents, ink #2B2118). Every beat MUST show a tactile clay scene built from soft rounded shapes: a blobby clay character (big rounded body, simple eyes/mouth, matte radial-gradient shading, thick soft shadow) plus clay props matching the beat, all with chunky rounded corners (borderRadius 36-60), squash-and-stretch bounce, and STEPPED stop-motion movement (quantize motion time to 8fps steps, e.g. Math.floor(currentTime*8)/8). No dark backgrounds, no neon lime.',
    paperCard: 'PAPER CARD: warm paper world (#F4EFE6 bg, #FFFEFB torn-edge cards, ink #1C1A17, deep green #2D4A43 + lime accents), layered paper shadows, slight card rotations, print-like typography.',
    paperCut: 'PAPER CUT diorama: layered cut-paper scenery (#F8FAFC sky layers, deep green #2D4A43, lime #D5FF40 accents), flat layered shapes with paper-drop shadows sliding at different speeds (parallax), scissor-cut edges.',
    blackNeon: 'BLACK NEON: pure black bg, neon cyan #00F0FF + lime glow, glowing borders/text-shadow, high contrast, subtle scanline energy.',
    anime: 'ANIME: dark #181824 world, cel-shaded bold shapes, hot pink #FF3366 accent, speed lines and impact-frame flashes on beat changes, chunky Impact-style headlines.',
    glass: 'GLASS: deep slate #1E1E2E world, frosted glass cards (rgba(255,255,255,0.12) + backdrop blur look via layered translucency), sky #64B5F6 accents, soft floating motion.',
    minimal: 'MINIMAL EDITORIAL: clean off-white #F7F7F2 bg, ink #111111, white cards, one accent colour, generous whitespace, quiet fades — no bounce, no glow.',
    procedural: 'PROCEDURAL: generative-math look — animated gradient meshes, orbiting particles/grids driven by deterministic functions of currentTime, indigo #1E1B4B + orange #F97316 + cyan #00F0FF.',
    cutout: 'CUTOUT: bold codebase-animation look on obsidian #0A0B0E with lime #D5FF40 + yellow #FFE600 + cyan #00D9FF, punchy pop-up cards, kinetic words, sticker-style cutout shapes with thick outlines.',
    imageStory: 'IMAGE STORYTELLER: cinematic dusk palette (#16193B, plum #9E4F6E, warm #FFE17D), full-bleed illustrated scene panels per beat with slow Ken Burns drift, film-grain vignette, elegant serif-ish headlines.',
    gallery: 'GALLERY B-ROLL: photo-led scenes — large framed visual panels that swap per beat on obsidian, lime #D5FF40 accents, captions as lower-third bars.',
    storyExplainer: 'YAPPING EXPLAINER: high-energy talking-head companion graphics on dark #14182B, lime #D5FF40 + yellow #FFE600 pop-up cards, 3-second visual bursts per beat, big kinetic words.',
    stickman: 'STICKMAN DEMIC: warm parchment paper (#E4DFD3 -> #C8C1B2) with #161614 horizon ground line at 71%, minimalist articulated stick figures (#FFFFFF head + #161614 round-cap ink limbs + #D93829 crimson accent dress/counters/rewind arrows), diagonal-hatched props (#C86D44, #6E9942), split-screen comparison or rewind storytelling, and all-caps black/red header.',
    newsroom: 'NEWSROOM PRINT: clean off-white newsprint (#F7F4EB) + ivory broadsheet cards (#FFFDF9), deep crimson press accent (#B91C1C), carbon ink (#171614), serif headline + sans-serif body, full-bleed printed newspaper masthead & date, slow pan & red headline highlight, translated title card + central thesis, numbered/iconic key fact cards linked by clean arrows, closing source+date card, and ZERO decorative clutter.',
    motion3d: '3D MOTION (Z8 Argon + Nitrogen): prompt-adaptive 3D product promos (Three.js 3D meshes + sunburst glare + particles), kinetic retail posters, medical/luxury caustic gold promos, educational 3D explainers, or gl3d.js SaaS spatial UI panels — always matching the prompt colors, glare, and geometry.',
    fable_cutout_story: 'FABLE CUTOUT STORY: 5-layer storybook cutout diorama (sky + celestial halo, ghosted far backdrop, detailed midground set pieces, 3-6 varied cast members with crisp #DCDAD2-#EAE8E0 light hairline outlines + micro-detailed props, foreground framing, centered single-word captions) with dynamic per-beat palettePreset shifts.',
    auto: 'AI DECIDES: pick the visual world that best fits the topic, but keep it ONE consistent world for the whole reel (not a mix).',
  };
  const directionForFormat = (format) => FORMAT_DIRECTIONS[String(format || 'auto')] || FORMAT_DIRECTIONS.auto;

  const buildDynamicSparkComponent = ({ topic, duration, beats, format = 'auto' }) => {
    const safeBeats = Array.isArray(beats) && beats.length > 0
      ? beats.map((b, i) => ({
          id: i + 1,
          label: String(b.label || `BEAT ${i + 1}`),
          headline: String(b.headline || b.label || topic || `SCENE ${i + 1}`),
          script: String(b.script || b.spokenLine || ''),
          visualDesc: String(b.visualDesc || ''),
          motion: String(b.motion || 'Spring Pop'),
          camera: String(b.camera || '1.1x Push'),
          start: Number(b.start) || 0,
          end: Number(b.end) || duration,
        }))
      : buildFallbackBeats(topic, duration);

    const serializedBeats = JSON.stringify(safeBeats);
    const serializedTopic = JSON.stringify(String(topic || 'ZeroLens AI Edits'));

    // Fallback template follows the selected format too — clay must look like
    // clay, not like the default caption card.
    const darkBase = { bg: '#0A0B0E', ink: '#FFFFFF', sub: '#C0C2B8', card: '#14161D', border: '#2A2E3D', accent: '#D5FF40', onAccent: '#0A0B0E', accentSoft: 'rgba(213,255,64,0.45)', glow: 'radial-gradient(circle at 80% 18%, rgba(213, 255, 64, 0.16) 0%, rgba(20, 22, 29, 0.92) 52%, #0A0B0E 100%)', font: "'Poppins', 'Montserrat', sans-serif", radius: 44 };
    const palettes = {
      clay3d: { bg: '#FBE8D3', ink: '#2B2118', sub: '#8A6D5C', card: '#FFFDF7', border: '#14161D', accent: '#E76F51', onAccent: '#FFFDF7', accentSoft: 'rgba(231,111,81,0.4)', glow: 'radial-gradient(circle at 80% 18%, rgba(244, 162, 97, 0.35) 0%, rgba(251,232,211,0) 55%)', font: "'Montserrat', 'Poppins', sans-serif", radius: 48 },
      paperCard: { bg: '#F4EFE6', ink: '#1C1A17', sub: '#6B6257', card: '#FFFEFB', border: '#D8CDBB', accent: '#2D4A43', onAccent: '#FFFFFF', accentSoft: 'rgba(45,74,67,0.35)', glow: 'radial-gradient(circle at 80% 18%, rgba(213,255,64,0.20) 0%, rgba(244,239,230,0) 55%)', font: "'Poppins', 'Montserrat', sans-serif", radius: 28 },
      paperCut: { bg: '#F8FAFC', ink: '#1C1A17', sub: '#5C665F', card: '#FFFFFF', border: '#C9D4CE', accent: '#2D4A43', onAccent: '#FFFFFF', accentSoft: 'rgba(45,74,67,0.35)', glow: 'radial-gradient(circle at 80% 18%, rgba(213,255,64,0.25) 0%, rgba(248,250,252,0) 55%)', font: "'Poppins', 'Montserrat', sans-serif", radius: 28 },
      minimal: { bg: '#F7F7F2', ink: '#111111', sub: '#6E6E66', card: '#FFFFFF', border: '#E3E3DA', accent: '#111111', onAccent: '#FFFFFF', accentSoft: 'rgba(17,17,17,0.25)', glow: 'none', font: "'Poppins', 'Montserrat', sans-serif", radius: 24 },
      blackNeon: { ...darkBase, accent: '#00F0FF', onAccent: '#00181C', accentSoft: 'rgba(0,240,255,0.4)', glow: 'radial-gradient(circle at 80% 18%, rgba(0, 240, 255, 0.18) 0%, rgba(10,11,14,0) 55%)' },
      anime: { ...darkBase, bg: '#181824', card: '#222238', border: '#3A3A55', accent: '#FF3366', onAccent: '#FFFFFF', accentSoft: 'rgba(255,51,102,0.4)', glow: 'radial-gradient(circle at 80% 18%, rgba(255, 51, 102, 0.20) 0%, rgba(24,24,36,0) 55%)' },
      glass: { ...darkBase, bg: '#1E1E2E', card: 'rgba(255,255,255,0.10)', border: 'rgba(255,255,255,0.22)', accent: '#64B5F6', onAccent: '#0B1520', accentSoft: 'rgba(100,181,246,0.4)', glow: 'radial-gradient(circle at 80% 18%, rgba(100, 181, 246, 0.20) 0%, rgba(30,30,46,0) 55%)' },
      stickman: { bg: '#E4DFD3', ink: '#161614', sub: '#4A4642', card: '#EDE9DF', border: '#161614', accent: '#D93829', onAccent: '#FFFFFF', accentSoft: 'rgba(217,56,41,0.35)', glow: 'none', font: "'Montserrat', 'Inter', sans-serif", radius: 12 },
      newsroom: { bg: '#F7F4EB', ink: '#171614', sub: '#5C5852', card: '#FFFDF9', border: 'rgba(23,22,20,0.18)', accent: '#B91C1C', onAccent: '#FFFFFF', accentSoft: 'rgba(185,28,28,0.22)', glow: 'none', font: "'Playfair Display', 'Inter', serif", radius: 6 },
    };
    const palette = palettes[String(format)] || darkBase;
    const isClay = String(format) === 'clay3d';
    const clayVars = isClay
      ? '  const clayT = Math.floor(currentTime * 8) / 8;\n  const squashY = 1 + Math.sin(clayT * 5) * 0.05;\n  const bobY = Math.abs(Math.sin(clayT * 5)) * -16;\n'
      : '';
    // Deterministic motion helpers (HyperFrames rule: everything visible is a
    // function of timeline time) so even this guaranteed fallback ANIMATES —
    // camera punch-in, eased entrances/exits and ambient floating shapes —
    // instead of reading as static text popping.
    const motionVars = [
      '  const clamp01 = (v) => Math.max(0, Math.min(1, v));',
      '  const easeOutBack = (t) => { const c = 1.70158; const u = clamp01(t) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };',
      '  const beatT = Math.max(0, currentTime - (beat.start || 0));',
      '  const enter = easeOutBack(clamp01(beatT / 0.45));',
      '  const exitFade = clamp01((beatSpan - beatT) / 0.3);',
      '  const camZoom = 1 + beatProgress * 0.05;',
      '  const floatAt = (i, sp, amp) => Math.sin(currentTime * sp + i * 1.93) * amp;',
    ].join('\n') + '\n';
    const ambientShapes = [
      '{[0, 1, 2, 3, 4, 5].map((i) => (',
      '  <div key={i} style={{',
      '    position: "absolute",',
      '    left: `${8 + (i * 16) % 78}%`,',
      '    top: `${10 + (i * 23) % 62}%`,',
      '    width: 54 + (i % 3) * 38,',
      '    height: 54 + (i % 3) * 38,',
      `    borderRadius: i % 2 ? "50%" : "${palette.radius / 2}px",`,
      `    border: \`4px solid ${palette.accentSoft}\`,`,
      '    transform: `translateY(${floatAt(i, 0.9 + i * 0.13, 26)}px) rotate(${currentTime * (i % 2 ? 14 : -11) + i * 40}deg)`,',
      '    opacity: 0.55,',
      '    pointerEvents: "none"',
      '  }} />',
      '))}',
      `<div style={{ position: "absolute", right: -140, top: "34%", width: 420, height: 420, borderRadius: "50%", border: \`6px dashed ${palette.accentSoft}\`, transform: \`rotate(\${currentTime * 9}deg)\`, opacity: 0.5, pointerEvents: "none" }} />`,
    ].join('\n        ');
    const clayScene = isClay ? [
      '<div style={{ position: "relative", width: "100%", height: 470, background: "linear-gradient(180deg, #FFE7C7 0%, #FBD9AE 70%, #F4C48B 100%)", borderRadius: 48, border: "6px solid #14161D", overflow: "hidden", boxShadow: "0 30px 60px rgba(90, 50, 20, 0.35)" }}>',
      '  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 120, background: "#E9A05B", borderTop: "6px solid #14161D" }} />',
      '  <div style={{ position: "absolute", bottom: 88, left: "50%", transform: `translateX(-50%) translateY(${bobY}px) scale(${2 - squashY}, ${squashY})`, width: 250, height: 235, background: "radial-gradient(circle at 34% 28%, #FFE066 0%, #FFD23F 55%, #F0B429 100%)", borderRadius: "46% 54% 52% 48% / 55% 55% 45% 45%", border: "8px solid #14161D", boxShadow: "10px 16px 0 rgba(0,0,0,0.18)" }}>',
      '    <div style={{ position: "absolute", top: 62, left: 46, width: 44, height: 54, background: "#FFFFFF", borderRadius: 99, border: "5px solid #14161D" }}><div style={{ position: "absolute", bottom: 8, left: "50%", transform: "translateX(-50%)", width: 18, height: 24, background: "#14161D", borderRadius: 99 }} /></div>',
      '    <div style={{ position: "absolute", top: 62, right: 46, width: 44, height: 54, background: "#FFFFFF", borderRadius: 99, border: "5px solid #14161D" }}><div style={{ position: "absolute", bottom: 8, left: "50%", transform: "translateX(-50%)", width: 18, height: 24, background: "#14161D", borderRadius: 99 }} /></div>',
      '    <div style={{ position: "absolute", bottom: 44, left: "50%", transform: "translateX(-50%)", width: 74, height: 34, borderBottom: "7px solid #14161D", borderRadius: "0 0 60px 60px" }} />',
      '  </div>',
      '  <div style={{ position: "absolute", top: 26, right: 30, background: "#E76F51", color: "#FFFDF7", border: "5px solid #14161D", borderRadius: 999, padding: "10px 22px", fontSize: 22, fontWeight: 800 }}>{beat.visualDesc ? "CLAY SCENE" : "CLAY 3D"}</div>',
      '</div>',
    ].join('\n        ') : '';

    return `import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Zap, ArrowUpRight, Layers, Play } from 'lucide-react';

const BEATS = ${serializedBeats};
const TOPIC = ${serializedTopic};

export default function SparkStoryReel({ currentTime = 0, duration = ${duration} }) {
  const totalDur = duration > 0 ? duration : ${duration};
  const progress = Math.min(1, Math.max(0, currentTime / totalDur));
  const activeIndex = Math.min(
    BEATS.length - 1,
    Math.max(
      0,
      BEATS.findIndex((b) => currentTime >= b.start && currentTime <= b.end) !== -1
        ? BEATS.findIndex((b) => currentTime >= b.start && currentTime <= b.end)
        : Math.floor(progress * BEATS.length)
    )
  );
  const beat = BEATS[activeIndex] || BEATS[0];
  const beatSpan = Math.max(0.5, (beat.end || totalDur) - (beat.start || 0));
  const beatProgress = Math.min(1, Math.max(0, (currentTime - (beat.start || 0)) / beatSpan));
  const words = String(beat.script || '').split(/\\s+/).filter(Boolean);
  const activeWordIdx = Math.min(words.length - 1, Math.floor(beatProgress * words.length));
${motionVars}${clayVars}  return (
    <div style={{
      width: '1080px',
      height: '1920px',
      position: 'relative',
      backgroundColor: '${palette.bg}',
      color: '${palette.ink}',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '84px 64px',
      fontFamily: "${palette.font}"
    }}>
      {/* Ambient Glow */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: '${palette.glow}',
        pointerEvents: 'none'
      }} />

      {/* Ambient animated shapes — continuous deterministic motion */}
        ${ambientShapes}

      {/* Top HUD Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '14px',
          fontSize: '24px',
          fontWeight: 800,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: '${palette.onAccent}',
          backgroundColor: '${palette.accent}',
          padding: '14px 28px',
          borderRadius: '999px',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.25)'
        }}>
          <Sparkles size={26} />
          <span>{beat.label} • {activeIndex + 1}/{BEATS.length}</span>
        </div>
        <div style={{
          fontSize: '24px',
          fontWeight: 700,
          color: '${palette.sub}',
          backgroundColor: '${palette.card}',
          border: '2px solid ${palette.border}',
          padding: '12px 24px',
          borderRadius: '999px'
        }}>
          {currentTime.toFixed(1)}s / {totalDur}s
        </div>
      </div>

      {/* Center Kinetic Story Stage */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '42px',
        zIndex: 10,
        transform: \`scale(\${camZoom.toFixed(3)})\`
      }}>
        ${clayScene}
        <div style={{
          width: '100%',
          backgroundColor: '${palette.card}',
          border: '3px solid ${palette.border}',
          borderRadius: '${palette.radius}px',
          padding: '64px 52px',
          boxShadow: '0 36px 80px rgba(0, 0, 0, 0.65)',
          opacity: Math.max(0, Math.min(enter, exitFade)),
          transform: \`scale(\${((0.96 + Math.sin(beatProgress * Math.PI) * 0.04) * (0.72 + 0.28 * enter)).toFixed(3)}) translateY(\${((1 - enter) * 70).toFixed(1)}px)\`
        }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '12px',
            fontSize: '22px',
            color: '${palette.accent}',
            fontWeight: 800,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            marginBottom: '28px'
          }}>
            <Zap size={24} />
            <span>{beat.camera} • {beat.motion}</span>
          </div>

          <h1 style={{
            fontSize: '68px',
            lineHeight: 1.08,
            fontWeight: 900,
            margin: '0 0 36px 0',
            letterSpacing: '-0.02em',
            color: '${palette.ink}',
            textTransform: 'uppercase'
          }}>
            {beat.headline || TOPIC}
          </h1>

          {/* Karaoke Active Word Highlighting */}
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '14px',
            marginTop: '16px'
          }}>
            {words.map((word, wIdx) => {
              const isCurrent = wIdx === activeWordIdx;
              const isPast = wIdx < activeWordIdx;
              return (
                <span
                  key={wIdx}
                  style={{
                    fontSize: '40px',
                    fontWeight: 800,
                    padding: '6px 16px',
                    borderRadius: '16px',
                    backgroundColor: isCurrent ? '${palette.accent}' : 'transparent',
                    color: isCurrent ? '${palette.onAccent}' : isPast ? '${palette.ink}' : '${palette.sub}',
                    transition: 'all 0.12s ease'
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        </div>

        {/* Visual Direction Pill */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          backgroundColor: '${palette.card}',
          border: '2px solid ${palette.border}',
          borderRadius: '28px',
          padding: '28px 36px',
          color: '${palette.sub}',
          fontSize: '24px',
          fontWeight: 600
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <Layers size={28} color="${palette.accent}" />
            <span>{beat.visualDesc}</span>
          </div>
          <ArrowUpRight size={30} color="${palette.accent}" />
        </div>
      </div>

      {/* Timeline Scrubber Bar */}
      <div style={{ zIndex: 10, width: '100%' }}>
        <div style={{
          display: 'flex',
          gap: '12px',
          marginBottom: '20px'
        }}>
          {BEATS.map((b, idx) => {
            const active = idx === activeIndex;
            const done = idx < activeIndex;
            return (
              <div
                key={idx}
                style={{
                  flex: 1,
                  height: '12px',
                  borderRadius: '999px',
                  backgroundColor: active ? '${palette.accent}' : done ? '${palette.accentSoft}' : '${palette.border}'
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}`;
  };

  // LLM-generated TSX must be parse-checked before it reaches the preview:
  // one bad token ("Unexpected token, expected ','") otherwise kills the whole
  // render with no recovery. Repair the common faults, validate with the
  // TypeScript parser when available, and let the caller fall back if invalid.
  const repairSparkCode = (code) => {
    let cleaned = String(code || '')
      .replace(/^```(?:tsx|jsx|typescript|javascript)?\s*/i, '')
      .replace(/\s*```\s*$/i, '')
      .replace(/[“”„]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(new RegExp('[\\u200B-\\u200D\\uFEFF]', 'g'), '')
      .trim();
    if (cleaned && !/\bimport\s+React\b/.test(cleaned)) {
      cleaned = `import React from 'react';\n${cleaned}`;
    }
    return cleaned;
  };

  // Structural scanner: catches unterminated '...' / "..." strings (a raw
  // newline inside one), unterminated templates/comments, and unbalanced
  // delimiters. Runs even when the TS parser is present, as a second opinion.
  const structuralSyntaxError = (code) => {
    const stack = []; // { ch: '{'|'('|']' ... } delimiters and template markers
    let mode = 'code'; // code | single | double | template | lineComment | blockComment
    let line = 1;
    let prev = ''; // last significant char seen in code mode (for quote context)
    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      const next = code[i + 1];
      if (ch === '\n') {
        line++;
        if (mode === 'single' || mode === 'double') return `Unterminated string constant at line ${line - 1}`;
        if (mode === 'lineComment') mode = 'code';
        continue;
      }
      if (mode === 'lineComment') continue;
      if (mode === 'blockComment') { if (ch === '*' && next === '/') { mode = 'code'; i++; } continue; }
      if (mode === 'single' || mode === 'double') {
        if (ch === '\\') { i++; continue; }
        if ((mode === 'single' && ch === "'") || (mode === 'double' && ch === '"')) { mode = 'code'; prev = ch; }
        continue;
      }
      if (mode === 'template') {
        if (ch === '\\') { i++; continue; }
        if (ch === '`') { mode = 'code'; prev = ch; continue; }
        if (ch === '$' && next === '{') { stack.push('`{'); mode = 'code'; i++; }
        continue;
      }
      // mode === 'code'
      if (ch === '/' && next === '/') { mode = 'lineComment'; i++; continue; }
      if (ch === '/' && next === '*') { mode = 'blockComment'; i++; continue; }
      // A quote only opens a string in expression context. After a letter,
      // digit or closing delimiter it is JSX text / an apostrophe (Don't).
      const quoteContext = prev === '' || '=({[,;:!&|?+-*/%<>~^'.includes(prev);
      if (ch === "'" && quoteContext) { mode = 'single'; prev = ch; continue; }
      if (ch === '"' && quoteContext) { mode = 'double'; prev = ch; continue; }
      if (ch === '`' && quoteContext) { mode = 'template'; prev = ch; continue; }
      if (ch === '{' || ch === '(' || ch === '[') { stack.push(ch); prev = ch; continue; }
      if (ch === '}' || ch === ')' || ch === ']') {
        const top = stack[stack.length - 1];
        if (ch === '}' && top === '`{') { stack.pop(); mode = 'template'; prev = ch; continue; }
        const open = ch === '}' ? '{' : ch === ')' ? '(' : '[';
        if (top !== open) return `Unbalanced '${ch}' at line ${line}`;
        stack.pop();
        prev = ch;
        continue;
      }
      if (!/\s/.test(ch)) prev = ch;
    }
    if (mode === 'single' || mode === 'double') return 'Unterminated string constant at end of file';
    if (mode === 'template') return 'Unterminated template string at end of file';
    if (mode === 'blockComment') return 'Unterminated comment at end of file';
    if (stack.length) return 'Unbalanced braces/parens — code looks truncated';
    return null;
  };

  let tsModulePromise = null;
  const sparkCodeSyntaxError = async (code) => {
    // The TypeScript parser runs FIRST — it is a real parser and understands
    // regex literals, JSX text apostrophes and template nesting. The cheap
    // structural scanner is only a fallback for when TS cannot load at all:
    // it cannot see regex literals (e.g. /["']/g or /\{/), so running it first
    // was false-rejecting valid Spark code and forcing the text-only fallback.
    try {
      tsModulePromise = tsModulePromise || import('typescript');
      const mod = await tsModulePromise;
      const ts = mod.default || mod;
      const result = ts.transpileModule(code, {
        fileName: 'animation.tsx',
        reportDiagnostics: true,
        compilerOptions: {
          jsx: ts.JsxEmit.React,
          target: ts.ScriptTarget.ES2020,
          module: ts.ModuleKind.CommonJS,
        },
      });
      const errors = (result.diagnostics || []).filter((d) => d.category === ts.DiagnosticCategory.Error);
      if (!errors.length) return null;
      const d = errors[0];
      const msg = typeof d.messageText === 'object' ? d.messageText.messageText : String(d.messageText);
      if (typeof d.start === 'number' && d.file) {
        const pos = d.file.getLineAndCharacterOfPosition(d.start);
        return `${msg} at line ${pos.line + 1}:${pos.character + 1}`;
      }
      return msg;
    } catch {
      // TS parser unavailable — fall back to the structural scanner so broken
      // code is still caught, and never block generation harder than that.
      return structuralSyntaxError(code);
    }
  };

  router.post('/code', async (req, res) => {
    if (isAsyncJobRequest(req)) {
      return runAsyncEditsJob(req, res, 'code', (jobReq, jobRes) =>
        handleGenerateSparkCode(jobReq, jobRes, deps)
      );
    }
    return handleGenerateSparkCode(req, res, deps);
  });

  // Provider Selection: list configured models, verified pricing, and budget tiers
  router.get('/edits/providers', (req, res) => {
    return handleGetCodeProviders(req, res, deps);
  });

  // Fair Side-by-Side Comparison: generate code with multiple providers from the same storyboard
  router.post('/code/compare', async (req, res) => {
    return handleCompareSparkCode(req, res, deps);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 5b. Procedural Story & Audio Story (/api/procedural-story, /api/audio-story)
  // ──────────────────────────────────────────────────────────────────────────
  router.post('/procedural-story', upload.any(), async (req, res) => {
    if (isAsyncJobRequest(req)) {
      return runAsyncEditsJob(req, res, 'procedural-story', (jobReq, jobRes) =>
        handleProceduralStory(jobReq, jobRes, deps)
      );
    }
    return handleProceduralStory(req, res, deps);
  });

  router.get('/procedural-story/media/:runId', (req, res) => {
    return handleProceduralStoryMedia(req, res);
  });

  router.post('/audio-story', upload.any(), async (req, res) => {
    const check = await validateUploadedMediaBeforeJob(req);
    if (!check.ok) return res.status(check.status || 400).json({ success: false, error: check.error });
    if (isAsyncJobRequest(req)) {
      return runAsyncEditsJob(req, res, 'audio-story', (jobReq, jobRes) =>
        handleAudioStory(jobReq, jobRes, deps)
      );
    }
    return handleAudioStory(req, res, deps);
  });

  // Pipeline registry: template → its exact files, file-by-file.
  // GET /api/edits/pipelines           → every pipeline
  // GET /api/edits/pipelines?format=clay3d → just that pipeline's files
  router.get('/edits/pipelines', (req, res) => {
    const format = String(req.query.format || '');
    if (format) {
      const pipeline = getEditsPipeline(format);
      if (!pipeline) return res.status(404).json({ success: false, error: `Unknown edits pipeline: ${format}` });
      return res.json({ success: true, format, pipeline });
    }
    return res.json({ success: true, pipelines: EDITS_PIPELINES });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Admin Brain Switcher: Gemini 4 Argon, Meta Muse, OpenAI Codex, Claude
  // ──────────────────────────────────────────────────────────────────────────
  router.get('/admin/brain', (req, res) => {
    return res.json({
      success: true,
      activeBrain: getActiveBrain(),
      availableBrains: AVAILABLE_BRAINS,
    });
  });

  router.post('/admin/brain', (req, res) => {
    try {
      const { brain = 'argon' } = req.body || {};
      const updated = setActiveBrain(brain);
      return res.json({
        success: true,
        message: `Primary AI Brain switched to: ${updated.label}`,
        activeBrain: updated,
      });
    } catch (err) {
      return res.status(400).json({
        success: false,
        error: err?.message || 'Failed to switch primary brain',
      });
    }
  });

  // Image Storyteller 2 — Universal Visual Storyteller workflow (exactly 5
  // Nano Banana 2 Lite frames, story-driven timing, per-scene camera moves).
  router.post('/audio-story-2', upload.any(), async (req, res) => {
    const check = await validateUploadedMediaBeforeJob(req);
    if (!check.ok) return res.status(check.status || 400).json({ success: false, error: check.error });
    req.imageStoryteller2 = true;
    if (isAsyncJobRequest(req)) {
      return runAsyncEditsJob(req, res, 'audio-story-2', (jobReq, jobRes) =>
        handleAudioStory(jobReq, jobRes, deps)
      );
    }
    return handleAudioStory(req, res, deps);
  });

  // Image Story (story-beat-reel-template):
  // Gemini 4 Neon -> TTS + Word Sync -> Nano Banana Lite (1:1 frames) -> FFmpeg render_story_reel.py
  router.post('/story-beat-reel', upload.any(), async (req, res) => {
    const check = await validateUploadedMediaBeforeJob(req);
    if (!check.ok) return res.status(check.status || 400).json({ success: false, error: check.error });
    if (isAsyncJobRequest(req)) {
      return runAsyncEditsJob(req, res, 'story-beat-reel', (jobReq, jobRes) =>
        handleStoryBeatReel(jobReq, jobRes, deps)
      );
    }
    return handleStoryBeatReel(req, res, deps);
  });

  router.get('/story-beat-reel/media/:runId/:filename', async (req, res) => {
    const safeRunId = String(req.params.runId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const safeFile = path.basename(String(req.params.filename || ''));
    if (!safeRunId || !safeFile) {
      return res.status(400).json({ success: false, error: 'Invalid media path' });
    }
    const contentType = safeFile.endsWith('.mp4') ? 'video/mp4' : safeFile.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    const filePath = path.join(process.cwd(), 'workspace', 'reels', safeRunId, safeFile);
    if (fs.existsSync(filePath)) {
      return streamFileWithRange(filePath, req, res, contentType);
    }
    if (deps?.storage?.isR2Configured?.() && typeof deps?.storage?.getPublicUrl === 'function') {
      try {
        const r2Url = deps.storage.getPublicUrl(`story-beat-reels/${safeRunId}/${safeFile}`);
        const r2Res = await fetch(r2Url, { signal: AbortSignal.timeout(25000) });
        if (r2Res.ok) {
          const buf = Buffer.from(await r2Res.arrayBuffer());
          fs.mkdirSync(path.dirname(filePath), { recursive: true });
          fs.writeFileSync(filePath, buf);
          return streamFileWithRange(filePath, req, res, contentType);
        }
      } catch (_) {}
    }
    return res.status(404).json({ success: false, error: 'Media file not found' });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 6. Voiceover, Sound Effects, Audio & Procedural
  // ──────────────────────────────────────────────────────────────────────────
  router.post('/voiceover', async (req, res) => {
    return handleVoiceover(req, res);
  });

  // ── Z Animator Brain & Dynamic Skill Discovery (/api/z-animator/*) ──
  router.get('/z-animator/status', (req, res) => {
    try {
      const skills = scanAllZAnimatorSkills({ force: Boolean(req.query.refresh) });
      const memory = loadZAnimatorMemory();
      return res.json({
        success: true,
        agentName: 'Z Animator',
        skillCount: skills.length,
        totalSkills: skills.length,
        skills: skills.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
        })),
        memory: {
          updatedAt: memory.updatedAt,
          generationCount: memory.generationCount || 0,
          generationsCount: memory.generationCount || 0,
          coreDirectivesCount: (memory.coreDirectives || []).length,
          learnedRulesCount: (memory.learnedRules || []).length,
          learnedRules: (memory.learnedRules || []).slice(0, 20),
          assetMemoryCount: (memory.assetMemory || []).length,
        },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/z-animator/train', (req, res) => {
    try {
      const { rule = '', category = 'user-trained', template = '', assetNote = '' } = req.body || {};
      const updated = trainZAnimatorMemory({ rule, category, template, assetNote });
      const skills = scanAllZAnimatorSkills({ force: true });
      return res.json({
        success: true,
        totalSkills: skills.length,
        learnedRulesCount: (updated.learnedRules || []).length,
        learnedRules: (updated.learnedRules || []).slice(0, 20),
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  return router;
}
