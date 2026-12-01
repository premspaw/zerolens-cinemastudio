import { useState, useRef, useEffect, useCallback } from 'react';
import { useAppStore } from '../../../store';
import { supabase } from '../../../lib/supabase';
import {
  uploadAsset,
  uploadAudioAsset,
  saveCharacterToDb,
} from '../../../services/supabaseService';
import { getApiUrl, resolveUrl } from '../../../config/apiConfig';
import { useLivingAvatar } from '../../../hooks/useLivingAvatar';
import { useShorts } from '../../../hooks/useShorts';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';

export function useLivingAvatarPageState() {
  const {
    userProfile,
    setActiveCharacter,
    activeCharacter,
    showToast,
  } = useAppStore();
  const { shorts: userShorts, spend, canAfford, refresh: refreshShorts } = useShorts();

  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);

  const userId = userProfile?.id || 'anon';

  // Live Stream States & Hook
  const [activeSubTab, setActiveSubTab] = useState('dna'); // 'dna' | 'streamer'
  const [chatInputText, setChatInputText] = useState('');
  const liveCanvasRef = useRef(null);
  const liveAvatarImgRef = useRef(null);
  const transcriptEndRef = useRef(null);

  const {
    isActive: isLiveActive,
    isRecording: isLiveRecording,
    transcript: liveTranscript,
    error: liveError,
    volumeInput,
    volumeOutput,
    connect: connectLiveStream,
    disconnect: disconnectLiveStream,
    startRecording: startLiveRecording,
    stopRecording: stopLiveRecording,
    sendTextMessage: sendLiveTextMessage,
    clearTranscript: clearLiveTranscript,
  } = useLivingAvatar();

  useEffect(() => {
    if (transcriptEndRef.current) {
      transcriptEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [liveTranscript]);

  const handleSelectCharacter = (char) => {
    if (isLiveActive) {
      disconnectLiveStream();
    }
    setActiveSubTab('dna');
    setActiveCharacter(char);
  };

  const handleToggleLiveStream = async () => {
    if (isLiveActive) {
      disconnectLiveStream();
    } else {
      if (!activeCharacter) return;

      const voiceId =
        activeCharacter.rawData?.metadata?.googleVoiceId ||
        activeCharacter.metadata?.googleVoiceId ||
        'Aoede';
      const languageVal =
        activeCharacter.rawData?.metadata?.language ||
        activeCharacter.metadata?.language ||
        'English';
      const characterNameVal = activeCharacter.name;
      const originNiche = activeCharacter.origin || 'Tech & Lifestyle';
      const visualStyleVal = activeCharacter.visualStyle || 'Ultra Realistic';

      const config = {
        characterName: characterNameVal,
        personality: `Embody a digital content creator in the ${originNiche} niche, with a style that is ${visualStyleVal}. Respond naturally, concisely and voice-inflected.`,
        language: languageVal,
        voice: voiceId,
        avatarUrl: resolveUrl(activeCharacter.image),
      };

      try {
        showToast(`Connecting to ${characterNameVal}'s Neural Core...`, 'info');
        await connectLiveStream(config, liveCanvasRef.current, liveAvatarImgRef.current);
      } catch (err) {
        console.error(err);
        showToast('Neural Connection failed.', 'error');
      }
    }
  };

  // Creation Form States
  const [characterName, setCharacterName] = useState('');
  const [niche, setNiche] = useState('Tech & Lifestyle');
  const [visualStyle, setVisualStyle] = useState('Ultra Realistic');
  const [language, setLanguage] = useState('English');
  const [voiceType, setVoiceType] = useState('google'); // 'google' | 'cloned'
  const [googleVoiceId, setGoogleVoiceId] = useState('Aoede');
  const [customVoiceBase64, setCustomVoiceBase64] = useState(null);
  const [customVoiceName, setCustomVoiceName] = useState('');

  // Base64 Previews
  const [face1, setFace1] = useState(null);
  const [face2, setFace2] = useState(null);
  const [face3, setFace3] = useState(null);
  const [costume, setCostume] = useState(null);

  // Loading & Testing States
  const [isForging, setIsForging] = useState(false);
  const [forgeStep, setForgeStep] = useState('');
  const [testingTts, setTestingTts] = useState(false);
  const [ttsAudio, setTtsAudio] = useState(null);

  // Vault States
  const [vaultCharacters, setVaultCharacters] = useState([]);
  const [loadingVault, setLoadingVault] = useState(false);

  // File Input Refs
  const face1InputRef = useRef(null);
  const face2InputRef = useRef(null);
  const face3InputRef = useRef(null);
  const costumeInputRef = useRef(null);
  const audioInputRef = useRef(null);

  // Fetch Saved Characters from Vault
  const fetchVaultCharacters = useCallback(async () => {
    if (!userId || userId === 'anon') return;
    setLoadingVault(true);
    try {
      const response = await fetch(getApiUrl(`/api/list-characters?userId=${userId}`));
      if (response.ok) {
        const data = await response.json();
        setVaultCharacters(data.characters || []);
      }
    } catch (err) {
      console.error('Failed to fetch characters from vault:', err);
    } finally {
      setLoadingVault(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchVaultCharacters();
  }, [fetchVaultCharacters]);

  // Image Upload Helper
  const handleImageSelect = (e, setter) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setter(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Audio Upload Helper
  const handleAudioSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 8 * 1024 * 1024) {
        showToast('Audio file exceeds 8MB size limit', 'error');
        return;
      }
      setCustomVoiceName(file.name);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomVoiceBase64(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Test Standard Voice TTS Playback
  const handleTestTts = async () => {
    if (testingTts) return;
    setTestingTts(true);
    try {
      const testText = `Hello! I am ${characterName || 'your custom avatar'}, speaking in ${language} with my synthesized vocal blueprint. How does this sound?`;

      const response = await fetch(getApiUrl('/api/proxy/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: testText,
          voiceId: googleVoiceId,
        }),
      });

      if (!response.ok) throw new Error('TTS proxy returned non-200');
      const data = await response.json();

      if (data.audioContent) {
        if (ttsAudio) {
          ttsAudio.pause();
        }

        const snd = new Audio(`data:audio/mp3;base64,${data.audioContent}`);
        setTtsAudio(snd);
        snd.play();
        showToast('Playing vocal diagnostic blueprint...', 'success');
      } else {
        throw new Error('Missing audioContent');
      }
    } catch (err) {
      console.error(err);
      showToast('Vocal synthesis preview failed. Verify backend services.', 'error');
    } finally {
      setTestingTts(false);
    }
  };

  // Main Forge Character Sheet Submission
  const handleForgeCharacter = async () => {
    if (!ensureSignedInOrRedirect({ userProfile, returnTab: 'living-avatar' })) return;
    if (!characterName.trim()) {
      showToast('Identity Error: Character Name is required.', 'error');
      return;
    }
    if (!face1 || !face2 || !face3) {
      showToast('Biological DNA Error: All 3 Face Reference images are required.', 'error');
      return;
    }
    if (voiceType === 'cloned' && !customVoiceBase64) {
      showToast('Acoustic DNA Error: Please upload a voice blueprint to clone.', 'error');
      return;
    }
    if (!canAfford('avatar_forge', 3)) {
      showToast(
        'Deduction Blocked: 3 Credits required to forge a premium Character Sheet.',
        'error'
      );
      return;
    }

    setIsForging(true);
    const charId = `char-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;

    try {
      setForgeStep('Securing visual & acoustic DNA blueprints in parallel to Cloudflare R2...');
      const uploadPromises = [
        uploadAsset(face1, userId, 'face1'),
        uploadAsset(face2, userId, 'face2'),
        uploadAsset(face3, userId, 'face3'),
        costume ? uploadAsset(costume, userId, 'costume') : Promise.resolve(''),
        voiceType === 'cloned' && customVoiceBase64
          ? uploadAudioAsset(customVoiceBase64, userId, `cloned_voice_${Date.now()}.mp3`)
          : Promise.resolve(''),
      ];

      const [face1Url, face2Url, face3Url, costumeUrl, customVoiceUrl] =
        await Promise.all(uploadPromises);

      if (!face1Url || !face2Url || !face3Url) {
        throw new Error(
          'Cloudflare R2 Upload Interruption: Face reference images failed to secure. Please try again.'
        );
      }
      if (voiceType === 'cloned' && !customVoiceUrl) {
        throw new Error(
          'Cloudflare R2 Upload Interruption: Cloned voice blueprint failed to secure. Please try again.'
        );
      }

      setForgeStep('Deducting character creation credits...');
      const spendRes = await spend('avatar_forge', 3);

      if (!spendRes?.success) {
        throw new Error('Credit deduction failed. Insufficient shorts balance.');
      }

      setForgeStep('Assembling visual and vocal DNA in database...');
      const finalPayload = {
        id: charId,
        userId: userId,
        name: characterName.trim(),
        visualStyle: visualStyle,
        origin: niche,
        image: face1Url,
        anchor_image: face1Url,
        identityKit: {
          anchor: face1Url,
          profile: face2Url,
          closeUp: face3Url,
          expression: face1Url,
          halfBody: costumeUrl || face1Url,
          fullBody: costumeUrl || face1Url,
        },
        metadata: {
          characterName: characterName.trim(),
          niche: niche,
          face1: face1Url,
          face2: face2Url,
          face3: face3Url,
          costume: costumeUrl,
          voiceType: voiceType,
          customVoiceUrl: customVoiceUrl,
          googleVoiceId: voiceType === 'google' ? googleVoiceId : '',
          language: language,
          isCharacterSheet: true,
        },
      };

      const savedChar = await saveCharacterToDb(finalPayload);

      setActiveCharacter(savedChar);
      showToast(`Character Sheet for "${characterName}" successfully forged!`, 'success');

      setCharacterName('');
      setFace1(null);
      setFace2(null);
      setFace3(null);
      setCostume(null);
      setCustomVoiceBase64(null);
      setCustomVoiceName('');

      fetchVaultCharacters();
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Forge execution failed. Retrying in debug mode...', 'error');
    } finally {
      refreshShorts();
      setIsForging(false);
      setForgeStep('');
    }
  };

  // Delete Character Sheet
  const handleDeleteCharacter = async (charToDelete, e) => {
    e.stopPropagation();
    if (
      !confirm(
        `Are you sure you want to permanently erase the Character Sheet for "${charToDelete.name}"?`
      )
    )
      return;

    try {
      const response = await fetch(getApiUrl(`/api/delete-character/${charToDelete.id}`), {
        method: 'DELETE',
      });
      if (response.ok) {
        showToast('Character DNA erased successfully.', 'info');
        if (activeCharacter?.id === charToDelete.id) {
          setActiveCharacter(null);
        }
        fetchVaultCharacters();
      } else {
        throw new Error('Erasing returned non-200');
      }
    } catch (err) {
      console.error(err);
      showToast('Eraser failure. Verify database permissions.', 'error');
    }
  };

  return {
    userShorts,
    activeCharacter,
    activeSubTab,
    setActiveSubTab,
    chatInputText,
    setChatInputText,
    liveCanvasRef,
    liveAvatarImgRef,
    transcriptEndRef,
    isLiveActive,
    isLiveRecording,
    liveTranscript,
    liveError,
    connectLiveStream,
    disconnectLiveStream,
    startLiveRecording,
    stopLiveRecording,
    sendLiveTextMessage,
    clearLiveTranscript,
    handleSelectCharacter,
    handleToggleLiveStream,
    characterName,
    setCharacterName,
    niche,
    setNiche,
    visualStyle,
    setVisualStyle,
    language,
    setLanguage,
    voiceType,
    setVoiceType,
    googleVoiceId,
    setGoogleVoiceId,
    customVoiceBase64,
    customVoiceName,
    face1,
    setFace1,
    face2,
    setFace2,
    face3,
    setFace3,
    costume,
    setCostume,
    isForging,
    forgeStep,
    testingTts,
    handleTestTts,
    handleForgeCharacter,
    vaultCharacters,
    loadingVault,
    handleImageSelect,
    handleAudioSelect,
    handleDeleteCharacter,
    face1InputRef,
    face2InputRef,
    face3InputRef,
    costumeInputRef,
    audioInputRef,
  };
}

