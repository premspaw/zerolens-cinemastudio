import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Lightning, Cpu, LockKey, Sparkle, PaintBrushBroad } from '@phosphor-icons/react';
import { useAppStore } from '../../../store';
import { useAvatarStudio } from '../../../hooks/useAvatarStudio';
import { useShorts } from '../../../hooks/useShorts';
import {
  getFreeImagesRemaining,
  isPaidPlanUser,
  isFreeImageModelAllowed,
  isGpt26ImageModel,
  canUseImageModelForPlan,
  hasFreeGpt26TrialAvailable,
} from '../../../utils/freeTierTracker';
import { getApiUrl } from '../../../config/apiConfig';
import { NANO3_SHORTS } from '../../../config/nano3Pricing';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';

const STRICT_NO_TEXT_RULE =
  'CRITICAL RULE: Render ZERO text, ZERO words, ZERO letters, ZERO numbers, ZERO captions, ZERO banners, ZERO labels, ZERO titles, ZERO watermarks, and ZERO logos anywhere in the image.';

/**
 * Detects when the user pasted an external / complete prompt (e.g. from ChatGPT, Gemini, Claude)
 * so we pass ONLY their prompt into the payload with zero wrapper or default settings.
 */
export function isExternalPromptText(rawText = '') {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return false;
  if (trimmed.length >= 140) return true;
  if (trimmed.includes('\n') && trimmed.length >= 60) return true;
  if (
    /\b(character sheet|reference sheet|turnaround|three[- ]panel|3[- ]panel|orthographic|front view|side view|back view|split panel|establishing shot|aspect ratio|--ar\b|negative prompt|camera:|lighting:|composition:)/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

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

  // Active production tab: 'character' | 'location' | 'prop'
  const [activeMode, setActiveMode] = useState('character');

  // Master hook
  const studio = useAvatarStudio(userId);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);

  // Shared canvas ratio & exact-prompt toggle
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [exactPromptMode, setExactPromptMode] = useState(false);

  // Character State (clean & minimal)
  const [characterSubjectType, setCharacterSubjectType] = useState('human'); // 'human' | 'animal' | 'custom'
  const [characterName, setCharacterName] = useState('');
  const [characterAge, setCharacterAge] = useState('');
  const [characterHeight, setCharacterHeight] = useState('');
  const [wardrobeNotes, setWardrobeNotes] = useState('');

  // Location State — defaults strictly to 'auto' (never injects 35mm or unrequested presets)
  const [locationName, setLocationName] = useState('');
  const [locationDesc, setLocationDesc] = useState('');
  const [selectedLocationPreset, setSelectedLocationPreset] = useState('');
  const [locationStyle, setLocationStyle] = useState('auto');
  const [locationLighting, setLocationLighting] = useState('auto');
  const [locationRefPreview, setLocationRefPreview] = useState('');
  const [locationRefUrl, setLocationRefUrl] = useState('');
  const [isUploadingLocationRef, setIsUploadingLocationRef] = useState(false);

  // Prop State — defaults strictly to 'auto'
  const [propName, setPropName] = useState('');
  const [propMaterial, setPropMaterial] = useState('');
  const [propDesc, setPropDesc] = useState('');
  const [selectedPropPreset, setSelectedPropPreset] = useState('');
  const [propStyle, setPropStyle] = useState('auto');
  const [propRefPreview, setPropRefPreview] = useState('');
  const [propRefUrl, setPropRefUrl] = useState('');
  const [isUploadingPropRef, setIsUploadingPropRef] = useState(false);

  // Reset Project Box saved badge when generated image changes
  useEffect(() => {
    setSavedToProjectBoxOk(false);
  }, [studio.generatedImage]);

  // Engine selection — Nano Banana 3 (2K) default
  const isPaidPlan = isPaidPlanUser(userProfile, isAdmin);
  const hasFreeGpt26Trial = hasFreeGpt26TrialAvailable(userProfile, isAdmin);
  const [selectedEngine, setSelectedEngine] = useState('gemini-nano-banana-3');
  const [imageSize, setImageSize] = useState('2K');

  useEffect(() => {
    if (!isPaidPlan && !canUseImageModelForPlan(selectedEngine, userProfile, isAdmin)) {
      setSelectedEngine('gemini-nano-banana-3');
    }
  }, [isPaidPlan, userProfile, isAdmin, selectedEngine]);

  const isFreeEligible = !isAdmin && (selectedEngine === 'gemini-nano-banana-3' || selectedEngine === 'banana2') && freeImagesRemaining > 0;
  const requiredCredits = isFreeEligible
    ? 0
    : selectedEngine === 'banana'
    ? 5
    : selectedEngine === 'seedream5'
    ? 4
    : selectedEngine === 'gpt-image-2.6-sunburst'
    ? 3.5
    : selectedEngine === 'gpt-image-2.6-flare'
    ? 2.5
    : NANO3_SHORTS[imageSize] || 2;

  const isUploading = Boolean(
    studio.uploadingRef ||
      studio.uploadingLeftProfile ||
      studio.uploadingWardrobe ||
      studio.uploadingProp ||
      isUploadingLocationRef ||
      isUploadingPropRef
  );
  const hasUploadedPhoto = Boolean(studio.refPreview || studio.refImageUrl);
  const hasCharacterPromptInput = Boolean(
    wardrobeNotes.trim() || characterName.trim() || studio.leftProfileRefUrl || studio.wardrobeRefUrl
  );
  const hasCredits = isAdmin || isFreeEligible || userCredits >= requiredCredits;
  const canGenerate = !studio.generating && !isUploading;

  const ENGINES = useMemo(
    () => [
      {
        id: 'gemini-nano-banana-3',
        name: 'Nano Banana 3',
        shortName: 'Nano 3 · 2K',
        badge: isFreeEligible ? 'FREE · 2K' : '2K · 2 cr',
        badgeColor: isFreeEligible
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
          : 'bg-white/[0.08] text-[#D5FF40] border-[#D5FF40]/35',
        desc: isFreeEligible
          ? `Free Trial (${freeImagesRemaining}/3 left) · True 2K NB3 resolution`
          : 'True 2K NB3 photorealistic sheet · 2 cr',
        icon: Lightning,
        iconColor: 'text-[#D5FF40]',
        comingSoon: false,
      },
      {
        id: 'banana',
        name: 'Nano Banana 2 Pro',
        shortName: 'NB2 Pro · 2K',
        badge: isPaidPlan ? '2K · 5 cr' : 'PRO',
        badgeColor: isPaidPlan
          ? 'bg-[#D5FF40]/20 text-[#D5FF40] border-[#D5FF40]/45'
          : 'bg-amber-500/15 text-amber-300 border-amber-400/40',
        desc: isPaidPlan ? '2K master fidelity and fine skin/fabric detail' : 'Upgrade to any paid plan to unlock',
        icon: isPaidPlan ? Cpu : LockKey,
        iconColor: isPaidPlan ? 'text-[#D5FF40]' : 'text-amber-300',
        locked: !isPaidPlan,
        comingSoon: false,
      },
      {
        id: 'seedream5',
        name: 'Seedream 5.0 Pro',
        shortName: 'Seedream 5 · 2K',
        badge: isPaidPlan ? '2K · 4 cr' : 'PRO',
        badgeColor: isPaidPlan
          ? 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40'
          : 'bg-amber-500/15 text-amber-300 border-amber-400/40',
        desc: isPaidPlan ? '2K multi-reference & stylised sheet engine' : 'Upgrade to any paid plan to unlock',
        icon: isPaidPlan ? PaintBrushBroad : LockKey,
        iconColor: isPaidPlan ? 'text-fuchsia-300' : 'text-amber-300',
        locked: !isPaidPlan,
        comingSoon: false,
      },
      {
        id: 'gpt-image-2.6-sunburst',
        name: 'GPT Image 2.6 Sunburst',
        shortName: '2.6 Sunburst',
        badge: isPaidPlan ? '3.5 cr' : hasFreeGpt26Trial ? '1 FREE' : 'PRO',
        badgeColor: isPaidPlan
          ? 'bg-amber-500/20 text-amber-300 border-amber-400/45'
          : hasFreeGpt26Trial
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
          : 'bg-amber-500/15 text-amber-300 border-amber-400/40',
        desc: isPaidPlan
          ? 'Flagship OpenAI 2.6 fidelity, likeness & fabric detail'
          : hasFreeGpt26Trial
          ? '1 free GPT 2.6 trial generation · Upgrade for unlimited'
          : 'Upgrade to any paid plan to unlock',
        icon: isPaidPlan || hasFreeGpt26Trial ? Sparkle : LockKey,
        iconColor: 'text-amber-300',
        locked: !isPaidPlan && !hasFreeGpt26Trial,
        comingSoon: false,
      },
      {
        id: 'gpt-image-2.6-flare',
        name: 'GPT Image 2.6 Flare',
        shortName: '2.6 Flare',
        badge: isPaidPlan ? '2.5 cr' : hasFreeGpt26Trial ? '1 FREE' : 'PRO',
        badgeColor: isPaidPlan
          ? 'bg-orange-500/20 text-orange-300 border-orange-400/45'
          : hasFreeGpt26Trial
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
          : 'bg-amber-500/15 text-amber-300 border-amber-400/40',
        desc: isPaidPlan
          ? 'Fast OpenAI 2.6 multi-reference character sheet model'
          : hasFreeGpt26Trial
          ? '1 free GPT 2.6 trial generation · Upgrade for unlimited'
          : 'Upgrade to any paid plan to unlock',
        icon: isPaidPlan || hasFreeGpt26Trial ? Lightning : LockKey,
        iconColor: isPaidPlan || hasFreeGpt26Trial ? 'text-orange-300' : 'text-amber-300',
        locked: !isPaidPlan && !hasFreeGpt26Trial,
        comingSoon: false,
      },
    ],
    [isFreeEligible, freeImagesRemaining, isPaidPlan, hasFreeGpt26Trial]
  );

  const activeEngineObj = ENGINES.find((e) => e.id === selectedEngine) || ENGINES[0];

  const handleSelectEngine = (engineId) => {
    if (!isPaidPlan && !canUseImageModelForPlan(engineId, userProfile, isAdmin)) {
      useAppStore.getState().showToast?.(
        isGpt26ImageModel(engineId)
          ? 'You have used your 1 free GPT Image 2.6 trial. Switch to Nano Banana 3 or upgrade to any paid plan.'
          : 'Seedream 5.0 Pro and Nano Banana 2 Pro require a paid plan. Free plan uses Nano Banana 3 (+ 1 free GPT 2.6 trial).',
        'info'
      );
      useAppStore.getState().setActiveTab?.('pricing');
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

  const saveGeneratedToProjectBox = useCallback(
    async (explicitUrl = null, explicitName = null, explicitCategory = null) => {
      const targetUrl = explicitUrl || studio.generatedImage;
      if (!targetUrl || savingToProjectBox) return;

      setSavingToProjectBox(true);
      try {
        let targetProject = activeCloudProject;

        if (!targetProject) {
          const createRes = await fetch(getApiUrl('/api/project-box/projects'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: projectBoxUserId,
              title: 'Studio Production',
              description: 'Characters, sheets, locations, and props from Avatar Character',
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

  const handleLocationRefUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploadingLocationRef(true);
    try {
      const localPreview = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target?.result || '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (localPreview) {
        setLocationRefPreview(localPreview);
        setLocationRefUrl(localPreview);
      }
      const uploadedUrl = await studio.uploadRef(file, 'location');
      if (uploadedUrl) {
        setLocationRefUrl(uploadedUrl);
      }
    } finally {
      setIsUploadingLocationRef(false);
    }
  };

  const handlePropRefUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploadingPropRef(true);
    try {
      const localPreview = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target?.result || '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (localPreview) {
        setPropRefPreview(localPreview);
        setPropRefUrl(localPreview);
      }
      const uploadedUrl = await studio.uploadRef(file, 'prop');
      if (uploadedUrl) {
        setPropRefUrl(uploadedUrl);
      }
    } finally {
      setIsUploadingPropRef(false);
    }
  };

  // --- CHARACTER GENERATION ---
  const handleGenerateCharacter = async () => {
    if (studio.generating || isUploading) return;
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'avatar' })) return;

    const anyRefAttached = Boolean(
      hasUploadedPhoto || studio.leftProfileRefUrl || studio.leftProfileRefPreview || studio.wardrobeRefUrl || studio.wardrobeRefPreview
    );
    const rawDesc = wardrobeNotes.trim();

    if (!anyRefAttached && !rawDesc) {
      useAppStore
        .getState()
        .showToast?.('Enter a character prompt or upload a reference image first.', 'warning');
      return;
    }

    if (!hasCredits) {
      useAppStore
        .getState()
        .showToast?.(
          `Insufficient Credits: Need ${requiredCredits} Coins (Balance: ${userCredits}).`,
          'error'
        );
      return;
    }

    const usePureExternalPrompt =
      Boolean(rawDesc) &&
      (exactPromptMode || characterSubjectType === 'custom' || isExternalPromptText(rawDesc));

    // If an external prompt is pasted (or Exact Prompt mode is selected), carry ONLY the prompt into the payload
    if (usePureExternalPrompt) {
      await studio.generateBoard({
        boardType: 'CHARACTER',
        model: selectedEngine,
        aspectRatio,
        imageSize,
        isFreeTier: isFreeEligible,
        additionalContext: rawDesc,
        boardMeta: {
          rawPrompt: true,
        },
        refImageUrl: studio.refImageUrl || studio.refPreview || '',
        leftProfileRefUrl: studio.leftProfileRefUrl || studio.leftProfileRefPreview || '',
        wardrobeRefUrl: studio.wardrobeRefUrl || studio.wardrobeRefPreview || '',
        propRefUrl: '',
      });
      return;
    }

    // For Nano Banana 3 with attached image(s), use the server's dedicated 1-image / 2-image character sheet prompts
    const isNano3 = selectedEngine === 'gemini-nano-banana-3' || selectedEngine === 'banana2';
    if (isNano3 && characterSubjectType !== 'animal' && anyRefAttached) {
      await studio.generateBoard({
        boardType: 'CHARACTER',
        model: selectedEngine,
        aspectRatio,
        imageSize,
        isFreeTier: isFreeEligible,
        additionalContext: rawDesc,
        boardMeta: {
          rawPrompt: false,
          subjectType: characterSubjectType,
          ...(characterName.trim() ? { name: characterName.trim() } : {}),
        },
        refImageUrl: studio.refImageUrl || studio.refPreview || '',
        leftProfileRefUrl: studio.leftProfileRefUrl || studio.leftProfileRefPreview || '',
        wardrobeRefUrl: studio.wardrobeRefUrl || studio.wardrobeRefPreview || '',
        propRefUrl: '',
      });
      return;
    }

    // Clean, text-free 3-panel Character / Creature Sheet (zero banners, zero labels, zero invented age/height)
    let cleanSheetPrompt = '';
    if (characterSubjectType === 'animal') {
      const subjectLine = rawDesc || characterName.trim() || 'Detailed creature/animal';
      cleanSheetPrompt = `High-resolution 3-panel creature/animal turnaround reference sheet on a clean seamless light gray studio background.
Subject: ${subjectLine}.
Three evenly spaced vertical panels of the exact same subject with 100% consistent anatomy, markings, surface texture, and proportions:
- Left Panel: Detailed close-up head portrait under soft studio light.
- Center Panel: Full-body front three-quarter standing view showing complete silhouette.
- Right Panel: Full-body side/back view showing rear profile and tail/markings.
${anyRefAttached ? 'Match the exact design, colors, and features from the provided reference image(s).\n' : ''}Photorealistic studio lighting, crisp textures, clean minimal presentation.
${STRICT_NO_TEXT_RULE}`;
    } else {
      const subjectDesc = rawDesc
        ? anyRefAttached
          ? `Outfit & styling: ${rawDesc}.`
          : `Character appearance & outfit: ${rawDesc}.`
        : anyRefAttached
        ? 'Preserve the exact clothing, hairstyle, and likeness from the provided reference image(s).'
        : 'Contemporary realistic character in clean minimalist studio attire.';

      cleanSheetPrompt = `High-resolution 3-panel character turnaround reference sheet on a clean seamless light gray studio background.
${anyRefAttached ? 'Use the provided reference image(s) as the strict identity source — preserve the exact face, hairstyle, skin tone, proportions, and outfit across all three panels.\n' : ''}${subjectDesc}
Three clean vertical panels with generous spacing:
- Left Panel (approx. 45% width): Close-up head-and-shoulders portrait looking directly at the camera with a calm neutral expression.
- Center Panel (approx. 27.5% width): Full-body front view standing upright from head to footwear.
- Right Panel (approx. 27.5% width): Full-body back view at the exact same scale showing back of hair, outfit, and footwear.
Soft three-point studio lighting, natural realistic proportions, ultra-sharp facial and fabric detail, nothing cropped.
${STRICT_NO_TEXT_RULE}`;
    }

    await studio.generateBoard({
      boardType: 'CHARACTER',
      model: selectedEngine,
      aspectRatio,
      imageSize,
      isFreeTier: isFreeEligible,
      additionalContext: cleanSheetPrompt,
      boardMeta: {
        rawPrompt: true,
        subjectType: characterSubjectType,
        ...(characterName.trim() ? { name: characterName.trim() } : {}),
      },
      refImageUrl: studio.refImageUrl || studio.refPreview || '',
      leftProfileRefUrl: studio.leftProfileRefUrl || studio.leftProfileRefPreview || '',
      wardrobeRefUrl: studio.wardrobeRefUrl || studio.wardrobeRefPreview || '',
      propRefUrl: '',
    });
  };

  // --- LOCATION GENERATION ---
  const handleGenerateLocation = async () => {
    if (studio.generating || isUploading) return;
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'avatar' })) return;

    const desc = locationDesc.trim();
    if (!desc && !locationRefUrl) {
      useAppStore
        .getState()
        .showToast?.('Enter a location prompt or upload a reference image first.', 'warning');
      return;
    }

    if (!hasCredits) {
      useAppStore
        .getState()
        .showToast?.(
          `Insufficient Credits: Need ${requiredCredits} Coins (Balance: ${userCredits}).`,
          'error'
        );
      return;
    }

    const usePureExternalPrompt =
      Boolean(desc) &&
      locationLighting === 'auto' &&
      (exactPromptMode || isExternalPromptText(desc));

    // External prompt pasted -> carry ONLY the prompt into the payload (zero 35mm, zero defaults, zero text banners)
    if (usePureExternalPrompt) {
      await studio.generateBoard({
        boardType: 'LOCATION',
        model: selectedEngine,
        aspectRatio,
        isFreeTier: isFreeEligible,
        additionalContext: desc,
        boardMeta: {
          rawPrompt: true,
        },
        refImageUrl: locationRefUrl || '',
        leftProfileRefUrl: '',
        rightProfileRefUrl: '',
        wardrobeRefUrl: '',
        propRefUrl: '',
      });
      return;
    }

    const lightingMap = {
      daylight: 'Natural daylight illumination.',
      golden_hour: 'Warm low-angle golden hour sunlight.',
      moody_night: 'Atmospheric night lighting with realistic shadows and ambient glow.',
      overcast_fog: 'Soft diffused overcast light with subtle atmospheric mist.',
    };
    const optionalLighting = lightingMap[locationLighting] || '';
    const sceneVision = desc || 'the exact environment shown in the uploaded reference image';

    const cleanLocationPrompt = locationRefUrl
      ? `High-resolution wide establishing location reference photograph faithfully based on the uploaded reference image${desc ? ` (${desc})` : ''}.
Use the uploaded reference image as the strict visual source of truth — preserve its exact architecture, layout, structures, surfaces, color palette, and atmosphere while cleaning up any people, crowds, or distracting clutter.
${optionalLighting ? `${optionalLighting}\n` : ''}Photorealistic materials, natural spatial depth, single unified frame, completely empty scene with NO people or silhouettes, NO split panels.
${STRICT_NO_TEXT_RULE}`
      : `High-resolution wide establishing location scene: ${sceneVision}.
${optionalLighting ? `${optionalLighting}\n` : ''}Photorealistic materials, natural spatial depth, single unified frame, completely empty scene with NO people or silhouettes, NO split panels.
${STRICT_NO_TEXT_RULE}`;

    await studio.generateBoard({
      boardType: 'LOCATION',
      model: selectedEngine,
      aspectRatio,
      isFreeTier: isFreeEligible,
      additionalContext: cleanLocationPrompt,
      boardMeta: {
        rawPrompt: true,
        ...(locationName.trim() ? { name: locationName.trim() } : {}),
      },
      refImageUrl: locationRefUrl || '',
      leftProfileRefUrl: '',
      rightProfileRefUrl: '',
      wardrobeRefUrl: '',
      propRefUrl: '',
    });
  };

  // --- PROP GENERATION ---
  const handleGenerateProp = async () => {
    if (studio.generating || isUploading) return;
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'avatar' })) return;

    const desc = propDesc.trim();
    const effectivePropRefUrl = propRefUrl || studio.propRefUrl || '';
    if (!desc && !effectivePropRefUrl) {
      useAppStore
        .getState()
        .showToast?.('Enter a prop prompt or upload a reference image first.', 'warning');
      return;
    }

    if (!hasCredits) {
      useAppStore
        .getState()
        .showToast?.(
          `Insufficient Credits: Need ${requiredCredits} Coins (Balance: ${userCredits}).`,
          'error'
        );
      return;
    }

    const usePureExternalPrompt =
      Boolean(desc) && (exactPromptMode || isExternalPromptText(desc));

    if (usePureExternalPrompt) {
      await studio.generateBoard({
        boardType: 'OBJECT',
        model: selectedEngine,
        aspectRatio,
        isFreeTier: isFreeEligible,
        additionalContext: desc,
        boardMeta: {
          rawPrompt: true,
        },
        refImageUrl: '',
        leftProfileRefUrl: '',
        rightProfileRefUrl: '',
        wardrobeRefUrl: '',
        propRefUrl: effectivePropRefUrl,
      });
      return;
    }

    const cleanPropPrompt = effectivePropRefUrl
      ? `High-resolution studio prop reference sheet photograph of the EXACT object shown in the uploaded reference image, isolated cleanly on a pure seamless white studio background (#FFFFFF).
Analyze the uploaded reference image carefully and reproduce the EXACT same prop with 100% fidelity — preserve its exact shape, silhouette, proportions, colors, surface textures, markings, and hardware details. Do NOT substitute, redesign, or invent a different object.
Remove ALL background clutter, rooms, tables, hands, people, shadows, and distractions from the reference photo so ONLY the isolated prop remains centered on a pure clean white studio background.
${desc ? `Additional styling/refinement notes: ${desc}.\n` : ''}Balanced soft three-point studio lighting with a subtle natural contact shadow beneath the object, razor-sharp edges, authentic material texture, completely isolated with NO human hands, NO people, and NO split panels.
${STRICT_NO_TEXT_RULE}`
      : `High-resolution studio prop reference photograph of ${desc}, isolated cleanly on a pure seamless white studio background (#FFFFFF).
Soft three-point studio lighting with a subtle natural contact shadow, crisp edges, authentic material texture. Completely isolated object with NO human hands, NO people, and NO split panels.
${STRICT_NO_TEXT_RULE}`;

    await studio.generateBoard({
      boardType: 'OBJECT',
      model: selectedEngine,
      aspectRatio,
      isFreeTier: isFreeEligible,
      additionalContext: cleanPropPrompt,
      boardMeta: {
        rawPrompt: true,
        ...(propName.trim() ? { name: propName.trim() } : {}),
      },
      refImageUrl: '',
      leftProfileRefUrl: '',
      rightProfileRefUrl: '',
      wardrobeRefUrl: '',
      propRefUrl: effectivePropRefUrl,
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
    aspectRatio,
    setAspectRatio,
    imageSize,
    setImageSize,
    exactPromptMode,
    setExactPromptMode,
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
