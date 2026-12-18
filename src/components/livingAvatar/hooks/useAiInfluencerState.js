import { useState, useEffect, useCallback, useMemo } from 'react';
import { getApiUrl } from '../../../config/apiConfig';
import { supabase } from '../../../lib/supabase';
import { useAppStore } from '../../../store';
import { useShorts } from '../../../hooks/useShorts';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';
import fallbackCatalog from '../aiInfluencerCatalogFallback.json';

export const HUMAN_TIERS = [
  { id: 'normal', label: 'Average', desc: 'Natural human appearance' },
  { id: 'freak', label: 'Bold', desc: 'Distinctive & stylized traits' },
  { id: 'total', label: 'Extreme', desc: 'Strong appearance transformation' },
];

export const ANIMAL_TIERS = [
  { id: 'cats', label: 'Cat' },
  { id: 'dogs', label: 'Dog' },
  { id: 'frogs', label: 'Frog' },
  { id: 'capybaras', label: 'Rodent' },
  { id: 'birds', label: 'Bird' },
  { id: 'insects', label: 'Insect' },
];

export const ANIMAL_BODY_COLOR_PRESETS = [
  { hex: '#D9A066', label: 'Warm Tan' },
  { hex: '#2B2B2F', label: 'Obsidian' },
  { hex: '#EAE6DF', label: 'Ivory' },
  { hex: '#8B5A2B', label: 'Chestnut' },
  { hex: '#6F8F72', label: 'Moss Green' },
  { hex: '#4F7CAC', label: 'Slate Blue' },
  { hex: '#C85A32', label: 'Rust' },
];

export const INDIAN_ELEMENT_GROUPS = [
  {
    id: 'attire',
    label: 'Attire',
    items: [
      { id: 'silk_saree', label: 'Silk Saree', img: '/assets/indian-elements/silk_saree.jpg', prompt: 'wearing a rich Kanjeevaram silk saree with gold zari border and neatly draped pallu' },
      { id: 'royal_sherwani', label: 'Royal Sherwani', img: '/assets/indian-elements/royal_sherwani.jpg', prompt: 'wearing a regal structured sherwani with fine gold zari embroidery and draped stole' },
      { id: 'kurta_pajama', label: 'Embroidered Kurta', prompt: 'wearing a tailored Indian linen kurta with subtle chikankari embroidery and relaxed trousers' },
      { id: 'lehenga', label: 'Lehenga Choli', prompt: 'wearing an ornate embroidered Indian lehenga choli with a flowing sheer dupatta' },
      { id: 'veshti', label: 'Kasavu Veshti', prompt: 'wearing a crisp South Indian cotton shirt paired with a traditional gold-bordered kasavu veshti' },
      { id: 'indo_western', label: 'Indo-Western', prompt: 'wearing contemporary Mumbai Indo-Western fusion streetwear blending artisanal Indian textiles with modern tailoring' },
    ],
  },
  {
    id: 'accents',
    label: 'Accents & Jewelry',
    items: [
      { id: 'jhumka', label: 'Jhumka Earrings', img: '/assets/indian-elements/jhumka_earrings.jpg', prompt: 'wearing intricate antique gold jhumka earrings', jewelry: true },
      { id: 'bindi', label: 'Bindi', prompt: 'wearing a delicate traditional forehead bindi' },
      { id: 'kajal', label: 'Kajal Eyes', prompt: 'with expressive dark kohl-lined kajal eyes' },
      { id: 'temple_jewelry', label: 'Temple Jewelry', prompt: 'wearing classic South Indian antique gold temple necklace and bangles', jewelry: true },
      { id: 'nose_pin', label: 'Nose Pin', prompt: 'wearing a delicate traditional gold nose pin', jewelry: true },
      { id: 'gajra', label: 'Jasmine Gajra', prompt: 'with fresh white jasmine gajra flowers tucked into the hair' },
      { id: 'tilak', label: 'Subtle Tilak', prompt: 'with a subtle traditional forehead tilak mark' },
      { id: 'mehendi', label: 'Mehendi', prompt: 'with fine traditional henna mehendi patterns on hands' },
    ],
  },
];

const ALL_INDIAN_ELEMENTS = INDIAN_ELEMENT_GROUPS.flatMap((g) => g.items);

