import React, { useRef, useState } from 'react';
import CoinIcon from '../common/CoinIcon';
import { useYourVoiceStudio } from '../yourvoice/hooks/useYourVoiceStudio';
import YourVoiceFeed from '../yourvoice/components/YourVoiceFeed';
import YourVoiceComposer from '../yourvoice/components/YourVoiceComposer';
import YourVoiceClonePanel from '../yourvoice/components/YourVoiceClonePanel';
import YourVoiceAudioToolsBar from '../yourvoice/components/YourVoiceAudioToolsBar';
import VoiceArt from '../yourvoice/components/VoiceArt';
import '../yourvoice/voice.css';

const tools = [
  ['tts', 'Text to Speech', 'Read a script aloud', '#d5ff62'],
  ['clone', 'Clone Voice', 'Save a voice sample', '#c3acff'],
  ['voice-changer', 'Dubbing', 'Change the speaker', '#ffab82'],
  ['audio-isolation', 'Clean Audio', 'Remove background noise', '#78e6dc'],
  ['sfx', 'Sound Effects', 'Describe a sound', '#ffb4d7'],
];

export default function YourVoice() {
  const s = useYourVoiceStudio();
  const [drafts, setDrafts] = useState({});
  const samples = useRef(new Map());
  const editor = useRef(null);
  const mode = s.studioMode;
  const open = (next) => {
    if (next === mode) return;
    if (mode === 'tts' || mode === 'sfx') setDrafts((prev) => ({ ...prev, [mode]: s.prompt }));
    if (next === 'tts' || next === 'sfx') s.setPrompt(drafts[next] || '');
    s.setStudioMode(next);
  };
  const speech = (voice) => {
    open('tts');
    s.selectClonedVoiceForTts(voice);
  };
  const clone = mode === 'clone';
  return (
    <div className="voice-studio">
      <div className="vs-wrap">
        <header>
          <h1>Voice Studio</h1>
          <span className="inline-flex items-center gap-1.5"><CoinIcon size={15} /> {s.shorts} Coins</span>
        </header>
        <nav aria-label="Voice tools">
          {tools.map(([id, label, hint, color]) => (
            <button
              key={id}
              style={{ '--tone': color }}
              aria-pressed={id === mode}
              disabled={s.generating || s.cloning}
              onClick={() => open(id)}
            >
              <VoiceArt mode={id} />
              <strong>{label}</strong>
              <small>{hint}</small>
            </button>
          ))}
        </nav>
        <section ref={editor} className="vs-panel" aria-label={tools.find((t) => t[0] === mode)[1]}>
          {clone ? (
            <YourVoiceClonePanel studio={s} samples={samples.current} speech={speech} open={open} />
          ) : mode === 'tts' || mode === 'sfx' ? (
            <YourVoiceComposer key={mode} studio={s} open={open} />
          ) : (
            <YourVoiceAudioToolsBar key={mode} studio={s} />
          )}
        </section>
        {!clone && (s.history.length > 0 || s.generating || s.loadingHistory) && (
          <section className="vs-history">
            <h2 ref={s.chatBottomRef}>Audio History</h2>
            <YourVoiceFeed
              {...s}
              handleReuseSettings={(item) => {
                open(item.mode || 'tts');
                s.handleReuseSettings(item);
                editor.current.scrollIntoView({ block: 'nearest' });
              }}
            />
          </section>
        )}
      </div>
    </div>
  );
}
