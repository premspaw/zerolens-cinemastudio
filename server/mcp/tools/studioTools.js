import path from 'node:path';
import { z } from 'zod';
import { CURATED_TEMPLATE_ORDER } from '../../../src/config/animationTemplates.js';
import { executeFfmpegEditVideo, FFMPEG_EDIT_COST, splitFootage } from './ffmpegTools.js';
import { MOTION_RENDER_COST, startMotionJob } from './productionTools.js';

const mediaUrl = z.string().trim().url().regex(/^https:\/\//i).describe('Shareable HTTPS media link from the user or their ZeroLens library.');
const text = limit => z.string().trim().min(1).max(limit).regex(/^[^<>\u0000]+$/, 'Use plain text without markup.');
const common = {
  title: text(140).optional(),
  project_id: z.string().trim().min(1).max(150).optional(),
  user_confirmed: z.boolean().optional().describe('Only true after the user approves the plan and total cost. Otherwise returns a free quote.'),
};
const editInput = z.strictObject({
  ...common, video_url: mediaUrl,
  operation: z.enum(['edit', 'trim', 'vertical', 'zoom', 'speed', 'mute', 'mix']),
  start_sec: z.number().nonnegative().optional(),
  end_sec: z.number().positive().optional(),
  playback_rate: z.number().min(0.25).max(4).optional(),
  aspect_ratio: z.enum(['9:16', '16:9', '1:1', 'keep']).optional(),
  camera_motion: z.enum(['zoom_in', 'zoom_out', 'beast_punch', 'pan_left', 'pan_right', 'none']).optional(),
  mute_audio: z.boolean().optional(),
  audio_url: mediaUrl.optional(),
  audio_volume: z.number().min(0.05).max(2).optional().describe('Background volume. Default 0.35.'),
});
const splitInput = z.strictObject({
  ...common, video_url: mediaUrl,
  split_sec: z.number().min(0.25).optional().describe('Seconds from the start. Omit for two equal halves.'),
});

// Image Story uses a separate image-generation pipeline in the editor.
const renderTemplates = CURATED_TEMPLATE_ORDER.filter(id => id !== 'storyBeatReel');
const animationInput = z.strictObject({
  ...common,
  template_id: z.enum(renderTemplates),
  aspect_ratio: z.enum(['9:16', '16:9']).optional(),
  duration_sec: z.number().min(5).max(75),
  audio_url: mediaUrl.optional().describe('Optional original voiceover or music. Match the animation duration to it.'),
  scenes: z.array(z.strictObject({
    headline: text(90),
    script: text(350).optional().describe('Short supporting line or spoken phrase for this scene.'),
    end_sec: z.number().positive().optional().describe('Optional end time for timed narration. Supply on every scene or none.'),
  })).min(2).max(20),
});

function editOptions({ operation, ...options }) {
  if (operation === 'trim' && !options.start_sec && !options.end_sec) throw new Error('Choose the start or end time for the trim.');
  if (options.end_sec !== undefined && options.end_sec - (options.start_sec || 0) < 0.25) throw new Error('Keep at least a quarter second after trimming.');
  if (operation === 'mix' && !options.audio_url) throw new Error('Add an audio link to mix music with your video.');
  if (operation === 'mute') options.mute_audio = true;
  if (options.mute_audio && options.audio_url) throw new Error('Choose either mute or background music.');
  if (options.audio_url) options.audio_mix_mode = 'mix';
  if (operation === 'vertical') options.aspect_ratio = '9:16';
  if (operation === 'zoom') options.camera_motion ??= 'zoom_in';
  if (operation === 'speed') options.playback_rate ??= 1.5;
  if (operation === 'edit' && !options.start_sec && !options.end_sec && !options.aspect_ratio &&
      !options.playback_rate && !options.camera_motion && !options.audio_url && !options.mute_audio) {
    throw new Error('Specify which trim, framing, camera, speed or audio change to make.');
  }
  return options;
}

function animationBeats({ scenes, duration_sec }) {
  const timed = scenes.some(s => s.end_sec !== undefined);
  let start = 0;
  return scenes.map(({ headline, script, end_sec }, index) => {
    const end = timed ? end_sec : duration_sec * (index + 1) / scenes.length;
    if (!Number.isFinite(end) || end - start < 0.6 || end > duration_sec ||
        (index === scenes.length - 1 && Math.abs(end - duration_sec) > 0.001)) {
      throw new Error('Give each scene at least 0.6 seconds and end the last scene at the requested duration.');
    }
    const beat = { id: index + 1, headline, script: script || headline, start, end };
    start = end;
    return beat;
  });
}

async function createAnimation(input, beats, user, deps) {
  const { template_id, duration_sec: duration, aspect_ratio = '9:16' } = input;
  const title = input.title || beats[0].headline;
  const { buildPipelineATemplateCode } = await import('../../routes/edits/spark/templateFallback.js');
  const { editsRenderQueue } = await import('../../lib/editsQueue.js');
  const render = deps.renderTemplateVideo || (await import('../../routes/clayPipelineRenderer.js')).renderClayReelToMp4;
  const { code, storyboard } = buildPipelineATemplateCode({
    format: template_id, duration, beats, sourceText: title, storyboard: { title, aspectRatio: aspect_ratio },
  });
  const vertical = aspect_ratio === '9:16';
  const job = await startMotionJob({ ...input, title }, user, deps, 'template-animation', async ({ outputPath, fps }) => {
    const result = await editsRenderQueue.run('render-video', () => render({
      sparkCode: code, storyboard, fps, duration, outDir: path.dirname(outputPath),
      width: vertical ? 720 : 1280, height: vertical ? 1280 : 720, mobileFriendly: true,
    }));
    return { rendered: Boolean(result?.outMp4Path), outputPath: result?.outMp4Path };
  });
  return { ...job, template_id, duration_sec: duration };
}

const actions = {
  edit_video: {
    title: 'Edit Video', schema: editInput, cost: FFMPEG_EDIT_COST,
    description: 'Trim, reframe, zoom, change speed, mute, or mix music with the original sound. Combine changes with operation edit for one MP4. Poll check_generation.',
    prepare: editOptions, run: (_, options, user, deps) => executeFfmpegEditVideo(options, user, deps),
  },
  split_footage: {
    title: 'Split Footage', schema: splitInput, cost: FFMPEG_EDIT_COST * 2,
    description: 'Split a video into two separate MP4 files with original audio at a timestamp or halfway. Poll check_generation for each returned clip. Do not submit two more edits.',
    run: (input, _, user, deps) => splitFootage(input, user, deps),
  },
  create_animation: {
    title: 'Create Template Animation', schema: animationInput, cost: MOTION_RENDER_COST,
    description: 'Animate an ordered list of plain-text scenes with a ZeroLens template and optional voiceover. Returns a video job. For Image Story or an editable brief use prepare_animation.',
    prepare: animationBeats, run: createAnimation,
  },
};

export function getStudioToolDefinitions() {
  return Object.entries(actions).map(([name, { title, schema, cost, description }]) => ({
    name, title, description: description + ' Total ' + cost + ' Shorts credits. Omit user_confirmed for a free quote. Wait for explicit approval.',
    inputSchema: z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input' }),
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    ...(name !== 'split_footage' ? { _meta: { ui: { resourceUri: 'ui://zerolens/video-result.html' } } } : {}),
  }));
}

export async function executeStudioTool(name, args, user, deps) {
  const action = actions[name];
  const parsed = action.schema.safeParse(args);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error([issue.path.join('.'), issue.message].filter(Boolean).join(' — '));
  }
  const input = parsed.data;
  const prepared = action.prepare?.(input);
  if (input.user_confirmed !== true) {
    return { status: 'awaiting_approval', action: action.title, credits_required: action.cost, credits_used: 0 };
  }
  if (!deps.consumeCredits || !deps.updateJobStatus || !deps.uploadVideoToSupabase) {
    throw new Error('Video processing is unavailable. No credits spent.');
  }
  return action.run(input, prepared, user, deps);
}
