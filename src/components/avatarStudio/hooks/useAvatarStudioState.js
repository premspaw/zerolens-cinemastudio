import { useState, useEffect, useRef } from 'react';
import { Lightning, Cpu, LockKey, Sparkle } from '@phosphor-icons/react';
import { useAppStore } from '../../../store';
import { useAvatarStudio } from '../../../hooks/useAvatarStudio';
import { useShorts } from '../../../hooks/useShorts';
import { getFreeImagesRemaining } from '../../../utils/freeTierTracker';
import { LOCATION_STYLES, LOCATION_LIGHTING_CHOICES, PROP_STYLES } from '../avatarStudioConstants';

export function useAvatarStudioState() {
  const userProfile = useAppStore(state => state.userProfile);
  const userShorts = useAppStore(state => state.userShorts);
  const { shorts, canAfford, refresh: refreshShorts, isAdmin } = useShorts();
  const userCredits = shorts ?? userShorts ?? 0;
  const userId = userProfile?.id || 'anon';

  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);

  // Free Tier Tracker: 3 Free Images for Regular Users with Nano Banana 2
  const [freeImagesRemaining, setFreeImagesRemaining] = useState(() => getFreeImagesRemaining(userId));

  useEffect(() => {
    const handleUpdate = () => setFreeImagesRemaining(getFreeImagesRemaining(userId));
    window.addEventListener('zerolens_freetier_updated', handleUpdate);
    return () => window.removeEventListener('zerolens_freetier_updated', handleUpdate);
  }, [userId]);

  // Project Vault / Box state
  const activeProjectId = useAppStore(state => state.activeProjectId || 'default');
  const projectAssets = useAppStore(state => state.projectAssets || {});
  const projectAssetCount = (projectAssets[activeProjectId] || []).length;
  const openProjectVault = useAppStore(state => state.openProjectVault);

  // Active production studio tab: 'character' | 'location' | 'prop'
  const [activeMode, setActiveMode] = useState('character');

  // Master hook
  const studio = useAvatarStudio(userId);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);

  // Character Form State
  const [characterName, setCharacterName] = useState('Rohan Mehra');
  const [characterAge, setCharacterAge] = useState('26');
  const [characterHeight, setCharacterHeight] = useState("5'9\"");
  const [wardrobeNotes, setWardrobeNotes] = useState('White ribbed tank top, black pleated wide trousers, sneakers, silver pendant chain');

  // Streamlined Location State
  const [locationName, setLocationName] = useState('');
  const [locationDesc, setLocationDesc] = useState('');
  const [selectedLocationPreset, setSelectedLocationPreset] = useState('');
  const [locationStyle, setLocationStyle] = useState('cinematic');
  const [locationLighting, setLocationLighting] = useState('auto');
  const [locationRefPreview, setLocationRefPreview] = useState('');
  const [locationRefUrl, setLocationRefUrl] = useState('');
  const [isUploadingLocationRef, setIsUploadingLocationRef] = useState(false);

  // Streamlined Prop State
  const [propName, setPropName] = useState('');
  const [propMaterial, setPropMaterial] = useState('');
  const [propDesc, setPropDesc] = useState('');
  const [selectedPropPreset, setSelectedPropPreset] = useState('');
  const [propStyle, setPropStyle] = useState('studio');
  const [propRefPreview, setPropRefPreview] = useState('');
  const [propRefUrl, setPropRefUrl] = useState('');
  const [isUploadingPropRef, setIsUploadingPropRef] = useState(false);

  // Engine selection
  const [selectedEngine, setSelectedEngine] = useState(() => (!isAdmin ? 'banana2' : 'banana'));

  const isFreeEligible = !isAdmin && selectedEngine === 'banana2' && freeImagesRemaining > 0;
  const requiredCredits = isFreeEligible ? 0 : (selectedEngine === 'banana' ? 5 : selectedEngine === 'banana2' ? 2 : 3);
  const isUploading = Boolean(
    studio.uploadingRef ||
    studio.uploadingLeftProfile ||
    studio.uploadingWardrobe ||
    isUploadingLocationRef ||
    isUploadingPropRef
  );
  const hasUploadedPhoto = Boolean(studio.refPreview || studio.refImageUrl);
  const hasCredits = isAdmin || isFreeEligible || userCredits >= requiredCredits;
  const canGenerate = !studio.generating && !isUploading;

  const handleSelectEngine = (engine) => {
    if (engine === 'gpt2' && !isAdmin) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast('ChatGPT 2.5 is a Pro feature. Upgrade to unlock!', 'info');
      useAppStore.getState().setActiveTab('pricing');
      return;
    }
    setSelectedEngine(engine);
  };

  const [isEngineMenuOpen, setIsEngineMenuOpen] = useState(false);
  const engineMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (engineMenuRef.current && !engineMenuRef.current.contains(e.target)) {
        setIsEngineMenuOpen(false);
      }
    };
    if (isEngineMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isEngineMenuOpen]);

  const ENGINES = [
    {
      id: 'banana2',
      name: 'Nano Banana 2.1',
      shortName: 'Nano Banana 2.1',
      badge: isFreeEligible ? 'FREE' : '2 cr',
      badgeColor: isFreeEligible
        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
        : 'bg-white/10 text-emerald-400 border-emerald-500/30',
      desc: isFreeEligible
        ? `Free Trial Active (${freeImagesRemaining}/3 left) • 2 cr after`
        : 'Standard photorealistic generation • 2 cr',
      icon: Lightning,
      iconColor: 'text-[#D5FF40]'
    },
    {
      id: 'banana',
      name: 'Nano Banana 2 Pro',
      shortName: 'NB2 Pro',
      badge: '5 cr',
      badgeColor: 'bg-[#D5FF40]/20 text-[#D5FF40] border-[#D5FF40]/40',
      desc: '2K Master Quality · Ultra-high fidelity & micro-details',
      icon: Cpu,
      iconColor: 'text-[#D5FF40]'
    },
    {
      id: 'gpt2',
      name: 'ChatGPT Image 2.5',
      shortName: 'ChatGPT 2.5',
      badge: !isAdmin ? 'PRO' : '3 cr',
      badgeColor: !isAdmin
        ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
        : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40',
      desc: !isAdmin ? 'Pro feature · Click to unlock upgrade' : 'OpenAI cinematic image synthesis',
      icon: !isAdmin ? LockKey : Sparkle,
      iconColor: !isAdmin ? 'text-amber-400' : 'text-cyan-400'
    }
  ];

  const activeEngineObj = ENGINES.find(e => e.id === selectedEngine) || ENGINES[0];

  const handleLocationRefUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLocationRef(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const b64 = ev.target?.result;
      if (b64) {
        setLocationRefPreview(b64);
        setLocationRefUrl(b64);
        studio.uploadRef(file, 'character');
      }
      setIsUploadingLocationRef(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePropRefUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingPropRef(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const b64 = ev.target?.result;
      if (b64) {
        setPropRefPreview(b64);
        setPropRefUrl(b64);
        studio.uploadRef(file, 'prop');
      }
      setIsUploadingPropRef(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerateCharacter = () => {
    if (studio.generating || isUploading) return;

    if (!hasUploadedPhoto) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast('Please upload at least a Front face photo first.', 'warning');
      return;
    }

    if (!hasCredits) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Insufficient Credits: Need ${requiredCredits} Shorts (Balance: ${userCredits}).`, 'error');
      return;
    }

    const name = characterName.trim() || 'Character';
    const age = characterAge.trim() || '26';
    const height = characterHeight.trim() || "5'9\"";
    const outfit = wardrobeNotes.trim() || 'Neutral studio outfit';

    const masterTurnaroundContext = `Three clean vertical panels on a seamless neutral light gray studio background.
Panel 1 (Left, Close-up): Large extreme close-up headshot portrait looking directly at the camera with a neutral, relaxed expression. Natural authentic skin texture, realistic facial features, and soft flattering studio lighting.
Panel 2 (Center, Front View): Full-body front view of the character (${name}, Age ${age}, Height ${height}) standing upright in a neutral relaxed pose with hands at sides or relaxed in pockets. Full body from head to footwear, showing full ${outfit}.
Panel 3 (Right, Back View): Full-body back view of the character standing upright facing away from the camera, showing back of hairstyle, posture, and the complete back of the outfit, trousers, and shoes.
Real · Raw · Original studio photography. 8K resolution, 85mm portrait lens, photorealistic studio lighting, identical character identity across all three views. No watermarks, no logos, clean seamless light gray studio backdrop.`;

    studio.generateBoard({
      boardType: 'CHARACTER',
      model: selectedEngine,
      aspectRatio: '16:9',
      isFreeTier: isFreeEligible,
      additionalContext: masterTurnaroundContext,
      boardMeta: {
        name,
        age,
        height,
        outfit,
        style: 'Ultra Realistic'
      },
      refImageUrl: studio.refImageUrl || '',
      leftProfileRefUrl: studio.leftProfileRefUrl || '',
      wardrobeRefUrl: studio.wardrobeRefUrl || '',
      propRefUrl: ''
    });
  };

  const handleGenerateLocation = () => {
    if (studio.generating || isUploading) return;

    if (!hasCredits) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Insufficient Credits: Need ${requiredCredits} Shorts (Balance: ${userCredits}).`, 'error');
      return;
    }

    const desc = locationDesc.trim();
    if (!desc) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast('Please enter a location prompt or select an inspiration preset.', 'warning');
      return;
    }

    const name = locationName.trim() || 'Cinematic Location';

    let stylePrompt = '';
    if (locationStyle === 'cinematic') {
      stylePrompt = 'Aesthetic: Masterful 35mm Panavision anamorphic cinematography, fine organic film grain, rich shadow roll-off, widescreen panoramic depth.';
    } else if (locationStyle === 'realistic') {
      stylePrompt = 'Aesthetic: Hyperrealistic ultra-high resolution photography, pristine digital medium-format sensor, razor-sharp architectural edge clarity, real-world textures.';
    } else if (locationStyle === 'period70s') {
      stylePrompt = 'Aesthetic: Authentic vintage period film photography (1970s-1980s Kodak cinema aesthetic), warm nostalgic color saturation, analog film softness, subtle halation.';
    }

    let lightingPrompt = '';
    if (locationLighting === 'golden_hour') {
      lightingPrompt = 'Lighting & Atmosphere: Low-angle warm golden hour sunlight, long cinematic shadows, warm atmospheric haze.';
    } else if (locationLighting === 'moody_night') {
      lightingPrompt = 'Lighting & Atmosphere: Moody nocturnal ambiance, deep obsidian shadow pockets, atmospheric wet surface reflections, soft streetlamp/neon glow.';
    } else if (locationLighting === 'overcast_fog') {
      lightingPrompt = 'Lighting & Atmosphere: Soft shadowless overcast diffusion, cool volumetric mist and ground fog, moody stillness.';
    }

    const masterLocationPrompt = `Professional cinematic location scouting photography. 8K resolution, master wide panoramic establishing shot.
Scene & Location Vision: ${desc}.
${stylePrompt ? stylePrompt + '\n' : ''}${lightingPrompt ? lightingPrompt + '\n' : ''}Widescreen 16:9 cinematic composition, hyperrealistic spatial depth, monumental scale, authentic physical materials, photorealistic environment textures.
STRICT NEGATIVE EXCLUSIONS: Absolutely NO people, NO characters, NO humans, NO person present, NO crowds, NO pedestrians, NO silhouettes of people, completely empty, vacant and deserted location scene. Pure cinematic environment only. NO text, NO watermarks, NO logos, NO character turnaround sheet, NO multiple split panels.`;

    studio.generateBoard({
      boardType: 'LOCATION',
      model: selectedEngine,
      aspectRatio: '16:9',
      isFreeTier: isFreeEligible,
      additionalContext: masterLocationPrompt,
      boardMeta: {
        name,
        setting: desc,
        era: locationStyle === 'period70s' ? '1970s Vintage Period' : 'Contemporary Cinematic',
        timeOfDay: locationLighting,
        weather: locationStyle,
        colorPalette: locationStyle
      },
      refImageUrl: locationRefUrl || '',
      leftProfileRefUrl: '',
      rightProfileRefUrl: '',
      wardrobeRefUrl: '',
      propRefUrl: ''
    });
  };

  const handleGenerateProp = () => {
    if (studio.generating || isUploading) return;

    if (!hasCredits) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast(`Insufficient Credits: Need ${requiredCredits} Shorts (Balance: ${userCredits}).`, 'error');
      return;
    }

    const desc = propDesc.trim();
    if (!desc) {
      const showToast = useAppStore.getState().showToast;
      if (showToast) showToast('Please enter a prop prompt or select a popular prop.', 'warning');
      return;
    }

    const name = propName.trim() || 'Production Prop';
    const material = propMaterial.trim();

    let stylePrompt = '';
    if (propStyle === 'studio') {
      stylePrompt = 'Aesthetic: Ultra-clean high-end commercial studio product photography. Pristine finish, soft diffused studio lighting, razor-sharp edge fidelity.';
    } else if (propStyle === 'cinematic') {
      stylePrompt = 'Aesthetic: Movie production prop, authentic battle-worn weathering, realistic patina, subtle surface micro-scratches, tactile physical history.';
    } else if (propStyle === 'scifi') {
      stylePrompt = 'Aesthetic: Futuristic sci-fi hardware, titanium and carbon composite materials, subtle luminescent LED micro-indicators, aerospace ergonomics.';
    }

    const materialText = material ? `Materials & Finish: ${material}.\n` : '';

    const masterPropPrompt = `Photorealistic production studio prop photography. Isolated entirely on a seamless neutral light gray studio background.
${stylePrompt ? stylePrompt + '\n' : ''}${materialText}Prop Specifications & Details: ${desc}.
Lighting: Professional soft 3-point studio lighting with subtle soft ground shadow. Complete profile clearly visible with microscopic surface texture fidelity.
STRICT NEGATIVE EXCLUSIONS: Absolutely NO human hands, NO person holding it, NO people, NO text, NO labels, NO logos, NO watermarks, NO character turnaround, NO multiple panels, clean pristine isolated studio prop asset on seamless neutral light gray background.`;

    studio.generateBoard({
      boardType: 'OBJECT',
      model: selectedEngine,
      aspectRatio: '16:9',
      isFreeTier: isFreeEligible,
      additionalContext: masterPropPrompt,
      boardMeta: {
        name,
        material,
        brandStyle: desc
      },
      refImageUrl: '',
      leftProfileRefUrl: '',
      rightProfileRefUrl: '',
      wardrobeRefUrl: '',
      propRefUrl: propRefUrl || ''
    });
  };

  return {
    userProfile,
    userCredits,
    userId,
    isAdmin,
    freeImagesRemaining,
    projectAssetCount,
    openProjectVault,
    activeMode,
    setActiveMode,
    studio,
    isGalleryOpen,
    setIsGalleryOpen,
    characterName,
    setCharacterName,
    characterAge,
    setCharacterAge,
    characterHeight,
    setCharacterHeight,
    wardrobeNotes,
    setWardrobeNotes,
    locationName,
    setLocationName,
    locationDesc,
    setLocationDesc,
    selectedLocationPreset,
    setSelectedLocationPreset,
    locationStyle,
    setLocationStyle,
    locationLighting,
    setLocationLighting,
    locationRefPreview,
    setLocationRefUrl,
    isUploadingLocationRef,
    handleLocationRefUpload,
    propName,
    setPropName,
    propMaterial,
    setPropMaterial,
    propDesc,
    setPropDesc,
    selectedPropPreset,
    setSelectedPropPreset,
    propStyle,
    setPropStyle,
    propRefPreview,
    setPropRefUrl,
    isUploadingPropRef,
    handlePropRefUpload,
    selectedEngine,
    handleSelectEngine,
    isFreeEligible,
    requiredCredits,
    isUploading,
    hasUploadedPhoto,
    canGenerate,
    isEngineMenuOpen,
    setIsEngineMenuOpen,
    engineMenuRef,
    ENGINES,
    activeEngineObj,
    handleGenerateCharacter,
    handleGenerateLocation,
    handleGenerateProp
  };
}

