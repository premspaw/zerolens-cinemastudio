// @refresh reset
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAppStore } from '../../../store';
import { getApiUrl } from '../../../config/apiConfig';
import { useShorts } from '../../../hooks/useShorts';
import { supabase } from '../../../lib/supabase';
import {
  VOICES,
  LANGUAGES,
  Z_EDITOR_LANGUAGES,
  Z_EDITOR_VOICES,
  VOICE_LANG_TO_SPOKEN,
  voiceLangOf,
} from '../yourVoiceConstants';
import { calculateVoiceShorts } from '../../../config/shortsConfig';
import { canAccessStudioFeature, FEATURE_MIN_TIER } from '../../../config/planTiers';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';

export function useYourVoiceStudio() {
  const { userProfile } = useAppStore();
  const showToast = useAppStore((state) => state.showToast);
  const { shorts, refresh: refreshShorts, isAdmin } = useShorts();

  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);

  // Studio mode & TTS engine
  const [studioMode, setStudioMode] = useState('tts'); // 'tts' | 'clone' | 'voice-changer' | 'sfx' | 'audio-isolation'
  const [ttsEngine, setTtsEngine] = useState('gemini'); // Default to Google Voices (Z Editor catalog) so everyone gets instant high-craft speech
  const [downloadingId, setDownloadingId] = useState(null);

  // Prompt & Google TTS (Z Editor Character + Language) state
  const [prompt, setPrompt] = useState('');
  const [voiceName, setVoiceNameState] = useState('EN-IN'); // Z Editor voice ID (e.g. 'EN-IN', 'TE-SHRUTI', 'HI-VIHAAN', 'GEMINI-PUCK')
  const [selectedVoiceLang, setSelectedVoiceLangState] = useState('EN-IN');
  const [model, setModel] = useState('gemini-3.8-flash-tts');
  const [selectedStyle, setSelectedStyle] = useState('Default');
  const [selectedPace, setSelectedPace] = useState('Default');
  const [selectedAccent, setSelectedAccent] = useState('Neutral');
  const [selectedLanguage, setSelectedLanguage] = useState('English');

  // ElevenLabs + MAYA Voice Clone state
  const [elevenLabsConfigured, setElevenLabsConfigured] = useState(true);
  const [elevenLabsVoices, setElevenLabsVoices] = useState([]);
  const [clonedVoices, setClonedVoices] = useState([]);
  const [mayaConfigured, setMayaConfigured] = useState(true);
  const [mayaClonedVoices, setMayaClonedVoices] = useState([]);
  const [loadingElevenVoices, setLoadingElevenVoices] = useState(false);
  const [selectedElevenVoiceId, setSelectedElevenVoiceId] = useState('21m00Tcm4TlvDq8ikWAM'); // Rachel default
  const [elevenModelId, setElevenModelId] = useState('eleven_multilingual_v2');
  const [elevenStability, setElevenStability] = useState(0.5);
  const [elevenSimilarity, setElevenSimilarity] = useState(0.75);
  const [elevenStyle, setElevenStyle] = useState(0.0);
  const [elevenSpeakerBoost, setElevenSpeakerBoost] = useState(true);
  const [elevenSpeed, setElevenSpeed] = useState(1.0);

  // ElevenLabs SFX & Voice Changer config
  const [sfxDuration, setSfxDuration] = useState(''); // '' = Auto
  const [sfxPromptInfluence, setSfxPromptInfluence] = useState(0.3);
  const [stsModelId, setStsModelId] = useState('eleven_multilingual_sts_v2');
  const [stsRemoveNoise, setStsRemoveNoise] = useState(false);

  // Execution & conversation state
  const [generating, setGenerating] = useState(false);
  const [generatingShortsQuote, setGeneratingShortsQuote] = useState(0.5);
  const [cloning, setCloning] = useState(false);
  const [history, setHistory] = useState(() => {
    try {
      const uid = userProfile?.id;
      const saved = uid ? localStorage.getItem(`yourvoice_history_${uid}`) : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch { /* ignore */ }
    return [];
  });
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Audio playback state
  const [playingId, setPlayingId] = useState(null);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [playingPreviewId, setPlayingPreviewId] = useState(null);

  // Chat bar inline popovers & settings state
  const [genderFilter, setGenderFilter] = useState('all'); // 'all' | 'Female' | 'Male' | 'Cloned'
  const [isVoicePickerOpen, setIsVoicePickerOpen] = useState(false);
  const [voiceSearchQuery, setVoiceSearchQuery] = useState('');
  const [showMoreDirectives, setShowMoreDirectives] = useState(false);

  // Full Settings Modal State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState('voice'); // 'voice' | 'director'

  // Refs for stable callbacks & throttled progress updates
  const textareaRef = useRef(null);
  const chatBottomRef = useRef(null);
  const voicePickerRef = useRef(null);
  const currentAudioElementRef = useRef(null);
  const previewAudioRef = useRef(null);
  const playingIdRef = useRef(null);
  const playbackRateRef = useRef(1);
  const lastProgressTickRef = useRef(0);

  useEffect(() => {
    playingIdRef.current = playingId;
  }, [playingId]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  // Select a Z Editor voice ID (or legacy raw Gemini voice name) and sync language
  const setVoiceName = useCallback((nextIdOrName) => {
    const clean = String(nextIdOrName || 'EN-IN').trim();
    const byId = Z_EDITOR_VOICES.find((v) => v.id === clean);
    if (byId) {
      setVoiceNameState(byId.id);
      setSelectedVoiceLangState(byId.lang);
      if (byId.spokenLanguage) {
        setSelectedLanguage(byId.spokenLanguage);
      }
      return;
    }
    // Legacy raw Gemini prebuilt name like 'Kore' or 'Puck' -> map to GEMINI-*
    const byGeminiChar = Z_EDITOR_VOICES.find(
      (v) => v.id === `GEMINI-${clean.toUpperCase()}` || v.characterName.toLowerCase() === clean.toLowerCase()
    );
    if (byGeminiChar) {
      setVoiceNameState(byGeminiChar.id);
      setSelectedVoiceLangState(byGeminiChar.lang);
      if (byGeminiChar.spokenLanguage) {
        setSelectedLanguage(byGeminiChar.spokenLanguage);
      }
      return;
    }
    setVoiceNameState(clean);
    setSelectedVoiceLangState(voiceLangOf(clean));
  }, []);

  // Select a Z Editor language group (e.g. 'TE', 'HI', 'KN', 'TA', 'ML', 'EN-IN', 'EN-US', 'GEMINI')
  const setSelectedVoiceLang = useCallback((langId) => {
    setSelectedVoiceLangState(langId);
    const firstInLang = Z_EDITOR_VOICES.find(
      (v) => v.lang === langId && (genderFilter === 'all' || genderFilter === 'Cloned' || v.gender === genderFilter)
    ) || Z_EDITOR_VOICES.find((v) => v.lang === langId);
    if (firstInLang) {
      setVoiceNameState(firstInLang.id);
    }
    const mappedSpoken = VOICE_LANG_TO_SPOKEN[langId];
    if (mappedSpoken) {
      setSelectedLanguage(mappedSpoken);
    }
  }, [genderFilter]);

  const getAuthToken = useCallback(async () => {
    const session = await supabase.auth.getSession();
    return session.data.session?.access_token || '';
  }, []);

  // Close voice picker when clicking outside
  useEffect(() => {
    if (!isVoicePickerOpen) return undefined;
    function handleClickOutside(event) {
      if (voicePickerRef.current && !voicePickerRef.current.contains(event.target)) {
        setIsVoicePickerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isVoicePickerOpen]);

  // Auto-scroll chat to bottom on updates
  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      if (chatBottomRef.current) {
        chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }, 80);
  }, []);

  // Fetch ElevenLabs voices + user's cloned voices
  const refreshElevenLabsVoices = useCallback(async (force = false) => {
    setLoadingElevenVoices(true);
    try {
      const accessToken = await getAuthToken();
      const resp = await fetch(getApiUrl(`/api/elevenlabs/voices${force ? '?refresh=1' : ''}`), {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      const data = await resp.json();
      if (resp.ok) {
        setElevenLabsConfigured(Boolean(data.configured));
        const premade = Array.isArray(data.voices) ? data.voices : [];
        const clones = Array.isArray(data.clonedVoices) ? data.clonedVoices : [];
        setElevenLabsVoices(premade);
        setClonedVoices(clones);

        const combined = [...clones, ...premade];
        if (combined.length > 0 && !combined.some((v) => v.voice_id === selectedElevenVoiceId)) {
          setSelectedElevenVoiceId(combined[0].voice_id);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch ElevenLabs voices:', err);
    } finally {
      setLoadingElevenVoices(false);
    }
  }, [getAuthToken, selectedElevenVoiceId]);

  // Fetch MAYA (Vivix) cloned voices
  const refreshMayaVoices = useCallback(async () => {
    try {
      const resp = await fetch(getApiUrl('/api/maya-voice/voices'));
      const data = await resp.json().catch(() => ({}));
      if (resp.ok) {
        setMayaConfigured(Boolean(data.configured));
        setMayaClonedVoices(Array.isArray(data.clonedVoices) ? data.clonedVoices : []);
      }
    } catch (err) {
      console.warn('Failed to fetch MAYA voices:', err);
    }
  }, []);

  useEffect(() => {
    refreshElevenLabsVoices(false);
    refreshMayaVoices();
  }, [userProfile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load history from R2 per user with instant localStorage hydration first
  useEffect(() => {
    if (userProfile?.id) {
      try {
        const cached = localStorage.getItem(`yourvoice_history_${userProfile.id}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setHistory((prev) => (prev.length === 0 ? parsed : prev));
          }
        }
      } catch {
        // ignore cache parse errors
      }
    }

    const fetchHistory = async () => {
      setLoadingHistory(true);
      try {
        const accessToken = await getAuthToken();
        const resp = await fetch(getApiUrl(`/api/voice-history?userId=${userProfile?.id || ''}`), {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const data = await resp.json();
        if (resp.ok && data.history) {
          const normalized = data.history.map((item) => ({
            ...item,
            url: item.url || item.audioUrl || '',
          }));
          const ordered = [...normalized].reverse();
          setHistory(ordered);
          if (userProfile?.id) {
            localStorage.setItem(`yourvoice_history_${userProfile.id}`, JSON.stringify(ordered));
          }
          return;
        }
      } catch (err) {
        console.warn('Failed to fetch voice history from R2, falling back to local storage:', err);
      } finally {
        setLoadingHistory(false);
      }

      try {
        const histKey = userProfile?.id ? `yourvoice_history_${userProfile.id}` : null;
        const savedHistory = histKey ? localStorage.getItem(histKey) : null;
        if (savedHistory) {
          setHistory(JSON.parse(savedHistory));
        }
      } catch (err) {
        console.error('Failed to load voice generation history:', err);
      }
    };

    fetchHistory();
  }, [userProfile?.id, getAuthToken]);

  // Cleanup active audio on unmount
  useEffect(() => {
    return () => {
      if (currentAudioElementRef.current) currentAudioElementRef.current.pause();
      if (previewAudioRef.current) previewAudioRef.current.pause();
    };
  }, []);

  const insertTag = useCallback((tag) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setPrompt((prev) => (prev ? `${prev} ${tag} ` : `${tag} `));
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const before = text.substring(0, start);
    const after = text.substring(end, text.length);

    setPrompt(before + tag + ' ' + after);

    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + tag.length + 1;
    }, 40);
  }, []);

  // All ElevenLabs voices combined (clones first)
  const allElevenLabsVoices = useMemo(
    () => [...clonedVoices, ...elevenLabsVoices],
    [clonedVoices, elevenLabsVoices]
  );

  const currentElevenVoiceObj = useMemo(
    () => allElevenLabsVoices.find((v) => v.voice_id === selectedElevenVoiceId) || allElevenLabsVoices[0] || null,
    [allElevenLabsVoices, selectedElevenVoiceId]
  );

  const currentGeminiVoiceObj = useMemo(() => {
    return (
      Z_EDITOR_VOICES.find((v) => v.id === voiceName) ||
      Z_EDITOR_VOICES.find((v) => v.characterName.toLowerCase() === String(voiceName || '').toLowerCase()) ||
      Z_EDITOR_VOICES[0]
    );
  }, [voiceName]);

  const activeGoogleLangObj = useMemo(() => {
    return Z_EDITOR_LANGUAGES.find((l) => l.id === selectedVoiceLang) || Z_EDITOR_LANGUAGES[0];
  }, [selectedVoiceLang]);

  // Unified active voice display object for Header / Composer
  const currentVoiceObj = useMemo(() => {
    if (studioMode === 'sfx') {
      return { name: 'ElevenLabs SFX', gender: 'SFX', category: 'sfx' };
    }
    if (studioMode === 'audio-isolation') {
      return { name: 'Voice Isolator', gender: 'Clean', category: 'isolation' };
    }
    if (studioMode === 'voice-changer' || ttsEngine === 'elevenlabs') {
      return currentElevenVoiceObj || { name: 'Rachel', gender: 'Female', category: 'premade' };
    }
    return {
      ...currentGeminiVoiceObj,
      name: `${currentGeminiVoiceObj.characterName} (${currentGeminiVoiceObj.langLabel})`,
    };
  }, [studioMode, ttsEngine, currentElevenVoiceObj, currentGeminiVoiceObj]);

  const activeVoiceDisplayName = useMemo(() => {
    if (studioMode === 'sfx' || studioMode === 'audio-isolation') return currentVoiceObj.name;
    if (studioMode === 'voice-changer' || ttsEngine === 'elevenlabs') {
      return currentElevenVoiceObj?.name || 'Rachel';
    }
    return `${currentGeminiVoiceObj.flag} ${currentGeminiVoiceObj.characterName} · ${currentGeminiVoiceObj.langLabel}`;
  }, [studioMode, ttsEngine, currentVoiceObj, currentElevenVoiceObj, currentGeminiVoiceObj]);

  const estimatedShorts = useMemo(() => {
    return calculateVoiceShorts({
      mode: studioMode,
      engine: ttsEngine,
      text: prompt,
      model: ttsEngine === 'elevenlabs' ? elevenModelId : model,
      durationSeconds: sfxDuration,
      fileBytes: 0,
    });
  }, [studioMode, ttsEngine, prompt, model, elevenModelId, sfxDuration]);

  const getEstimatedShorts = useCallback((override = {}) => {
    if (!override || Object.keys(override).length === 0) return estimatedShorts;
    return calculateVoiceShorts({
      mode: override.mode ?? studioMode,
      engine: override.engine ?? ttsEngine,
      text: override.text ?? prompt,
      model: override.model ?? (ttsEngine === 'elevenlabs' ? elevenModelId : model),
      durationSeconds: override.durationSeconds ?? sfxDuration,
      fileBytes: override.fileBytes ?? 0,
    });
  }, [estimatedShorts, studioMode, ttsEngine, prompt, model, elevenModelId, sfxDuration]);

  // Audio Playback Handler for Chat items (stable ref-driven so YourVoiceFeed stays memoized)
  const handlePlayAudio = useCallback((id, url) => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPlayingPreviewId(null);
    }

    if (playingIdRef.current === id) {
      if (currentAudioElementRef.current) currentAudioElementRef.current.pause();
      setPlayingId(null);
      return;
    }

    if (currentAudioElementRef.current) currentAudioElementRef.current.pause();

    const audio = new Audio(url);
    audio.playbackRate = playbackRateRef.current;
    currentAudioElementRef.current = audio;
    setPlaybackProgress(0);

    audio.addEventListener('timeupdate', () => {
      const now = performance.now();
      if (now - lastProgressTickRef.current < 100) return; // Throttle UI updates to 10Hz
      lastProgressTickRef.current = now;
      if (audio.duration) {
        setPlaybackProgress((audio.currentTime / audio.duration) * 100);
      }
    });

    audio.addEventListener('ended', () => {
      setPlayingId(null);
      setPlaybackProgress(0);
    });

    audio.play()
      .then(() => setPlayingId(id))
      .catch((err) => {
        console.error('Audio play error:', err);
        setPlayingId(null);
        if (showToast) showToast('Playback failed. Please try downloading the audio.', 'error');
      });
  }, [showToast]);

  const appendAndPlay = useCallback((newItem, successMsg) => {
    setHistory((prev) => {
      const updated = [...prev, newItem];
      try {
        const histKey = userProfile?.id ? `yourvoice_history_${userProfile.id}` : null;
        if (histKey) localStorage.setItem(histKey, JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
      return updated;
    });
    if (showToast) showToast(successMsg, 'success');
    scrollToBottom();
    setTimeout(() => {
      handlePlayAudio(newItem.id, newItem.url);
    }, 250);
  }, [userProfile?.id, showToast, scrollToBottom, handlePlayAudio]);

  // Primary Generate (Google Z-Editor TTS, ElevenLabs TTS, or ElevenLabs SFX)
  const handleGenerate = async () => {
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'yourvoice' })) return;
    if (!prompt.trim()) {
      if (showToast) {
        showToast(
          studioMode === 'sfx'
            ? 'Please describe the sound effect to generate.'
            : 'Please enter text to synthesize speech.',
          'error'
        );
      }
      return;
    }

    const estShorts = estimatedShorts;
    if (!isAdmin && shorts < estShorts) {
      if (showToast) showToast(`Insufficient balance. Requires ~${estShorts}⚡ shorts.`, 'error');
      return;
    }

    setGeneratingShortsQuote(estShorts);
    setGenerating(true);
    scrollToBottom();

    try {
      const accessToken = await getAuthToken();

      // 1. ElevenLabs Sound Effects mode
      if (studioMode === 'sfx') {
        if (!canAccessStudioFeature('elevenlabs_tts_sfx', userProfile, isAdmin)) {
          const rule = FEATURE_MIN_TIER.elevenlabs_tts_sfx;
          if (showToast) showToast(`${rule.label} is unlocked on ${rule.planName} (${rule.priceInr} / ${rule.priceUsd}) and above.`, 'error');
          useAppStore.getState().setActiveTab?.('pricing');
          return;
        }
        const resp = await fetch(getApiUrl('/api/elevenlabs/sfx'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            prompt: prompt.trim(),
            durationSeconds: sfxDuration === '' ? null : Number(sfxDuration),
            promptInfluence: sfxPromptInfluence,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Sound effect generation failed.');

        if (typeof data.newBalance === 'number') {
          useAppStore.setState({ userShorts: data.newBalance });
        }
        setPrompt('');
        const chargedMsg = data.creditsCharged ? ` (${data.creditsCharged}⚡ Shorts deducted)` : '';
        appendAndPlay(
          {
            ...data,
            id: data.id || `el_sfx_${Date.now()}`,
            url: data.url,
            provider: 'elevenlabs',
            mode: 'sfx',
          },
          `Sound effect generated!${chargedMsg}`
        );
        return;
      }

      // 2. ElevenLabs Text-to-Speech
      if (ttsEngine === 'elevenlabs') {
        if (!canAccessStudioFeature('elevenlabs_tts_sfx', userProfile, isAdmin)) {
          const rule = FEATURE_MIN_TIER.elevenlabs_tts_sfx;
          if (showToast) showToast(`${rule.label} is unlocked on ${rule.planName} (${rule.priceInr} / ${rule.priceUsd}) and above. Switched to Google Studio Voices.`, 'info');
          setTtsEngine('gemini');
          return;
        }
        const activeVoice = currentElevenVoiceObj;
        const langObj = LANGUAGES.find((l) => l.value === selectedLanguage);
        const resp = await fetch(getApiUrl('/api/elevenlabs/tts'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            prompt: prompt.trim(),
            voiceId: activeVoice?.voice_id || selectedElevenVoiceId,
            voiceName: activeVoice?.name || 'ElevenLabs Voice',
            modelId: elevenModelId,
            stability: elevenStability,
            similarityBoost: elevenSimilarity,
            style: elevenStyle,
            useSpeakerBoost: elevenSpeakerBoost,
            speed: elevenSpeed,
            language: selectedLanguage,
            languageCode: langObj?.code || '',
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'ElevenLabs TTS failed.');

        if (typeof data.newBalance === 'number') {
          useAppStore.setState({ userShorts: data.newBalance });
        }
        setPrompt('');
        const chargedMsg = data.creditsCharged ? ` (${data.creditsCharged}⚡ Shorts deducted)` : '';
        appendAndPlay(
          {
            ...data,
            id: data.id || `el_tts_${Date.now()}`,
            url: data.url,
            provider: 'elevenlabs',
            mode: 'tts',
          },
          `Voice generated!${chargedMsg}`
        );
        return;
      }

      // 3. Google TTS (Vertex AI Gemini 3.8 Flash TTS with Z Editor Character Persona)
      const displayVoiceLabel = `${currentGeminiVoiceObj.characterName} (${currentGeminiVoiceObj.langLabel})`;
      const effectiveLanguage = currentGeminiVoiceObj.spokenLanguage || selectedLanguage;

      const resp = await fetch(getApiUrl('/api/generate-voice'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          voiceId: currentGeminiVoiceObj.id,
          voiceName: displayVoiceLabel,
          model,
          style: selectedStyle,
          pace: selectedPace,
          accent: selectedAccent,
          language: effectiveLanguage,
          userId: userProfile?.id,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to generate Google TTS speech.');
      }

      if (typeof data.newBalance === 'number') {
        useAppStore.setState({ userShorts: data.newBalance });
      }
      if (data.url) {
        const chargedMsg = data.creditsCharged ? ` (${data.creditsCharged}⚡ Shorts deducted)` : '';
        const newItem = {
          id: data.id || `tts_${Date.now()}`,
          provider: 'gemini',
          mode: 'tts',
          prompt: prompt.trim(),
          voiceId: currentGeminiVoiceObj.id,
          voiceName: displayVoiceLabel,
          gender: currentGeminiVoiceObj.gender,
          model,
          style: selectedStyle,
          pace: selectedPace,
          accent: selectedAccent,
          language: effectiveLanguage,
          format: '24kHz PCM WAV',
          url: data.url,
          timestamp: Date.now(),
          creditsCharged: data.creditsCharged,
          tokens: data.tokens,
          pricing: data.pricing,
        };
        setPrompt('');
        appendAndPlay(newItem, `${currentGeminiVoiceObj.characterName} voice generated!${chargedMsg}`);
      } else {
        throw new Error('No audio URL returned.');
      }
    } catch (err) {
      console.error('[Voice Generation Error]:', err);
      if (showToast) showToast(`Generation failed: ${err.message}`, 'error');
    } finally {
      setGenerating(false);
      refreshShorts();
    }
  };

  // Instant Voice Cloning
  const handleCloneVoice = async ({ name, description, accent, gender, useCase, removeBackgroundNoise, files }) => {
    if (!canAccessStudioFeature('voice_clone', userProfile, isAdmin)) {
      const rule = FEATURE_MIN_TIER.voice_clone;
      if (showToast) showToast(`${rule.label} is unlocked on ${rule.planName} (${rule.priceInr} / ${rule.priceUsd}) and above.`, 'error');
      useAppStore.getState().setActiveTab?.('pricing');
      return null;
    }
    if (!name?.trim()) {
      if (showToast) showToast('Please enter a name for your cloned voice.', 'error');
      return null;
    }
    if (!files || files.length === 0) {
      if (showToast) showToast('Please upload or record at least one audio sample.', 'error');
      return null;
    }
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'yourvoice' })) return null;
    const cloneCost = calculateVoiceShorts({ mode: 'clone' });
    if (!isAdmin && shorts < cloneCost) {
      if (showToast) showToast(`Insufficient balance. Voice Cloning requires ${cloneCost}⚡ shorts.`, 'error');
      return null;
    }

    setCloning(true);
    try {
      const accessToken = await getAuthToken();
      const form = new FormData();
      form.append('name', name.trim());
      if (description?.trim()) form.append('description', description.trim());
      if (accent?.trim()) form.append('accent', accent.trim());
      if (gender) form.append('gender', gender);
      if (useCase) form.append('useCase', useCase);
      form.append('removeBackgroundNoise', removeBackgroundNoise ? 'true' : 'false');
      files.forEach((f) => form.append('files', f, f.name || 'sample.webm'));

      const resp = await fetch(getApiUrl('/api/elevenlabs/voice-clone'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: form,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Voice cloning failed.');

      if (typeof data.newBalance === 'number') {
        useAppStore.setState({ userShorts: data.newBalance });
      }
      if (data.voice) {
        setClonedVoices((prev) => [data.voice, ...prev]);
        setSelectedElevenVoiceId(data.voice.voice_id);
        const chargedMsg = data.creditsCharged ? ` (${data.creditsCharged}⚡ Shorts deducted)` : '';
        if (showToast) showToast(`Voice "${data.voice.name}" cloned!${chargedMsg}`, 'success');
      }
      return data.voice;
    } catch (err) {
      console.error('[Voice Clone Error]:', err);
      if (showToast) showToast(`Voice clone failed: ${err.message}`, 'error');
      return null;
    } finally {
      setCloning(false);
      refreshShorts();
    }
  };

  // Clone Voice via MAYA (Vivix /v1/files/audios -> /v1/voices, max 15s clear speech)
  const handleCloneMayaVoice = async ({ name, language = '', files }) => {
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'yourvoice' })) return null;
    if (!name?.trim()) {
      showToast?.('Please enter a name for your MAYA voice.', 'error');
      return null;
    }
    const sampleFile = Array.isArray(files) ? files[0] : files;
    if (!sampleFile) {
      showToast?.('Upload or record 4–14s of clear spoken sentences for MAYA.', 'error');
      return null;
    }
    setCloning(true);
    try {
      const accessToken = await getAuthToken();
      const form = new FormData();
      form.append('name', name.trim());
      if (language) form.append('language', language);
      form.append('file', sampleFile, sampleFile.name || 'maya_sample.webm');

      const resp = await fetch(getApiUrl('/api/maya-voice/clone'), {
        method: 'POST',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        body: form,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) throw new Error(data?.error || 'MAYA voice cloning failed.');
      if (data.voice) {
        setMayaClonedVoices((prev) => [data.voice, ...prev.filter((v) => v.voice_id !== data.voice.voice_id)]);
        showToast?.(`MAYA voice "${data.voice.name}" cloned (${data.voice.voice_id})!`, 'success');
      }
      return data.voice;
    } catch (err) {
      console.error('[MAYA Voice Clone Error]:', err);
      showToast?.(`MAYA clone failed: ${err.message}`, 'error');
      return null;
    } finally {
      setCloning(false);
    }
  };

  // Delete Cloned Voice
  const handleDeleteClone = async (voiceId) => {
    try {
      const accessToken = await getAuthToken();
      const resp = await fetch(getApiUrl(`/api/elevenlabs/voice-clone/${encodeURIComponent(voiceId)}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to delete cloned voice.');

      setClonedVoices((prev) => prev.filter((v) => v.voice_id !== voiceId));
      if (selectedElevenVoiceId === voiceId && elevenLabsVoices.length > 0) {
        setSelectedElevenVoiceId(elevenLabsVoices[0].voice_id);
      }
      if (showToast) showToast('Cloned voice deleted.', 'info');
    } catch (err) {
      console.error('[Delete Clone Error]:', err);
      if (showToast) showToast(`Delete failed: ${err.message}`, 'error');
    }
  };

  const selectClonedVoiceForTts = useCallback((voice) => {
    setSelectedElevenVoiceId(voice.voice_id);
    setTtsEngine('elevenlabs');
    setStudioMode('tts');
    if (showToast) showToast(`Switched to cloned voice "${voice.name}"`, 'success');
    setTimeout(() => textareaRef.current?.focus(), 100);
  }, [showToast]);

  // Voice Changer / Multilingual AI Dubbing (Speech-to-Speech)
  const handleVoiceChanger = async (audioFile) => {
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'yourvoice' })) return;
    if (!canAccessStudioFeature('voice_dubbing', userProfile, isAdmin)) {
      const rule = FEATURE_MIN_TIER.voice_dubbing;
      if (showToast) showToast(`${rule.label} is unlocked on ${rule.planName} (${rule.priceInr} / ${rule.priceUsd}) and above.`, 'error');
      useAppStore.getState().setActiveTab?.('pricing');
      return;
    }
    if (!audioFile) {
      if (showToast) showToast('Please upload or record source speech audio.', 'error');
      return;
    }
    const stsCost = calculateVoiceShorts({ mode: 'voice-changer', fileBytes: audioFile.size || 0 });
    if (!isAdmin && shorts < stsCost) {
      if (showToast) showToast(`Insufficient balance. Voice Changer requires ~${stsCost}⚡ shorts.`, 'error');
      return;
    }

    setGeneratingShortsQuote(stsCost);
    setGenerating(true);
    scrollToBottom();
    try {
      const accessToken = await getAuthToken();
      const activeVoice = currentElevenVoiceObj;
      const form = new FormData();
      form.append('audio', audioFile, audioFile.name || 'speech.webm');
      form.append('voiceId', activeVoice?.voice_id || selectedElevenVoiceId);
      form.append('voiceName', activeVoice?.name || 'ElevenLabs Voice');
      form.append('modelId', stsModelId);
      form.append('stability', String(elevenStability));
      form.append('similarityBoost', String(elevenSimilarity));
      form.append('style', String(elevenStyle));
      form.append('useSpeakerBoost', elevenSpeakerBoost ? 'true' : 'false');
      form.append('removeBackgroundNoise', stsRemoveNoise ? 'true' : 'false');

      const resp = await fetch(getApiUrl('/api/elevenlabs/voice-changer'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: form,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Voice conversion failed.');

      if (typeof data.newBalance === 'number') {
        useAppStore.setState({ userShorts: data.newBalance });
      }
      const chargedMsg = data.creditsCharged ? ` (${data.creditsCharged}⚡ Shorts deducted)` : '';
      appendAndPlay(
        { ...data, id: data.id || `el_sts_${Date.now()}`, provider: 'elevenlabs', mode: 'voice-changer' },
        `Speech transformed to ${activeVoice?.name || 'target voice'}!${chargedMsg}`
      );
    } catch (err) {
      console.error('[Voice Changer Error]:', err);
      if (showToast) showToast(`Voice Changer failed: ${err.message}`, 'error');
    } finally {
      setGenerating(false);
      refreshShorts();
    }
  };

  // Audio Isolation (Voice Isolator)
  const handleAudioIsolation = async (audioFile) => {
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'yourvoice' })) return;
    if (!canAccessStudioFeature('audio_isolation', userProfile, isAdmin)) {
      const rule = FEATURE_MIN_TIER.audio_isolation;
      if (showToast) showToast(`${rule.label} is unlocked on ${rule.planName} (${rule.priceInr} / ${rule.priceUsd}) and above.`, 'error');
      useAppStore.getState().setActiveTab?.('pricing');
      return;
    }
    if (!audioFile) {
      if (showToast) showToast('Please upload or record noisy audio to isolate.', 'error');
      return;
    }
    const isoCost = calculateVoiceShorts({ mode: 'audio-isolation', fileBytes: audioFile.size || 0 });
    if (!isAdmin && shorts < isoCost) {
      if (showToast) showToast(`Insufficient balance. Voice Isolator requires ~${isoCost}⚡ shorts.`, 'error');
      return;
    }

    setGeneratingShortsQuote(isoCost);
    setGenerating(true);
    scrollToBottom();
    try {
      const accessToken = await getAuthToken();
      const form = new FormData();
      form.append('audio', audioFile, audioFile.name || 'noisy.webm');

      const resp = await fetch(getApiUrl('/api/elevenlabs/audio-isolation'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: form,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Voice isolation failed.');

      if (typeof data.newBalance === 'number') {
        useAppStore.setState({ userShorts: data.newBalance });
      }
      const chargedMsg = data.creditsCharged ? ` (${data.creditsCharged}⚡ Shorts deducted)` : '';
      appendAndPlay(
        { ...data, id: data.id || `el_iso_${Date.now()}`, provider: 'elevenlabs', mode: 'audio-isolation' },
        `Background noise removed!${chargedMsg}`
      );
    } catch (err) {
      console.error('[Audio Isolation Error]:', err);
      if (showToast) showToast(`Voice Isolator failed: ${err.message}`, 'error');
    } finally {
      setGenerating(false);
      refreshShorts();
    }
  };

  // Play voice preview (supports both Google Z-Editor voices w/ Bearer auth and ElevenLabs preview_url)
  const playPreview = useCallback(async (nameOrVoice, e) => {
    if (e) e.stopPropagation();

    const isElevenObj = typeof nameOrVoice === 'object' && nameOrVoice !== null && Boolean(nameOrVoice.voice_id);
    const previewKey = isElevenObj
      ? nameOrVoice.voice_id
      : typeof nameOrVoice === 'object' && nameOrVoice !== null
      ? nameOrVoice.id
      : nameOrVoice;

    if (playingPreviewId === previewKey) {
      if (previewAudioRef.current) previewAudioRef.current.pause();
      setPlayingPreviewId(null);
      return;
    }

    try {
      if (previewAudioRef.current) previewAudioRef.current.pause();
      if (currentAudioElementRef.current) {
        currentAudioElementRef.current.pause();
        setPlayingId(null);
      }

      setPlayingPreviewId(previewKey);

      let audioUrl = '';
      if (isElevenObj) {
        if (!nameOrVoice.preview_url) {
          throw new Error('No preview clip available for this voice.');
        }
        audioUrl = nameOrVoice.preview_url;
      } else {
        const accessToken = await getAuthToken();
        const resp = await fetch(
          getApiUrl(`/api/preview-voice?voiceName=${encodeURIComponent(previewKey)}`),
          {
            headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
          }
        );
        const data = await resp.json();
        if (!resp.ok || !data.url) throw new Error(data.error || 'Failed to load preview');
        audioUrl = data.url;
      }

      const audio = new Audio(audioUrl);
      previewAudioRef.current = audio;
      audio.addEventListener('ended', () => setPlayingPreviewId(null));
      audio.addEventListener('error', () => setPlayingPreviewId(null));
      await audio.play();
    } catch (err) {
      console.error('[Voice Preview Error]:', err);
      if (showToast) showToast(`Preview unavailable: ${err.message}`, 'error');
      setPlayingPreviewId(null);
    }
  }, [playingPreviewId, getAuthToken, showToast]);

  const handleSeek = useCallback((e) => {
    if (!currentAudioElementRef.current || !currentAudioElementRef.current.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    currentAudioElementRef.current.currentTime = pct * currentAudioElementRef.current.duration;
    setPlaybackProgress(pct * 100);
  }, []);

  const cyclePlaybackRate = useCallback(() => {
    const rates = [1, 1.25, 1.5, 2];
    const nextIndex = (rates.indexOf(playbackRateRef.current) + 1) % rates.length;
    const nextRate = rates[nextIndex];
    setPlaybackRate(nextRate);
    if (currentAudioElementRef.current) {
      currentAudioElementRef.current.playbackRate = nextRate;
    }
  }, []);

  const handleDeleteHistoryItem = useCallback(async (id, e) => {
    if (e) e.stopPropagation();

    if (playingIdRef.current === id && currentAudioElementRef.current) {
      currentAudioElementRef.current.pause();
      setPlayingId(null);
    }

    setHistory((prev) => {
      const nextHistory = prev.filter((item) => item.id !== id);
      try {
        const histKey = userProfile?.id ? `yourvoice_history_${userProfile.id}` : null;
        if (histKey) localStorage.setItem(histKey, JSON.stringify(nextHistory));
      } catch {
        // ignore storage errors
      }
      return nextHistory;
    });

    try {
      const accessToken = await getAuthToken();
      await fetch(getApiUrl('/api/delete-voice-history-item'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ id, userId: userProfile?.id }),
      });
    } catch (err) {
      console.warn('Failed to delete history item from R2:', err);
    }
  }, [userProfile?.id, getAuthToken]);

  const handleReuseSettings = useCallback((item) => {
    if (item.mode === 'sfx') {
      setStudioMode('sfx');
      setPrompt(item.prompt || '');
      if (item.durationSeconds) setSfxDuration(String(item.durationSeconds));
      if (item.promptInfluence) setSfxPromptInfluence(item.promptInfluence);
    } else if (item.provider === 'elevenlabs') {
      setStudioMode('tts');
      setTtsEngine('elevenlabs');
      setPrompt(item.prompt || '');
      if (item.voiceId) setSelectedElevenVoiceId(item.voiceId);
      if (item.model) setElevenModelId(item.model);
      if (item.voiceSettings) {
        if (typeof item.voiceSettings.stability === 'number') setElevenStability(item.voiceSettings.stability);
        if (typeof item.voiceSettings.similarityBoost === 'number') setElevenSimilarity(item.voiceSettings.similarityBoost);
        if (typeof item.voiceSettings.style === 'number') setElevenStyle(item.voiceSettings.style);
        if (typeof item.voiceSettings.speed === 'number') setElevenSpeed(item.voiceSettings.speed);
      }
    } else {
      setStudioMode('tts');
      setTtsEngine('gemini');
      setPrompt(item.prompt || '');
      if (item.voiceId || item.voiceName) {
        setVoiceName(item.voiceId || item.voiceName);
      }
      setModel('gemini-3.8-flash-tts');
      if (item.style) setSelectedStyle(item.style);
      if (item.pace) setSelectedPace(item.pace);
      if (item.accent) setSelectedAccent(item.accent);
      if (item.language) {
        setSelectedLanguage(LANGUAGES.some((l) => l.value === item.language) ? item.language : 'English');
      }
    }

    if (showToast) showToast('Prompt and voice settings loaded into composer!', 'info');
    if (textareaRef.current) textareaRef.current.focus();
  }, [setVoiceName, showToast]);

  const copyToClipboard = useCallback((text) => {
    navigator.clipboard.writeText(text);
    if (showToast) showToast('Audio link copied to clipboard!', 'success');
  }, [showToast]);

  // Same-page audio download
  const handleDownloadAudio = useCallback(async (item) => {
    if (!item?.url) return;
    const isMp3 = item.provider === 'elevenlabs' || item.url.toLowerCase().includes('.mp3');
    const ext = isMp3 ? 'mp3' : 'wav';
    const mime = isMp3 ? 'audio/mpeg' : 'audio/wav';
    const safeBase = (item.voiceName || 'voice').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32);
    const filename = `${safeBase}_${item.id || Date.now()}.${ext}`;

    setDownloadingId(item.id);
    try {
      let resp = null;
      try {
        resp = await fetch(item.url, { cache: 'no-store' });
        if (!resp.ok) resp = null;
      } catch {
        resp = null;
      }
      if (!resp) {
        resp = await fetch(getApiUrl(`/api/proxy-image?url=${encodeURIComponent(item.url)}&cors=1`), { cache: 'no-store' });
      }
      if (!resp.ok) throw new Error(`Download failed (HTTP ${resp.status})`);

      const blob = await resp.blob();
      const file = new File([blob], filename, { type: mime });
      const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
      const isMobile = /iPhone|iPad|iPod|Android|Mobile/i.test(ua);

      if (isMobile && typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        try {
          await navigator.share({ files: [file], title: filename });
          if (showToast) showToast('Saved / shared to your device!', 'success');
          return;
        } catch (shareErr) {
          if (shareErr?.name === 'AbortError') return;
        }
      }

      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        try { document.body.removeChild(a); } catch { /* ignore cleanup */ }
        try { URL.revokeObjectURL(blobUrl); } catch { /* ignore cleanup */ }
      }, 5000);
      if (showToast) showToast(`Saved ${ext.toUpperCase()} to your device!`, 'success');
    } catch (err) {
      console.error('[Audio Download Error]:', err);
      if (showToast) showToast(`Download failed: ${err.message}`, 'error');
    } finally {
      setDownloadingId(null);
    }
  }, [showToast]);

  // Memoized Z Editor Google Voices segregated by Language & Gender + cross-language search
  const charactersForSelectedLang = useMemo(
    () => Z_EDITOR_VOICES.filter((v) => v.lang === selectedVoiceLang),
    [selectedVoiceLang]
  );

  const femaleVoices = useMemo(
    () => charactersForSelectedLang.filter((v) => v.gender === 'Female'),
    [charactersForSelectedLang]
  );

  const maleVoices = useMemo(
    () => charactersForSelectedLang.filter((v) => v.gender === 'Male'),
    [charactersForSelectedLang]
  );

  const filteredVoices = useMemo(() => {
    const q = voiceSearchQuery.trim().toLowerCase();
    // When searching, search across ALL languages so user can type "telugu", "shruti", "kannada", "puck", etc.
    const pool = q ? Z_EDITOR_VOICES : charactersForSelectedLang;
    return pool.filter((v) => {
      const matchesGender = genderFilter === 'all' || genderFilter === 'Cloned' || v.gender === genderFilter;
      if (!matchesGender) return false;
      if (!q) return true;
      return (
        v.characterName.toLowerCase().includes(q) ||
        v.persona.toLowerCase().includes(q) ||
        v.langLabel.toLowerCase().includes(q) ||
        (v.langNativeLabel || '').toLowerCase().includes(q) ||
        v.name.toLowerCase().includes(q)
      );
    });
  }, [voiceSearchQuery, charactersForSelectedLang, genderFilter]);

  const filteredElevenVoices = useMemo(() => {
    const q = voiceSearchQuery.trim().toLowerCase();
    return allElevenLabsVoices.filter((v) => {
      const matchesGender =
        genderFilter === 'all' ||
        (genderFilter === 'Cloned' ? v.category === 'cloned' : v.gender === genderFilter);
      if (!matchesGender) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        (v.description || '').toLowerCase().includes(q) ||
        (v.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [allElevenLabsVoices, genderFilter, voiceSearchQuery]);

  return {
    studioMode,
    setStudioMode,
    ttsEngine,
    setTtsEngine,
    prompt,
    setPrompt,
    voiceName,
    setVoiceName,
    selectedVoiceLang,
    setSelectedVoiceLang,
    activeGoogleLangObj,
    currentGeminiVoiceObj,
    charactersForSelectedLang,
    model,
    setModel,
    selectedStyle,
    setSelectedStyle,
    selectedPace,
    setSelectedPace,
    selectedAccent,
    setSelectedAccent,
    selectedLanguage,
    setSelectedLanguage,
    // ElevenLabs
    elevenLabsConfigured,
    elevenLabsVoices,
    clonedVoices,
    allElevenLabsVoices,
    filteredElevenVoices,
    loadingElevenVoices,
    refreshElevenLabsVoices,
    selectedElevenVoiceId,
    setSelectedElevenVoiceId,
    currentElevenVoiceObj,
    elevenModelId,
    setElevenModelId,
    elevenStability,
    setElevenStability,
    elevenSimilarity,
    setElevenSimilarity,
    elevenStyle,
    setElevenStyle,
    elevenSpeakerBoost,
    setElevenSpeakerBoost,
    elevenSpeed,
    setElevenSpeed,
    sfxDuration,
    setSfxDuration,
    sfxPromptInfluence,
    setSfxPromptInfluence,
    stsModelId,
    setStsModelId,
    stsRemoveNoise,
    setStsRemoveNoise,
    // Execution
    generating,
    generatingShortsQuote,
    estimatedShorts,
    cloning,
    history,
    loadingHistory,
    playingId,
    playbackProgress,
    playbackRate,
    playingPreviewId,
    genderFilter,
    setGenderFilter,
    isVoicePickerOpen,
    setIsVoicePickerOpen,
    voiceSearchQuery,
    setVoiceSearchQuery,
    showMoreDirectives,
    setShowMoreDirectives,
    isSettingsOpen,
    setIsSettingsOpen,
    activeSettingsTab,
    setActiveSettingsTab,
    textareaRef,
    chatBottomRef,
    voicePickerRef,
    insertTag,
    getEstimatedShorts,
    handleGenerate,
    handleCloneVoice,
    handleCloneMayaVoice,
    mayaConfigured,
    mayaClonedVoices,
    refreshMayaVoices,
    handleDeleteClone,
    selectClonedVoiceForTts,
    handleVoiceChanger,
    handleAudioIsolation,
    playPreview,
    handlePlayAudio,
    handleSeek,
    cyclePlaybackRate,
    handleDeleteHistoryItem,
    handleReuseSettings,
    copyToClipboard,
    handleDownloadAudio,
    downloadingId,
    currentVoiceObj,
    activeVoiceDisplayName,
    filteredVoices,
    femaleVoices,
    maleVoices,
    shorts,
    VOICES,
  };
}
