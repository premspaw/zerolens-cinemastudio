import React, { useState, useRef } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import { CLONE_USE_CASES } from '../yourVoiceConstants';
import { calculateVoiceShorts } from '../../../config/shortsConfig';
import VoiceInput from './VoiceInput';
import { Choice } from './YourVoiceComposer';

const MAYA_CLONE_LANGUAGES = [
  { code: '', label: 'Auto-Detect (Recommended)' },
  { code: 'en', label: 'English' },
  { code: 'zh', label: 'Chinese' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'ar', label: 'Arabic' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'it', label: 'Italian' },
  { code: 'ru', label: 'Russian' },
  { code: 'th', label: 'Thai' },
  { code: 'id', label: 'Indonesian' },
  { code: 'vi', label: 'Vietnamese' },
  { code: 'ms', label: 'Malay' },
  { code: 'fil', label: 'Filipino' },
];

export default function YourVoiceClonePanel({ studio: s, samples, speech, open }) {
  const [maya, setMaya] = useState(!s.elevenLabsConfigured && s.mayaConfigured);
  const [files, setFiles] = useState([]);
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('');
  const [description, describe] = useState('');
  const [accent, setAccent] = useState('');
  const [gender, setGender] = useState('Neutral');
  const [useCase, setUseCase] = useState('Narration');
  const [noise, denoise] = useState(true);
  const [recording, record] = useState(false);
  const [source, link] = useState(null);
  const form = useRef(null);
  const saved = useRef(null);
  const mayaList = useRef(null);
  const count = s.clonedVoices.length + s.mayaClonedVoices.length;
  function showSaved() {
    saved.current?.scrollIntoView({ block: 'start' });
  }
  const unavailable = maya ? !s.mayaConfigured : !s.elevenLabsConfigured;
  const locked = recording || s.cloning;
  const cost = calculateVoiceShorts({ mode: 'clone' });

  function switchTo(next, v = null) {
    if (files.length && !window.confirm('Replace the current samples?')) return;
    setMaya(next);
    link(v);
    const sample = v && samples.get(v.voice_id);
    setFiles(sample ? [sample] : []);
    setName(v?.name || '');
    form.current.scrollIntoView({ block: 'start' });
  }
  async function create() {
    if (maya) {
      const voice = await s.handleCloneMayaVoice({ name, language, files });
      if (!voice) return;
      if (!files[0].type.startsWith('video/')) samples.set(voice.voice_id, files[0]);
      setFiles([]);
      setName('');
      requestAnimationFrame(() => mayaList.current?.scrollIntoView({ block: 'start' }));
    } else {
      const voice = await s.handleCloneVoice({
        name,
        description,
        accent,
        gender,
        useCase,
        removeBackgroundNoise: noise,
        files,
      });
      if (voice) speech(voice);
    }
  }
  return (
    <div className="vs-clone">
      <fieldset className="vs-stack" disabled={s.cloning} ref={form}>
        <div className="vs-line vs-between">
          <h2>Clone Voice</h2>
          {count > 0 && <button className="vs-jump" onClick={showSaved}>Saved Voices ({count})</button>}
        </div>
        <div className="vs-line">
          <button disabled={locked} aria-pressed={!maya} onClick={() => maya && switchTo(false)}>
            Speech &amp; Dubbing
          </button>
          <button disabled={locked} aria-pressed={maya} onClick={() => !maya && switchTo(true)}>
            Maya Avatar
          </button>
        </div>
        {source && (
          <p role="status">
            Create a separate ElevenLabs clone for speech.{' '}
            {files.length
              ? 'Review the sample below.'
              : 'Upload the original audio or record the voice again.'}
          </p>
        )}
        {!maya && s.requiredPlan('voice_clone') && (
          <p>Speech cloning requires the {s.requiredPlan('voice_clone')} plan.</p>
        )}
        <p>
          {maya
            ? 'For Maya avatar dialogue only. Use 5 to 14 seconds of clear speech from audio or video.'
            : 'Read scripts or dub recordings with ElevenLabs. Use 1 to 5 audio clips, ideally 30 seconds to 2 minutes each.'}
        </p>
        <label>
          Voice Name
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name your voice"
          />
        </label>
        <details>
          <summary>Sample Script</summary>
          <p>
            Every morning I walk down to the market. Today, just as I turned the corner, I heard a familiar
            voice calling my name. Can you guess who it was?
          </p>
        </details>
        <VoiceInput
          key={maya}
          files={files}
          setFiles={setFiles}
          recording={recording}
          setRecording={record}
          video={maya}
          maxFiles={maya ? 1 : 5}
          maxSec={maya ? 15 : 120}
        />
        {maya ? (
          <Choice
            label="Sample Language"
            value={language}
            set={setLanguage}
            options={MAYA_CLONE_LANGUAGES.map((l) => ({ ...l, id: l.code }))}
          />
        ) : (
          <details>
            <summary>Clone Settings</summary>
            <div className="vs-grid">
              <label>
                Description
                <input type="text" value={description} onChange={(e) => describe(e.target.value)} />
              </label>
              <label>
                Accent
                <input type="text" value={accent} onChange={(e) => setAccent(e.target.value)} />
              </label>
              <Choice label="Gender" value={gender} set={setGender} options={['Neutral', 'Female', 'Male']} />
              <Choice label="Use" value={useCase} set={setUseCase} options={CLONE_USE_CASES} />
              <label>
                <input type="checkbox" checked={noise} onChange={(e) => denoise(e.target.checked)} /> Remove
                Noise
              </label>
            </div>
          </details>
        )}
        <small>Only clone a voice you have permission to use.</small>
        {unavailable && <p role="alert">This service is currently unavailable.</p>}
        <button
          className="vs-primary"
          disabled={locked || unavailable || !files.length || !name.trim()}
          onClick={create}
        >
          {s.cloning ? 'Cloning' : maya ? 'Create Maya Voice' : 'Clone for Speech · ' + cost + ' Shorts'}
        </button>
      </fieldset>
      <div ref={saved}>
        <div className="vs-line vs-between">
          <h2>Saved Voices</h2>
          <button
            aria-label="Refresh voices"
            disabled={locked || s.loadingElevenVoices}
            onClick={() => {
              s.refreshElevenLabsVoices(true);
              s.refreshMayaVoices();
            }}
          >
            <RefreshCw />
          </button>
        </div>
        {!s.clonedVoices.length && !s.mayaClonedVoices.length && (
          <p>{s.loadingElevenVoices ? 'Loading voices' : 'Your saved voices will appear here.'}</p>
        )}
        {s.clonedVoices.map((v) => (
          <article key={v.voice_id}>
            <strong>{v.name}</strong>
            <small>ElevenLabs</small>
            <div className="vs-line">
              <button disabled={locked} onClick={() => speech(v)}>
                Text to Speech
              </button>
              <button
                disabled={locked}
                onClick={() => {
                  s.setSelectedElevenVoiceId(v.voice_id);
                  open('voice-changer');
                }}
              >
                Dub
              </button>
              <button
                disabled={locked}
                aria-label={'Delete ' + v.name}
                onClick={() => {
                  if (window.confirm('Delete ' + v.name + '?')) s.handleDeleteClone(v.voice_id);
                }}
              >
                <Trash2 />
              </button>
            </div>
          </article>
        ))}
        {s.mayaClonedVoices.length > 0 && <h3 ref={mayaList}>Maya Avatar Voices</h3>}
        {s.mayaClonedVoices.map((v) => (
          <article key={v.voice_id}>
            <strong>{v.name}</strong>
            <small>Maya · Avatar dialogue only</small>
            <div className="vs-line">
              <button disabled={locked} onClick={() => switchTo(false, v)}>
                Set Up for Speech
              </button>
              <button onClick={() => s.copyToClipboard(v.voice_id)}>Copy Avatar ID</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
