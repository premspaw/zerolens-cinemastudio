export interface VoiceDirectorOptions {
  rate?: number;
  pitch?: number;
  volume?: number;
  lang?: string;
}

class VoiceDirectorService {
  private synth: SpeechSynthesis | null = null;
  private audioCtx: AudioContext | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private sessionId = "";
  private isMuted = false;
  private lastSpokenText = "";
  private lastSpokenTime = 0;
  private unlocked = false;
  private speaking = false;
  private listeners = new Set<(isSpeaking: boolean) => void>();
  private bestVoice: SpeechSynthesisVoice | null = null;
  private audioCache = new Map<string, string>();
  private decodedBufferCache = new Map<string, AudioBuffer>();
  private preloadingClips = false;
  private activePcmSources = new Set<AudioBufferSourceNode>();
  private nextPcmTime = 0;
  private lastPcmEnqueuedAt = 0;
  private ttsReqId = 0;
  private finishScriptLine: (() => void) | null = null;

  constructor() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      this.synth = window.speechSynthesis;
      this.loadVoices();
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => this.loadVoices();
      }
    }
  }

  public setSession(session: string) {
    this.sessionId = session;
  }

  private initAudioContext() {
    if (typeof window === "undefined") return null;
    if (!this.audioCtx || this.audioCtx.state === "closed") {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
        this.nextPcmTime = 0;
      }
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private loadVoices() {
    if (!this.synth) return;
    try {
      const voices = this.synth.getVoices();
      if (!voices || voices.length === 0) return;
      this.bestVoice =
        voices.find(
          (v) =>
            (v.name.includes("Natural") ||
              v.name.includes("Google") ||
              v.name.includes("Samantha") ||
              v.name.includes("Daniel") ||
              v.name.includes("Karen") ||
              v.name.includes("Arthur") ||
              v.name.includes("Siri")) &&
            v.lang.startsWith("en")
        ) ||
        voices.find((v) => v.lang.startsWith("en")) ||
        voices[0] ||
        null;
    } catch {
      // ignore
    }
  }

  public subscribe(listener: (isSpeaking: boolean) => void) {
    this.listeners.add(listener);
    listener(this.speaking);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(isSpeaking: boolean) {
    this.speaking = isSpeaking;
    this.listeners.forEach((l) => l(isSpeaking));
  }

  public unlock() {
    const ctx = this.initAudioContext();
    if (ctx) {
      try {
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
        // Play a 1-sample silent buffer so iOS Safari / Android Chrome unlock Web Audio immediately
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // ignore
      }
    }
    if (this.unlocked || !this.synth) return;
    try {
      const u = new SpeechSynthesisUtterance("");
      u.volume = 0.01;
      this.synth.speak(u);
      this.unlocked = true;
    } catch {
      // ignore
    }
  }

  public isPcmPlaying(): boolean {
    return this.activePcmSources.size > 0;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted) {
      this.stop();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public getIsSpeaking(): boolean {
    return this.speaking;
  }

  public waitUntilIdle(timeoutMs = 3500): Promise<void> {
    if (!this.speaking || this.isMuted) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        unsub();
        resolve();
      };
      const unsub = this.subscribe((isSpk) => {
        if (!isSpk) finish();
      });
      const timer = setTimeout(finish, timeoutMs);
    });
  }

  /**
   * Stop ANY audio immediately (HTML5 Audio, Streaming PCM Queue, and Web SpeechSynthesis)
   * Enforces strict single-flight audio channel so two voices NEVER overlap!
   */
  public stop() {
    this.ttsReqId += 1;
    this.finishScriptLine?.();
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }

    for (const src of this.activePcmSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    this.activePcmSources.clear();
    this.nextPcmTime = 0;

    if (this.synth) {
      try {
        this.synth.cancel();
      } catch {
        // ignore
      }
    }

    this.notify(false);
  }

  public readScriptLine(text: string, onFinish: (error?: string) => void, lang?: string) {
    this.stop();
    const synth = this.synth;
    if (!synth) {
      onFinish("Script audio is unavailable in this browser.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.92;
    if (lang) utterance.lang = lang;

    const finish = (error?: string) => {
      if (this.finishScriptLine !== finish) return;
      this.finishScriptLine = null;
      this.notify(false);
      onFinish(error);
    };

    this.finishScriptLine = finish;
    utterance.onstart = () => {
      if (this.finishScriptLine === finish) this.notify(true);
    };
    utterance.onend = () => finish();
    utterance.onerror = ({ error }) => {
      finish(error === "canceled" || error === "interrupted" ? undefined : "Could not play the script. Check your audio output and tap Script Audio to retry.");
    };
    try {
      synth.speak(utterance);
    } catch {
      finish("Could not play the script. Check your audio output and tap Script Audio to retry.");
    }
    return () => {
      if (this.finishScriptLine === finish) this.stop();
    };
  }

  /**
   * Sub-second streaming PCM audio playback from Gemini 3.8 Live / 3.5 Live Translate.
   * Schedules 16-bit little-endian PCM chunks back-to-back on AudioContext.
   */
  public enqueuePcmChunk(base64Pcm: string, sampleRate = 24000) {
    if (this.isMuted || !base64Pcm) return;
    const ctx = this.initAudioContext();
    if (!ctx) return;
    this.lastPcmEnqueuedAt = Date.now();
    this.ttsReqId += 1;

    // Cancel any legacy SpeechSynthesis or HTML5 Audio so voices never overlap
    if (this.currentAudio) {
      try { this.currentAudio.pause(); } catch {}
      this.currentAudio = null;
    }
    if (this.synth) {
      try { this.synth.cancel(); } catch {}
    }

    try {
      const binStr = atob(base64Pcm);
      const len = binStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      const int16 = new Int16Array(bytes.buffer);
      if (int16.length === 0) return;

      const audioBuffer = ctx.createBuffer(1, int16.length, sampleRate);
      const channel = audioBuffer.getChannelData(0);
      for (let i = 0; i < int16.length; i++) {
        channel[i] = int16[i] / 32768;
      }

      const schedule = () => {
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);

        const now = ctx.currentTime;
        const startTime = Math.max(now + 0.01, this.nextPcmTime);
        this.nextPcmTime = startTime + audioBuffer.duration;

        this.activePcmSources.add(source);
        this.notify(true);

        source.onended = () => {
          this.activePcmSources.delete(source);
          if (this.activePcmSources.size === 0 && ctx.currentTime >= this.nextPcmTime - 0.05) {
            this.notify(false);
          }
        };

        source.start(startTime);
      };

      if (ctx.state === "suspended") {
        ctx.resume().then(schedule).catch(() => {});
      } else {
        schedule();
      }
    } catch {
      // ignore decode error
    }
  }

  /**
   * Synthesize crisp, punchy audio beeps for countdowns & beat transitions
   * Can be heard across 8 feet loud and clear even before voice synthesis speaks!
   */
  public playCountdownTone(step: number) {
    if (this.isMuted) return;
    const ctx = this.initAudioContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;
      if (step > 0) {
        // High crisp pip for 3, 2, 1
        osc.frequency.setValueAtTime(587.33, now); // D5
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.16);
      } else {
        // Bright energetic "Action!" chime chord
        osc.frequency.setValueAtTime(880, now); // A5
        gain.gain.setValueAtTime(0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.42);
      }
    } catch {
      // ignore
    }
  }

  public playBeatAdvanceTone() {
    if (this.isMuted) return;
    const ctx = this.initAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.frequency.setValueAtTime(659.25, now); // E5
      osc2.frequency.setValueAtTime(987.77, now + 0.08); // B5

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.15);
      osc2.start(now + 0.08);
      osc2.stop(now + 0.35);
    } catch {
      // ignore
    }
  }

  public async playAudioUrl(url: string): Promise<void> {
    if (this.isMuted || !url) return;
    this.stop(); // Stop any previous speech immediately
    return new Promise((resolve) => {
      try {
        const audio = new Audio(url);
        this.currentAudio = audio;
        this.notify(true);
        audio.onended = () => {
          this.currentAudio = null;
          this.notify(false);
          resolve();
        };
        audio.onerror = () => {
          this.currentAudio = null;
          this.notify(false);
          resolve();
        };
        audio.play().catch(() => {
          this.currentAudio = null;
          this.notify(false);
          resolve();
        });
      } catch {
        resolve();
      }
    });
  }

  public playCutTone() {
    if (this.isMuted) return;
    const ctx = this.initAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.4);
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.46);
    } catch {
      // ignore
    }
  }

  /**
   * Single-flight speech generator:
   * First cancels any prior speech/audio so only ONE voice speaks at any given time.
   */
  public speak(
    text: string,
    priority: "immediate" | "advice" | "cue" = "advice",
    options?: VoiceDirectorOptions
  ) {
    if (!text.trim() || this.isMuted) return;

    const now = Date.now();
    const cleanText = text.trim();

    // Debounce advice cues so it doesn't spam similar instructions
    if (priority === "advice") {
      if (now - this.lastSpokenTime < 5000) return;
      if (cleanText === this.lastSpokenText && now - this.lastSpokenTime < 12000) return;
    }

    // Always stop previous audio immediately on new speech!
    this.stop();

    this.lastSpokenText = cleanText;
    this.lastSpokenTime = now;

    // Speak locally with SpeechSynthesis
    if (!this.synth) return;
    try {
      if (!this.bestVoice) this.loadVoices();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = options?.rate ?? (priority === "immediate" ? 1.08 : 1.02);
      utterance.pitch = options?.pitch ?? 1.0;
      utterance.volume = options?.volume ?? 1.0;
      utterance.lang = options?.lang ?? (this.bestVoice?.lang || "en-US");
      if (this.bestVoice) {
        utterance.voice = this.bestVoice;
      }

      utterance.onstart = () => {
        this.notify(true);
      };
      utterance.onend = () => {
        this.notify(false);
      };
      utterance.onerror = () => {
        this.notify(false);
      };

      this.synth.speak(utterance);
    } catch {
      this.notify(false);
    }
  }

  /**
   * Vertex AI Gemini 3.8 Flash TTS Voice Director:
   * Calls /api/mobile-director/tts to speak in studio-quality voice.
   * If offline or fails, falls back to clean single-channel speak().
   */
  public async speakVertex(
    text: string,
    session?: string,
    voiceName = "Kore",
    allowInterrupt = true
  ): Promise<boolean> {
    if (this.isMuted || !text.trim()) return false;
    if (
      !allowInterrupt &&
      (this.isPcmPlaying() ||
        this.speaking ||
        Boolean(this.currentAudio) ||
        Date.now() - this.lastPcmEnqueuedAt < 2800)
    ) {
      return false;
    }

    const targetSession = session || this.sessionId;
    if (!targetSession) {
      this.speak(text, allowInterrupt ? "immediate" : "advice");
      return false;
    }

    const cleanText = text.trim();
    if (allowInterrupt) {
      this.stop(); // Stop any currently playing audio immediately for high-priority speech
    }
    const reqId = ++this.ttsReqId;

    // Check in-memory audio cache
    const cacheKey = `${voiceName}:${cleanText}`;
    const cachedUrl = this.audioCache.get(cacheKey);
    if (cachedUrl) {
      try {
        if (allowInterrupt) this.stop();
        const audio = new Audio(cachedUrl);
        this.currentAudio = audio;
        this.notify(true);
        audio.onended = () => {
          this.currentAudio = null;
          this.notify(false);
        };
        audio.onerror = () => {
          this.currentAudio = null;
          this.notify(false);
        };
        await audio.play();
        return true;
      } catch {
        // continue to network fetch
      }
    }

    try {
      const res = await fetch(`/api/mobile-director/tts?session=${encodeURIComponent(targetSession)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanText, voiceName }),
      });
      if (!res.ok) throw new Error("Vertex TTS request failed");
      const data = await res.json();
      if (!data?.audioUrl) throw new Error("No audio URL returned");

      this.audioCache.set(cacheKey, data.audioUrl);

      // If another voice or Gemini Live PCM started while the HTTP request was in flight, do not cut it off!
      if (
        reqId !== this.ttsReqId ||
        (!allowInterrupt &&
          (this.isPcmPlaying() ||
            this.speaking ||
            Boolean(this.currentAudio) ||
            Date.now() - this.lastPcmEnqueuedAt < 2800))
      ) {
        return false;
      }

      if (allowInterrupt) {
        this.stop();
      }

      const audio = new Audio(data.audioUrl);
      this.currentAudio = audio;
      this.notify(true);
      audio.onended = () => {
        this.currentAudio = null;
        this.notify(false);
      };
      audio.onerror = () => {
        this.currentAudio = null;
        this.notify(false);
      };
      await audio.play();
      return true;
    } catch {
      if (reqId === this.ttsReqId) {
        this.notify(false);
        this.speak(cleanText, allowInterrupt ? "immediate" : "advice");
      }
      return false;
    }
  }

  /**
   * Background pre-warm of the finite Phase 1 framing voice clips into decoded
   * Web Audio AudioBuffers so fast local framing cues trigger with zero latency.
   */
  public preloadFramingClips(session?: string) {
    const targetSession = session || this.sessionId;
    if (!targetSession || this.preloadingClips) return;
    this.preloadingClips = true;

    const phrases = [
      "I can't see you. Hold the phone at eye level.",
      "Too dark. Face a window or a light.",
      "The light is behind you. Turn so it falls on your face.",
      "Come a little closer.",
      "Move back a little.",
      "Move a little to your right.",
      "Move a little to your left.",
      "Lower the phone a little.",
      "Raise the phone a little.",
      "Look straight at the lens.",
      "Look straight into the camera lens.",
      "Everything is set",
    ];

    void (async () => {
      const ctx = this.initAudioContext();
      if (!ctx) return;
      const batchSize = 4;
      for (let i = 0; i < phrases.length; i += batchSize) {
        const batch = phrases.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (phrase) => {
            if (this.decodedBufferCache.has(phrase)) return;
            try {
              const res = await fetch(
                `/api/mobile-director/tts?session=${encodeURIComponent(targetSession)}`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ text: phrase, voiceName: "Kore" }),
                }
              );
              if (!res.ok) return;
              const data = await res.json();
              if (!data?.audioUrl) return;
              this.audioCache.set(`Kore:${phrase}`, data.audioUrl);
              const audioRes = await fetch(data.audioUrl);
              if (!audioRes.ok) return;
              const arr = await audioRes.arrayBuffer();
              const decoded = await ctx.decodeAudioData(arr);
              this.decodedBufferCache.set(phrase, decoded);
            } catch {
              // Ignore individual clip error
            }
          })
        );
      }
    })();
  }

  /**
   * Instant zero-network playback of a pre-warmed Kore framing clip.
   * Never cuts off an active streaming Gemini Live voice for advice cues,
   * and uses studio Kore TTS instead of robotic SpeechSynthesis if cache is still warming.
   */
  public speakInstantCue(
    text: string,
    priority: "immediate" | "advice" = "advice"
  ) {
    const cleanText = text.trim();
    if (!cleanText || this.isMuted) return;

    const now = Date.now();
    if (priority === "advice") {
      // Never cut off an active or recently-streaming studio voice
      if (
        this.isPcmPlaying() ||
        this.speaking ||
        Boolean(this.currentAudio) ||
        now - this.lastPcmEnqueuedAt < 2800
      ) {
        return;
      }
      if (now - this.lastSpokenTime < 4200) return;
      if (cleanText === this.lastSpokenText && now - this.lastSpokenTime < 9000) return;
    }

    const buf = this.decodedBufferCache.get(cleanText);
    const ctx = buf ? this.initAudioContext() : null;
    if (buf && ctx) {
      try {
        this.stop();
        this.lastSpokenText = cleanText;
        this.lastSpokenTime = now;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        this.nextPcmTime = ctx.currentTime + buf.duration;
        this.activePcmSources.add(src);
        this.notify(true);
        src.onended = () => {
          this.activePcmSources.delete(src);
          if (this.activePcmSources.size === 0) {
            this.nextPcmTime = 0;
            this.notify(false);
          }
        };
        if (ctx.state === "suspended") {
          ctx.resume().then(() => src.start(0)).catch(() => {});
        } else {
          src.start(0);
        }
        return;
      } catch {
        // Fallback below
      }
    }

    // Cache still warming: use non-interrupting studio Kore TTS for advice, or immediate for ready
    this.lastSpokenText = cleanText;
    this.lastSpokenTime = now;
    void this.speakVertex(cleanText, undefined, "Kore", priority === "immediate");
  }
}

export const voiceDirector = new VoiceDirectorService();
