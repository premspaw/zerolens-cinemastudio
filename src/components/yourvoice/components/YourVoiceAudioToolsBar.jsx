import React, { useState } from 'react';
import VoiceInput from './VoiceInput';
import { Choice, VoicePicker } from './YourVoiceComposer';
import { ELEVENLABS_STS_MODELS } from '../yourVoiceConstants';
import { calculateVoiceShorts } from '../../../config/shortsConfig';

export default function YourVoiceAudioToolsBar({ studio: s }) {
  const [files, setFiles] = useState([]);
  const [recording, record] = useState(false);
  const dub = s.studioMode === 'voice-changer';
  const plan = s.requiredPlan(dub ? 'voice_dubbing' : 'audio_isolation');
  const cost = calculateVoiceShorts({ mode: s.studioMode, fileBytes: files[0]?.size || 0 });
  return (
    <div className="vs-stack">
      <h2>{dub ? 'Voice Dubbing' : 'Clean Audio'}</h2>
      <p>
        {dub
          ? 'Keep the original words and timing. Choose a new speaker below.'
          : 'Separate speech from music and background noise.'}
      </p>
      {plan && <p>Requires the {plan} plan.</p>}
      <VoiceInput files={files} setFiles={setFiles} recording={recording} setRecording={record} />
      {dub && (
        <>
          <VoicePicker studio={s} />
          <details>
            <summary>Dubbing Settings</summary>
            <Choice
              label="Model"
              value={s.stsModelId}
              set={s.setStsModelId}
              options={ELEVENLABS_STS_MODELS}
            />
            <label>
              <input
                type="checkbox"
                checked={s.stsRemoveNoise}
                onChange={(e) => s.setStsRemoveNoise(e.target.checked)}
              />{' '}
              Remove Input Noise
            </label>
          </details>
        </>
      )}
      <button data-zl-action="generate"
        className="vs-primary"
        disabled={s.generating || recording || !files.length || (dub && !s.currentElevenVoiceObj)}
        onClick={() => (dub ? s.handleVoiceChanger(files[0]) : s.handleAudioIsolation(files[0]))}
      >
        {s.generating ? 'Processing' : dub ? 'Dub Audio' : 'Clean Audio'}
        {files.length ? ' · ~' + cost + ' Shorts' : ''}
      </button>
    </div>
  );
}
