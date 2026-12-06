import React from 'react';
import { Sparkles, Volume2, VolumeX, Cpu, Clock, Monitor, Compass, Image as ImageIcon } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { DropUpSelect } from '../../marketing/components/DropUpSelect';
import { VIVIX_AUTO_MODEL_ID, VIVIX_VIDEO_QUALITIES } from '../../../config/vivixVideo';
import { FILM_DURATIONS, MAGIC_VIDEO_MODEL } from '../../../config/cinemaVideoEngines';
import { CinemaEngineIcon } from '../components/CinemaEngineIcon';

const RATIO_BOX_MAP = {
  'adaptive': 'w-3 h-3 border-dashed',
  '16:9': 'w-3.5 h-2',
  '9:16': 'w-2 h-3.5',
  '1:1': 'w-3 h-3',
  '4:3': 'w-3 h-2.5',
  '3:4': 'w-2.5 h-3',
  '21:9': 'w-4 h-2',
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
    <span
      className={cn(
        "inline-block rounded-[2px] border-[1.5px] border-[#c8f135]",
        RATIO_BOX_MAP[ratioVal] || 'w-3 h-3'
      )}
    />
  );

  const sfxPill = (
    <button
      type="button"
      onClick={() => setGenerateAudio(!generateAudio)}
      aria-label="Toggle Sound Effects"
      title={generateAudio ? "Sound Effects ON" : "Audio Muted"}
      className={cn(
        "h-8 px-2.5 rounded-full border text-[11px] font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f135]",
        generateAudio
          ? "bg-[#c8f135]/15 border-[#c8f135]/45 text-[#d9ff52]"
          : "bg-neutral-900/95 border-white/[0.09] text-neutral-400 hover:text-neutral-200 hover:border-white/20"
      )}
    >
      {generateAudio ? <Volume2 className="size-3 shrink-0" /> : <VolumeX className="size-3 shrink-0" />}
      <span>{generateAudio ? 'SFX' : 'Muted'}</span>
    </button>
  );

  const compactAspectOptions = aspectOptions.map(shortAspect);
  const compactResolutionOptions = resolutionOptions.map(shortResolution);

  return (
    <div className="flex items-center flex-nowrap gap-1.5 overflow-x-auto no-scrollbar">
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
          <DropUpSelect
            compact
            value={resolvedDur}
            onChange={(val) => setDuration(Number(val))}
            options={transitionDurationOpts}
            accentColor="cyan"
            menuTitle="Clip Duration"
            triggerIcon={<Clock className="size-3 text-cyan-400" />}
            minMenuWidth={190}
          />
          <DropUpSelect
            compact
            value={resolvedRes}
            onChange={setResolution}
            options={transitionResOpts}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Monitor className="size-3 text-fuchsia-400" />}
            minMenuWidth={200}
          />
          {!isFilmic && sfxPill}
        </>
        );
      })() : panelTab === 'magi-2' ? (
        <>
          <DropUpSelect
            compact
            value={cinemaEngine || MAGIC_VIDEO_MODEL}
            onChange={(val) => setCinemaEngine?.(val)}
            options={[
              {
                value: MAGIC_VIDEO_MODEL,
                label: 'Magic',
                icon: <CinemaEngineIcon engine={MAGIC_VIDEO_MODEL} />,
                desc: 'Flagship high-quality cinema & native audio (up to 30s)',
              },
              {
                value: VIVIX_AUTO_MODEL_ID,
                label: 'MAYA',
                icon: <CinemaEngineIcon engine={VIVIX_AUTO_MODEL_ID} />,
                desc: 'MAYA up to 2K · 5s, 10s, or 15s',
              },
            ]}
            accentColor="lime"
            menuTitle="Cinema Engine"
            ariaLabel="Cinema Engine"
            minMenuWidth={230}
          />
          <DropUpSelect
            compact
            value={vivixSelected ? resolution : resolution === '720p' ? '720p' : '1080p'}
            onChange={(val) => {
              setResolution(val);
              if (!vivixSelected && val === '720p' && Number(duration) > 15) setDuration(15);
            }}
            options={vivixSelected ? VIVIX_VIDEO_QUALITIES.map(({ resolution: value, label, filmCreditsPer15Seconds }) => (
              { value, label: `${value} ${label}`, shortLabel: value, desc: `${filmCreditsPer15Seconds} Shorts for 15 seconds` }
            )) : [
              { value: '1080p', label: '1080p Full HD (4–30s)', shortLabel: '1080p' },
              { value: '720p', label: '720p Fast HD (4–15s)', shortLabel: '720p' },
            ]}
            accentColor="lime"
            menuTitle="Resolution"
            triggerIcon={<Monitor className="size-3 text-[#c8f135]" />}
            minMenuWidth={200}
          />
          <DropUpSelect
            compact
            value={vivixSelected ? aspectRatio : ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'].includes(aspectRatio) ? aspectRatio : '16:9'}
            onChange={setAspectRatio}
            options={[
              { value: '16:9', label: '16:9 Wide', shortLabel: '16:9' },
              { value: '9:16', label: '9:16 Vertical', shortLabel: '9:16' },
              { value: '1:1', label: '1:1 Square', shortLabel: '1:1' },
              { value: '21:9', label: '21:9 Cinema', shortLabel: '21:9' },
              { value: '4:3', label: '4:3 Classic', shortLabel: '4:3' },
              { value: '3:4', label: '3:4 Portrait', shortLabel: '3:4' },
            ].filter((option) => !vivixSelected || option.value !== '21:9')}
            accentColor="lime"
            menuTitle="Aspect Ratio"
            triggerIcon={ratioIcon(aspectRatio || '16:9')}
            minMenuWidth={200}
          />
          <DropUpSelect
            compact
            value={vivixSelected ? duration : Math.max(4, Math.min(resolution === '720p' ? 15 : 30, Number(duration) || 5))}
            onChange={(val) => setDuration(Number(val))}
            options={(vivixSelected ? FILM_DURATIONS
              : resolution === '720p' ? [4, 5, 8, 10, 15] : [4, 5, 8, 10, 15, 20, 30]).map((s) => ({
              value: s,
              label: `${s} seconds`,
              shortLabel: `${s}s`,
            }))}
            accentColor="cyan"
            menuTitle={vivixSelected ? 'Clip Duration' : resolution === '720p' ? 'Clip Duration (4–15s)' : 'Clip Duration (4–30s)'}
            triggerIcon={<Clock className="size-3 text-cyan-400" />}
            minMenuWidth={190}
          />
          {!vivixSelected && sfxPill}
        </>
      ) : panelTab === 'seedance-2.5' ? (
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
            triggerIcon={<Sparkles className="size-3 text-amber-400" />}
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
          <DropUpSelect
            compact
            value={activeEngine === 'seedance-fast' ? Math.min(15, Math.max(4, duration || 5)) : (duration < 5 ? 5 : duration)}
            onChange={(val) => setDuration(Number(val))}
            options={(activeEngine === 'seedance-fast' ? seedanceDurationOptions : seedance25DurationOptions).map(shortDuration)}
            accentColor="cyan"
            menuTitle="Clip Duration"
            triggerIcon={<Clock className="size-3 text-cyan-400" />}
            minMenuWidth={190}
          />
          <DropUpSelect
            compact
            value={resolution === '4k' ? '1080p' : (activeEngine === 'seedance-fast' && resolution === '1080p' ? '720p' : resolution)}
            onChange={setResolution}
            options={compactResolutionOptions}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Monitor className="size-3 text-fuchsia-400" />}
            minMenuWidth={210}
          />
          {sfxPill}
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
            triggerIcon={<Sparkles className="size-3 text-amber-400" />}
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
          <DropUpSelect
            compact
            value={duration}
            onChange={(val) => setDuration(Number(val))}
            options={seedanceDurationOptions.map(shortDuration)}
            accentColor="cyan"
            menuTitle="Clip Duration"
            triggerIcon={<Clock className="size-3 text-cyan-400" />}
            minMenuWidth={190}
          />
          <DropUpSelect
            compact
            value={resolution}
            onChange={setResolution}
            options={compactResolutionOptions}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Monitor className="size-3 text-fuchsia-400" />}
            minMenuWidth={210}
          />
          {sfxPill}
        </>
      ) : panelTab === 'remix' ? (() => {
        const isMayaRemix = remixEngine === VIVIX_AUTO_MODEL_ID || remixEngine === 'vivix-w1.2';
        const selectedRemixEngine = isMayaRemix
          ? VIVIX_AUTO_MODEL_ID
          : remixEngine === 'seedance-2.5'
            ? 'seedance-2.5'
            : 'omni';
        const remixResOpts = isMayaRemix
          ? VIVIX_VIDEO_QUALITIES.map(({ resolution: resVal, label }) => ({
              value: resVal,
              label: resVal === '1440p' ? '2K' : resVal,
              shortLabel: resVal === '1440p' ? '2K' : resVal,
              desc: label,
            }))
          : compactResolutionOptions.filter((r) => r.value !== '4k');
        const resolvedRemixRes = isMayaRemix
          ? (VIVIX_VIDEO_QUALITIES.some((q) => q.resolution === resolution) ? resolution : '720p')
          : (resolution === '4k' || resolution === '1440p' ? '1080p' : (resolution || '720p'));
        return (
        <>
          {setRemixEngine && (
            <DropUpSelect
              compact
              value={selectedRemixEngine}
              onChange={(val) => {
                setRemixEngine(val);
                if (val === VIVIX_AUTO_MODEL_ID) {
                  setActiveEngine(VIVIX_AUTO_MODEL_ID);
                  if (!VIVIX_VIDEO_QUALITIES.some((q) => q.resolution === resolution)) setResolution('720p');
                } else if (val === 'seedance-2.5') {
                  setActiveEngine('seedance-2.5');
                  if (resolution === '360p' || resolution === '4k' || resolution === '1440p') setResolution('720p');
                } else {
                  setActiveEngine('gemini-omni-1.2-flash');
                  if (resolution === '4k' || resolution === '1440p') setResolution('720p');
                }
              }}
              options={[
                { value: VIVIX_AUTO_MODEL_ID, label: 'MAYA', badge: 'Best & Budget', desc: 'Best value · Up to 15s · 720p / 1080p / 2K' },
                { value: 'seedance-2.5', label: 'Seedance 2.5', badge: 'High Detail', desc: 'Premium realism · Higher cost · Up to 30s' },
                { value: 'omni', label: 'Omni Flash', badge: 'Fast', desc: 'Quick video edit · Up to 15s · 720p / 1080p' },
              ].map(shortEngineLabel)}
              accentColor="lime"
              menuTitle="Edit Engine"
              minMenuWidth={255}
            />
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
          <DropUpSelect
            compact
            value={resolvedRemixRes}
            onChange={setResolution}
            options={remixResOpts}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Monitor className="size-3 text-fuchsia-400" />}
            minMenuWidth={200}
          />
          <span className="h-8 px-2.5 rounded-full bg-neutral-900/95 border border-white/[0.09] text-neutral-300 text-[11px] font-mono font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap tabular-nums">
            <Clock className="size-3 text-cyan-400 shrink-0" />
            <span>{motionRefVideoDuration ? `${motionRefVideoDuration}s` : 'Auto'}</span>
          </span>
          {!isMayaRemix && sfxPill}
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
            triggerIcon={<Monitor className="size-3 text-fuchsia-400" />}
            minMenuWidth={220}
          />
          <span className="h-8 px-2.5 rounded-full bg-neutral-900/95 border border-white/[0.09] text-neutral-300 text-[11px] font-mono font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap tabular-nums">
            <Clock className="size-3 text-cyan-400 shrink-0" />
            <span>{motionEngine === 'easy' ? '10s' : (motionRefVideoDuration ? `${motionRefVideoDuration}s` : 'Auto')}</span>
          </span>
          {sfxPill}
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
              triggerIcon={<Compass className="size-3 text-cyan-400" />}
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
              triggerIcon={<ImageIcon className="size-3 text-cyan-400" />}
              minMenuWidth={220}
            />
          )}
        </>
      ) : (() => {
        /* Multi-Ref / Omni / Veo — All Controls in One Single Row */
        const isMayaMulti = (panelTab === 'omni' || panelTab === 'omni-multi') && (multiRefEngine === VIVIX_AUTO_MODEL_ID || multiRefEngine === 'vivix-w1.2');
        const multiDurationOpts = isMayaMulti
          ? FILM_DURATIONS.map((seconds) => ({ value: seconds, label: `${seconds} Seconds`, shortLabel: `${seconds}s`, desc: 'MAYA multi-ref clip' }))
          : (multiRefEngine === 'seedance-2.5' ? seedance25DurationOptions : multiRefEngine === 'vortex-3.0' ? vortexDurationOptions : durationOptions).map(shortDuration);
        const multiResOpts = isMayaMulti
          ? VIVIX_VIDEO_QUALITIES.map(({ resolution: resVal, label }) => ({
              value: resVal,
              label: resVal === '1440p' ? '2K' : resVal,
              shortLabel: resVal === '1440p' ? '2K' : resVal,
              desc: label,
            }))
          : compactResolutionOptions.filter((r) => r.value !== '1440p');
        const resolvedMultiDur = isMayaMulti
          ? (FILM_DURATIONS.includes(Number(duration)) ? Number(duration) : 5)
          : duration;
        const resolvedMultiRes = isMayaMulti
          ? (VIVIX_VIDEO_QUALITIES.some((q) => q.resolution === resolution) ? resolution : '720p')
          : (resolution === '1440p' ? '1080p' : (resolution || '720p'));
        return (
        <>
          {(panelTab === 'omni' || panelTab === 'omni-multi') && (
            <DropUpSelect
              compact
              value={multiRefEngine}
              onChange={(val) => {
                setMultiRefEngine(val);
                setActiveEngine(val);
                if (val === VIVIX_AUTO_MODEL_ID) {
                  if (!FILM_DURATIONS.includes(Number(duration))) setDuration(5);
                  if (!VIVIX_VIDEO_QUALITIES.some((q) => q.resolution === resolution)) setResolution('720p');
                } else if (val === 'vortex-3.0' || val === 'seedance-2.5') {
                  if (duration > 30) setDuration(30);
                  if (val === 'seedance-2.5' && duration < 5) setDuration(5);
                  if (resolution === '4k' || resolution === '360p' || resolution === '1440p') setResolution('720p');
                } else {
                  if (duration > 15) setDuration(15);
                  if (resolution === '1440p') setResolution('720p');
                }
              }}
              options={multiRefEngineOptions.map(shortEngineLabel)}
              accentColor="lime"
              menuTitle="Engine Model"
              minMenuWidth={255}
            />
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
          <DropUpSelect
            compact
            value={resolvedMultiDur}
            onChange={(val) => setDuration(Number(val))}
            options={multiDurationOpts}
            accentColor="cyan"
            menuTitle="Clip Duration"
            triggerIcon={<Clock className="size-3 text-cyan-400" />}
            minMenuWidth={190}
          />
          <DropUpSelect
            compact
            value={resolvedMultiRes}
            onChange={setResolution}
            options={multiResOpts}
            accentColor="fuchsia"
            menuTitle="Resolution"
            triggerIcon={<Monitor className="size-3 text-fuchsia-400" />}
            minMenuWidth={200}
          />
          {!isMayaMulti && sfxPill}
        </>
        );
      })()}
    </div>
  );
}
