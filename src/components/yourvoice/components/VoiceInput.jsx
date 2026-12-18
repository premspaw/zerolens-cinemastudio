import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload, X } from 'lucide-react';

function Clip({ file, remove }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return (
    <div>
      <div className="vs-line vs-between">
        <small>{file.name}</small>
        <button aria-label={'Remove ' + file.name} onClick={remove}>
          <X />
        </button>
      </div>
      <audio controls preload="metadata" src={url || undefined} />
    </div>
  );
}

export default function VoiceInput({
  files,
  setFiles,
  recording,
  setRecording,
  maxFiles = 1,
  maxSec,
  video = false,
}) {
  const [error, setError] = useState('');
  const [elapsed, time] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const meterRafRef = useRef(null);
  const audioCtxRef = useRef(null);
  const input = useRef(null);
  const session = useRef(null);

  function release() {
    const current = session.current;
    session.current = null;
    clearInterval(current?.timer);
    current?.stream?.getTracks().forEach((t) => t.stop());
    cancelAnimationFrame(meterRafRef.current);
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  }
  useEffect(() => release, []);

  function add(list) {
    if (list.some((f) => f.size > 25 * 1024 * 1024 || !f.size))
      return setError('Choose a nonempty file up to 25 MB.');
    if (files.length + list.length > maxFiles) return setError('Choose up to ' + maxFiles + ' samples.');
    setError('');
    setFiles([...files, ...list]);
  }

  async function start() {
    if (session.current) return;
    const current = {};
    session.current = current;
    setRecording(true);
    setError('');
    time(0);
    setMicLevel(0);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session.current !== current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      current.stream = stream;
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => {
        if (current !== session.current) return;
        release();
        setRecording(false);
        setError('Recording failed. Try again or upload audio.');
      };
      recorder.onstop = () => {
        if (current !== session.current) return;
        release();
        setRecording(false);
        const type = chunks[0]?.type || recorder.mimeType || 'audio/webm';
        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        add([new File(chunks, 'Recording.' + ext, { type })]);
      };
      // Live mic RMS level meter so muted mics are immediately visible
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          src.connect(analyser);
          const data = new Uint8Array(analyser.fftSize);
          const tick = () => {
            analyser.getByteTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i += 1) {
              const v = (data[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / data.length);
            setMicLevel(Math.min(100, Math.round(rms * 380)));
            meterRafRef.current = requestAnimationFrame(tick);
          };
          meterRafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // non-blocking if AudioContext unavailable
      }

      current.recorder = recorder;
      recorder.start(250);
      const started = Date.now();
      current.timer = setInterval(() => {
        const seconds = Math.floor((Date.now() - started) / 1000);
        time(seconds);
        if (seconds >= maxSec && recorder.state === 'recording') recorder.stop();
      }, 250);
    } catch {
      if (current !== session.current) return;
      release();
      setRecording(false);
      setError('Microphone unavailable. Allow microphone access or upload a file.');
    }
  }
  function stop() {
    const rec = session.current?.recorder;
    if (!rec) {
      release();
      setRecording(false);
    } else if (rec.state === 'recording') rec.stop();
  }
  return (
    <div className="vs-stack">
      {files.length < maxFiles && (
        <div className="vs-line">
          <button className="vs-record" aria-pressed={recording} onClick={recording ? stop : start}>
            {recording ? (
              <>
                <Square />
                Stop ? {elapsed}s <meter aria-label="Mic level" value={micLevel} max="100" />
              </>
            ) : (
              <>
                <Mic />
                Record
              </>
            )}
          </button>
          {!recording && (
            <button onClick={() => input.current.click()}>
              <Upload />
              Upload
            </button>
          )}
          <input
            hidden
            type="file"
            multiple={maxFiles > 1}
            accept={video ? 'audio/*,video/mp4,video/quicktime,video/webm' : 'audio/*'}
            ref={input}
            onChange={(e) => {
              add(Array.from(e.target.files));
              e.target.value = '';
            }}
          />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {files.map((file, i) => (
        <Clip
          key={i}
          file={file}
          remove={() => {
            if (!recording) setFiles(files.filter((_, j) => j !== i));
          }}
        />
      ))}
    </div>
  );
}
