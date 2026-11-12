import { useState, useEffect, useRef, useMemo } from 'react';
import { useAppStore } from '../../../store';
import { supabase } from '../../../lib/supabase';
import { getApiUrl } from '../../../config/apiConfig';
import { SEED_TEMPLATES } from '../templatesConstants';

export function useTemplatesPageState() {
  const setActiveTabGlobal = useAppStore((state) => state.setActiveTab);
  const setRemixInitialData = useAppStore((state) => state.setRemixInitialData);
  const userProfile = useAppStore((state) => state.userProfile);
  const showToast = useAppStore((state) => state.showToast);

  const [authUser, setAuthUser] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [templates, setTemplates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [displayLimit, setDisplayLimit] = useState(18);
  const loadMoreRef = useRef(null);

  // Preview Modal
  const [activePreview, setActivePreview] = useState(null);
  const [previewMuted, setPreviewMuted] = useState(true);
  const [previewIsPlaying, setPreviewIsPlaying] = useState(true);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [previewCurrentTime, setPreviewCurrentTime] = useState('0:00');
  const [previewTotalDuration, setPreviewTotalDuration] = useState('0:00');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const previewVideoRef = useRef(null);

  // Admin Upload Modal
  const [showAdminUpload, setShowAdminUpload] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('trending');
  const [uploadPrompt, setUploadPrompt] = useState('');
  const [uploadVideoUrl, setUploadVideoUrl] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadPreview, setUploadPreview] = useState('');
  const [uploadDuration, setUploadDuration] = useState('5s');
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

  // Handle direct Remix button click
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

  // Filter templates
  const filteredTemplates = useMemo(() => {
    return templates.filter((item) => {
      const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.prompt?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [templates, selectedCategory, searchQuery]);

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
    if (file) {
      setUploadFile(file);
      const url = URL.createObjectURL(file);
      setUploadPreview(url);

      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => {
        if (v.duration && !isNaN(v.duration)) {
          const sec = Math.max(1, Math.round(v.duration));
          setUploadDuration(`${sec}s`);
        }
      };
      v.src = url;

      if (!uploadTitle) {
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        setUploadTitle(nameWithoutExt.charAt(0).toUpperCase() + nameWithoutExt.slice(1));
      }
    }
  };

  // Admin template upload submit
  const handleAdminUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadTitle.trim()) {
      alert('Please enter a template title.');
      return;
    }
    if (!uploadFile && !uploadVideoUrl.trim()) {
      alert('Please upload a video file or enter a video URL.');
      return;
    }

    setIsUploading(true);
    let finalVideoUrl = uploadVideoUrl.trim();

    try {
      if (uploadFile) {
        const formData = new FormData();
        formData.append('file', uploadFile);

        const uploadRes = await fetch(getApiUrl('/api/remix/templates/upload'), {
          method: 'POST',
          body: formData,
        });

        if (!uploadRes.ok) {
          const errData = await uploadRes.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to upload video to Cloudflare R2 bucket.');
        }

        const uploadData = await uploadRes.json();
        if (!uploadData?.url) {
          throw new Error('Cloudflare R2 returned an empty URL.');
        }

        finalVideoUrl = uploadData.url;
      }

      if (!finalVideoUrl) {
        throw new Error('Could not resolve video URL.');
      }

      const newTemplate = {
        id: `tpl_${Date.now()}`,
        title: uploadTitle.trim(),
        category: uploadCategory,
        video_url: finalVideoUrl,
        prompt:
          uploadPrompt.trim() ||
          'Transform subject with cinematic lighting and flawless motion transfer',
        aspect_ratio: '9:16',
        duration: uploadDuration || '5s',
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

      try {
        const existing = JSON.parse(localStorage.getItem('custom_remix_templates') || '[]');
        localStorage.setItem('custom_remix_templates', JSON.stringify([newTemplate, ...existing]));
      } catch (e) {
        console.debug('[Templates] local storage write:', e);
      }

      setTemplates((prev) => [newTemplate, ...prev]);

      if (showToast) {
        showToast('Template published successfully!', 'success');
      }

      setUploadTitle('');
      setUploadPrompt('');
      setUploadVideoUrl('');
      setUploadFile(null);
      setUploadPreview('');
      setShowAdminUpload(false);
    } catch (err) {
      console.error('[Upload error]:', err);
      alert(`Failed to save template: ${err.message || 'Unknown error'}`);
    } finally {
      setIsUploading(false);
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
    isUploading,
    fileInputRef,
    handleFileChange,
    handleAdminUploadSubmit,
  };
}

