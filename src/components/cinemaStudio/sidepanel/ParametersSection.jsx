import React from 'react';
import { Sparkles, Volume2, VolumeX, Music, Clock, Monitor, Compass, Image as ImageIcon } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { DropUpSelect } from '../../marketing/components/DropUpSelect';
import { Pill3DIcon } from '../components/Pill3DIcon';
import { DurationPickerPill } from '../components/DurationPickerPill';
import { VIVIX_AUTO_MODEL_ID, VIVIX_VIDEO_QUALITIES } from '../../../config/vivixVideo';
import {
  FILM_DURATIONS,
  HAPPYWAN_DURATIONS,
  HAPPYWAN_RESOLUTIONS,
  KLING_45_DURATIONS,
  KLING_45_RESOLUTIONS,
  MUSE_DURATIONS,
  isHappyWanVideoModel,
  isMuseVideoModel,
} from '../../../config/cinemaVideoEngines';

/* Ratio outlines are drawn inside an 18px Pill3DIcon tile, so they are
   slightly smaller than the old standalone glyph versions. */
const RATIO_TILE_BOX_MAP = {
  'adaptive': 'w-[9px] h-[9px] border-dashed',
  '16:9': 'w-[11px] h-[6px]',
  '9:16': 'w-[6px] h-[11px]',
  '1:1': 'w-[9px] h-[9px]',
  '4:3': 'w-[10px] h-[7.5px]',
  '3:4': 'w-[7.5px] h-[10px]',
  '21:9': 'w-[13px] h-[5.5px]',
};

const shortAspect = (opt) => ({
  ...opt,
  shortLabel: opt.value === 'adaptive' ? 'Auto' : String(opt.value),
});

const shortDuration = (opt) => ({
  ...opt,
  shortLabel: `${opt.value}s`,
});

const shortResolution = (opt) => ({
  ...opt,
  shortLabel: String(opt.value).toUpperCase() === '4K' ? '4K' : String(opt.value),
});

const shortEngineLabel = (opt) => {
  const val = String(opt.value || '');
  const map = {
    'vivix-w1.2-auto': 'MAYA',
    'vivix-w1.2': 'MAYA',
    'vortex-3.0': 'Flash Pro',
    'omni': 'Omni Flash',
    'gemini-omni-1.2-flash': 'Omni Flash',
    'seedance-2.5': 'Seedance 2.5',
    'seedance-fast': 'Seedance Fast',
    'seedace': 'Seedance Pro',
    'seedance-mini': 'Seedance Mini',
  };
  return {
    ...opt,
    shortLabel: map[val] || opt.label,
  };
};

const shortProvider = (opt) => {
  const map = {
    auto: 'Auto',
    higgsfield: 'Pro',
    kie: 'Fast',
  };
  return {
    ...opt,
    shortLabel: map[opt.value] || opt.label,
  };
};

