import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Lightning, Cpu, LockKey, Sparkle, Cube, PaintBrushBroad } from '@phosphor-icons/react';
import { useAppStore } from '../../../store';
import { useAvatarStudio } from '../../../hooks/useAvatarStudio';
import { useShorts } from '../../../hooks/useShorts';
import { getFreeImagesRemaining } from '../../../utils/freeTierTracker';
import { getApiUrl } from '../../../config/apiConfig';
import { UPCOMING_AVATAR_MODELS } from '../avatarStudioConstants';

export function useAvatarStudioState() {
  const userProfile = useAppStore((state) => state.userProfile);
  const userShorts = useAppStore((state) => state.userShorts);
  const { shorts, refresh: refreshShorts, isAdmin } = useShorts();
  const userCredits = shorts ?? userShorts ?? 0;
  const userId = userProfile?.id || 'anon';
  const projectBoxUserId = userProfile?.id || 'local_creator';

  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);

  const [freeImagesRemaining, setFreeImagesRemaining] = useState(() =>
    getFreeImagesRemaining(userId)
  );

  useEffect(() => {
    const handleUpdate = () => setFreeImagesRemaining(getFreeImagesRemaining(userId));
    window.addEventListener('zerolens_freetier_updated', handleUpdate);
    return () => window.removeEventListener('zerolens_freetier_updated', handleUpdate);
  }, [userId]);

  // Universal Project Box (Cloud R2 + Modal) state
  const openProjectVault = useAppStore((state) => state.openProjectVault);
  const isProjectVaultOpen = useAppStore((state) => state.isProjectVaultOpen);
  const [cloudProjects, setCloudProjects] = useState([]);
  const [selectedCloudProjectId, setSelectedCloudProjectId] = useState(
    () => localStorage.getItem('avatar_active_project_box_id') || ''
  );
  const [savingToProjectBox, setSavingToProjectBox] = useState(false);
  const [savedToProjectBoxOk, setSavedToProjectBoxOk] = useState(false);

  const loadCloudProjects = useCallback(async () => {
    if (!projectBoxUserId) return;
    try {
      const res = await fetch(
        getApiUrl(`/api/project-box?userId=${encodeURIComponent(projectBoxUserId)}`)
      );
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data.projects) ? data.projects : [];
      setCloudProjects(list);
      setSelectedCloudProjectId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev;
        const fallback = list[0]?.id || '';
        if (fallback) localStorage.setItem('avatar_active_project_box_id', fallback);
        return fallback;
      });
    } catch {
      // Silent fallback when offline
    }
  }, [projectBoxUserId]);

  useEffect(() => {
    void loadCloudProjects();
  }, [loadCloudProjects, isProjectVaultOpen]);

  const handleSelectCloudProject = useCallback((projId) => {
    setSelectedCloudProjectId(projId);
    if (projId) {
      localStorage.setItem('avatar_active_project_box_id', projId);
    }
  }, []);

  const activeCloudProject = useMemo(
    () => cloudProjects.find((p) => p.id === selectedCloudProjectId) || cloudProjects[0] || null,
    [cloudProjects, selectedCloudProjectId]
  );

  const projectAssetCount = useMemo(() => {
    if (activeCloudProject && Array.isArray(activeCloudProject.items)) {
      return activeCloudProject.items.length;
    }
    return cloudProjects.reduce((acc, p) => acc + ((p.items || []).length || 0), 0);
  }, [activeCloudProject, cloudProjects]);

  // Active production studio tab: 'character' | 'location' | 'prop'
  const [activeMode, setActiveMode] = useState('character');

  // Master hook
  const studio = useAvatarStudio(userId);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);

  // Character Form State (supports Person, Animal/Creature, and Custom/External Prompts)
  const [characterSubjectType, setCharacterSubjectType] = useState('human');
  const [characterName, setCharacterName] = useState('');
  const [characterAge, setCharacterAge] = useState('');
  const [characterHeight, setCharacterHeight] = useState('');
  const [wardrobeNotes, setWardrobeNotes] = useState('');

  // Location State
  const [locationName, setLocationName] = useState('');
  const [locationDesc, setLocationDesc] = useState('');
  const [selectedLocationPreset, setSelectedLocationPreset] = useState('');
  const [locationStyle, setLocationStyle] = useState('cinematic');
  const [locationLighting, setLocationLighting] = useState('auto');
  const [locationRefPreview, setLocationRefPreview] = useState('');
  const [locationRefUrl, setLocationRefUrl] = useState('');
  const [isUploadingLocationRef, setIsUploadingLocationRef] = useState(false);

  // Prop State
  const [propName, setPropName] = useState('');
  const [propMaterial, setPropMaterial] = useState('');
  const [propDesc, setPropDesc] = useState('');
  const [selectedPropPreset, setSelectedPropPreset] = useState('');
  const [propStyle, setPropStyle] = useState('studio');
  const [propRefPreview, setPropRefPreview] = useState('');
  const [propRefUrl, setPropRefUrl] = useState('');
  const [isUploadingPropRef, setIsUploadingPropRef] = useState(false);

  // Reset Project Box saved badge when generated image changes
  useEffect(() => {
    setSavedToProjectBoxOk(false);
  }, [studio.generatedImage]);

  // Engine selection
  const [selectedEngine, setSelectedEngine] = useState(() => (!isAdmin ? 'banana2' : 'banana'));

  const isFreeEligible = !isAdmin && selectedEngine === 'banana2' && freeImagesRemaining > 0;
  const requiredCredits = isFreeEligible
    ? 0
    : selectedEngine === 'seedream5'
    ? 4
    : selectedEngine === 'banana'
    ? 5
    : selectedEngine === 'banana2'
    ? 2
    : 3;

  const isUploading = Boolean(
    studio.uploadingRef ||
      studio.uploadingLeftProfile ||
      studio.uploadingWardrobe ||
      isUploadingLocationRef ||
      isUploadingPropRef
  );
  const hasUploadedPhoto = Boolean(studio.refPreview || studio.refImageUrl);
  const hasCharacterPromptInput = Boolean(
    wardrobeNotes.trim() || characterName.trim() || studio.leftProfileRefUrl || studio.wardrobeRefUrl
  );
  const hasCredits = isAdmin || isFreeEligible || userCredits >= requiredCredits;
  const canGenerate = !studio.generating && !isUploading;

  const ENGINES = useMemo(() => {
    const activeList = [
      {
        id: 'banana2',
        name: 'Nano Banana 2.1',
        shortName: 'Nano Banana 2.1',
        badge: isFreeEligible ? 'FREE' : '2 cr',
        badgeColor: isFreeEligible
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
          : 'bg-white/[0.08] text-emerald-300 border-emerald-500/30',
        desc: isFreeEligible
          ? `Free Trial (${freeImagesRemaining}/3 left) · 2 cr after`
          : 'Fast photorealistic turnaround · 2 cr',
        icon: Lightning,
        iconColor: 'text-[#D5FF40]',
        comingSoon: false,
      },
      {
        id: 'banana',
        name: 'Nano Banana 2 Pro',
        shortName: 'NB2 Pro',
        badge: '5 cr',
        badgeColor: 'bg-[#D5FF40]/20 text-[#D5FF40] border-[#D5FF40]/45',
        desc: '2K master fidelity and micro-texture detail',
        icon: Cpu,
        iconColor: 'text-[#D5FF40]',
        comingSoon: false,
      },
      {
        id: 'gpt2',
        name: 'ChatGPT Image 2.5',
        shortName: 'ChatGPT 2.5',
        badge: !isAdmin ? 'PRO' : '3 cr',
        badgeColor: !isAdmin
          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
          : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        desc: !isAdmin ? 'Pro plan model · Click to upgrade' : 'OpenAI multi-reference image model',
        icon: !isAdmin ? LockKey : Sparkle,
        iconColor: !isAdmin ? 'text-amber-300' : 'text-cyan-300',
        comingSoon: false,
      },
      {
        id: 'seedream5',
        name: 'Seedream 5.0 Pro',
        shortName: 'Seedream 5',
        badge: '4 cr',
        badgeColor: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40',
        desc: '2K prompt & multi-ref sheet engine (with or without refs)',
        icon: PaintBrushBroad,
        iconColor: 'text-fuchsia-300',
        comingSoon: false,
      },
      ...UPCOMING_AVATAR_MODELS.map((slot) => ({
        ...slot,
        badgeColor: 'bg-white/[0.06] text-[#9CA3AF] border-white/[0.12]',
        icon: Cube,
        iconColor: 'text-[#7E828E]',
      })),
    ];
    return activeList;
  }, [isFreeEligible, freeImagesRemaining, isAdmin]);

  const activeEngineObj = ENGINES.find((e) => e.id === selectedEngine) || ENGINES[0];

  const handleSelectEngine = (engineId) => {
    const found = ENGINES.find((e) => e.id === engineId);
    if (found?.comingSoon) {
      useAppStore.getState().showToast?.(`${found.name} slot is ready and will be unlocked soon.`, 'info');
      return;
    }
    if (engineId === 'gpt2' && !isAdmin) {
      useAppStore.getState().showToast?.('ChatGPT 2.5 is a Pro feature. Upgrade to unlock.', 'info');
      useAppStore.getState().setActiveTab('pricing');
      return;
    }
    setSelectedEngine(engineId);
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

  // Open Project Box filtered to current mode or pick directly into a reference slot
  const handleOpenProjectBox = useCallback(() => {
    const cat =
      activeMode === 'location'
        ? 'location'
        : activeMode === 'prop'
        ? 'prop'
        : 'character';
    openProjectVault?.(cat);
  }, [activeMode, openProjectVault]);

  const handlePickFromProjectBox = useCallback(
    (slot) => {
      const categoryMap = {
        front: 'character',
        side: 'character',
        wardrobe: 'wardrobe',
        location: 'location',
        prop: 'prop',
      };
      const initialCat = categoryMap[slot] || 'character';
      openProjectVault?.(initialCat, (item) => {
        if (!item?.url) return;
        if (slot === 'front') {
          studio.setRefPreview(item.url);
          studio.setRefImageUrl(item.url);
          if (!characterName && item.name) setCharacterName(item.name);
        } else if (slot === 'side') {
          studio.setLeftProfileRefPreview(item.url);
          studio.setLeftProfileRefUrl(item.url);
        } else if (slot === 'wardrobe') {
          studio.setWardrobeRefPreview(item.url);
          studio.setWardrobeRefUrl(item.url);
        } else if (slot === 'location') {
          setLocationRefPreview(item.url);
          setLocationRefUrl(item.url);
          if (!locationName && item.name) setLocationName(item.name);
        } else if (slot === 'prop') {
          setPropRefPreview(item.url);
          setPropRefUrl(item.url);
          if (!propName && item.name) setPropName(item.name);
        }
        useAppStore.getState().closeProjectVault?.();
      });
    },
    [openProjectVault, studio, characterName, locationName, propName]
  );

  // Also listen to global 'zerolens:project-box-use-ref' when user opens Project Box from Header and clicks "Use"
  useEffect(() => {
    const onProjectBoxUse = (e) => {
      const detail = e?.detail;
      if (!detail?.url) return;
      const cat = String(detail.category || '').toLowerCase();
      if (cat === 'location' || activeMode === 'location') {
        setActiveMode('location');
        setLocationRefPreview(detail.url);
        setLocationRefUrl(detail.url);
        if (!locationName && detail.name) setLocationName(detail.name);
      } else if (cat === 'prop' || activeMode === 'prop') {
        setActiveMode('prop');
        setPropRefPreview(detail.url);
        setPropRefUrl(detail.url);
        if (!propName && detail.name) setPropName(detail.name);
      } else if (cat === 'wardrobe') {
        setActiveMode('character');
        studio.setWardrobeRefPreview(detail.url);
        studio.setWardrobeRefUrl(detail.url);
      } else {
        setActiveMode('character');
        if (!studio.refImageUrl) {
          studio.setRefPreview(detail.url);
          studio.setRefImageUrl(detail.url);
          if (!characterName && detail.name) setCharacterName(detail.name);
        } else if (!studio.leftProfileRefUrl) {
          studio.setLeftProfileRefPreview(detail.url);
          studio.setLeftProfileRefUrl(detail.url);
        } else {
          studio.setRefPreview(detail.url);
          studio.setRefImageUrl(detail.url);
        }
      }
      useAppStore.getState().closeProjectVault?.();
    };
    window.addEventListener('zerolens:project-box-use-ref', onProjectBoxUse);
    return () => window.removeEventListener('zerolens:project-box-use-ref', onProjectBoxUse);
  }, [activeMode, studio, characterName, locationName, propName]);

  // Compute smart default asset names ("Character 1", "Character 2", "Location 1", "Prop 1", etc.)
  const getNextDefaultSaveName = useCallback(
    (targetCategory = null) => {
      const cat =
        targetCategory ||
        (activeMode === 'location'
          ? 'location'
          : activeMode === 'prop'
          ? 'prop'
          : 'character_sheet');

      const existingItems = Array.isArray(activeCloudProject?.items) ? activeCloudProject.items : [];
      if (cat === 'location') {
        if (locationName.trim()) return locationName.trim();
        const count = existingItems.filter((it) => it.category === 'location').length;
        return `Location ${count + 1}`;
      }
      if (cat === 'prop') {
        if (propName.trim()) return propName.trim();
        const count = existingItems.filter((it) => it.category === 'prop').length;
        return `Prop ${count + 1}`;
      }
      if (characterName.trim()) return characterName.trim();
      const count = existingItems.filter(
        (it) => it.category === 'character' || it.category === 'character_sheet'
      ).length;
      return `Character ${count + 1}`;
    },
    [activeMode, activeCloudProject, locationName, propName, characterName]
  );

  // Save generated image directly into Cloud Project Box (/api/project-box)
  const saveGeneratedToProjectBox = useCallback(
    async (explicitUrl = null, explicitName = null, explicitCategory = null) => {
      const targetUrl = explicitUrl || studio.generatedImage;
      if (!targetUrl || savingToProjectBox) return;

      setSavingToProjectBox(true);
      try {
        let targetProject = activeCloudProject;

        // Auto-create a default Movie Project Box if user doesn't have one yet
        if (!targetProject) {
          const createRes = await fetch(getApiUrl('/api/project-box/projects'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: projectBoxUserId,
              title: 'Studio Production',
              description: 'Characters, sheets, locations, and props from Avatar Studio',
            }),
          });
          const createData = await createRes.json();
          if (!createRes.ok) {
            throw new Error(createData.error || 'Could not initialize Project Box');
          }
          targetProject = createData.project;
          setCloudProjects(createData.projects || []);
          if (targetProject?.id) {
            setSelectedCloudProjectId(targetProject.id);
            localStorage.setItem('avatar_active_project_box_id', targetProject.id);
          }
        }

        const category =
          explicitCategory ||
          (activeMode === 'location'
            ? 'location'
            : activeMode === 'prop'
            ? 'prop'
            : 'character_sheet');

        const existingItems = Array.isArray(targetProject?.items) ? targetProject.items : [];
        const autoFallback =
          category === 'location'
            ? locationName.trim() ||
              `Location ${existingItems.filter((it) => it.category === 'location').length + 1}`
            : category === 'prop'
            ? propName.trim() ||
              `Prop ${existingItems.filter((it) => it.category === 'prop').length + 1}`
            : characterName.trim() ||
              `Character ${
                existingItems.filter(
                  (it) => it.category === 'character' || it.category === 'character_sheet'
                ).length + 1
              }`;

        const trimmedExplicit = typeof explicitName === 'string' ? explicitName.trim() : '';
        const itemName = (trimmedExplicit || autoFallback).slice(0, 80);

        let saveUrl = targetUrl;
        if (!saveUrl.startsWith('data:') && !/^https?:\/\//i.test(saveUrl)) {
          saveUrl = new URL(saveUrl, getApiUrl('/')).href;
        }
        const isDataUrl = saveUrl.startsWith('data:');
        const res = await fetch(
          getApiUrl(`/api/project-box/projects/${encodeURIComponent(targetProject.id)}/items`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: projectBoxUserId,
              ...(isDataUrl ? { imageData: saveUrl } : { url: saveUrl }),
              name: itemName,
              category,
            }),
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save into Project Box');

        if (Array.isArray(data.projects)) {
          setCloudProjects(data.projects);
        }
        setSavedToProjectBoxOk(true);
        useAppStore
          .getState()
          .showToast?.(`Saved "${itemName}" to Project Box (${targetProject.title})`, 'success');
      } catch (err) {
        useAppStore
          .getState()
          .showToast?.(err.message || 'Could not save to Project Box', 'error');
      } finally {
        setSavingToProjectBox(false);
      }
    },
    [
      studio.generatedImage,
      savingToProjectBox,
      activeCloudProject,
      projectBoxUserId,
      activeMode,
      locationName,
      propName,
      characterName,
    ]
  );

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

  const handleGenerateCharacter = async () => {
    if (studio.generating || isUploading) return;

    const anyRefAttached = Boolean(
      hasUploadedPhoto || studio.leftProfileRefUrl || studio.wardrobeRefUrl
    );
    if (!anyRefAttached && !wardrobeNotes.trim() && !characterName.trim()) {
      useAppStore
        .getState()
        .showToast?.(
          'Enter a character/creature prompt (or paste from ChatGPT/Gemini/Claude) or upload a reference image.',
          'warning'
        );
      return;
    }

    if (!hasCredits) {
      useAppStore
        .getState()
        .showToast?.(
          `Insufficient Credits: Need ${requiredCredits} Shorts (Balance: ${userCredits}).`,
          'error'
        );
      return;
    }

    const rawDesc = wardrobeNotes.trim();
    const looksLikeFullExternalPrompt =
      characterSubjectType === 'custom' ||
      rawDesc.length >= 160 ||
      /\b(character sheet|reference sheet|turnaround|three[- ]panel|3[- ]panel|orthographic|front view|side view|back view|split panel)\b/i.test(
        rawDesc
      );

    const defaultTitle =
      characterSubjectType === 'animal'
        ? 'Creature Sheet'
        : characterSubjectType === 'custom'
        ? 'Character Sheet'
        : 'Studio Character';
    const name = characterName.trim() || defaultTitle;
    const age = characterAge.trim();
    const height = characterHeight.trim();

    let masterTurnaroundContext = '';
    let boardTypeToSend = 'CHARACTER';
    let rawPromptFlag = false;

    if (looksLikeFullExternalPrompt && rawDesc) {
      boardTypeToSend = 'CUSTOM';
      rawPromptFlag = true;
      const specBits = [
        characterName.trim() ? `Subject Name: ${characterName.trim()}` : '',
        age ? `${characterSubjectType === 'animal' ? 'Species/Type' : 'Style/Age'}: ${age}` : '',
        height ? `${characterSubjectType === 'animal' ? 'Scale/Size' : 'Scale/Height'}: ${height}` : '',
      ].filter(Boolean);
      const refHint = anyRefAttached
        ? '\nMaintain strict visual consistency with the provided reference image(s).'
        : '';
      masterTurnaroundContext = `${rawDesc}${specBits.length ? `\n\n${specBits.join(' · ')}` : ''}${refHint}`;
    } else if (characterSubjectType === 'animal') {
      rawPromptFlag = true;
      const speciesDesc = rawDesc || name;
      const speciesLine = [
        age ? `Species/Breed: ${age}` : '',
        height ? `Size/Scale: ${height}` : '',
      ]
        .filter(Boolean)
        .join('  |  ');
      masterTurnaroundContext = `Premium 3-panel animal / creature character reference sheet, wide 16:9 layout on a seamless neutral light gray studio background, with a clean caption bar beneath the panels.
Subject: ${speciesDesc}${speciesLine ? ` (${speciesLine})` : ''}.
Three vertical turnaround panels of the EXACT SAME subject with 100% consistent anatomy, fur/scales/feathers, color markings, eye color, and proportions:
- Panel 1 (Left, Close-Up): Detailed head & face portrait showing eyes, snout/beak/features, and surface texture under soft studio key light.
- Panel 2 (Center, Front / 3-4 View): Full-body front three-quarter standing view showing complete silhouette, limbs/paws/wings, and natural stance.
- Panel 3 (Right, Side / Back View): Full-body side-profile or rear view showing tail, spine/coat markings, and complete body proportions.
${anyRefAttached ? 'Use the attached reference image(s) as the strict visual source of truth for the creature/animal design and markings.\n' : ''}Caption area under the panels in crisp modern sans-serif typography: "${name.toUpperCase()}"${speciesLine ? ` — "${speciesLine.toUpperCase()}"` : ''} — "CLOSE-UP  /  FRONT  /  SIDE-BACK".
8K photorealistic or high-craft concept studio quality, clean studio lighting, no human body proportions unless explicitly described, no watermarks, no logos.`;
    } else {
      const resolvedAge = age || '26';
      const resolvedHeight = height || "5'9\"";
      const outfitOrSubject = rawDesc || 'Neutral contemporary studio outfit';
      masterTurnaroundContext = `Premium cinematic character reference sheet, wide 16:9 layout on a seamless neutral light gray studio background, with a clean caption area under the images.
Three vertical panels. Panel 1 (Left, Close-up): extreme close-up headshot looking at the camera, neutral relaxed expression, natural skin texture, soft cinematic key light. Panel 2 (Center, Front View): full-body front view of ${name} (age ${resolvedAge}, height ${resolvedHeight}) standing upright, head to footwear, ${anyRefAttached ? `wearing ${outfitOrSubject}` : `appearance & styling: ${outfitOrSubject}`}. Panel 3 (Right, Back View): full-body back view, showing hairstyle, posture, and the complete back of the outfit.
Caption area under the panels, crisp modern sans-serif typography, three clearly different font sizes: a large bold title with the exact text "${name.toUpperCase()}"; below it a medium line with the exact text "AGE ${resolvedAge}  |  HEIGHT ${resolvedHeight}"; below that a small light line with the exact text "CLOSE-UP  /  FRONT  /  BACK". Text is spelled exactly as given, aligned left, dark charcoal on light gray.
Cinematic production quality: 8K detail, 85mm portrait lens, soft three-point studio lighting, subtle film grain, identical character identity across all three views. No watermarks, no logos, no extra text beyond the caption lines.`;
    }

    await studio.generateBoard({
      boardType: boardTypeToSend,
      model: selectedEngine,
      aspectRatio: '16:9',
      isFreeTier: isFreeEligible,
      additionalContext: masterTurnaroundContext,
      boardMeta: {
        name,
        age: age || '',
        height: height || '',
        outfit: rawDesc,
        subjectType: characterSubjectType,
        rawPrompt: rawPromptFlag,
        style: 'Ultra Realistic',
      },
      refImageUrl: studio.refImageUrl || '',
      leftProfileRefUrl: studio.leftProfileRefUrl || '',
      wardrobeRefUrl: studio.wardrobeRefUrl || '',
      propRefUrl: '',
    });
  };

  const handleGenerateLocation = async () => {
    if (studio.generating || isUploading) return;

    if (!hasCredits) {
      useAppStore
        .getState()
        .showToast?.(
          `Insufficient Credits: Need ${requiredCredits} Shorts (Balance: ${userCredits}).`,
          'error'
        );
      return;
    }

    const desc = locationDesc.trim();
    if (!desc && !locationRefUrl) {
      useAppStore
        .getState()
        .showToast?.('Enter a location prompt, select a preset, or upload a mood reference first.', 'warning');
      return;
    }

    const name = locationName.trim() || 'Cinematic Location';

    let stylePrompt = '';
    if (locationStyle === 'cinematic') {
      stylePrompt =
        'Aesthetic: Masterful 35mm Panavision anamorphic cinematography, fine organic film grain, rich shadow roll-off, widescreen panoramic depth.';
    } else if (locationStyle === 'realistic') {
      stylePrompt =
        'Aesthetic: Hyperrealistic ultra-high resolution photography, pristine digital medium-format sensor, razor-sharp architectural edge clarity, real-world textures.';
    } else if (locationStyle === 'period70s') {
      stylePrompt =
        'Aesthetic: Authentic vintage period film photography (1970s-1980s Kodak cinema aesthetic), warm nostalgic color saturation, analog film softness, subtle halation.';
    }

    let lightingPrompt = '';
    if (locationLighting === 'golden_hour') {
      lightingPrompt =
        'Lighting & Atmosphere: Low-angle warm golden hour sunlight, long cinematic shadows, warm atmospheric haze.';
    } else if (locationLighting === 'moody_night') {
      lightingPrompt =
        'Lighting & Atmosphere: Moody nocturnal ambiance, deep obsidian shadow pockets, atmospheric wet surface reflections, soft streetlamp/neon glow.';
    } else if (locationLighting === 'overcast_fog') {
      lightingPrompt =
        'Lighting & Atmosphere: Soft shadowless overcast diffusion, cool volumetric mist and ground fog, moody stillness.';
    }

    const sceneVision = desc || 'Atmospheric cinematic establishing environment matching the mood reference';
    const masterLocationPrompt = `Cinematic location reference sheet, master wide 16:9 establishing shot with a slim caption bar under the image.
Scene & Location Vision: ${sceneVision}.
${stylePrompt ? stylePrompt + '\n' : ''}${lightingPrompt ? lightingPrompt + '\n' : ''}Hyperrealistic spatial depth, monumental scale, authentic physical materials, photorealistic environment textures, film-grade color grading, 8K detail.
Caption bar under the image, crisp modern sans-serif typography, three clearly different font sizes: a large bold title with the exact text "${name.toUpperCase()}"; below it a medium line with the exact text "${locationStyle === 'period70s' ? 'PERIOD 1970S' : locationStyle === 'realistic' ? 'HYPERREALISTIC' : 'CINEMATIC 35MM'}  |  ${locationLighting === 'auto' ? 'NATURAL LIGHT' : locationLighting.replace('_', ' ').toUpperCase()}"; below that a small light line with the exact text "ESTABLISHING PLATE  /  16:9". Text is spelled exactly as given, aligned left.
STRICT NEGATIVE EXCLUSIONS: NO people, NO characters, NO silhouettes of people, completely empty deserted scene. NO watermarks, NO logos, NO extra text beyond the caption lines, NO split panels.`;

    await studio.generateBoard({
      boardType: 'LOCATION',
      model: selectedEngine,
      aspectRatio: '16:9',
      isFreeTier: isFreeEligible,
      additionalContext: masterLocationPrompt,
      boardMeta: {
        name,
        setting: sceneVision,
        era: locationStyle === 'period70s' ? '1970s Vintage Period' : 'Contemporary Cinematic',
        timeOfDay: locationLighting,
        weather: locationStyle,
        colorPalette: locationStyle,
      },
      refImageUrl: locationRefUrl || '',
      leftProfileRefUrl: '',
      rightProfileRefUrl: '',
      wardrobeRefUrl: '',
      propRefUrl: '',
    });
  };

  const handleGenerateProp = async () => {
    if (studio.generating || isUploading) return;

    if (!hasCredits) {
      useAppStore
        .getState()
        .showToast?.(
          `Insufficient Credits: Need ${requiredCredits} Shorts (Balance: ${userCredits}).`,
          'error'
        );
      return;
    }

    const desc = propDesc.trim();
    if (!desc && !propRefUrl) {
      useAppStore.getState().showToast?.('Enter a prop description, pick a preset, or upload a reference first.', 'warning');
      return;
    }

    const name = propName.trim() || 'Production Prop';
    const material = propMaterial.trim();

    let stylePrompt = '';
    if (propStyle === 'studio') {
      stylePrompt =
        'Aesthetic: Ultra-clean high-end commercial studio product photography. Pristine finish, soft diffused studio lighting, razor-sharp edge fidelity.';
    } else if (propStyle === 'cinematic') {
      stylePrompt =
        'Aesthetic: Movie production prop, authentic battle-worn weathering, realistic patina, subtle surface micro-scratches, tactile physical history.';
    } else if (propStyle === 'scifi') {
      stylePrompt =
        'Aesthetic: Futuristic sci-fi hardware, titanium and carbon composite materials, subtle luminescent LED micro-indicators, aerospace ergonomics.';
    }

    const materialText = material ? `Materials & Finish: ${material}.\n` : '';
    const resolvedPropDesc = desc || 'High-detail hero prop matching the uploaded reference';

    const masterPropPrompt = `Photorealistic production studio prop photography. Isolated entirely on a seamless neutral light gray studio background.
${stylePrompt ? stylePrompt + '\n' : ''}${materialText}Prop Specifications & Details: ${resolvedPropDesc}.
Lighting: Professional soft 3-point studio lighting with subtle soft ground shadow. Complete profile clearly visible with microscopic surface texture fidelity.
STRICT NEGATIVE EXCLUSIONS: Absolutely NO human hands, NO person holding it, NO people, NO text, NO labels, NO logos, NO watermarks, NO character turnaround, NO multiple panels, clean pristine isolated studio prop asset on seamless neutral light gray background.`;

    await studio.generateBoard({
      boardType: 'OBJECT',
      model: selectedEngine,
      aspectRatio: '16:9',
      isFreeTier: isFreeEligible,
      additionalContext: masterPropPrompt,
      boardMeta: {
        name,
        material,
        brandStyle: resolvedPropDesc,
      },
      refImageUrl: '',
      leftProfileRefUrl: '',
      rightProfileRefUrl: '',
      wardrobeRefUrl: '',
      propRefUrl: propRefUrl || '',
    });
  };

  return {
    userProfile,
    userCredits,
    userId,
    isAdmin,
    freeImagesRemaining,
    cloudProjects,
    activeCloudProject,
    selectedCloudProjectId,
    handleSelectCloudProject,
    projectAssetCount,
    openProjectVault,
    handleOpenProjectBox,
    handlePickFromProjectBox,
    saveGeneratedToProjectBox,
    getNextDefaultSaveName,
    savingToProjectBox,
    savedToProjectBoxOk,
    activeMode,
    setActiveMode,
    studio,
    isGalleryOpen,
    setIsGalleryOpen,
    characterSubjectType,
    setCharacterSubjectType,
    hasCharacterPromptInput,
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
    setLocationRefPreview,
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
    setPropRefPreview,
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
    handleGenerateProp,
  };
}