export const INDIAN_QUICK_PRESETS = [
  { id: 'mumbai_creator', label: 'Mumbai Creator', elements: ['indo_western'], extra: 'contemporary urban Mumbai creator aesthetic, natural warm skin tones' },
  { id: 'south_cinema', label: 'South Indian Cinema', elements: ['silk_saree', 'jhumka', 'bindi', 'kajal'], extra: 'authentic South Indian cinema styling, warm natural editorial lighting' },
  { id: 'royal_jaipur', label: 'Royal Jaipur', elements: ['royal_sherwani', 'temple_jewelry'], extra: 'regal Rajasthani heritage styling with artisanal embroidery' },
  { id: 'festive_classic', label: 'Festive Classic', elements: ['kurta_pajama', 'tilak'], extra: 'warm festive Indian styling, crisp traditional tailoring' },
];

const HUMAN_TIER_SET = new Set(HUMAN_TIERS.map((t) => t.id));

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function useAiInfluencerState() {
  const userProfile = useAppStore((s) => s.userProfile);
  const userShorts = useAppStore((s) => s.userShorts);
  const openProjectVault = useAppStore((s) => s.openProjectVault);
  const isProjectVaultOpen = useAppStore((s) => s.isProjectVaultOpen);
  const { shorts, refresh: refreshShorts, isAdmin } = useShorts();

  const userCredits = shorts ?? userShorts ?? 0;
  const userId = userProfile?.id || 'anon';
  const projectBoxUserId = userProfile?.id || 'local_creator';
  const requiredCredits = 2;

  useEffect(() => {
    refreshShorts?.();
  }, [refreshShorts]);

  // Mode & Tier
  const [tier, setTierState] = useState('normal');
  const isHuman = HUMAN_TIER_SET.has(tier);

  // Live Higgsfield catalog (seeded with snapshot for zero-latency visuals, refreshed live from /api/ai-influencer/options)
  const [catalogCategories, setCatalogCategories] = useState(
    () => (Array.isArray(fallbackCatalog?.categories) ? fallbackCatalog.categories : [])
  );
  const [catalogRevision, setCatalogRevision] = useState(
    () => fallbackCatalog?.config_revision || ''
  );
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [activeCategoryKey, setActiveCategoryKey] = useState('');

  // Inputs
  const [selection, setSelection] = useState({});
  const [selectedIndianElements, setSelectedIndianElements] = useState([]);
  const [indianPresetNote, setIndianPresetNote] = useState('');
  const [characterName, setCharacterName] = useState('');
  const [brief, setBrief] = useState('');
  const [identityImage, setIdentityImage] = useState('');
  const [itemImages, setItemImages] = useState(['', '', '']);
  const [seed, setSeed] = useState('');
  const [variationIndex, setVariationIndex] = useState(0);
  const [bodyColor, setBodyColor] = useState('');
  const [pinnedSpecies, setPinnedSpecies] = useState('');

  // Generation & Output
  const [generating, setGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState('');
  const [lastMeta, setLastMeta] = useState(null);
  const [error, setError] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [gallery, setGallery] = useState([]);

  // Cloud Project Box sync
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
      // Offline fallback
    }
  }, [projectBoxUserId]);

  useEffect(() => {
    void loadCloudProjects();
  }, [loadCloudProjects, isProjectVaultOpen]);

  const handleSelectCloudProject = useCallback((projId) => {
    setSelectedCloudProjectId(projId);
    if (projId) localStorage.setItem('avatar_active_project_box_id', projId);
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

  // Fetch live Higgsfield appearance options (falls back silently to bundled snapshot if server not restarted yet)
  const fetchOptions = useCallback(async () => {
    setLoadingCatalog((prev) => (catalogCategories.length === 0 ? true : prev));
    setCatalogError('');
    try {
      const res = await fetch(getApiUrl('/api/ai-influencer/options'));
      if (!res.ok) throw new Error(`Options proxy status ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data.categories) || data.categories.length === 0) {
        throw new Error('Empty appearance catalog.');
      }
      setCatalogCategories(data.categories);
      if (data.config_revision && data.config_revision !== catalogRevision) {
        setCatalogRevision(data.config_revision);
        try {
          const prevRev = localStorage.getItem('hf_ai_influencer_rev');
          if (prevRev && prevRev !== data.config_revision) {
            setSelection({});
          }
          localStorage.setItem('hf_ai_influencer_rev', data.config_revision);
        } catch {
          // ignore storage error
        }
      }
    } catch (err) {
      if (catalogCategories.length === 0) {
        setCatalogError(err.message || 'Appearance catalog unavailable.');
      }
    } finally {
      setLoadingCatalog(false);
    }
  }, [catalogCategories.length, catalogRevision]);

  useEffect(() => {
    void fetchOptions();
  }, [fetchOptions]);

  // Fetch past AI Influencer sheets from Supabase
  const fetchGallery = useCallback(async () => {
    if (!supabase || userId === 'anon') return;
    try {
      const { data, error: err } = await supabase
        .from('avatar_generations')
        .select('*')
        .eq('user_id', userId)
        .eq('type', 'AI_INFLUENCER')
        .order('created_at', { ascending: false })
        .limit(24);
      if (!err && Array.isArray(data)) {
        setGallery(data);
      }
    } catch {
      // Ignore if table unavailable
    }
  }, [userId]);

  useEffect(() => {
    void fetchGallery();
  }, [fetchGallery]);

  // Filter categories & options for the active tier
  const visibleCategories = useMemo(() => {
    return catalogCategories
      .filter((cat) => Array.isArray(cat.tiers) && cat.tiers.includes(tier))
      .map((cat) => ({
        ...cat,
        options: (cat.options || []).filter(
          (opt) => !Array.isArray(opt.tiers) || opt.tiers.includes(tier)
        ),
      }))
      .filter((cat) => cat.options.length > 0);
  }, [catalogCategories, tier]);

  // Keep activeCategoryKey valid when tier changes
  useEffect(() => {
    if (visibleCategories.length === 0) return;
    if (!visibleCategories.some((c) => c.key === activeCategoryKey)) {
      setActiveCategoryKey(visibleCategories[0].key);
    }
  }, [visibleCategories, activeCategoryKey]);

  const activeCategory = useMemo(
    () => visibleCategories.find((c) => c.key === activeCategoryKey) || visibleCategories[0] || null,
    [visibleCategories, activeCategoryKey]
  );

  // Switch tier safely — prune any selection keys that are invalid for the new tier
  const setTier = useCallback(
    (nextTier) => {
      setTierState(nextTier);
      const nextIsHuman = HUMAN_TIER_SET.has(nextTier);
      if (nextIsHuman) {
        setVariationIndex(0);
        setBodyColor('');
        setPinnedSpecies('');
      } else if (nextTier !== 'insects') {
        setPinnedSpecies('');
      }

      setSelection((prev) => {
        const nextCats = catalogCategories.filter(
          (cat) => Array.isArray(cat.tiers) && cat.tiers.includes(nextTier)
        );
        const cleaned = {};
        for (const cat of nextCats) {
          const prevKeys = prev[cat.key];
          if (!Array.isArray(prevKeys) || prevKeys.length === 0) continue;
          const allowedOptKeys = new Set(
            (cat.options || [])
              .filter((o) => !Array.isArray(o.tiers) || o.tiers.includes(nextTier))
              .map((o) => o.key)
          );
          const valid = prevKeys.filter((k) => allowedOptKeys.has(k)).slice(0, cat.max || 1);
          if (valid.length > 0) cleaned[cat.key] = valid;
        }
        return cleaned;
      });
    },
    [catalogCategories]
  );

  // Toggle option respecting max, exclusive, and facial slot rules
  const toggleOption = useCallback((category, option) => {
    setSelection((prev) => {
      const current = Array.isArray(prev[category.key]) ? [...prev[category.key]] : [];
      const exists = current.includes(option.key);

      if (exists) {
        const next = current.filter((k) => k !== option.key);
        const copy = { ...prev };
        if (next.length === 0) delete copy[category.key];
        else copy[category.key] = next;
        return copy;
      }

      const maxAllowed = Math.max(1, Number(category.max) || 1);

      // Single-select or exclusive option replaces all in category
      if (maxAllowed === 1 || option.exclusive) {
        return { ...prev, [category.key]: [option.key] };
      }

      // Remove any exclusive option already selected in this category
      const optByKey = new Map((category.options || []).map((o) => [o.key, o]));
      let filtered = current.filter((k) => !optByKey.get(k)?.exclusive);

      // Respect non-null facial slot exclusivity
      if (option.slot) {
        filtered = filtered.filter((k) => optByKey.get(k)?.slot !== option.slot);
      }

      // Enforce max limit (drop oldest if full)
      while (filtered.length >= maxAllowed) {
        filtered.shift();
      }
      filtered.push(option.key);

      return { ...prev, [category.key]: filtered };
    });
  }, []);

  const clearCategorySelection = useCallback((catKey) => {
    setSelection((prev) => {
      const copy = { ...prev };
      delete copy[catKey];
      return copy;
    });
  }, []);

  const resetAllSelections = useCallback(() => {
    setSelection({});
    setSelectedIndianElements([]);
    setIndianPresetNote('');
  }, []);

  const toggleIndianElement = useCallback(
    (itemId) => {
      const item = ALL_INDIAN_ELEMENTS.find((x) => x.id === itemId);
      setSelectedIndianElements((prev) => {
        const exists = prev.includes(itemId);
        const next = exists ? prev.filter((id) => id !== itemId) : [...prev, itemId];
        if (!exists && isHuman) {
          setSelection((selPrev) => {
            const nextSel = { ...selPrev };
            if (!nextSel.ethnicity_origin_base) {
              nextSel.ethnicity_origin_base = ['indian'];
            }
            if (item?.jewelry) {
              const curAcc = Array.isArray(nextSel.accessory)
                ? nextSel.accessory.filter((k) => k !== 'acc_none')
                : [];
              if (!curAcc.includes('acc_jewelry') && curAcc.length < 3) {
                nextSel.accessory = [...curAcc, 'acc_jewelry'];
              }
            }
            return nextSel;
          });
        }
        return next;
      });
    },
    [isHuman]
  );

  const applyIndianPreset = useCallback(
    (preset) => {
      if (!preset) return;
      setSelectedIndianElements(preset.elements || []);
      setIndianPresetNote(preset.extra || '');
      if (isHuman) {
        setSelection((selPrev) => ({
          ...selPrev,
          ethnicity_origin_base: ['indian'],
        }));
      }
    },
    [isHuman]
  );

  const clearIndianElements = useCallback(() => {
    setSelectedIndianElements([]);
    setIndianPresetNote('');
  }, []);

  const totalSelectedTraits = useMemo(
    () => Object.values(selection).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0),
    [selection]
  );

  // Upload handlers
  const handleIdentityUpload = async (file) => {
    if (!file) {
      setIdentityImage('');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setIdentityImage(dataUrl);
    } catch {
      useAppStore.getState().showToast?.('Failed to read identity photo.', 'error');
    }
  };

  const handleItemUpload = async (slotIdx, file) => {
    if (!file) {
      setItemImages((prev) => prev.map((v, i) => (i === slotIdx ? '' : v)));
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setItemImages((prev) => prev.map((v, i) => (i === slotIdx ? dataUrl : v)));
    } catch {
      useAppStore.getState().showToast?.('Failed to read item reference.', 'error');
    }
  };

  // Project Box picking & saving
  const handleOpenProjectBox = useCallback(() => {
    openProjectVault?.('character');
  }, [openProjectVault]);

  const handlePickFromProjectBox = useCallback(
    (target) => {
      const cat = target === 'identity' ? 'character' : 'wardrobe';
      openProjectVault?.(cat, (item) => {
        if (!item?.url) return;
        if (target === 'identity') {
          setIdentityImage(item.url);
          if (!characterName && item.name) setCharacterName(item.name);
        } else if (typeof target === 'number') {
          setItemImages((prev) => prev.map((v, i) => (i === target ? item.url : v)));
        }
        useAppStore.getState().closeProjectVault?.();
      });
    },
    [openProjectVault, characterName]
  );

  // Also respond to global "Use" button in Project Box
  useEffect(() => {
    const onProjectBoxUse = (e) => {
      const detail = e?.detail;
      if (!detail?.url) return;
      const cat = String(detail.category || '').toLowerCase();
      if (cat === 'wardrobe' || cat === 'prop') {
        setItemImages((prev) => {
          const emptyIdx = prev.findIndex((x) => !x);
          const targetIdx = emptyIdx === -1 ? 0 : emptyIdx;
          return prev.map((v, i) => (i === targetIdx ? detail.url : v));
        });
      } else {
        setIdentityImage(detail.url);
        if (!characterName && detail.name) setCharacterName(detail.name);
      }
      useAppStore.getState().closeProjectVault?.();
    };
    window.addEventListener('zerolens:project-box-use-ref', onProjectBoxUse);
    return () => window.removeEventListener('zerolens:project-box-use-ref', onProjectBoxUse);
  }, [characterName]);

  useEffect(() => {
    setSavedToProjectBoxOk(false);
  }, [generatedImage]);

  const saveGeneratedToProjectBox = useCallback(
    async (explicitUrl = null, explicitName = null) => {
      const targetUrl = explicitUrl || generatedImage;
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
              title: 'AI Influencer Cast',
              description: 'AI Influencer character reference sheets',
            }),
          });
          const createData = await createRes.json();
          if (!createRes.ok) throw new Error(createData.error || 'Could not create Project Box.');
          targetProject = createData.project;
          setCloudProjects(createData.projects || []);
          if (targetProject?.id) {
            setSelectedCloudProjectId(targetProject.id);
            localStorage.setItem('avatar_active_project_box_id', targetProject.id);
          }
        }

        let saveUrl = targetUrl;
        if (!saveUrl.startsWith('data:') && !/^https?:\/\//i.test(saveUrl)) {
          saveUrl = new URL(saveUrl, getApiUrl('/')).href;
        }
        const isDataUrl = saveUrl.startsWith('data:');
        const itemName = (explicitName || characterName.trim() || `AI Influencer (${tier})`).slice(0, 80);

        const res = await fetch(
          getApiUrl(`/api/project-box/projects/${encodeURIComponent(targetProject.id)}/items`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: projectBoxUserId,
              ...(isDataUrl ? { imageData: saveUrl } : { url: saveUrl }),
              name: itemName,
              category: 'character_sheet',
            }),
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save to Project Box.');

        if (Array.isArray(data.projects)) setCloudProjects(data.projects);
        setSavedToProjectBoxOk(true);
        useAppStore
          .getState()
          .showToast?.(`Saved "${itemName}" to Project Box (${targetProject.title})`, 'success');
      } catch (err) {
        useAppStore.getState().showToast?.(err.message || 'Could not save to Project Box.', 'error');
      } finally {
        setSavingToProjectBox(false);
      }
    },
    [generatedImage, savingToProjectBox, activeCloudProject, projectBoxUserId, characterName, tier]
  );

  // Generate AI Influencer Sheet
  const handleGenerate = useCallback(
    async (override = {}) => {
      if (generating) return;
      if (!ensureSignedInOrRedirect({ userProfile, isAdmin, returnTab: 'living-avatar' })) return;

      if (!isAdmin && userCredits < requiredCredits) {
        useAppStore
          .getState()
          .showToast?.(
            `Insufficient Credits: Need ${requiredCredits} Coins (Balance: ${userCredits}).`,
            'error'
          );
        return;
      }

      setGenerating(true);
      setError('');

      const activeSeedRaw = override.seed !== undefined ? override.seed : seed;
      const parsedSeed =
        activeSeedRaw !== '' && activeSeedRaw !== null && Number.isInteger(Number(activeSeedRaw))
          ? Number(activeSeedRaw)
          : null;
      const activeVarIdx =
        override.variationIndex !== undefined
          ? override.variationIndex
          : isHuman
          ? 0
          : variationIndex;

      const indianPromptParts = selectedIndianElements
        .map((id) => ALL_INDIAN_ELEMENTS.find((x) => x.id === id)?.prompt)
        .filter(Boolean);
      const indianDirective = [
        indianPromptParts.length > 0 ? `Indian styling details: ${indianPromptParts.join(', ')}.` : '',
        indianPresetNote ? `${indianPresetNote}.` : '',
      ]
        .filter(Boolean)
        .join(' ');
      const compiledBrief = [indianDirective, brief.trim()].filter(Boolean).join(' ').slice(0, 4000);

      try {
        const res = await fetch(getApiUrl('/api/ai-influencer/generate'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            engine: 'gemini-nano-banana-3',
            tier,
            brief: compiledBrief,
            characterName: characterName.trim(),
            selection,
            image_url: identityImage || null,
            item_image_urls: itemImages.filter(Boolean),
            seed: parsedSeed,
            variation_index: isHuman ? 0 : activeVarIdx,
            body_color: isHuman ? null : bodyColor || null,
            pinned_species: tier === 'insects' ? pinnedSpecies.trim() || null : null,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.outputUrl) {
          throw new Error(data.error || 'Failed to generate AI Influencer sheet.');
        }

        setGeneratedImage(data.outputUrl);
        setLastMeta({
          tier: data.tier || tier,
          seed: data.seed ?? parsedSeed,
          variation_index: data.variation_index ?? activeVarIdx,
        });

        const sheetLabel = characterName.trim() || `AI Influencer (${tier})`;
        useAppStore.getState().addUnifiedAsset?.({
          url: data.outputUrl,
          ts: Date.now(),
          aspect: '16:9',
          type: 'image',
          folder: 'avatar',
          prompt: brief.trim() || `AI Influencer ${tier} sheet`,
          name: sheetLabel,
        });

        if (activeCloudProject?.id) {
          void saveGeneratedToProjectBox(data.outputUrl, sheetLabel);
        }

        void fetchGallery();
      } catch (err) {
        setError(err.message || 'Generation failed.');
        useAppStore.getState().showToast?.(err.message || 'Generation failed.', 'error');
      } finally {
        refreshShorts?.();
        setGenerating(false);
      }
    },
    [
      generating,
      userProfile,
      isAdmin,
      userCredits,
      requiredCredits,
      seed,
      isHuman,
      variationIndex,
      userId,
      tier,
      brief,
      selectedIndianElements,
      indianPresetNote,
      characterName,
      selection,
      identityImage,
      itemImages,
      bodyColor,
      pinnedSpecies,
      activeCloudProject?.id,
      saveGeneratedToProjectBox,
      fetchGallery,
      refreshShorts,
    ]
  );

  // Next animal variation: lock a seed if empty and increment variation_index
  const handleNextVariation = useCallback(() => {
    if (generating || isHuman) return;
    let lockedSeed = seed;
    if (!lockedSeed) {
      lockedSeed = String(Math.floor(1 + Math.random() * 999999));
      setSeed(lockedSeed);
    }
    const nextIdx = variationIndex + 1;
    setVariationIndex(nextIdx);
    void handleGenerate({ seed: lockedSeed, variationIndex: nextIdx });
  }, [generating, isHuman, seed, variationIndex, handleGenerate]);

  const randomizeSeed = useCallback(() => {
    setSeed(String(Math.floor(1 + Math.random() * 999999)));
  }, []);

  const downloadImage = useCallback(() => {
    if (!generatedImage) return;
    const clean = (characterName.trim() || `ai-influencer-${tier}`).toLowerCase().replace(/\s+/g, '-');
    const filename = `zerolens-${clean}-${Date.now()}.png`;
    if (generatedImage.startsWith('data:') || generatedImage.startsWith('blob:')) {
      const a = document.createElement('a');
      a.href = generatedImage;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    const downloadUrl = getApiUrl(
      `/api/proxy-image?url=${encodeURIComponent(generatedImage)}&download=${encodeURIComponent(filename)}`
    );
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [generatedImage, characterName, tier]);

  return {
    userCredits,
    requiredCredits,
    tier,
    setTier,
    isHuman,
    catalogRevision,
    loadingCatalog,
    catalogError,
    fetchOptions,
    visibleCategories,
    activeCategory,
    activeCategoryKey,
    setActiveCategoryKey,
    selection,
    toggleOption,
    clearCategorySelection,
    resetAllSelections,
    totalSelectedTraits,
    selectedIndianElements,
    toggleIndianElement,
    applyIndianPreset,
    clearIndianElements,
    characterName,
    setCharacterName,
    brief,
    setBrief,
    identityImage,
    setIdentityImage,
    handleIdentityUpload,
    itemImages,
    handleItemUpload,
    seed,
    setSeed,
    randomizeSeed,
    variationIndex,
    setVariationIndex,
    bodyColor,
    setBodyColor,
    pinnedSpecies,
    setPinnedSpecies,
    generating,
    generatedImage,
    setGeneratedImage,
    lastMeta,
    error,
    isExpanded,
    setIsExpanded,
    isGalleryOpen,
    setIsGalleryOpen,
    gallery,
    cloudProjects,
    activeCloudProject,
    handleSelectCloudProject,
    projectAssetCount,
    handleOpenProjectBox,
    handlePickFromProjectBox,
    saveGeneratedToProjectBox,
    savingToProjectBox,
    savedToProjectBoxOk,
    handleGenerate,
    handleNextVariation,
    downloadImage,
  };
}

