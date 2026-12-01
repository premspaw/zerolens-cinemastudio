import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useAppStore, inferStudioFolder } from '../../../store';
import { useShorts } from '../../../hooks/useShorts';
import { SHORTS_COST } from '../../../config/shortsConfig';
import { canAccessStudioFeature, FEATURE_MIN_TIER } from '../../../config/planTiers';
import { supabase } from '../../../lib/supabase';
import { sanitizeUserErrorMessage } from '../../../utils/errorSanitizer';
import { ensureSignedInOrRedirect } from '../../../utils/authRedirect';
import { resolveUrl, getApiUrl } from '../../../config/apiConfig';
import { getMediaPreviewUrl, probeVideoDuration } from '../remixConstants';

export function useRemixStudio({ initialMode = 'motion-transfer' } = {}) {
  // Mode: 'motion-transfer' | 'object-swap' | 'ai-influencer'
  const [activeMode, setActiveMode] = useState(
    initialMode === 'ai-influencer' || initialMode === 'remixnfluencer' || initialMode === 'creator-influencer'
      ? 'ai-influencer'
      : initialMode === 'object-swap'
      ? 'object-swap'
      : 'motion-transfer'
  );

  const defaultMotionPrompt = 'Transform the subject from Image 1 with cinematic lighting, dynamic styling and high-end aesthetic fidelity while preserving the exact motion from driving video';
  const defaultSwapPrompt = 'Swap the target object in the video with the reference item from Image 1, preserving flawless lighting, depth, and motion dynamics.';
  const defaultInfluencerBrief = 'High-end aesthetic character sheet, studio lighting, crisp 2K resolution close-up and full body view';

  const [prompt, setPrompt] = useState(initialMode === 'object-swap' ? defaultSwapPrompt : defaultMotionPrompt);
  const [resolution, setResolution] = useState('720p');
  const [mobileTab, setMobileTab] = useState('controls'); // 'controls' | 'gallery'
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 1024 : false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(typeof window !== 'undefined' && window.innerWidth < 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  
  // Media State
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState('');

  // Array of { id, url, tag: 'Image 1', token: '@image1', name: string }
  const [referenceImages, setReferenceImages] = useState([]); 

  // AI Influencer Specific State
  const [aiTier, setAiTier] = useState('normal'); // 'normal' | 'freak' | 'total' | 'cats' | 'dogs' | 'capybaras' | 'birds' | 'insects' | 'frogs'
  const [aiBrief, setAiBrief] = useState(defaultInfluencerBrief);
  const [aiIdentityPhoto, setAiIdentityPhoto] = useState('');
  const [aiItemImages, setAiItemImages] = useState([]); // Array of strings (up to 3)
  const [aiSelection, setAiSelection] = useState({}); // { categoryKey: [optionKey, ...] }
  const [aiSeed, setAiSeed] = useState('');
  const [aiVariationIndex, setAiVariationIndex] = useState(0);
  const [aiBodyColor, setAiBodyColor] = useState('#D9A066');
  const [aiPinnedSpecies, setAiPinnedSpecies] = useState('');
  const [optionsCatalog, setOptionsCatalog] = useState([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);
  const [activeCatalogCategory, setActiveCatalogCategory] = useState(null);

  // Gallery Picker State
  const [showGalleryModal, setShowGalleryModal] = useState(false);
  const [galleryTarget, setGalleryTarget] = useState('image'); // 'image' | 'video' | 'ai-identity' | 'ai-item'

  // Autocomplete Mentions Query State (@image1, @video1, etc.)
  const [mentionSearch, setMentionSearch] = useState(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [mentionCursorPos, setMentionCursorPos] = useState(0);

  // Generation & Progress State
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [generatedResult, setGeneratedResult] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'ai-influencer' | 'motion-transfer' | 'object-swap'
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);

  const [videoDuration, setVideoDuration] = useState(5);

  const fileInputVideoRef = useRef(null);
  const fileInputImageRef = useRef(null);
  const fileInputIdentityRef = useRef(null);
  const fileInputItemRef = useRef(null);
  const promptTextareaRef = useRef(null);
  const galleryScrollRef = useRef(null);

  const scrollGallery = (direction) => {
    if (galleryScrollRef.current) {
      const scrollAmount = 300;
      galleryScrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  const { shorts, spend, refund, canAfford, refresh: refreshShorts } = useShorts();
  const userProfile = useAppStore(state => state.userProfile);
  const remixInitialData = useAppStore(state => state.remixInitialData);
  const clearRemixInitialData = useAppStore(state => state.clearRemixInitialData);
  const showToast = useAppStore(state => state.showToast);

  useEffect(() => {
    refreshShorts();
  }, [refreshShorts]);

  // Apply template pre-population data if sent from Templates page
  useEffect(() => {
    if (remixInitialData) {
      if (remixInitialData.videoUrl) {
        setVideoPreview(remixInitialData.videoUrl);
        setVideoFile(null);
        if (remixInitialData.duration) {
          const parsed = parseInt(remixInitialData.duration, 10);
          if (!isNaN(parsed) && parsed > 0) {
            setVideoDuration(parsed);
          }
        }
        probeVideoDuration(remixInitialData.videoUrl).then(dur => {
          if (dur > 0) setVideoDuration(dur);
        });
      }
      if (remixInitialData.prompt) {
        setPrompt(remixInitialData.prompt);
      }
      setActiveMode('motion-transfer');
      if (showToast) {
        showToast(`Template applied: ${remixInitialData.templateTitle || 'Ready to Remix'}!`, 'success');
      }
      clearRemixInitialData();
    }
  }, [remixInitialData, clearRemixInitialData, showToast]);

  const isSwapMode = activeMode === 'object-swap';
  const isInfluencerMode = activeMode === 'ai-influencer';

  const costKey = isInfluencerMode
    ? 'ai_influencer'
    : isSwapMode
    ? `object_swap_${resolution}`
    : `remix_motion_transfer_${resolution}`;

  const ratePerSec = isInfluencerMode
    ? (SHORTS_COST.ai_influencer ?? 6)
    : (SHORTS_COST[costKey] ?? (resolution === '480p' ? 32 : resolution === '1080p' ? 82 : 57));
  const effectiveDuration = Math.min(30, Math.max(1, Math.round(videoDuration || 5)));

  // Authoritative per-job total credit cost = per-second rate × uploaded/template video duration (1–30s)
  const costAmount = isInfluencerMode ? ratePerSec : ratePerSec * effectiveDuration;

  // Persistent History Load on Mount + Database Sync
  useEffect(() => {
    let isMounted = true;

    // Helper to get deleted assets set
    const getDeletedSet = () => {
      try {
        return new Set(JSON.parse(localStorage.getItem('zerolens_deleted_assets_v1') || '[]'));
      } catch (_) {
        return new Set();
      }
    };

    // 1. Instant local restore (filtering out any deleted items)
    try {
      const saved = localStorage.getItem('remix_studio_history_v1');
      const deletedSet = getDeletedSet();
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sanitized = [];
          const seen = new Set();
          parsed.forEach(item => {
            if (!item) return;
            const key = item.id ? String(item.id) : (item.url || '');
            if (seen.has(key)) return;
            if (deletedSet.has(item.url) || deletedSet.has(String(item.id))) return; // Exclude deleted
            if (inferStudioFolder(item) !== 'remix') return; // Strict studio isolation
            seen.add(key);
            const isInf = item.mode === 'ai-influencer' || item.type === 'image';
            sanitized.push({
              ...item,
              type: isInf ? 'image' : (item.type || 'video'),
              url: getMediaPreviewUrl(item.url, isInf)
            });
          });
          setHistoryList(sanitized);
          setGeneratedResult(prev => prev || sanitized[0]);
        }
      }
    } catch (err) {
      console.warn('[RemixStudio] Failed to load local history:', err);
    }

    // 2. Fetch authenticated user's remix records from database
    if (userProfile?.id && userProfile.id !== 'anonymous' && supabase) {
      (async () => {
        try {
          const { data, error } = await supabase
            .from('assets')
            .select('*')
            .eq('user_id', userProfile.id)
            .order('created_at', { ascending: false })
            .limit(60);

          if (!error && Array.isArray(data) && isMounted) {
            const deletedSet = getDeletedSet();
            const dbItems = data.filter(a => {
              if (a.is_deleted || a.metadata?.is_deleted || a.metadata?.deleted_by_user) return false;
              if (deletedSet.has(a.url) || deletedSet.has(String(a.id))) return false;
              if (inferStudioFolder(a) !== 'remix') return false;
              const mode = a.metadata?.mode;
              const nameLower = (a.name || '').toLowerCase();
              return mode === 'ai-influencer' || mode === 'object-swap' || mode === 'motion-transfer' ||
                nameLower.includes('influencer') || nameLower.includes('motion remix') || nameLower.includes('object swap');
            }).map(a => {
              const isInf = a.metadata?.mode === 'ai-influencer' || a.type === 'image' || (a.name || '').toLowerCase().includes('influencer');
              return {
                id: a.id,
                mode: a.metadata?.mode || (isInf ? 'ai-influencer' : 'motion-transfer'),
                type: isInf ? 'image' : 'video',
                prompt: a.metadata?.prompt || a.name || 'Remix Generation',
                resolution: a.metadata?.resolution || (isInf ? '2K Sheet' : '720p'),
                url: getMediaPreviewUrl(a.url, isInf),
                zipUrl: a.metadata?.zipUrl || null,
                movUrl: a.metadata?.movUrl || null,
                jsxUrl: a.metadata?.jsxUrl || null,
                fbxUrl: a.metadata?.fbxUrl || null,
                plyUrl: a.metadata?.plyUrl || null,
                createdAt: a.created_at ? new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently',
                meta: a.metadata || {}
              };
            });

            if (dbItems.length > 0) {
              setHistoryList(prev => {
                const merged = [];
                const seenIds = new Set();
                const seenUrls = new Set();

                const normalizeUrl = (u) => {
                  if (!u) return '';
                  try {
                    if (u.includes('proxy-image?url=')) {
                      const match = u.match(/proxy-image\?url=([^&]+)/);
                      if (match && match[1]) return decodeURIComponent(match[1]).split('?')[0];
                    }
                    return u.split('?')[0];
                  } catch (_) {
                    return u;
                  }
                };

                // Add dbItems first, then prev without duplicating ID or URL
                [...dbItems, ...prev].forEach(item => {
                  if (!item) return;
                  if (deletedSet.has(item.url) || deletedSet.has(String(item.id))) return;
                  const idKey = item.id ? String(item.id) : null;
                  const urlKey = normalizeUrl(item.url);

                  if (idKey && seenIds.has(idKey)) return;
                  if (urlKey && seenUrls.has(urlKey)) return;

                  if (idKey) seenIds.add(idKey);
                  if (urlKey) seenUrls.add(urlKey);
                  merged.push(item);
                });

                try {
                  localStorage.setItem('remix_studio_history_v1', JSON.stringify(merged.slice(0, 60)));
                } catch (cacheErr) {
                  console.warn('[RemixStudio] Failed to cache merged history:', cacheErr);
                }
                return merged;
              });
              setGeneratedResult(prev => prev || dbItems[0]);
            }
          }
        } catch (dbErr) {
          console.warn('[RemixStudio] DB history load failed:', dbErr);
        }
      })();
    }

    return () => {
      isMounted = false;
    };
  }, [userProfile?.id]);

  // Helper to persist new generation into state and localStorage
  const saveToStudioHistory = (newItem) => {
    setHistoryList(prev => {
      const updated = [newItem, ...prev.filter(item => item.id !== newItem.id && item.url !== newItem.url)];
      try {
        localStorage.setItem('remix_studio_history_v1', JSON.stringify(updated.slice(0, 60)));
      } catch (err) {
        console.warn('[RemixStudio] Failed to save history to localStorage:', err);
      }
      return updated;
    });
  };

  const handleDeleteHistoryItem = (itemOrId, e) => {
    if (e) e.stopPropagation();
    const item = (typeof itemOrId === 'object' && itemOrId !== null)
      ? itemOrId
      : historyList.find(h => h.id === itemOrId) || { id: itemOrId };

    const targetId = item.id;
    const targetUrl = item.url;
    const idStr = targetId ? String(targetId) : '';

    // 1. Instantly remove from local React state
    setHistoryList(prev => {
      const updated = prev.filter(h => {
        if (targetId && h.id === targetId) return false;
        if (targetUrl && h.url === targetUrl) return false;
        return true;
      });
      try {
        localStorage.setItem('remix_studio_history_v1', JSON.stringify(updated));
      } catch (err) {
        console.warn('[RemixStudio] Failed to update localStorage history on delete:', err);
      }
      if (generatedResult && (generatedResult.id === targetId || generatedResult.url === targetUrl)) {
        setGeneratedResult(updated[0] || null);
      }
      return updated;
    });

    // 2. Track globally in persistent deleted storage so it NEVER reloads on refresh
    try {
      const deletedList = JSON.parse(localStorage.getItem('zerolens_deleted_assets_v1') || '[]');
      if (targetUrl && !deletedList.includes(targetUrl)) deletedList.push(targetUrl);
      if (idStr && !deletedList.includes(idStr)) deletedList.push(idStr);
      localStorage.setItem('zerolens_deleted_assets_v1', JSON.stringify(deletedList.slice(-500)));
    } catch (_) {
      void 0;
    }

    // 3. Remove from unified gallery store & vault
    try {
      useAppStore.getState().removeUnifiedAsset(idStr, targetUrl);
    } catch (_) {
      void 0;
    }

    // 4. Notify backend delete-asset API (soft deletes in DB & local fallback)
    try {
      fetch(`/api/delete-asset/${encodeURIComponent(idStr || 'item')}?url=${encodeURIComponent(targetUrl || '')}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: idStr, url: targetUrl })
      }).catch(err => console.warn('[RemixStudio] API delete notice:', err.message));
    } catch (_) {
      void 0;
    }

    // 5. Direct Supabase update: preserve audit logs while hiding from gallery
    if (supabase && userProfile?.id) {
      if (targetId && !isNaN(Number(targetId))) {
        supabase.from('assets').update({
          metadata: { is_deleted: true, deleted_by_user: true, deleted_at: new Date().toISOString() }
        }).eq('id', Number(targetId)).catch(() => {});
      }
      if (targetUrl) {
        supabase.from('assets').update({
          metadata: { is_deleted: true, deleted_by_user: true, deleted_at: new Date().toISOString() }
        }).eq('url', targetUrl).eq('user_id', userProfile.id).catch(() => {});
      }
    }
  };

  // Fetch Options Catalog for AI Influencer
  useEffect(() => {
    let isMounted = true;
    const fetchCatalog = async () => {
      setIsLoadingOptions(true);
      try {
        const resp = await fetch('/api/remix/ai-influencer/options');
        const data = await resp.json();
        if (isMounted && data.success && data.catalog?.categories) {
          setOptionsCatalog(data.catalog.categories);
          if (data.catalog.categories.length > 0) {
            setActiveCatalogCategory(data.catalog.categories[0].key);
          }
        }
      } catch (err) {
        console.warn('[RemixStudio] Failed to load options catalog:', err);
      } finally {
        if (isMounted) setIsLoadingOptions(false);
      }
    };
    fetchCatalog();
    return () => { isMounted = false; };
  }, []);

  // Switch Mode handler
  const handleModeChange = (mode) => {
    setActiveMode(mode);
    setErrorMessage('');
    if (mode === 'object-swap') {
      if (prompt === defaultMotionPrompt || !prompt.trim()) {
        setPrompt(defaultSwapPrompt);
      }
    } else if (mode === 'motion-transfer') {
      if (prompt === defaultSwapPrompt || !prompt.trim()) {
        setPrompt(defaultMotionPrompt);
      }
    }
  };

  // Convert File to Base64 Data URL
  const fileToDataUrl = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setVideoFile(file);
      // Instant duration probe via object URL
      try {
        const blobUrl = URL.createObjectURL(file);
        probeVideoDuration(blobUrl).then(dur => {
          if (dur > 0) {
            if (dur > 30.5) {
              setErrorMessage(`Uploaded video is ${Math.round(dur)}s — max supported length is 30 seconds. Pricing is capped at 30s; please trim to 30s or less.`);
            }
            setVideoDuration(Math.min(30, Math.max(1, Math.round(dur))));
          }
          URL.revokeObjectURL(blobUrl);
        });
      } catch (_err) {
        // Fallback to video element onLoadedMetadata
      }
      const dataUrl = await fileToDataUrl(file);
      setVideoPreview(dataUrl);
      setErrorMessage('');
    }
  };

  // Add references with strict sequential tagging: Image 1, Image 2, etc.
  const addImagesWithTags = (urls) => {
    setReferenceImages(prev => {
      const newRefs = [...prev];
      for (const item of urls) {
        if (newRefs.length >= 8) break;
        const currentIdx = newRefs.length + 1;
        const urlStr = typeof item === 'string' ? item : item.url;
        newRefs.push({
          id: `ref_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          url: urlStr,
          tag: `Image ${currentIdx}`,
          token: `@image${currentIdx}`,
          name: typeof item === 'object' && item.name ? item.name : `Image ${currentIdx}`
        });
      }
      return newRefs;
    });
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      if (referenceImages.length + files.length > 8) {
        setErrorMessage('Maximum 8 reference images allowed.');
        return;
      }
      const dataUrls = await Promise.all(files.map(fileToDataUrl));
      addImagesWithTags(dataUrls);
      setErrorMessage('');
    }
  };

  const handleIdentityPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const dataUrl = await fileToDataUrl(file);
      setAiIdentityPhoto(dataUrl);
      setErrorMessage('');
    }
  };

  const handleItemImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      if (aiItemImages.length + files.length > 3) {
        setErrorMessage('Maximum 3 item/clothing reference images allowed.');
        return;
      }
      const dataUrls = await Promise.all(files.map(fileToDataUrl));
      setAiItemImages(prev => [...prev, ...dataUrls].slice(0, 3));
      setErrorMessage('');
    }
  };

  const handleRemoveImage = (indexToRemove) => {
    setReferenceImages(prev => {
      const filtered = prev.filter((_, idx) => idx !== indexToRemove);
      return filtered.map((img, idx) => ({
        ...img,
        tag: `Image ${idx + 1}`,
        token: `@image${idx + 1}`
      }));
    });
  };

  // Toggle selection option for AI Influencer
  const toggleAiOption = (catKey, optionKey, maxAllowed = 1) => {
    setAiSelection(prev => {
      const currentArr = prev[catKey] || [];
      const isSelected = currentArr.includes(optionKey);

      if (isSelected) {
        const nextArr = currentArr.filter(k => k !== optionKey);
        const nextObj = { ...prev };
        if (nextArr.length > 0) {
          nextObj[catKey] = nextArr;
        } else {
          delete nextObj[catKey];
        }
        return nextObj;
      }

      if (maxAllowed === 1) {
        return { ...prev, [catKey]: [optionKey] };
      }

      const nextArr = [...currentArr, optionKey].slice(0, maxAllowed);
      return { ...prev, [catKey]: nextArr };
    });
  };

  // Active mention slots
  const activeMentionSlots = useMemo(() => {
    const slots = [];
    referenceImages.forEach((img, idx) => {
      slots.push({
        id: img.id || `ref_${idx}`,
        name: `image${idx + 1}`,
        token: `@image${idx + 1}`,
        tag: `Image ${idx + 1}`,
        label: `Image ${idx + 1}`,
        desc: img.name || `Reference Image ${idx + 1}`,
        url: img.url,
        type: 'image'
      });
    });
    if (videoPreview) {
      slots.push({
        id: 'slot_video',
        name: 'video1',
        token: '@video1',
        tag: isSwapMode ? 'Scene Video' : 'Driving Video',
        label: isSwapMode ? 'Scene Video' : 'Driving Video',
        desc: isSwapMode ? 'Source Scene Video' : 'Source Motion Video',
        url: videoPreview,
        type: 'video'
      });
    }
    return slots;
  }, [referenceImages, videoPreview, isSwapMode]);

  const filteredMentionSlots = useMemo(() => {
    if (mentionSearch === null) return [];
    const q = mentionSearch.trim().toLowerCase();
    if (!q) return activeMentionSlots;
    return activeMentionSlots.filter(s => 
      s.token.toLowerCase().includes(q) || 
      s.name.toLowerCase().includes(q) || 
      s.tag.toLowerCase().includes(q)
    );
  }, [activeMentionSlots, mentionSearch]);

  const handlePromptChange = (e) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart || 0;
    setPrompt(val);

    const match = val.slice(0, cursor).match(/@([\w_]*)$/);
    if (match) {
      setMentionSearch(match[1].toLowerCase());
      setMentionCursorPos(cursor);
      setMentionIndex(0);
    } else {
      setMentionSearch(null);
    }
  };

  const handlePromptInput = (e) => {
    const target = e.target;
    target.style.height = 'auto';
    target.style.height = `${Math.min(Math.max(target.scrollHeight, 72), 240)}px`;
    handlePromptChange(e);
  };

  const selectMentionSlot = (slot) => {
    const textarea = promptTextareaRef.current;
    const text = prompt;
    const cursor = mentionCursorPos || (textarea ? textarea.selectionStart : text.length);
    const before = text.slice(0, cursor).replace(/@[\w_]*$/, '');
    const after = text.slice(cursor);
    const tagText = `${slot.tag} `;
    const newText = `${before}${tagText}${after}`;
    const nextCursor = before.length + tagText.length;

    setPrompt(newText);
    setMentionSearch(null);

    setTimeout(() => {
      if (promptTextareaRef.current) {
        promptTextareaRef.current.focus();
        promptTextareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    }, 50);
  };

  const handlePromptKeyDown = (e) => {
    if (mentionSearch !== null && filteredMentionSlots.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIndex(prev => (prev + 1) % filteredMentionSlots.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIndex(prev => (prev - 1 + filteredMentionSlots.length) % filteredMentionSlots.length);
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        selectMentionSlot(filteredMentionSlots[mentionIndex] || filteredMentionSlots[0]);
      } else if (e.key === 'Escape') {
        setMentionSearch(null);
      }
    }
  };

  const insertTagIntoPrompt = (tagStr) => {
    const textarea = promptTextareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart || prompt.length;
      const end = textarea.selectionEnd || prompt.length;
      const newPrompt = prompt.substring(0, start) + ` ${tagStr} ` + prompt.substring(end);
      setPrompt(newPrompt.replace(/\s+/g, ' '));
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + tagStr.length + 2, start + tagStr.length + 2);
      }, 50);
    } else {
      setPrompt(prev => `${prev} ${tagStr}`.trim());
    }
  };

  const handleGallerySelect = async (url, item) => {
    if (galleryTarget === 'video') {
      setVideoPreview(url);
      setVideoFile(null);
      const dur = item?.duration ? Math.round(Number(item.duration)) : await probeVideoDuration(url);
      setVideoDuration(dur || 5);
    } else if (galleryTarget === 'ai-identity') {
      setAiIdentityPhoto(url);
    } else if (galleryTarget === 'ai-item') {
      setAiItemImages(prev => [...prev, url].slice(0, 3));
    } else {
      addImagesWithTags([{ url, name: item?.name || 'Gallery Asset' }]);
    }
    setShowGalleryModal(false);
    setErrorMessage('');
  };

  // Resilient Remix Status Polling Helper (tolerates upstream delay & network glitches up to ~27 mins)
  const pollRemixStatus = async (requestId, { mode = 'motion-transfer', onProgress } = {}) => {
    for (let attempt = 0; attempt < 400; attempt++) {
      await new Promise(r => setTimeout(r, 4000));
      try {
        const resp = await fetch(getApiUrl(`/api/remix/status/${requestId}`));
        if (!resp.ok) {
          console.warn(`[RemixStudio Poll] HTTP ${resp.status}, continuing to wait...`);
          continue;
        }
        const data = await resp.json();
        if (data.status === 'completed') {
          return data;
        }
        if (data.status === 'failed') {
          throw new Error(data.error || 'Generation could not be completed.');
        }
        if (data.status === 'nsfw') {
          throw new Error(data.error || '⚠️ Content Safety Policy Restriction: Generation flagged by safety filter.');
        }
        if (typeof onProgress === 'function') {
          onProgress(data.progress, attempt);
        }
      } catch (pollErr) {
        if (pollErr.message && (
          pollErr.message.includes('failed') || 
          pollErr.message.includes('Safety') || 
          pollErr.message.includes('policy') || 
          pollErr.message.includes('nsfw')
        )) {
          throw pollErr;
        }
        console.warn(`[RemixStudio Poll] Transient notice for ${requestId}:`, pollErr.message);
      }
    }
    throw new Error('Generation is taking longer than expected. Please check your Studio Gallery in a few minutes or contact support@zerolens.in.');
  };

  // Execute Generation
  const handleStartGeneration = async () => {
    if (isGenerating) return;
    setErrorMessage('');

    const isUserAdmin = Boolean(
      userProfile?.role === 'admin' || userProfile?.email === 'premspaw@gmail.com'
    );
    if (!ensureSignedInOrRedirect({ userProfile, isAdmin: isUserAdmin, returnTab: activeMode || 'remix' })) {
      return;
    }
    const gateKey = isInfluencerMode
      ? 'ai_influencer'
      : isSwapMode
      ? 'object_swap'
      : 'motion_transfer';
    if (!canAccessStudioFeature(gateKey, userProfile, isUserAdmin)) {
      const rule = FEATURE_MIN_TIER[gateKey];
      const msg = `${rule.label} is unlocked exclusively on ${rule.planName} (${rule.priceInr} / ${rule.priceUsd}) and above. Upgrade your pack to unlock.`;
      setErrorMessage(msg);
      if (showToast) showToast(msg, 'error');
      return;
    }

    // AI Influencer Mode Generation (6 Shorts cost)
    if (isInfluencerMode) {
      if (!canAfford('ai_influencer', 6)) {
        setErrorMessage('Insufficient Shorts balance. You need 6 Shorts (₹6 · $0.065) for AI Influencer Character Sheet generation.');
        return;
      }

      const spendRes = await spend('ai_influencer', 6);
      if (!spendRes.success) {
        setErrorMessage('Failed to deduct credits. Please check your Shorts balance.');
        return;
      }

      setIsGenerating(true);
      if (isMobile) setMobileTab('gallery');
      setGenerationProgress(10);
      setStatusMessage('Forging AI Influencer Character Sheet...');

      const progressInterval = setInterval(() => {
        setGenerationProgress(prev => {
          if (prev >= 92) return 92;
          if (prev < 30) setStatusMessage('Analyzing character options & identity embeddings...');
          else if (prev < 60) setStatusMessage('Synthesizing 2K portrait & full-body view...');
          else setStatusMessage('Rendering high-fidelity textures & lighting...');
          return prev + Math.floor(Math.random() * 8 + 5);
        });
      }, 1600);

      try {
        const response = await fetch('/api/remix/ai-influencer', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-id': userProfile?.id || 'anonymous'
          },
          body: JSON.stringify({
            tier: aiTier,
            brief: aiBrief,
            image_url: aiIdentityPhoto || null,
            item_image_urls: aiItemImages,
            selection: aiSelection,
            seed: aiSeed ? Number(aiSeed) : null,
            variation_index: Number(aiVariationIndex || 0),
            body_color: aiBodyColor || null,
            pinned_species: aiPinnedSpecies || null,
            userId: userProfile?.id
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Failed to complete AI Influencer character sheet generation.');
        }

        let finalData = data;
        if (data.status === 'processing' && data.requestId) {
          finalData = await pollRemixStatus(data.requestId, {
            mode: 'ai-influencer',
            onProgress: (p, attempt) => {
              const elapsed = (attempt + 1) * 4;
              setStatusMessage(`Synthesizing 2K character sheet... (${elapsed}s)`);
            }
          });
        }

        clearInterval(progressInterval);
        setGenerationProgress(100);
        setStatusMessage('AI Influencer Character Sheet Complete!');

        const newItem = {
          id: finalData.requestId || `influencer-${Date.now()}`,
          mode: 'ai-influencer',
          type: 'image',
          prompt: aiBrief || `${aiTier} Character Sheet`,
          url: finalData.imageUrl || finalData.originalUrl || finalData.url,
          images: finalData.images || [{ url: finalData.imageUrl || finalData.url }],
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          meta: finalData.meta || {}
        };

        setGeneratedResult(newItem);
        saveToStudioHistory(newItem);

        // Sync to unified studio store and project vault
        try {
          useAppStore.getState().addUnifiedAsset({
            id: newItem.id,
            type: 'image',
            url: newItem.url,
            thumbUrl: newItem.url,
            prompt: newItem.prompt,
            name: `AI Influencer: ${newItem.prompt.substring(0, 50)}`,
            engine: 'AI Influencer Pro',
            resolution: '2K',
            aspectRatio: '16:9',
            folder: 'remix',
            category: 'influencer'
          });
        } catch (storeErr) {
          console.warn('[RemixStudio] Failed to add to unified store:', storeErr);
        }

        // Direct client database backup sync
        if (supabase && userProfile?.id && userProfile.id !== 'anonymous') {
          supabase.from('assets').insert([{
            user_id: userProfile.id,
            type: 'image',
            url: newItem.url,
            name: `AI Influencer: ${newItem.prompt.substring(0, 50)}`,
            metadata: {
              engine: 'AI Influencer Pro',
              mode: 'ai-influencer',
              tier: aiTier,
              prompt: newItem.prompt,
              resolution: '2K Sheet',
              selection: aiSelection
            }
          }]).then(({ error }) => {
            if (error) console.warn('[RemixStudio] Supabase image insert notice:', error.message);
          });
        }

        setIsGenerating(false);

      } catch (err) {
        console.error('[RemixStudio] AI Influencer error:', err);
        clearInterval(progressInterval);
        setIsGenerating(false);
        setErrorMessage(sanitizeUserErrorMessage(err, 'AI Influencer'));
        await refund('ai_influencer', 6);
      } finally {
        refreshShorts();
      }
      return;
    }

    // Motion Transfer / Object Swap Generation
    const sourceVideo = videoPreview;
    if (!sourceVideo) {
      setErrorMessage(`Please add a reference video.`);
      return;
    }

    if (referenceImages.length === 0) {
      setErrorMessage(`Please add at least 1 character, product, or style reference image.`);
      return;
    }

    if (!canAfford(costKey, costAmount)) {
      setErrorMessage(`Insufficient Shorts balance. You need ${costAmount} Shorts (${effectiveDuration}s × ${ratePerSec}⚡/s at ${resolution}) for ${isSwapMode ? 'Object Swap' : 'Motion Remix'}.`);
      return;
    }

    const spendRes = await spend(costKey, costAmount);
    if (!spendRes.success) {
      setErrorMessage('Failed to deduct credits. Please check your Shorts balance.');
      return;
    }

    setIsGenerating(true);
    if (isMobile) setMobileTab('gallery');
    setGenerationProgress(10);
    setStatusMessage(isSwapMode ? 'Initiating Genjutsu Object Swap Engine...' : 'Initiating Genjutsu Motion Transfer Engine...');

    const progressInterval = setInterval(() => {
      setGenerationProgress(prev => {
        if (prev >= 92) return 92;
        if (isSwapMode) {
          if (prev < 30) setStatusMessage('Analyzing Scene Geometry & Tracking Objects...');
          else if (prev < 55) setStatusMessage('Segmenting Target Items & Boundaries...');
          else if (prev < 78) setStatusMessage('Neural Inpainting & Object Material Swap...');
          else setStatusMessage('Synthesizing Motion Consistency & Reflections...');
        } else {
          if (prev < 30) setStatusMessage('Uploading & Analyzing Source Motion DNA...');
          else if (prev < 60) setStatusMessage('Mapping Character References...');
          else setStatusMessage('Synthesizing Neural Motion Transfer Layers...');
        }
        return prev + Math.floor(Math.random() * 8 + 4);
      });
    }, 1800);

    const endpoint = isSwapMode ? '/api/remix/object-swap' : '/api/remix/motion-transfer';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userProfile?.id || 'anonymous'
        },
        body: JSON.stringify({
          prompt,
          video_url: sourceVideo,
          image_urls: referenceImages.map(img => img.url),
          referenceImages: referenceImages.map(img => ({ tag: img.tag, token: img.token, url: img.url })),
          resolution,
          duration_seconds: effectiveDuration,
          userId: userProfile?.id
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || `Failed to complete ${isSwapMode ? 'Object Swap' : 'Motion Remix'}.`);
      }

      let finalData = data;
      if (data.status === 'processing' && data.requestId) {
        finalData = await pollRemixStatus(data.requestId, {
          mode: isSwapMode ? 'object-swap' : 'motion-transfer',
          onProgress: (p, attempt) => {
            const elapsed = (attempt + 1) * 4;
            if (isSwapMode) {
              setStatusMessage(`Synthesizing Object Swap & Neural Inpainting... (${elapsed}s)`);
            } else {
              setStatusMessage(`Synthesizing Neural Motion Transfer Layers... (${elapsed}s)`);
            }
          }
        });
      }

      clearInterval(progressInterval);
      setGenerationProgress(100);
      setStatusMessage(`${isSwapMode ? 'Object Swap' : 'Motion Remix'} Synthesis Complete!`);

      const newItem = {
        id: finalData.requestId || `${isSwapMode ? 'swap' : 'remix'}-${Date.now()}`,
        mode: activeMode,
        type: 'video',
        prompt,
        resolution,
        url: finalData.videoUrl || finalData.originalUrl || finalData.url,
        zipUrl: finalData.zipUrl,
        movUrl: finalData.movUrl,
        jsxUrl: finalData.jsxUrl,
        fbxUrl: finalData.fbxUrl,
        plyUrl: finalData.plyUrl,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setGeneratedResult(newItem);
      saveToStudioHistory(newItem);

      // Sync to unified studio store and project vault
      try {
        useAppStore.getState().addUnifiedAsset({
          id: newItem.id,
          type: 'video',
          url: newItem.url,
          thumbUrl: newItem.url,
          prompt: newItem.prompt,
          name: `${isSwapMode ? 'Object Swap' : 'Motion Remix'}: ${newItem.prompt.substring(0, 50)}`,
          engine: isSwapMode ? 'Object Swap Pro' : 'Motion Transfer Pro',
          resolution: newItem.resolution,
          aspectRatio: '16:9',
          folder: 'remix',
          category: isSwapMode ? 'swap' : 'remix'
        });
      } catch (storeErr) {
        console.warn('[RemixStudio] Failed to add to unified store:', storeErr);
      }

      // Direct client database backup sync
      if (supabase && userProfile?.id && userProfile.id !== 'anonymous') {
        supabase.from('assets').insert([{
          user_id: userProfile.id,
          type: 'video',
          url: newItem.url,
          name: `${isSwapMode ? 'Object Swap' : 'Motion Remix'}: ${newItem.prompt.substring(0, 50)}`,
          metadata: {
            engine: isSwapMode ? 'Object Swap Pro' : 'Motion Transfer Pro',
            mode: activeMode,
            prompt: newItem.prompt,
            resolution: newItem.resolution,
            zipUrl: newItem.zipUrl,
            movUrl: newItem.movUrl,
            jsxUrl: newItem.jsxUrl,
            fbxUrl: newItem.fbxUrl,
            plyUrl: newItem.plyUrl
          }
        }]).then(({ error }) => {
          if (error) console.warn('[RemixStudio] Supabase video insert notice:', error.message);
        });
      }

      setIsGenerating(false);

    } catch (err) {
      console.error(`[RemixStudio] ${isSwapMode ? 'Object Swap' : 'Motion Remix'} error:`, err);
      clearInterval(progressInterval);
      setIsGenerating(false);
      setErrorMessage(sanitizeUserErrorMessage(err, isSwapMode ? 'Object Swap' : 'Motion Remix'));
      await refund(costKey, costAmount);
    } finally {
      refreshShorts();
    }
  };

  const handleCopyLink = (url) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownloadMedia = async (url, type = 'video', mode = 'motion-transfer') => {
    if (!url) return;
    const showToast = useAppStore.getState().showToast;
    try {
      setIsDownloading(true);
      if (showToast) showToast("Downloading directly to your device...", "info");

      const ext = (type === 'image' || mode === 'ai-influencer') ? 'png' : 'mp4';
      const filename = mode === 'ai-influencer' 
        ? `remix_influencer_${Date.now()}.${ext}` 
        : mode === 'object-swap' 
        ? `remix_object_swap_${Date.now()}.${ext}` 
        : `remix_motion_${Date.now()}.${ext}`;

      // Fetch as blob to trigger direct local browser download and avoid navigating/opening new tabs
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Download request failed: ${res.statusText}`);
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(blobUrl);
      }, 300);

      if (showToast) showToast("Download completed successfully!", "success");
    } catch (err) {
      console.warn("Direct blob download error, falling back to proxy stream:", err);
      try {
        const ext = (type === 'image' || mode === 'ai-influencer') ? 'png' : 'mp4';
        const filename = `remix_${Date.now()}.${ext}`;
        const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(url)}&download=${encodeURIComponent(filename)}`;
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = proxyUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => document.body.removeChild(a), 300);
      } catch (fallbackErr) {
        console.error("All direct download methods failed:", fallbackErr);
        if (showToast) showToast("Download failed. Opening asset in view...", "error");
        window.open(url, '_blank');
      }
    } finally {
      setIsDownloading(false);
    }
  };

  // Filter categories by current tier
  const visibleCategories = useMemo(() => {
    if (!optionsCatalog || optionsCatalog.length === 0) return [];
    return optionsCatalog.filter(cat => !cat.tiers || cat.tiers.includes(aiTier));
  }, [optionsCatalog, aiTier]);

  // Filter history by active filter tab with strictly unique entries
  const filteredHistory = useMemo(() => {
    const list = historyFilter === 'all' 
      ? historyList 
      : historyList.filter(item => item.mode === historyFilter);

    const unique = [];
    const seen = new Set();
    list.forEach((item, idx) => {
      const key = item.id ? String(item.id) : `idx_${idx}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(item);
      }
    });
    return unique;
  }, [historyList, historyFilter]);


  return {
    activeCatalogCategory,
    activeMentionSlots,
    activeMode,
    aiBodyColor,
    aiBrief,
    aiIdentityPhoto,
    aiItemImages,
    aiPinnedSpecies,
    aiSeed,
    aiSelection,
    aiTier,
    aiVariationIndex,
    canAfford,
    copiedUrl,
    costAmount,
    effectiveDuration,
    errorMessage,
    fileInputIdentityRef,
    fileInputImageRef,
    fileInputItemRef,
    fileInputVideoRef,
    filteredHistory,
    filteredMentionSlots,
    galleryScrollRef,
    galleryTarget,
    generatedResult,
    generationProgress,
    handleCopyLink,
    handleDeleteHistoryItem,
    handleDownloadMedia,
    handleGallerySelect,
    handleIdentityPhotoUpload,
    handleImageUpload,
    handleItemImageUpload,
    handleModeChange,
    handlePromptChange,
    handlePromptInput,
    handlePromptKeyDown,
    handleRemoveImage,
    handleStartGeneration,
    handleVideoUpload,
    historyFilter,
    historyList,
    initialMode,
    insertTagIntoPrompt,
    isDownloading,
    isGenerating,
    isInfluencerMode,
    isLoadingOptions,
    isMobile,
    isSwapMode,
    mentionCursorPos,
    mentionIndex,
    mentionSearch,
    mobileTab,
    optionsCatalog,
    prompt,
    promptTextareaRef,
    ratePerSec,
    referenceImages,
    refund,
    resolution,
    scrollGallery,
    selectMentionSlot,
    setActiveCatalogCategory,
    setActiveMode,
    setAiBodyColor,
    setAiBrief,
    setAiIdentityPhoto,
    setAiItemImages,
    setAiPinnedSpecies,
    setAiSeed,
    setAiSelection,
    setAiTier,
    setAiVariationIndex,
    setCopiedUrl,
    setErrorMessage,
    setGalleryTarget,
    setGeneratedResult,
    setGenerationProgress,
    setHistoryFilter,
    setHistoryList,
    setIsDownloading,
    setIsGenerating,
    setIsLoadingOptions,
    setIsMobile,
    setMentionCursorPos,
    setMentionIndex,
    setMentionSearch,
    setMobileTab,
    setOptionsCatalog,
    setPrompt,
    setReferenceImages,
    setResolution,
    setShowGalleryModal,
    setShowLightbox,
    setStatusMessage,
    setVideoDuration,
    setVideoFile,
    setVideoPreview,
    shorts,
    showGalleryModal,
    showLightbox,
    spend,
    statusMessage,
    toggleAiOption,
    videoDuration,
    videoFile,
    videoPreview,
    visibleCategories
  };
}
