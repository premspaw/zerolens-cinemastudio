import { useState, useEffect, useRef, useMemo } from 'react';
import { useAppStore } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl } from '../../../config/apiConfig';
import {
  SEED_TEMPLATES,
  DEFAULT_IMAGE_TEMPLATE_MODEL,
  compressImageFileToDataUrl,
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

export function useTemplatesPageState() {
  const setActiveTabGlobal = useAppStore((state) => state.setActiveTab);
  const setRemixInitialData = useAppStore((state) => state.setRemixInitialData);
  const userProfile = useAppStore((state) => state.userProfile);
  const showToast = useAppStore((state) => state.showToast);

  const [authUser, setAuthUser] = useState(null);
  const [activeMediaTab, setActiveMediaTabState] = useState('video'); // 'video' | 'image'
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [templates, setTemplates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [displayLimit, setDisplayLimit] = useState(18);
  const loadMoreRef = useRef(null);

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
  const [activeImageTemplate, setActiveImageTemplate] = useState(null);

  // Admin Upload Modal
  const [showAdminUpload, setShowAdminUpload] = useState(false);
  const [uploadMediaType, setUploadMediaTypeState] = useState('video'); // 'video' | 'image'
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('trending');
  const [uploadPrompt, setUploadPrompt] = useState('');
  const [uploadVideoUrl, setUploadVideoUrl] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadPreview, setUploadPreview] = useState('');
  const [uploadDuration, setUploadDuration] = useState('5s');
  const [uploadDefaultModel, setUploadDefaultModel] = useState(DEFAULT_IMAGE_TEMPLATE_MODEL);
  const [uploadUseTemplateAsRef, setUploadUseTemplateAsRef] = useState(true);
  const [uploadExtraRefs, setUploadExtraRefs] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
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
    setSelectedCategory('all');
    setDisplayLimit(18);
  };

  const setUploadMediaType = (type) => {
    const next = type === 'image' ? 'image' : 'video';
    setUploadMediaTypeState(next);
    setUploadFile(null);
    setUploadPreview('');
    setUploadVideoUrl('');
  };

  const openAdminUpload = () => {
    setUploadMediaTypeState(activeMediaTab);
    setUploadFile(null);
    setUploadPreview('');
    setUploadVideoUrl('');
    setUploadTitle('');
    setUploadPrompt('');
    setUploadDefaultModel(DEFAULT_IMAGE_TEMPLATE_MODEL);
    setUploadUseTemplateAsRef(true);
    setUploadExtraRefs([]);
    setShowAdminUpload(true);
  };

  // Fetch templates from API and merge with seeds + localStorage
  const fetchTemplates = async () => {
    setIsLoading(true);
    try {
      let localTemplates = [];
      try {
        const saved = localStorage.getItem('custom_remix_templates');
        if (saved) localTemplates = JSON.parse(saved);
      } catch (e) {
        console.debug('[Templates] local storage read:', e);
      }

      let apiTemplates = [];
      try {
        const res = await fetch(getApiUrl('/api/remix/templates'));
        if (res.ok) {
          const json = await res.json();
          if (json?.success && Array.isArray(json.templates)) {
            apiTemplates = json.templates;
          }
        }
      } catch (apiErr) {
        console.debug('[Templates] API fetch fallback:', apiErr);
      }

      const map = new Map();
      [...apiTemplates, ...localTemplates, ...SEED_TEMPLATES].forEach((item) => {
        if (item && item.id && !map.has(item.id)) {
          map.set(item.id, item);
        }
      });
      setTemplates(Array.from(map.values()));
    } catch (err) {
      console.warn('[TemplatesPage] Fallback to seeds:', err);
      setTemplates(SEED_TEMPLATES);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  // Handle direct Video Remix button click
  const handleRemix = (template, e) => {
    if (e) e.stopPropagation();
    if (!template?.video_url) return;

    setRemixInitialData({
      videoUrl: template.video_url,
      prompt: template.prompt || '',
      templateTitle: template.title || 'Template',
      templateId: template.id,
      duration: template.duration || '5s',
    });

    if (showToast) {
      showToast(`Selected "${template.title}". Redirecting to Remix Studio...`, 'info');
    }

    setActiveTabGlobal('remix');
  };

  // Handle Image Template selection -> open inline Image Chat Remix UI
  const handleOpenImageTemplate = (template) => {
    if (!template) return;
    setActiveImageTemplate(template);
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

  // Filter templates within active tab
  const filteredTemplates = useMemo(() => {
    return scopedTemplates.filter((item) => {
      const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.prompt?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [scopedTemplates, selectedCategory, searchQuery]);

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
      { rootMargin: '400px' }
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

  const uploadSingleMediaFile = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const uploadRes = await fetch(getApiUrl('/api/remix/templates/upload'), {
      method: 'POST',
      body: formData,
    });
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
    const isImage = uploadMediaType === 'image';
    if (!uploadTitle.trim()) {
      alert('Please enter a template title.');
      return;
    }
    if (!uploadFile && !uploadVideoUrl.trim()) {
      alert(isImage ? 'Please upload a photo or enter an image URL.' : 'Please upload a video file or enter a video URL.');
      return;
    }

    setIsUploading(true);
    let finalMediaUrl = uploadVideoUrl.trim();

    try {
      if (uploadFile) {
        finalMediaUrl = await uploadSingleMediaFile(uploadFile);
      }

      if (!finalMediaUrl) {
        throw new Error('Could not resolve media URL.');
      }

      let uploadedExtraRefUrls = [];
      if (isImage && uploadExtraRefs.length > 0) {
        uploadedExtraRefUrls = await Promise.all(
          uploadExtraRefs.map(async (ref) => {
            if (ref.url) return ref.url;
            if (ref.file) return await uploadSingleMediaFile(ref.file);
            return null;
          })
        );
        uploadedExtraRefUrls = uploadedExtraRefUrls.filter(Boolean);
      }

      const newTemplate = {
        id: createTemplateUuid(),
        title: uploadTitle.trim(),
        media_type: isImage ? 'image' : 'video',
        category: uploadCategory,
        video_url: isImage ? null : finalMediaUrl,
        image_url: isImage ? finalMediaUrl : null,
        thumbnail_url: isImage ? finalMediaUrl : null,
        prompt:
          uploadPrompt.trim() ||
          (isImage
            ? 'Recreate this trending aesthetic using the uploaded person photo with realistic likeness and crisp lighting'
            : 'Transform subject with cinematic lighting and flawless motion transfer'),
        aspect_ratio: '9:16',
        duration: isImage ? null : uploadDuration || '5s',
        default_model: isImage ? uploadDefaultModel : null,
        use_template_as_reference: isImage ? uploadUseTemplateAsRef : true,
        reference_images: isImage ? uploadedExtraRefUrls : [],
        remix_count: 1,
        created_by: userProfile?.email || authUser?.email || 'admin',
        created_at: new Date().toISOString(),
      };

      const saveRes = await fetch(getApiUrl('/api/remix/templates'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTemplate),
      });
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

      setTemplates((prev) => [savedTemplate, ...prev]);
      setActiveMediaTabState(isImage ? 'image' : 'video');

      if (showToast) {
        showToast(
          isImage ? 'Image template published!' : 'Template published successfully!',
          'success'
        );
      }

      setUploadTitle('');
      setUploadPrompt('');
      setUploadVideoUrl('');
      setUploadFile(null);
      setUploadPreview('');
      setUploadExtraRefs([]);
      setShowAdminUpload(false);
    } catch (err) {
      console.error('[Upload error]:', err);
      alert(`Failed to save template: ${err.message || 'Unknown error'}`);
    } finally {
      setIsUploading(false);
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
    loadMoreRef,
    handleRemix,
    handleOpenImageTemplate,
    handleDeleteTemplate,
    activeImageTemplate,
    setActiveImageTemplate,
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
    showAdminUpload,
    setShowAdminUpload,
    openAdminUpload,
    uploadMediaType,
    setUploadMediaType,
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
    uploadDefaultModel,
    setUploadDefaultModel,
    uploadUseTemplateAsRef,
    setUploadUseTemplateAsRef,
    uploadExtraRefs,
    handleAddExtraRefFiles,
    handleRemoveExtraRef,
    isUploading,
    fileInputRef,
    handleFileChange,
    handleAdminUploadSubmit,
  };
}

