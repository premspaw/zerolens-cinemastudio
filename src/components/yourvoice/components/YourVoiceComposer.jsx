import React, { useState } from 'react';
import { Play, Pause, ChevronDown, BookOpen, Loader2 } from 'lucide-react';
import {
  QUICK_PROMPTS,
  SFX_QUICK_PROMPTS,
  SAMPLE_TAGS,
  LANGUAGES,
  STYLES,
  ACCENTS,
  PACES,
  ELEVENLABS_MODELS,
  Z_EDITOR_LANGUAGES,
} from '../yourVoiceConstants';

export function Choice({ label, value, set, options }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {options.map((o) => (
          <option key={o.id ?? o.value ?? o} value={o.id ?? o.value ?? o}>
            {o.label ?? o}
          </option>
        ))}
      </select>
    </label>
  );
}

function Slider({ label, value, set, min = 0, max = 1 }) {
  return (
    <label>
      {label} · {value.toFixed(2)}
      <input
        type="range"
        min={min}
        max={max}
        step=".05"
        value={value}
        onChange={(e) => set(Number(e.target.value))}
      />
    </label>
  );
}

export function VoicePicker({ studio: s, open }) {
  const dub = s.studioMode === 'voice-changer';
  const pro = dub || s.ttsEngine === 'elevenlabs';
  const [library, setLibrary] = useState(pro ? 'pro' : 'google');
  const [expanded, expand] = useState(false);
  const google = library === 'google';
  const voices = google ? s.filteredVoices : s.filteredElevenVoices;
  const active = pro ? s.currentElevenVoiceObj : s.currentGeminiVoiceObj;
  function browse(group) {
    setLibrary(group);
    s.setGenderFilter(group === 'clones' ? 'Cloned' : 'all');
    s.setVoiceSearchQuery('');
  }
  function preview(v) {
    if (!v || (v.voice_id && !v.preview_url)) return null;
    const playing = s.playingPreviewId === (v.voice_id || v.id);
    return (
      <button data-zl-action="play"
        aria-label={playing ? 'Pause Preview' : 'Preview ' + (v.characterName || v.name)}
        onClick={() => s.playPreview(v)}
      >
        {playing ? <Pause /> : <Play />}
      </button>
    );
  }
  return (
    <div>
      <div className="vs-line">
        {preview(active)}
        <button
          className="vs-current"
          aria-expanded={expanded}
          onClick={() => {
            browse(pro ? 'pro' : 'google');
            expand(!expanded);
          }}
        >
          <span>
            {active ? s.activeVoiceDisplayName : 'Choose a Voice'}
            <small>{pro ? (active?.category === 'cloned' ? 'My Clones' : 'ElevenLabs') : 'Google'}</small>
          </span>
          <ChevronDown />
        </button>
      </div>
      {expanded && (
        <div className="vs-stack vs-picker">
          <div className="vs-line">
            {!dub && (
              <button aria-pressed={google} onClick={() => browse('google')}>
                Google
              </button>
            )}
            <button aria-pressed={library === 'pro'} onClick={() => browse('pro')}>
              ElevenLabs
            </button>
            <button aria-pressed={library === 'clones'} onClick={() => browse('clones')}>
              My Clones
            </button>
          </div>
          <input
            aria-label="Search voices"
            type="search"
            placeholder="Search voices…"
            value={s.voiceSearchQuery}
            onChange={(e) => s.setVoiceSearchQuery(e.target.value)}
          />
          <div className="vs-grid">
            {google && !s.voiceSearchQuery && (
              <Choice
                label="Voice Group"
                value={s.selectedVoiceLang}
                set={(id) => {
                  s.setSelectedVoiceLang(id);
                  s.setTtsEngine('gemini');
                }}
                options={Z_EDITOR_LANGUAGES}
              />
            )}
            {library !== 'clones' && (
              <Choice
                label="Gender"
                value={s.genderFilter}
                set={s.setGenderFilter}
                options={[{ id: 'all', label: 'All' }, 'Female', 'Male']}
              />
            )}
          </div>
          <div className="vs-results">
            {voices.map((v) => (
              <div key={v.voice_id || v.id} className="vs-line">
                {preview(v)}
                <button
                  className="vs-current"
                  aria-pressed={active === v}
                  onClick={() => {
                    if (google) s.setVoiceName(v.id);
                    else s.setSelectedElevenVoiceId(v.voice_id);
                    if (!dub) s.setTtsEngine(google ? 'gemini' : 'elevenlabs');
                    expand(false);
                  }}
                >
                  <span>
                    {v.characterName || v.name}
                    <small>
                      {google
                        ? v.langLabel + ' · ' + v.persona
                        : v.category === 'cloned'
                          ? 'Cloned voice'
                          : v.description || v.gender}
                    </small>
                  </span>
                </button>
              </div>
            ))}
            {!voices.length && (
              <p>{!google && s.loadingElevenVoices ? 'Loading voices' : 'No matching voices'}</p>
            )}
          </div>
          {library === 'clones' && open && (
            <button onClick={() => open('clone')}>Create a Clone or Set Up a Maya Voice</button>
          )}
        </div>
      )}
    </div>
  );
}