export function ParametersSection({
  panelTab,
  cinemaEngine = 'magi-2',
  setCinemaEngine,
  vivixSelected = false,
  transitionSubTab,
  aspectRatio,
  setAspectRatio,
  aspectOptions = [],
  duration,
  setDuration,
  resolution,
  setResolution,
  resolutionOptions = [],
  generateAudio,
  setGenerateAudio,
  generateMusic = false,
  setGenerateMusic,
  activeEngine,
  setActiveEngine,
  transitionModelOptions = [],
  transitionMiniDurationOptions = [],
  transition25DurationOptions = [],
  isAdmin,
  seedanceProvider,
  setSeedanceProvider,
  seedanceProviderOptions = [],
  seedance25ModelOptions = [],
  seedance25DurationOptions = [],
  seedanceSubModel,
  setSeedanceSubModel,
  seedanceModelOptions = [],
  seedanceDurationOptions = [],
  motionRefVideoDuration,
  motionMode,
  setMotionMode,
  motionEngine = 'easy',
  characterOrientation = 'video',
  setCharacterOrientation,
  backgroundSource = 'input_video',
  setBackgroundSource,
  multiRefEngine,
  setMultiRefEngine,
  multiRefEngineOptions = [],
  remixEngine = 'omni',
  setRemixEngine,
  vortexDurationOptions = [],
  durationOptions = []
}) {
  const ratioIcon = (ratioVal) => (
    <Pill3DIcon tone="lime">
      <span
        className={cn(
          "inline-block rounded-[1.5px] border-[1.5px] border-black/75",
          RATIO_TILE_BOX_MAP[ratioVal] || 'w-[9px] h-[9px]'
        )}
      />
    </Pill3DIcon>
  );

  const sfxPill = (
    <button
      type="button"
      onClick={() => setGenerateAudio(!generateAudio)}
      aria-label="Toggle Sound Effects"
      aria-pressed={Boolean(generateAudio)}
      title={
        generateAudio
          ? (generateMusic
              ? "Sound Effects ON"
              : "Sound Effects ON — concentrating exclusively on SFX (no music)")
          : (generateMusic ? "Sound Effects OFF (Music only)" : "Audio Muted")
      }
      className={cn(
        "min-h-[34px] sm:min-h-[30px] h-[34px] sm:h-[30px] px-2 rounded-full border text-[10.5px] font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap touch-manipulation transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
        generateAudio
          ? "bg-[#c8f135]/15 border-[#c8f135]/45 text-[#d9ff52]"
          : "bg-neutral-900/95 border-white/[0.14] text-neutral-300 hover:text-white hover:border-white/30"
      )}
    >
      {generateAudio
        ? <Pill3DIcon tone="emerald" icon={Volume2} />
        : <Pill3DIcon tone="slate" icon={VolumeX} />}
      <span>SFX</span>
      <span
        className={cn(
          "size-1.5 rounded-full shrink-0",
          generateAudio ? "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]" : "bg-neutral-600"
        )}
      />
    </button>
  );

  const musicPill = setGenerateMusic ? (
    <button
      type="button"
      onClick={() => setGenerateMusic(!generateMusic)}
      aria-label="Toggle Background Music"
      aria-pressed={Boolean(generateMusic)}
      title={
        generateMusic
          ? "Music ON — allow background music in generated video"
          : "Music OFF — tap to enable background music"
      }
      className={cn(
        "min-h-[34px] sm:min-h-[30px] h-[34px] sm:h-[30px] px-2 rounded-full border text-[10.5px] font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap touch-manipulation transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400",
        generateMusic
          ? "bg-violet-500/20 border-violet-400/55 text-violet-100"
          : "bg-neutral-900/95 border-white/[0.14] text-neutral-300 hover:text-white hover:border-white/30"
      )}
    >
      <Pill3DIcon tone={generateMusic ? "violet" : "slate"} icon={Music} />
      <span>Music</span>
      <span
        className={cn(
          "size-1.5 rounded-full shrink-0",
          generateMusic ? "bg-violet-400 shadow-[0_0_6px_rgba(167,139,250,0.9)]" : "bg-neutral-600"
        )}
      />
    </button>
  ) : null;

  const compactAspectOptions = aspectOptions.map(shortAspect);
  const compactResolutionOptions = resolutionOptions.map(shortResolution);
  // HappyWan Prime: up to 45s at 480p / 720p / 1080p with text, frame & reference inputs.
  const happywanSelected = isHappyWanVideoModel(cinemaEngine);
  // Meta Muse Video 2: 4–30s at 720p with up to 20 images, 5 videos & 5 audios.
  const museSelected = isMuseVideoModel(cinemaEngine);

  return (
    <div className="flex items-center flex-nowrap gap-1 overflow-x-auto no-scrollbar">
      {panelTab === 'transition' ? (() => {
        const isFilmic = activeEngine === VIVIX_AUTO_MODEL_ID || activeEngine === 'vivix-w1.2';
        const isOmni = activeEngine === 'gemini-omni-1.2-flash';
        const isMini = activeEngine === 'seedance-mini';
        const selectedTransitionEngine = isFilmic
          ? VIVIX_AUTO_MODEL_ID
          : isOmni
            ? 'gemini-omni-1.2-flash'
            : isMini
              ? 'seedance-mini'
              : 'seedance-2.5';
        const transitionDurationOpts = isFilmic
          ? FILM_DURATIONS.map((seconds) => ({ value: seconds, label: `${seconds} Seconds`, shortLabel: `${seconds}s`, desc: 'MAYA keyframe transition' }))
          : isOmni
            ? durationOptions.map(shortDuration)
            : (isMini ? transitionMiniDurationOptions : transition25DurationOptions).map(shortDuration);
        const transitionResOpts = isFilmic
          ? VIVIX_VIDEO_QUALITIES.map(({ resolution: resVal, label }) => ({ value: resVal, label: resVal === '1440p' ? '2K' : resVal, shortLabel: resVal === '1440p' ? '2K' : resVal, desc: label }))
          : isOmni
            ? [{ value: '720p', label: '720p', shortLabel: '720p', desc: 'HD' }]
            : isMini
              ? compactResolutionOptions.filter((r) => r.value !== '1080p' && r.value !== '4k')
              : compactResolutionOptions.filter((r) => r.value !== '4k');
        const resolvedDur = isFilmic
          ? (FILM_DURATIONS.includes(Number(duration)) ? Number(duration) : 5)
          : (isMini || isOmni) && Number(duration) > 15
            ? 15
            : duration;
        const resolvedRes = isFilmic
          ? (VIVIX_VIDEO_QUALITIES.some((q) => q.resolution === resolution) ? resolution : '720p')
          : isOmni
            ? '720p'
            : (isMini && (resolution === '1080p' || resolution === '4k'))
              ? '720p'
              : (resolution === '4k' ? '1080p' : (resolution || '720p'));
        return (
        <>
          <DropUpSelect
            compact
            value={selectedTransitionEngine}
            onChange={(val) => {
              setActiveEngine(val);
              if (val === VIVIX_AUTO_MODEL_ID) {
                if (!FILM_DURATIONS.includes(Number(duration))) setDuration(5);
                if (!VIVIX_VIDEO_QUALITIES.some((q) => q.resolution === resolution)) setResolution('720p');
              } else if (val === 'gemini-omni-1.2-flash') {
                if (Number(duration) > 15) setDuration(15);
                setResolution('720p');
              } else if (val === 'seedance-mini') {
                if (Number(duration) > 15) setDuration(15);
                if (resolution === '1080p' || resolution === '4k' || resolution === '1440p') setResolution('720p');
              } else if (resolution === '4k' || resolution === '1440p') {
                setResolution('1080p');
              }
            }}
            options={transitionModelOptions.map(shortEngineLabel)}
            accentColor="lime"
            menuTitle="Transition Engine"
            triggerIcon={<Pill3DIcon tone="amber" icon={Sparkles} />}
            minMenuWidth={255}
          />
          <DropUpSelect
            compact
            value={aspectRatio}
            onChange={setAspectRatio}
            options={compactAspectOptions}
            accentColor="lime"
            menuTitle="Aspect Ratio"
            triggerIcon={ratioIcon(aspectRatio)}
            minMenuWidth={210}
          />
          <DurationPickerPill
            value={resolvedDur}
            onChange={(val) => setDuration(Number(val))}
            options={transitionDurationOpts}
            stepByOne={!isFilmic}
            menuTitle="Clip Duration"
          />
          <DropUpSelect
            compact
            value={resolvedRes}
            onChange={setResolution}
            options={transitionResOpts}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Pill3DIcon tone="fuchsia" icon={Monitor} />}
            minMenuWidth={200}
          />
          {!isFilmic && sfxPill}
          {musicPill}
        </>
        );
      })() : panelTab === 'magi-2' ? (
        <>
          <DropUpSelect
            compact
            value={museSelected
              ? '720p'
              : vivixSelected
                ? resolution
                : happywanSelected
                  ? (HAPPYWAN_RESOLUTIONS.includes(resolution) ? resolution : '720p')
                  : resolution === '720p' ? '720p' : '1080p'}
            onChange={(val) => {
              setResolution(val);
              if (!museSelected && !vivixSelected && !happywanSelected && val === '720p' && Number(duration) > 15) setDuration(15);
            }}
            options={museSelected
              ? [{ value: '720p', label: '720p HD (Muse 2)', shortLabel: '720p', desc: 'Native Meta Muse Video 2 output' }]
              : vivixSelected
                ? VIVIX_VIDEO_QUALITIES.map(({ resolution: value, label, filmCreditsPer15Seconds }) => (
                  { value, label: `${value} ${label}`, shortLabel: value, desc: `${filmCreditsPer15Seconds} Coins for 15 seconds` }
                ))
                : happywanSelected
                  ? HAPPYWAN_RESOLUTIONS.map((value) => ({
                    value,
                    label: value === '480p' ? '480p Draft' : value === '1080p' ? '1080p Full HD' : '720p HD',
                    shortLabel: value,
                    desc: value === '480p'
                      ? 'Fastest & cheapest HappyWan pass'
                      : value === '1080p'
                        ? 'Sharpest HappyWan pass (up to 45s)'
                        : 'Balanced HappyWan pass',
                  }))
                  : [
                    { value: '1080p', label: '1080p Full HD (4–30s)', shortLabel: '1080p' },
                    { value: '720p', label: '720p Fast HD (4–15s)', shortLabel: '720p' },
                  ]}
            accentColor="lime"
            menuTitle="Resolution"
            triggerIcon={<Pill3DIcon tone="fuchsia" icon={Monitor} />}
            minMenuWidth={200}
          />
          <DropUpSelect
            compact
            value={vivixSelected || happywanSelected ? aspectRatio : ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'].includes(aspectRatio) ? aspectRatio : '16:9'}
            onChange={setAspectRatio}
            options={[
              { value: '16:9', label: '16:9 Wide', shortLabel: '16:9' },
              { value: '9:16', label: '9:16 Vertical', shortLabel: '9:16' },
              { value: '1:1', label: '1:1 Square', shortLabel: '1:1' },
              { value: '21:9', label: '21:9 Cinema', shortLabel: '21:9' },
              { value: '4:3', label: '4:3 Classic', shortLabel: '4:3' },
              { value: '3:4', label: '3:4 Portrait', shortLabel: '3:4' },
            ].filter((option) => !(vivixSelected || happywanSelected) || option.value !== '21:9')}
            accentColor="lime"
            menuTitle="Aspect Ratio"
            triggerIcon={ratioIcon(aspectRatio || '16:9')}
            minMenuWidth={200}
          />
          <DurationPickerPill
            value={museSelected
              ? Math.max(4, Math.min(30, Math.round(Number(duration) || 10)))
              : vivixSelected
                ? duration
                : happywanSelected
                  ? Math.max(1, Math.min(45, Math.round(Number(duration) || 5)))
                  : Math.max(4, Math.min(resolution === '720p' ? 15 : 30, Math.round(Number(duration) || 5)))}
            min={museSelected ? 4 : vivixSelected ? 5 : happywanSelected ? 1 : 4}
            max={museSelected ? 30 : vivixSelected ? 15 : happywanSelected ? 45 : (resolution === '720p' ? 15 : 30)}
            stepByOne={!vivixSelected}
            onChange={(val) => setDuration(Number(val))}
            options={(museSelected
              ? MUSE_DURATIONS
              : vivixSelected
                ? FILM_DURATIONS
                : happywanSelected
                  ? HAPPYWAN_DURATIONS
                  : resolution === '720p' ? [4, 5, 8, 10, 15] : [4, 5, 8, 10, 15, 20, 25, 30]).map((s) => ({
              value: s,
              label: `${s} seconds`,
              shortLabel: `${s}s`,
            }))}
            menuTitle={museSelected
              ? 'Clip Duration (4–30s)'
              : vivixSelected
                ? 'Clip Duration'
                : happywanSelected
                  ? 'Clip Duration (1–45s)'
                  : resolution === '720p' ? 'Clip Duration (4–15s)' : 'Clip Duration (4–30s)'}
          />
          {!vivixSelected && sfxPill}
          {musicPill}
        </>
      ) : panelTab === 'anime' ? (() => {
        const animeRes = KLING_45_RESOLUTIONS.includes(String(resolution || '').toLowerCase())
          ? String(resolution).toLowerCase()
          : '480p';
        const animeDur = KLING_45_DURATIONS.includes(Number(duration))
          ? Number(duration)
          : Math.max(3, Math.min(45, Math.round(Number(duration) || 5)));
        const animeAspect = ['16:9', '9:16', '1:1', '21:9', '4:3', '3:4', 'adaptive'].includes(aspectRatio)
          ? aspectRatio
          : '16:9';
        return (
        <>
          <DropUpSelect
            compact
            value={animeRes}
            onChange={setResolution}
            options={[
              { value: '480p', label: '480p Draft (Default)', shortLabel: '480p', desc: '2.6 Coins/s · Fastest & lowest cost' },
              { value: '1080p', label: '1080p Full HD', shortLabel: '1080p', desc: '10.4 Coins/s · Sharp precision master' },
            ]}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Pill3DIcon tone="fuchsia" icon={Monitor} />}
            minMenuWidth={220}
          />
          <DropUpSelect
            compact
            value={animeAspect}
            onChange={setAspectRatio}
            options={[
              { value: '16:9', label: '16:9 Wide', shortLabel: '16:9' },
              { value: '9:16', label: '9:16 Vertical', shortLabel: '9:16' },
              { value: '1:1', label: '1:1 Square', shortLabel: '1:1' },
              { value: '21:9', label: '21:9 Cinema', shortLabel: '21:9' },
              { value: '4:3', label: '4:3 Classic', shortLabel: '4:3' },
              { value: '3:4', label: '3:4 Portrait', shortLabel: '3:4' },
              { value: 'adaptive', label: 'Auto (Prompt)', shortLabel: 'Auto' },
            ]}
            accentColor="lime"
            menuTitle="Aspect Ratio"
            triggerIcon={ratioIcon(animeAspect)}
            minMenuWidth={200}
          />
          <DurationPickerPill
            value={Math.max(3, Math.min(45, Math.round(Number(duration) || 5)))}
            min={3}
            max={45}
            stepByOne={true}
            onChange={(val) => setDuration(Number(val))}
            options={KLING_45_DURATIONS.map((s) => ({
              value: s,
              label: `${s} seconds`,
              shortLabel: `${s}s`,
            }))}
            menuTitle="Clip Duration (3–45s)"
          />
          {/* Kling 4.5 Preview always generates SFX natively (no SFX pill); only Music is toggleable */}
          {musicPill}
        </>
        );
      })() : panelTab === 'seedance-2.5' ? (
        <>
          <DropUpSelect
            compact
            value={activeEngine === 'seedance-fast' ? 'seedance-fast' : 'seedance-2.5'}
            onChange={(val) => {
              setActiveEngine(val);
              if (val === 'seedance-fast') {
                if (duration > 15) setDuration(15);
                if (resolution === '1080p' || resolution === '4k') setResolution('720p');
              } else if (resolution === '4k') {
                setResolution('1080p');
              }
            }}
            options={seedance25ModelOptions.map(shortEngineLabel)}
            accentColor="lime"
            menuTitle="Model"
            triggerIcon={<Pill3DIcon tone="amber" icon={Sparkles} />}
            minMenuWidth={240}
          />
          <DropUpSelect
            compact
            value={aspectRatio}
            onChange={setAspectRatio}
            options={compactAspectOptions}
            accentColor="lime"
            menuTitle="Aspect Ratio"
            triggerIcon={ratioIcon(aspectRatio)}
            minMenuWidth={210}
          />
          <DurationPickerPill
            value={activeEngine === 'seedance-fast' ? Math.min(15, Math.max(4, duration || 5)) : (duration < 5 ? 5 : duration)}
            onChange={(val) => setDuration(Number(val))}
            options={(activeEngine === 'seedance-fast' ? seedanceDurationOptions : seedance25DurationOptions).map(shortDuration)}
            menuTitle="Clip Duration"
          />
          <DropUpSelect
            compact
            value={resolution === '4k' ? '1080p' : (activeEngine === 'seedance-fast' && resolution === '1080p' ? '720p' : resolution)}
            onChange={setResolution}
            options={compactResolutionOptions}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Pill3DIcon tone="fuchsia" icon={Monitor} />}
            minMenuWidth={210}
          />
          {sfxPill}
          {musicPill}
        </>
      ) : panelTab === 'seedance' ? (
        <>
          <DropUpSelect
            compact
            value={(activeEngine === 'seedace' || activeEngine === 'seedance-mini') ? activeEngine : (seedanceSubModel || 'seedance-fast')}
            onChange={(val) => {
              setSeedanceSubModel(val);
              setActiveEngine(val);
              if (val !== 'seedace' && (resolution === '1080p' || resolution === '4k')) {
                setResolution('720p');
              }
            }}
            options={seedanceModelOptions.map(shortEngineLabel)}
            accentColor="lime"
            menuTitle="Seedance Model"
            triggerIcon={<Pill3DIcon tone="amber" icon={Sparkles} />}
            minMenuWidth={240}
          />
          <DropUpSelect
            compact
            value={aspectRatio}
            onChange={setAspectRatio}
            options={compactAspectOptions}
            accentColor="lime"
            menuTitle="Aspect Ratio"
            triggerIcon={ratioIcon(aspectRatio)}
            minMenuWidth={210}
          />
          <DurationPickerPill
            value={duration}
            onChange={(val) => setDuration(Number(val))}
            options={seedanceDurationOptions.map(shortDuration)}
            menuTitle="Clip Duration"
          />
          <DropUpSelect
            compact
            value={resolution}
            onChange={setResolution}
            options={compactResolutionOptions}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Pill3DIcon tone="fuchsia" icon={Monitor} />}
            minMenuWidth={210}
          />
          {sfxPill}
          {musicPill}
        </>
      ) : panelTab === 'remix' ? (() => {
        const remixResOpts = compactResolutionOptions.filter((r) => r.value !== '4k' && r.value !== '1440p');
        const resolvedRemixRes = resolution === '4k' || resolution === '1440p' ? '1080p' : (resolution || '720p');
        return (
        <>
          <span className="min-h-[38px] sm:min-h-[32px] h-9 sm:h-8 px-2.5 rounded-full bg-neutral-900/95 border border-[#c8f135]/30 text-[#d9ff52] text-[11.5px] font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap">
            <Pill3DIcon tone="amber" icon={Sparkles} />
            <span>Omni Flash</span>
          </span>
          <DropUpSelect
            compact
            value={aspectRatio}
            onChange={setAspectRatio}
            options={compactAspectOptions}
            accentColor="lime"
            menuTitle="Aspect Ratio"
            triggerIcon={ratioIcon(aspectRatio)}
            minMenuWidth={210}
          />
          <DropUpSelect
            compact
            value={resolvedRemixRes}
            onChange={setResolution}
            options={remixResOpts}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Pill3DIcon tone="fuchsia" icon={Monitor} />}
            minMenuWidth={200}
          />
          <span className="min-h-[38px] sm:min-h-[32px] h-9 sm:h-8 px-2.5 rounded-full bg-neutral-900/95 border border-white/[0.12] text-neutral-300 text-[11.5px] font-mono font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap tabular-nums">
            <Pill3DIcon tone="cyan" icon={Clock} />
            <span>{motionRefVideoDuration ? `${motionRefVideoDuration}s` : 'Auto'}</span>
          </span>
          {sfxPill}
          {musicPill}
        </>
        );
      })() : panelTab === 'motion' ? (
        <>
          <DropUpSelect
            compact
            value={aspectRatio || '16:9'}
            onChange={setAspectRatio}
            options={[
              { value: '16:9', label: '16:9 Landscape', shortLabel: '16:9', desc: '1920×1080 Widescreen' },
              { value: '9:16', label: '9:16 Vertical', shortLabel: '9:16', desc: '1080×1920 Reels/Shorts' },
              { value: '1:1', label: '1:1 Square', shortLabel: '1:1', desc: '1080×1080 Feed Post' }
            ]}
            accentColor="lime"
            menuTitle="Aspect Ratio"
            triggerIcon={ratioIcon(aspectRatio || '16:9')}
            minMenuWidth={210}
          />
          <DropUpSelect
            compact
            value={resolution === '1080p' || motionMode === '1080p' || motionMode === 'pro' ? '1080p' : '720p'}
            onChange={(val) => {
              setResolution(val);
              setMotionMode(val);
            }}
            options={[
              { value: '720p', label: '720p Standard HD', shortLabel: '720p', desc: 'Crisp High-Definition (720p)' },
              { value: '1080p', label: '1080p Pro Full HD', shortLabel: '1080p', desc: 'High-def cinematic master' }
            ]}
            accentColor="fuchsia"
            menuTitle="Quality Mode"
            triggerIcon={<Pill3DIcon tone="fuchsia" icon={Monitor} />}
            minMenuWidth={220}
          />
          <span className="min-h-[38px] sm:min-h-[32px] h-9 sm:h-8 px-2.5 rounded-full bg-neutral-900/95 border border-white/[0.12] text-neutral-300 text-[11.5px] font-mono font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap tabular-nums">
            <Pill3DIcon tone="cyan" icon={Clock} />
            <span>{motionEngine === 'easy' ? '10s' : (motionRefVideoDuration ? `${motionRefVideoDuration}s` : 'Auto')}</span>
          </span>
          {sfxPill}
          {musicPill}
          {motionEngine === 'kling' && setCharacterOrientation && (
            <DropUpSelect
              compact
              value={characterOrientation}
              onChange={setCharacterOrientation}
              options={[
                { value: 'video', label: 'Match Video', shortLabel: 'Vid Orient', desc: 'Orientation follows driving video' },
                { value: 'image', label: 'Match Image', shortLabel: 'Img Orient', desc: 'Orientation follows subject image' }
              ]}
              accentColor="cyan"
              menuTitle="Orientation"
              triggerIcon={<Pill3DIcon tone="cyan" icon={Compass} />}
              minMenuWidth={220}
            />
          )}
          {motionEngine === 'kling' && setBackgroundSource && (
            <DropUpSelect
              compact
              value={backgroundSource}
              onChange={setBackgroundSource}
              options={[
                { value: 'input_video', label: 'Keep Video BG', shortLabel: 'Video BG', desc: 'Keep background from video' },
                { value: 'generate', label: 'Generate New BG', shortLabel: 'New BG', desc: 'Synthesize background from prompt' }
              ]}
              accentColor="cyan"
              menuTitle="Background"
              triggerIcon={<Pill3DIcon tone="emerald" icon={ImageIcon} />}
              minMenuWidth={220}
            />
          )}
        </>
      ) : (() => {
        /* Drama (omni-multi) / Omni — Locked to Omni Flash */
        const multiDurationOpts = durationOptions.map(shortDuration);
        const multiResOpts = compactResolutionOptions.filter((r) => r.value !== '1440p' && r.value !== '4k');
        const resolvedMultiDur = Number(duration) > 15 ? 15 : duration;
        const resolvedMultiRes = resolution === '1440p' || resolution === '4k' ? '1080p' : (resolution || '720p');
        return (
        <>
          {(panelTab === 'omni' || panelTab === 'omni-multi') && (
            <span className="h-8 px-2.5 rounded-full bg-neutral-900/95 border border-[#c8f135]/30 text-[#d9ff52] text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap">
              <Pill3DIcon tone="amber" icon={Sparkles} />
              <span>Omni Flash</span>
            </span>
          )}
          <DropUpSelect
            compact
            value={aspectRatio}
            onChange={setAspectRatio}
            options={compactAspectOptions}
            accentColor="lime"
            menuTitle="Aspect Ratio"
            triggerIcon={ratioIcon(aspectRatio)}
            minMenuWidth={210}
          />
          <DurationPickerPill
            value={resolvedMultiDur}
            onChange={(val) => setDuration(Number(val))}
            options={multiDurationOpts}
            menuTitle="Clip Duration"
          />
          <DropUpSelect
            compact
            value={resolvedMultiRes}
            onChange={setResolution}
            options={multiResOpts}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Pill3DIcon tone="fuchsia" icon={Monitor} />}
            minMenuWidth={200}
          />
          {sfxPill}
          {musicPill}
        </>
        );
      })()}
    </div>
  );
}
