import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useAppStore } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl } from '../../../config/apiConfig';
import {
  SEED_TEMPLATES,
  DEFAULT_IMAGE_TEMPLATE_MODEL,
  DEFAULT_VIDEO_TEMPLATE_PROMPT,
  DEFAULT_IMAGE_TEMPLATE_PROMPT,
  compressImageFileToDataUrl,
  parseCompactCount,
  formatCompactCount,
} from '../templatesConstants';

const createTemplateUuid = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const isImageItem = (item) =>
  Boolean(
    item &&
      (item.media_type === 'image' ||
        (!item.video_url && (item.image_url || item.thumbnail_url)))
  );

function dataUrlToBlob(dataUrl) {
  const [header, base64 = ''] = String(dataUrl || '').split(',');
  const mimeMatch = header.match(/data:([^;]+);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function captureVideoPosterBlob(file) {
  return new Promise((resolve) => {
    if (!file || typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;
    const finish = (blob = null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
      resolve(blob);
    };
    const timer = setTimeout(() => finish(null), 3500);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onerror = () => finish(null);
    video.onloadeddata = () => {
      try {
        const targetTime = video.duration && video.duration > 0.3 ? 0.15 : 0;
        if (targetTime > 0 && video.currentTime === 0) {
          video.currentTime = targetTime;
        } else {
          drawFrame();
        }
      } catch {
        finish(null);
      }
    };
    const drawFrame = () => {
      try {
        const w = video.videoWidth || 540;
        const h = video.videoHeight || 960;
        const scale = Math.min(1, 720 / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => finish(blob || null), 'image/jpeg', 0.84);
      } catch {
        finish(null);
      }
    };
    video.onseeked = drawFrame;
    video.src = url;
  });
}

async function fetchWithTimeout(url, options, timeoutMs, outerController) {
  const controller = new AbortController();
  const onOuterAbort = () => controller.abort(outerController?.signal?.reason || new Error('Cancelled'));
  if (outerController?.signal) {
    if (outerController.signal.aborted) {
      throw new Error('Upload cancelled.');
    }
    outerController.signal.addEventListener('abort', onOuterAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(new Error('Request timed out')), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    outerController?.signal?.removeEventListener('abort', onOuterAbort);
  }
}

export function useTemplatesPageState() {
  const setActiveTabGlobal = useAppStore((state) => state.setActiveTab);
  const setRemixInitialData = useAppStore((state) => state.setRemixInitialData);
  const setImageChatPreload = useAppStore((state) => state.setImageChatPreload);
  const userProfile = useAppStore((state) => state.userProfile);
  const showToast = useAppStore((state) => state.showToast);

  const [authUser, setAuthUser] = useState(null);
  const [activeMediaTab, setActiveMediaTabState] = useState('video'); // 'video' | 'image'
  const [selectedCategory, setSelectedCategory] = useState('trending');
  const [searchQuery, setSearchQuery] = useState('');
  const [templates, setTemplates] = useState(() => {
    try {
      const cached = sessionStorage.getItem('zerolens_templates_cache_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.debug('[Templates] session cache read:', e);
    }
    return [];
  });
  const [isLoading, setIsLoading] = useState(() => {
    try {
      const cached = sessionStorage.getItem('zerolens_templates_cache_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return false;
      }
    } catch (e) {
      console.debug('[Templates] session cache check:', e);
    }
    return true;
  });
  const [displayLimit, setDisplayLimit] = useState(8);
  const [usageCounts, setUsageCounts] = useState(() => {
    try {
      const saved = localStorage.getItem('zerolens_template_usage_counts_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.debug('[Templates] usage counts read:', e);
    }
    return {};
  });
  const scrollContainerRef = useRef(null);
  const loadMoreRef = useRef(null);
  const uploadAbortRef = useRef(null);

  // Video Preview Modal
  const [activePreview, setActivePreview] = useState(null);
  const [previewMuted, setPreviewMuted] = useState(true);
  const [previewIsPlaying, setPreviewIsPlaying] = useState(true);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [previewCurrentTime, setPreviewCurrentTime] = useState('0:00');
  const [previewTotalDuration, setPreviewTotalDuration] = useState('0:00');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const previewVideoRef = useRef(null);

  // Image Remix Modal

  // Hybrid / Non-AI Editing Template Studio Modal
  const [activeHybridTemplate, setActiveHybridTemplate] = useState(null);

  // R2V Variable-Only Recreate Modal (No Input Video — MAYA / HappyWan Standard / Prime)
  const [activeR2VTemplate, setActiveR2VTemplate] = useState(null);

  // Admin Upload Modal
  const [showAdminUpload, setShowAdminUpload] = useState(false);
  const [uploadMediaType, setUploadMediaTypeState] = useState('video'); // 'video' | 'image'
  const [uploadEngineMode, setUploadEngineMode] = useState('non_ai'); // 'non_ai' | 'hybrid' | 'ai' | 'r2v_variable'
  const [uploadR2VSlotLabel, setUploadR2VSlotLabel] = useState('Upload Your Face Photo');
  const [uploadR2VSlotType, setUploadR2VSlotType] = useState('face'); // 'face' | 'location' | 'object'
  const [uploadR2VEngine, setUploadR2VEngine] = useState('vivix_film'); // 'vivix_film' (MAYA) | 'happywan_standard' | 'happywan_prime'
  const [uploadR2VFaceLock, setUploadR2VFaceLock] = useState(true);
  const [uploadEditPreset, setUploadEditPreset] = useState('infinite_memory_zoom');
  const [uploadAudioUrl, setUploadAudioUrl] = useState('');
  const [uploadCreditCost, setUploadCreditCost] = useState(0);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('trending');
  const [uploadPrompt, setUploadPrompt] = useState('');
  const [uploadVideoUrl, setUploadVideoUrl] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadPreview, setUploadPreview] = useState('');
  const [uploadDuration, setUploadDuration] = useState('5s');
  const [uploadViews, setUploadViews] = useState('');
  const [uploadLikes, setUploadLikes] = useState('');
  const [uploadDefaultModel, setUploadDefaultModel] = useState(DEFAULT_IMAGE_TEMPLATE_MODEL);
  const [uploadUseTemplateAsRef, setUploadUseTemplateAsRef] = useState(true);
  const [uploadExtraRefs, setUploadExtraRefs] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  // Check Admin
  const isAdmin = Boolean(
    userProfile?.email === 'premspaw@gmail.com' ||
      authUser?.email === 'premspaw@gmail.com' ||
      useAppStore.getState().isAdmin
  );

  // Load auth user
  useEffect(() => {
    supabase?.auth?.getUser().then(({ data }) => {
      if (data?.user) setAuthUser(data.user);
    });
  }, []);

  const setActiveMediaTab = (tab) => {
    setActiveMediaTabState(tab === 'image' ? 'image' : 'video');
    setSelectedCategory('trending');
    setDisplayLimit(8);
  };

  const setUploadMediaType = (type) => {
    const next = type === 'image' ? 'image' : 'video';
    setUploadMediaTypeState(next);
    setUploadFile(null);
    setUploadPreview('');
    setUploadVideoUrl('');
  };

  const cancelAdminUpload = () => {
    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
      uploadAbortRef.current = null;
    }
    setIsUploading(false);
    setUploadStatus('');
  };

  const openAdminUpload = () => {
    setUploadMediaTypeState(activeMediaTab);
    setUploadFile(null);
    setUploadPreview('');
    setUploadVideoUrl('');
    setUploadTitle('');
    setUploadPrompt('');
    setUploadViews('');
    setUploadLikes('');
    setUploadEngineMode('non_ai');
    setUploadEditPreset(activeMediaTab === 'image' ? 'editorial_photo_edit' : 'infinite_memory_zoom');
    setUploadAudioUrl('');
    setUploadCreditCost(0);
    setUploadDefaultModel(DEFAULT_IMAGE_TEMPLATE_MODEL);
    setUploadUseTemplateAsRef(true);
    setUploadExtraRefs([]);
    setUploadError('');
    setUploadStatus('');
    setShowAdminUpload(true);
  };

  // Fetch templates from API and merge with seeds + localStorage (stale-while-revalidate for instant loads)
  const fetchTemplates = useCallback(async () => {
    try {
      let localTemplates = [];
      try {
        const saved = localStorage.getItem('custom_remix_templates');
        if (saved) localTemplates = JSON.parse(saved);
      } catch (e) {
        console.debug('[Templates] local storage read:', e);
      }

      let apiTemplates = [];
      let serverUsageCounts = null;
      try {
        const res = await fetch(getApiUrl('/api/remix/templates'));
        if (res.ok) {
          const json = await res.json();
          if (json?.success && Array.isArray(json.templates)) {
            apiTemplates = json.templates;
          }
          if (json?.usageCounts && typeof json.usageCounts === 'object') {
            serverUsageCounts = json.usageCounts;
          }
        }
      } catch (apiErr) {
        console.debug('[Templates] API fetch fallback:', apiErr);
      }

      if (serverUsageCounts) {
        setUsageCounts((prev) => {
          const mergedCounts = { ...prev };
          Object.entries(serverUsageCounts).forEach(([id, count]) => {
            const num = Number(count) || 0;
            if (num > (Number(mergedCounts[id]) || 0)) {
              mergedCounts[id] = num;
            }
          });
          try {
            localStorage.setItem('zerolens_template_usage_counts_v1', JSON.stringify(mergedCounts));
          } catch (e) {
            console.debug('[Templates] usage counts cache write:', e);
          }
          return mergedCounts;
        });
      }

      const map = new Map();
      [...apiTemplates, ...localTemplates, ...SEED_TEMPLATES].forEach((item) => {
        if (item && item.id && !map.has(item.id)) {
          map.set(item.id, item);
        }
      });
      const merged = Array.from(map.values());
      setTemplates(merged);
      try {
        sessionStorage.setItem('zerolens_templates_cache_v1', JSON.stringify(merged));
      } catch (e) {
        console.debug('[Templates] session cache write:', e);
      }
    } catch (err) {
      console.warn('[TemplatesPage] Fallback to seeds:', err);
      setTemplates((prev) => (prev.length > 0 ? prev : SEED_TEMPLATES));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  // Auto-reopen the template modal with the user's rendered video after Google Sign-In redirect!
  useEffect(() => {
    if (!templates.length || activeHybridTemplate) return;
    try {
      const raw = sessionStorage.getItem('zerolens_pending_template_download_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.templateId && Date.now() - (parsed.savedAt || 0) < 30 * 60 * 1000) {
        const match = templates.find((t) => t?.id === parsed.templateId);
        if (match) setActiveHybridTemplate(match);
      }
    } catch (e) {
      console.debug('[Templates] pending template restore:', e);
    }
  }, [templates, activeHybridTemplate]);

  const recordTemplateUse = useCallback((templateId) => {
    if (!templateId) return;
    setUsageCounts((prev) => {
      const next = {
        ...prev,
        [templateId]: (Number(prev[templateId]) || 0) + 1,
      };
      try {
        localStorage.setItem('zerolens_template_usage_counts_v1', JSON.stringify(next));
      } catch (e) {
        console.debug('[Templates] usage counts save:', e);
      }
      return next;
    });
    try {
      fetch(getApiUrl(`/api/remix/templates/${encodeURIComponent(templateId)}/use`), {
        method: 'POST',
        keepalive: true,
      }).catch(() => {});
    } catch (e) {
      console.debug('[Templates] usage ping error:', e);
    }
  }, []);

  const handleRemix = (template, e) => {
    e?.stopPropagation();
    if (!template) return;

    // Organically track public reuse clicks so most-reused templates rise to #1
    recordTemplateUse(template.id);

    // Smart Engine Router: R2V Variable-Only opens the single-placeholder modal (NO input video sent!)
    if (template.engine_mode === 'r2v_variable') {
      setActivePreview(null);
      setActiveR2VTemplate(template);
      return;
    }

    // Smart Engine Router: Non-AI & Hybrid templates open the instant slot-based Editing Studio!
    if ((template.engine_mode === 'non_ai' || template.engine_mode === 'hybrid') && template.edit_preset) {
      setActiveHybridTemplate(template);
      return;
    }

    const isImage = isImageItem(template);
    const imageUrl = isImage ? template.image_url || template.thumbnail_url : '';
    const videoUrl = isImage ? '' : template.video_url;
    if (!imageUrl && !videoUrl) return;

    if (isImage) {
      setActivePreview(null);
      setImageChatPreload({
        prompt: template.prompt?.trim() || DEFAULT_IMAGE_TEMPLATE_PROMPT,
        aspectRatio: template.aspect_ratio || '9:16',
        templateTitle: template.title || 'Image Template',
        templateId: template.id,
        templateImageUrl: imageUrl,
      });
      setActiveTabGlobal('image');
      return;
    }

    setRemixInitialData({
      imageUrl,
      videoUrl,
      prompt: template.prompt?.trim() || DEFAULT_VIDEO_TEMPLATE_PROMPT,
      templateTitle: template.title || 'Template',
      templateId: template.id,
    });

    setActiveTabGlobal('remix');
  };

  const { videoCount, imageCount, scopedTemplates } = useMemo(() => {
    let vCount = 0;
    let iCount = 0;
    const scoped = [];
    for (const item of templates) {
      const img = isImageItem(item);
      if (img) iCount += 1;
      else vCount += 1;
      if ((activeMediaTab === 'image' && img) || (activeMediaTab === 'video' && !img)) {
        scoped.push(item);
      }
    }
    return { videoCount: vCount, imageCount: iCount, scopedTemplates: scoped };
  }, [templates, activeMediaTab]);

  // Filter templates within active tab and rank organically by public reuse count (most reused = #1)
  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim();
    // Trending is the home shelf (admin picks via category "trending"). Until something is
    // marked trending, show everything so the page is never blank. Search always spans all.
    const hasTrending = scopedTemplates.some((item) => item.category === 'trending');
    const filtered = scopedTemplates.filter((item) => {
      const matchesCat =
        Boolean(query) ||
        (selectedCategory === 'trending' && !hasTrending) ||
        item.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.prompt?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });

    const getUses = (item) =>
      Math.max(Number(usageCounts[item?.id]) || 0, Number(item?.organic_uses) || 0);

    return filtered
      .map((item, idx) => ({ item, idx, uses: getUses(item) }))
      .sort((a, b) => (b.uses !== a.uses ? b.uses - a.uses : a.idx - b.idx))
      .map((entry) => entry.item);
  }, [scopedTemplates, selectedCategory, searchQuery, usageCounts]);

  // Progressive lazy loading slice for high-performance rendering
  const visibleTemplates = useMemo(() => {
    return filteredTemplates.slice(0, displayLimit);
  }, [filteredTemplates, displayLimit]);

  // IntersectionObserver to load more templates as user scrolls
  useEffect(() => {
    if (!loadMoreRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && displayLimit < filteredTemplates.length) {
          setDisplayLimit((prev) => prev + 18);
        }
      },
      { root: scrollContainerRef.current || null, rootMargin: '400px' }
    );
    observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [displayLimit, filteredTemplates.length]);

  // Handle file pick for Admin upload
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isImgFile = file.type.startsWith('image/');
    if (isImgFile && uploadMediaType !== 'image') {
      setUploadMediaTypeState('image');
    } else if (file.type.startsWith('video/') && uploadMediaType !== 'video') {
      setUploadMediaTypeState('video');
    }

    setUploadFile(file);
    const url = URL.createObjectURL(file);
    setUploadPreview(url);

    if (!isImgFile) {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => {
        if (v.duration && !isNaN(v.duration)) {
          const sec = Math.max(1, Math.round(v.duration));
          setUploadDuration(`${sec}s`);
        }
      };
      v.src = url;
    }

    if (!uploadTitle) {
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      setUploadTitle(nameWithoutExt.charAt(0).toUpperCase() + nameWithoutExt.slice(1));
    }
  };

  const handleAddExtraRefFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    const remaining = 8 - uploadExtraRefs.length;
    if (remaining <= 0) return;

    const added = await Promise.all(
      files.slice(0, remaining).map(async (file, idx) => {
        const preview = await compressImageFileToDataUrl(file, 1024, 0.85);
        return {
          id: `aref_${Date.now()}_${idx}`,
          file,
          preview,
          url: '',
        };
      })
    );
    setUploadExtraRefs((prev) => [...prev, ...added].slice(0, 8));
  };

  const handleRemoveExtraRef = (id) => {
    setUploadExtraRefs((prev) => prev.filter((item) => item.id !== id));
  };

  const uploadSingleMediaFile = async (file, folder = '', outerController = null) => {
    let payloadFile = file;
    if (file?.type?.startsWith('image/') && file.size > 1.5 * 1024 * 1024) {
      try {
        const compressedUrl = await compressImageFileToDataUrl(file, 1600, 0.9);
        payloadFile = new File([dataUrlToBlob(compressedUrl)], file.name || 'image.jpg', {
          type: 'image/jpeg',
        });
      } catch {
        payloadFile = file;
      }
    }
    const formData = new FormData();
    formData.append('file', payloadFile);
    if (folder) formData.append('folder', folder);

    const timeoutMs = file?.type?.startsWith('video/') ? 180000 : 60000;
    const uploadRes = await fetchWithTimeout(
      getApiUrl('/api/remix/templates/upload'),
      { method: 'POST', body: formData },
      timeoutMs,
      outerController
    );
    if (!uploadRes.ok) {
      const errData = await uploadRes.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to upload media to Cloudflare R2 bucket.');
    }
    const uploadData = await uploadRes.json();
    if (!uploadData?.url) {
      throw new Error('Cloudflare R2 returned an empty URL.');
    }
    return uploadData.url;
  };

  // Admin template upload submit
  const handleAdminUploadSubmit = async (e) => {
    e.preventDefault();
    setUploadError('');
    const isImage = uploadMediaType === 'image';
    if (!uploadTitle.trim()) {
      setUploadError('Please enter a template title.');
      return;
    }
    if (!uploadFile && !uploadVideoUrl.trim()) {
      setUploadError(isImage ? 'Please upload a photo or enter an image URL.' : 'Please upload a video file or enter a video URL.');
      return;
    }

    const controller = new AbortController();
    uploadAbortRef.current = controller;
    setIsUploading(true);
    setUploadStatus(uploadFile ? 'Uploading media to Cloudflare R2...' : 'Preparing template...');
    let finalMediaUrl = uploadVideoUrl.trim();
    let videoPosterUrl = null;

    try {
      if (uploadFile) {
        finalMediaUrl = await uploadSingleMediaFile(uploadFile, '', controller);
        if (!isImage) {
          setUploadStatus('Capturing video poster thumbnail...');
          const posterBlob = await captureVideoPosterBlob(uploadFile);
          if (posterBlob) {
            const posterFile = new File([posterBlob], 'poster.jpg', { type: 'image/jpeg' });
            videoPosterUrl = await uploadSingleMediaFile(posterFile, 'thumbnail', controller).catch(() => null);
          }
        }
      }

      if (!finalMediaUrl) {
        throw new Error('Could not resolve media URL.');
      }

      let uploadedExtraRefUrls = [];
      if (isImage && uploadExtraRefs.length > 0) {
        setUploadStatus(`Uploading ${uploadExtraRefs.length} reference image(s) to R2...`);
        uploadedExtraRefUrls = await Promise.all(
          uploadExtraRefs.map(async (ref) => {
            if (ref.url) return ref.url;
            if (ref.file) return await uploadSingleMediaFile(ref.file, '', controller);
            return null;
          })
        );
        uploadedExtraRefUrls = uploadedExtraRefUrls.filter(Boolean);
      }

      setUploadStatus('Publishing template to library...');
      const parsedViewsCount = parseCompactCount(uploadViews);
      const parsedLikesCount = parseCompactCount(uploadLikes);
      const newTemplate = {
        id: createTemplateUuid(),
        title: uploadTitle.trim(),
        media_type: isImage ? 'image' : 'video',
        category: uploadCategory,
        video_url: isImage ? null : finalMediaUrl,
        image_url: isImage ? finalMediaUrl : null,
        thumbnail_url: isImage ? finalMediaUrl : videoPosterUrl,
        prompt:
          uploadPrompt.trim() ||
          (isImage ? DEFAULT_IMAGE_TEMPLATE_PROMPT : DEFAULT_VIDEO_TEMPLATE_PROMPT),
        aspect_ratio: '9:16',
        duration: isImage ? null : uploadDuration || '5s',
        default_model: isImage ? uploadDefaultModel : null,
        use_template_as_reference: isImage ? uploadUseTemplateAsRef : true,
        reference_images: isImage ? uploadedExtraRefUrls : [],
        remix_count: 1,
        views_count: parsedViewsCount,
        likes_count: parsedLikesCount,
        views_label: parsedViewsCount ? formatCompactCount(parsedViewsCount) : null,
        likes_label: parsedLikesCount ? formatCompactCount(parsedLikesCount) : null,
        engine_mode: uploadEngineMode || 'ai',
        edit_preset: (uploadEngineMode === 'non_ai' || uploadEngineMode === 'hybrid') ? uploadEditPreset : null,
        default_texts: uploadEngineMode === 'r2v_variable'
          ? {
              r2v_config: {
                slotLabel: uploadR2VSlotLabel?.trim() || 'Upload Your Face Photo',
                slotType: uploadR2VSlotType || 'face',
                defaultEngine: uploadR2VEngine || 'vivix_film',
                faceLock: uploadR2VFaceLock !== false,
              },
            }
          : null,
        default_audio_url: uploadAudioUrl?.trim() || null,
        credit_cost: Number.isFinite(Number(uploadCreditCost)) ? Number(uploadCreditCost) : 0,
        created_by: userProfile?.email || authUser?.email || 'admin',
        created_at: new Date().toISOString(),
      };

      const saveRes = await fetchWithTimeout(
        getApiUrl('/api/remix/templates'),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newTemplate),
        },
        45000,
        controller
      );
      if (!saveRes.ok) {
        const saveError = await saveRes.json().catch(() => ({}));
        throw new Error(saveError.error || 'Template could not be saved. Please check your session and admin access.');
      }

      const saveJson = await saveRes.json().catch(() => ({}));
      const savedTemplate = saveJson?.template || newTemplate;

      try {
        const existing = JSON.parse(localStorage.getItem('custom_remix_templates') || '[]');
        localStorage.setItem('custom_remix_templates', JSON.stringify([savedTemplate, ...existing]));
      } catch (err) {
        console.debug('[Templates] local storage write:', err);
      }

      setTemplates((prev) => [savedTemplate, ...prev.filter((item) => item?.id !== savedTemplate.id)]);
      setActiveMediaTabState(isImage ? 'image' : 'video');
      setSelectedCategory(savedTemplate?.category || 'trending');
      setSearchQuery('');

      if (showToast) {
        showToast(
          isImage ? 'Image template uploaded to R2 & published!' : 'Video template uploaded to R2 & published!',
          'success'
        );
      }

      setUploadTitle('');
      setUploadPrompt('');
      setUploadViews('');
      setUploadLikes('');
      setUploadVideoUrl('');
      setUploadFile(null);
      setUploadPreview('');
      setUploadExtraRefs([]);
      setUploadError('');
      setShowAdminUpload(false);
    } catch (err) {
      if (err?.name === 'AbortError' || /abort|cancel/i.test(String(err?.message || ''))) {
        setUploadError('Upload cancelled or timed out. Please try again.');
      } else {
        console.error('[Upload error]:', err);
        setUploadError(err.message || 'Upload failed. Please try again.');
      }
    } finally {
      uploadAbortRef.current = null;
      setIsUploading(false);
      setUploadStatus('');
    }
  };

  const handleDeleteTemplate = async (template, e) => {
    if (e) e.stopPropagation();
    if (!template?.id || !isAdmin) return;
    if (!window.confirm(`Delete template "${template.title}"?`)) return;

    try {
      const res = await fetch(getApiUrl(`/api/remix/templates/${encodeURIComponent(template.id)}`), {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Delete failed');
      }
      setTemplates((prev) => prev.filter((item) => item.id !== template.id));
      try {
        const existing = JSON.parse(localStorage.getItem('custom_remix_templates') || '[]');
        localStorage.setItem(
          'custom_remix_templates',
          JSON.stringify(existing.filter((item) => item?.id !== template.id))
        );
      } catch (storageErr) {
        console.debug('[Templates] local storage delete cleanup:', storageErr);
      }
      showToast?.('Template deleted.', 'info');
    } catch (err) {
      alert(`Could not delete template: ${err.message}`);
    }
  };

  const copyPromptText = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  return {
    isAdmin,
    activeMediaTab,
    setActiveMediaTab,
    videoCount,
    imageCount,
    scopedTemplates,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    templates,
    isLoading,
    filteredTemplates,
    visibleTemplates,
    displayLimit,
    scrollContainerRef,
    loadMoreRef,
    handleRemix,
    handleDeleteTemplate,
    activePreview,
    setActivePreview,
    previewMuted,
    setPreviewMuted,
    previewIsPlaying,
    setPreviewIsPlaying,
    previewProgress,
    setPreviewProgress,
    previewCurrentTime,
    setPreviewCurrentTime,
    previewTotalDuration,
    setPreviewTotalDuration,
    copiedPrompt,
    previewVideoRef,
    copyPromptText,
    activeHybridTemplate,
    setActiveHybridTemplate,
    activeR2VTemplate,
    setActiveR2VTemplate,
    showAdminUpload,
    setShowAdminUpload,
    openAdminUpload,
    uploadMediaType,
    setUploadMediaType,
    uploadEngineMode,
    setUploadEngineMode,
    uploadR2VSlotLabel,
    setUploadR2VSlotLabel,
    uploadR2VSlotType,
    setUploadR2VSlotType,
    uploadR2VEngine,
    setUploadR2VEngine,
    uploadR2VFaceLock,
    setUploadR2VFaceLock,
    uploadEditPreset,
    setUploadEditPreset,
    uploadAudioUrl,
    setUploadAudioUrl,
    uploadCreditCost,
    setUploadCreditCost,
    uploadTitle,
    setUploadTitle,
    uploadCategory,
    setUploadCategory,
    uploadPrompt,
    setUploadPrompt,
    uploadVideoUrl,
    setUploadVideoUrl,
    uploadFile,
    uploadPreview,
    uploadDuration,
    uploadViews,
    setUploadViews,
    uploadLikes,
    setUploadLikes,
    uploadDefaultModel,
    setUploadDefaultModel,
    uploadUseTemplateAsRef,
    setUploadUseTemplateAsRef,
    uploadExtraRefs,
    handleAddExtraRefFiles,
    handleRemoveExtraRef,
    isUploading,
    uploadStatus,
    uploadError,
    cancelAdminUpload,
    fileInputRef,
    handleFileChange,
    handleAdminUploadSubmit,
  };
}