export default function YourVoiceComposer({ studio: s, open }) {
  const fx = s.studioMode === 'sfx';
  const pro = s.ttsEngine === 'elevenlabs';
  const [templates, show] = useState(false);
  const blocked = s.generating || !s.prompt.trim() || (!fx && pro && !s.currentElevenVoiceObj);
  return (
    <div className="vs-stack">
      <div className="vs-line vs-between">
        <h2>{fx ? 'Sound Description' : 'Script'}</h2>
        <button aria-expanded={templates} onClick={() => show(!templates)}>
          <BookOpen />
          Templates
        </button>
      </div>
      {templates && (
        <div className="vs-grid">
          {(fx ? SFX_QUICK_PROMPTS : QUICK_PROMPTS).map((p) => (
            <button
              className="vs-template"
              key={p.title}
              onClick={() => {
                s.setPrompt(s.prompt.trim() ? s.prompt + '\n' + p.text : p.text);
                show(false);
                s.textareaRef.current.focus();
              }}
            >
              {p.title}
              <small>{p.text}</small>
            </button>
          ))}
        </div>
      )}
      <textarea
        readOnly={s.generating}
        aria-label={fx ? 'Sound description' : 'Script'}
        ref={s.textareaRef}
        placeholder={
          fx ? 'Describe the sound, setting and mood.' : 'Type or paste the words you want to hear.'
        }
        value={s.prompt}
        onChange={(e) => s.setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !blocked) {
            e.preventDefault();
            s.handleGenerate();
          }
        }}
      />
      {!fx && <VoicePicker studio={s} open={open} />}
      <details>
        <summary>
          {fx
            ? `Sound Settings · ${s.sfxDuration ? s.sfxDuration + 's' : 'Auto'}`
            : `Voice Settings · ${s.selectedLanguage}${!pro ? ` · ${s.selectedStyle} · ${s.selectedPace}` : ''}`}
        </summary>
        <div className="vs-grid">
          {fx ? (
            <>
              <Choice
                label="Duration"
                value={s.sfxDuration}
                set={s.setSfxDuration}
                options={[
                  { id: '', label: 'Auto' },
                  ...[1, 2, 4, 8, 15, 22].map((n) => ({ id: n, label: n + 's' })),
                ]}
              />
              <Slider
                label="Prompt Influence"
                value={s.sfxPromptInfluence}
                set={s.setSfxPromptInfluence}
                min={0.1}
              />
            </>
          ) : (
            <>
              {(!pro || ['eleven_turbo_v2_5', 'eleven_flash_v2_5'].includes(s.elevenModelId)) && (
                <Choice
                  label="Spoken Language"
                  value={s.selectedLanguage}
                  set={s.setSelectedLanguage}
                  options={LANGUAGES}
                />
              )}
              {pro ? (
                <>
                  <Choice
                    label="Model"
                    value={s.elevenModelId}
                    set={s.setElevenModelId}
                    options={ELEVENLABS_MODELS}
                  />
                  <Slider label="Stability" value={s.elevenStability} set={s.setElevenStability} />
                  <Slider label="Similarity" value={s.elevenSimilarity} set={s.setElevenSimilarity} />
                  <Slider label="Style" value={s.elevenStyle} set={s.setElevenStyle} />
                  <Slider label="Speed" min={0.7} max={1.2} value={s.elevenSpeed} set={s.setElevenSpeed} />
                  <label>
                    <input
                      type="checkbox"
                      checked={s.elevenSpeakerBoost}
                      onChange={(e) => s.setElevenSpeakerBoost(e.target.checked)}
                    />{' '}
                    Speaker Boost
                  </label>
                </>
              ) : (
                <>
                  <Choice label="Style" value={s.selectedStyle} set={s.setSelectedStyle} options={STYLES} />
                  <Choice label="Pace" value={s.selectedPace} set={s.setSelectedPace} options={PACES} />
                  <Choice
                    label="Accent"
                    value={s.selectedAccent}
                    set={s.setSelectedAccent}
                    options={ACCENTS}
                  />
                </>
              )}
            </>
          )}
        </div>
        {!fx && (!pro || s.elevenModelId === 'eleven_v3') && (
          <div className="vs-line">
            {SAMPLE_TAGS.map((t) => (
              <button key={t.tag} onClick={() => s.insertTag(t.tag)}>
                {t.label}
              </button>
            ))}
          </div>
        )}
      </details>
      {(fx || pro) && s.requiredPlan('elevenlabs_tts_sfx') && (
        <p>Requires the {s.requiredPlan('elevenlabs_tts_sfx')} plan.</p>
      )}
      <div className="vs-line vs-between">
        <small>{s.prompt.length} characters</small>
        <button data-zl-action="generate" className="vs-primary inline-flex items-center gap-2" disabled={blocked} onClick={s.handleGenerate}>
          {s.generating && <Loader2 className="size-4 animate-spin" />}
          <span>{s.generating ? (fx ? 'Creating Sound…' : 'Generating Speech…') : fx ? 'Create Sound' : 'Generate Speech'}</span>
          {!s.generating && s.prompt.trim() ? ' · ~' + s.estimatedShorts + ' Shorts' : ''}
        </button>
      </div>
    </div>
  );
}
