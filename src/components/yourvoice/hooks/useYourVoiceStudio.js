import { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../../../store';
import { getApiUrl } from '../../../config/apiConfig';
import { useShorts } from '../../../hooks/useShorts';
import { supabase } from '../../../lib/supabase';
import { VOICES, LANGUAGES } from '../yourVoiceConstants';

export function useYourVoiceStudio() {
  const { userProfile } = useAppStore();
  const showToast = useAppStore(state => state.showToast);
  const { shorts, refresh: refreshShorts, isAdmin } = useShorts();

  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);
  
  // Prompt & synthesis config state
  const [prompt, setPrompt] = useState('');
  const [voiceName, setVoiceName] = useState('Kore');
  const [model, setModel] = useState('gemini-3.1-flash-tts-preview');
  const [selectedStyle, setSelectedStyle] = useState('Default');
  const [selectedPace, setSelectedPace] = useState('Default');
  const [selectedAccent, setSelectedAccent] = useState('Neutral');
  const [selectedLanguage, setSelectedLanguage] = useState('English');

  // Execution & conversation state
  const [generating, setGenerating] = useState(false);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  
  // Audio playback state
  const [playingId, setPlayingId] = useState(null);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [playingPreviewId, setPlayingPreviewId] = useState(null);

  // Chat bar inline popovers & settings state
  const [genderFilter, setGenderFilter] = useState('all'); // 'all' | 'Female' | 'Male'
  const [isVoicePickerOpen, setIsVoicePickerOpen] = useState(false);
  const [voiceSearchQuery, setVoiceSearchQuery] = useState('');
  const [showMoreDirectives, setShowMoreDirectives] = useState(false);

  // Full Settings Modal State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState('voice'); // 'voice' | 'director' | 'model'

  // Refs
  const textareaRef = useRef(null);
  const chatBottomRef = useRef(null);
  const voicePickerRef = useRef(null);
  const currentAudioElementRef = useRef(null);
  const previewAudioRef = useRef(null);

  // Close voice picker when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (voicePickerRef.current && !voicePickerRef.current.contains(event.target)) {
        setIsVoicePickerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto-scroll chat to bottom on updates
  const scrollToBottom = () => {
    setTimeout(() => {
      if (chatBottomRef.current) {
        chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  // Load history from R2 per user with localStorage fallback
  useEffect(() => {
    const fetchHistory = async () => {
      setLoadingHistory(true);
      try {
        const session = await supabase.auth.getSession();
        const accessToken = session.data.session?.access_token || '';
        
        const resp = await fetch(getApiUrl(`/api/voice-history?userId=${userProfile?.id || ''}`), {
          headers: {
            'Authorization': `Bearer ${accessToken}`
          }
        });
        const data = await resp.json();
        if (resp.ok && data.history) {
          setHistory(data.history);
          if (userProfile?.id) {
            localStorage.setItem(`yourvoice_history_${userProfile.id}`, JSON.stringify(data.history));
          }
          scrollToBottom();
          return;
        }
      } catch (err) {
        console.warn('Failed to fetch pricing history from R2, falling back to local storage:', err);
      } finally {
        setLoadingHistory(false);
      }

      // Local storage fallback
      try {
        const histKey = userProfile?.id ? `yourvoice_history_${userProfile.id}` : null;
        const savedHistory = histKey ? localStorage.getItem(histKey) : null;
        if (savedHistory) {
          setHistory(JSON.parse(savedHistory));
          scrollToBottom();
        }
      } catch (err) {
        console.error('Failed to load voice generation history:', err);
      }
    };

    fetchHistory();
  }, [userProfile?.id]);

  const saveHistory = (newHistory) => {
    setHistory(newHistory);
    try {
      const histKey = userProfile?.id ? `yourvoice_history_${userProfile.id}` : null;
      if (histKey) {
        localStorage.setItem(histKey, JSON.stringify(newHistory));
      }
    } catch (err) {
      console.warn('Failed to save history to localStorage:', err);
    }
  };

  // Cleanup active audio on unmount
  useEffect(() => {
    return () => {
      if (currentAudioElementRef.current) {
        currentAudioElementRef.current.pause();
      }
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
    };
  }, []);

  const insertTag = (tag) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setPrompt(prev => prev ? `${prev} ${tag} ` : `${tag} `);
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
    }, 50);
  };

  const getEstimatedShorts = () => {
    if (!prompt.trim()) return 0;
    const estInputTokens = Math.ceil(prompt.length / 4);
    const estOutputTokens = Math.ceil(prompt.length * 1.67);
    
    let baseInputRate = 1.00;
    let baseOutputRate = 20.00;
    if (model === 'gemini-3-flash-preview') {
      baseInputRate = 0.50;
      baseOutputRate = 3.00;
    } else if (model.includes('pro')) {
      baseInputRate = 5.00;
      baseOutputRate = 80.00;
    }

    const estGoogleCost = (estInputTokens / 1000000) * baseInputRate + (estOutputTokens / 1000000) * baseOutputRate;
    const estOurCostUSD = estGoogleCost * 1.30;
    return Math.max(1, Math.ceil(estOurCostUSD * 100));
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      if (showToast) showToast('Please enter text to synthesize speech.', 'error');
      return;
    }

    const estShorts = getEstimatedShorts();
    if (!isAdmin && shorts < estShorts) {
      if (showToast) showToast(`Insufficient balance. Requires ~${estShorts}⚡ shorts.`, 'error');
      return;
    }

    setGenerating(true);
    scrollToBottom();

    try {
      const session = await supabase.auth.getSession();
      const accessToken = session.data.session?.access_token || '';

      const resp = await fetch(getApiUrl('/api/generate-voice'), {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          voiceName,
          model,
          style: selectedStyle,
          pace: selectedPace,
          accent: selectedAccent,
          language: selectedLanguage,
          userId: userProfile?.id
        })
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to generate voice.');
      }

      if (data.url) {
        const newItem = {
          id: data.id || `tts_${Date.now()}`,
          prompt: prompt.trim(),
          voiceName,
          model,
          style: selectedStyle,
          pace: selectedPace,
          accent: selectedAccent,
          language: selectedLanguage,
          url: data.url,
          timestamp: Date.now(),
          tokens: data.tokens,
          pricing: data.pricing
        };

        const updatedHistory = [...history, newItem];
        saveHistory(updatedHistory);
        setPrompt('');
        
        if (showToast) showToast('Voice speech synthesized successfully!', 'success');
        scrollToBottom();

        // Automatically start playing the newly generated audio
        setTimeout(() => {
          handlePlayAudio(newItem.id, newItem.url);
        }, 300);
      } else {
        throw new Error('No audio URL returned.');
      }

    } catch (err) {
      console.error('[TTS Generation Error]:', err);
      if (showToast) showToast(`Synthesis failed: ${err.message}`, 'error');
    } finally {
      setGenerating(false);
      refreshShorts();
    }
  };

  // Play pre-generated voice preview
  const playPreview = async (name, e) => {
    if (e) e.stopPropagation();

    if (playingPreviewId === name) {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
      setPlayingPreviewId(null);
      return;
    }

    try {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
      if (currentAudioElementRef.current) {
        currentAudioElementRef.current.pause();
        setPlayingId(null);
      }

      setPlayingPreviewId(name);
      
      const resp = await fetch(getApiUrl(`/api/preview-voice?voiceName=${name}`));
      const data = await resp.json();
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'Failed to load preview');
      }

      const audio = new Audio(data.url);
      previewAudioRef.current = audio;
      audio.addEventListener('ended', () => {
        setPlayingPreviewId(null);
      });
      await audio.play();
    } catch (err) {
      console.error('[TTS Preview Error]:', err);
      if (showToast) showToast(`Preview failed: ${err.message}`, 'error');
      setPlayingPreviewId(null);
    }
  };

  // Audio Playback Handler for Chat items
  const handlePlayAudio = (id, url) => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPlayingPreviewId(null);
    }

    if (playingId === id) {
      if (currentAudioElementRef.current) {
        currentAudioElementRef.current.pause();
      }
      setPlayingId(null);
      return;
    }

    if (currentAudioElementRef.current) {
      currentAudioElementRef.current.pause();
    }

    const audio = new Audio(url);
    audio.playbackRate = playbackRate;
    currentAudioElementRef.current = audio;

    audio.addEventListener('timeupdate', () => {
      if (audio.duration) {
        setPlaybackProgress((audio.currentTime / audio.duration) * 100);
      }
    });

    audio.addEventListener('ended', () => {
      setPlayingId(null);
      setPlaybackProgress(0);
    });

    audio.play()
      .then(() => {
        setPlayingId(id);
      })
      .catch(err => {
        console.error('Audio play error:', err);
        setPlayingId(null);
        if (showToast) showToast('Playback failed. Please try downloading the WAV.', 'error');
      });
  };

  const handleSeek = (e) => {
    if (!currentAudioElementRef.current || !currentAudioElementRef.current.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    currentAudioElementRef.current.currentTime = pct * currentAudioElementRef.current.duration;
    setPlaybackProgress(pct * 100);
  };

  const cyclePlaybackRate = () => {
    const rates = [1, 1.25, 1.5, 2];
    const nextIndex = (rates.indexOf(playbackRate) + 1) % rates.length;
    const nextRate = rates[nextIndex];
    setPlaybackRate(nextRate);
    if (currentAudioElementRef.current) {
      currentAudioElementRef.current.playbackRate = nextRate;
    }
  };

  const handleDeleteHistoryItem = async (id, e) => {
    if (e) e.stopPropagation();
    
    if (playingId === id && currentAudioElementRef.current) {
      currentAudioElementRef.current.pause();
      setPlayingId(null);
    }

    const nextHistory = history.filter(item => item.id !== id);
    saveHistory(nextHistory);

    try {
      const session = await supabase.auth.getSession();
      const accessToken = session.data.session?.access_token || '';
      
      await fetch(getApiUrl(`/api/delete-voice-history-item`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({ id, userId: userProfile?.id })
      });
    } catch (err) {
      console.warn('Failed to delete history item from R2:', err);
    }
  };

  const handleReuseSettings = (item) => {
    setPrompt(item.prompt || '');
    if (item.voiceName) setVoiceName(item.voiceName);
    if (item.model) setModel('gemini-3.1-flash-tts-preview');
    if (item.style) setSelectedStyle(item.style);
    if (item.pace) setSelectedPace(item.pace);
    if (item.accent) setSelectedAccent(item.accent);
    // Old history may hold a removed language (e.g. German) — fall back to English.
    if (item.language) setSelectedLanguage(LANGUAGES.some(l => l.value === item.language) ? item.language : 'English');

    if (showToast) showToast('Prompt and voice settings loaded into composer!', 'info');
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    if (showToast) showToast('Audio link copied to clipboard!', 'success');
  };

  const currentVoiceObj = VOICES.find(v => v.name === voiceName) || VOICES[0];

  // Filtered voice list for picker & settings
  const filteredVoices = VOICES.filter(v => {
    const matchesGender = genderFilter === 'all' || v.gender === genderFilter;
    const matchesSearch = v.name.toLowerCase().includes(voiceSearchQuery.toLowerCase()) ||
      v.tags.some(tag => tag.toLowerCase().includes(voiceSearchQuery.toLowerCase()));
    return matchesGender && matchesSearch;
  });

  const femaleVoices = VOICES.filter(v => v.gender === 'Female');
  const maleVoices = VOICES.filter(v => v.gender === 'Male');

  return {
    prompt,
    setPrompt,
    voiceName,
    setVoiceName,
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
    generating,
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
    playPreview,
    handlePlayAudio,
    handleSeek,
    cyclePlaybackRate,
    handleDeleteHistoryItem,
    handleReuseSettings,
    copyToClipboard,
    currentVoiceObj,
    filteredVoices,
    femaleVoices,
    maleVoices,
    shorts
  };
}

