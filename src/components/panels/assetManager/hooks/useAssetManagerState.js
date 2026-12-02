import { useState, useEffect, useCallback } from 'react';
import { LANDING_ASSETS as INITIAL_ASSETS } from '../../../../config/landingAssets';
import { getApiUrl } from '../../../../config/apiConfig';
import { supabase } from '../../../../lib/supabase';

async function getAdminAuthHeaders(json = true) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const headers = json ? { 'Content-Type': 'application/json' } : {};
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }
  return headers;
}

/**
 * Extracts a crisp JPEG poster frame from a local Video File in the browser (works on iOS/Android & Desktop)
 * so every uploaded video immediately gets a fast poster thumbnail for LCP & Google Video SEO.
 */
async function captureClientVideoPosterDataUrl(file) {
  if (!file || !String(file.type || '').startsWith('video/') || typeof document === 'undefined') {
    return null;
  }
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    let finished = false;
    const done = (result) => {
      if (finished) return;
      finished = true;
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore
      }
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };

    const timeout = window.setTimeout(() => done(null), 6000);

    video.onloadedmetadata = () => {
      const targetTime = Math.min(0.6, Math.max(0.05, (video.duration || 1) * 0.15));
      try {
        video.currentTime = targetTime;
      } catch {
        done(null);
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timeout);
      try {
        const vw = video.videoWidth || 720;
        const vh = video.videoHeight || 1280;
        const scale = Math.min(1, 520 / Math.max(vw, vh));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vw * scale));
        canvas.height = Math.max(1, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return done(null);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        // Prefer WebP for ~60% smaller poster size on mobile LCP; fall back to JPEG on older Safari
        const webpUrl = canvas.toDataURL('image/webp', 0.78);
        done(webpUrl.startsWith('data:image/webp') ? webpUrl : canvas.toDataURL('image/jpeg', 0.78));
      } catch {
        done(null);
      }
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      done(null);
    };
  });
}

async function uploadSingleMediaFile(file, category = 'reels', seoTitle = '') {
  const headers = await getAdminAuthHeaders(true);
  const contentType = file.type || (/\.(jpg|jpeg|png|webp)$/i.test(file.name) ? 'image/jpeg' : 'video/mp4');
  const isVideo = contentType.startsWith('video/');

  // 1. Try fast direct-to-R2 presigned PUT first (supports large 50MB-150MB mobile camera reels without base64 bloat)
  try {
    const signRes = await fetch(getApiUrl('/api/landing-assets-upload-url'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        fileName: file.name,
        category,
        contentType,
        seoTitle,
      }),
    });
    if (signRes.ok) {
      const signData = await signRes.json();
      if (signData?.directSupported && signData?.uploadUrl && signData?.publicUrl) {
        const putRes = await fetch(signData.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': contentType },
          body: file,
        });
        if (putRes.ok) {
          let posterUrl = null;
          if (isVideo) {
            const posterDataUrl = await captureClientVideoPosterDataUrl(file);
            if (posterDataUrl) {
              try {
                const pRes = await fetch(getApiUrl('/api/landing-assets-upload'), {
                  method: 'POST',
                  headers,
                  body: JSON.stringify({
                    fileName: `${seoTitle || file.name}-poster.${posterDataUrl.startsWith('data:image/webp') ? 'webp' : 'jpg'}`,
                    category,
                    type: 'image',
                    seoTitle: `${seoTitle || file.name}-poster`,
                    base64: posterDataUrl,
                  }),
                });
                const pJson = await pRes.json().catch(() => null);
                if (pJson?.success && pJson.url) posterUrl = pJson.url;
              } catch {
                // optional poster
              }
            }
          }
          return {
            url: signData.publicUrl,
            poster: posterUrl,
            mediaType: isVideo ? 'video' : 'image',
          };
        }
      }
    }
  } catch {
    // Fall back to standard JSON base64 upload below
  }

  // 2. Fallback to base64 JSON upload (/api/landing-assets-upload)
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
  });

  const response = await fetch(getApiUrl('/api/landing-assets-upload'), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      fileName: file.name,
      category,
      seoTitle,
      type: isVideo ? 'video' : 'image',
      base64,
    }),
  });

  if (!response.ok) {
    if (response.status === 413) {
      throw new Error(`File "${file.name}" is too large for base64 fallback. Keep under 25MB or configure R2 CORS PUT.`);
    }
    const text = await response.text();
    let errMsg = `Upload failed for ${file.name}`;
    try {
      const parsed = JSON.parse(text);
      errMsg = parsed.error || errMsg;
    } catch {
      errMsg = `Error ${response.status}: ${response.statusText}`;
    }
    throw new Error(errMsg);
  }

  const data = await response.json();
  if (!data?.success || !data.url) {
    throw new Error(data?.error || 'Upload failed');
  }

  let posterUrl = null;
  if (isVideo) {
    const posterDataUrl = await captureClientVideoPosterDataUrl(file);
    if (posterDataUrl) {
      try {
        const pRes = await fetch(getApiUrl('/api/landing-assets-upload'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            fileName: `${seoTitle || file.name}-poster.jpg`,
            category,
            type: 'image',
            seoTitle: `${seoTitle || file.name}-poster`,
            base64: posterDataUrl,
          }),
        });
        const pJson = await pRes.json().catch(() => null);
        if (pJson?.success && pJson.url) posterUrl = pJson.url;
      } catch {
        // optional poster
      }
    }
  }

  return {
    url: data.url,
    poster: posterUrl,
    mediaType: isVideo ? 'video' : 'image',
  };
}

export const useAssetManagerState = () => {
  const [assets, setAssets] = useState(INITIAL_ASSETS);
  const [library, setLibrary] = useState([]);
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        if (sessionStorage.getItem('zl_admin_lens_category')) {
          return 'lens';
        }
      } catch {
        // ignore
      }
      const params = new URLSearchParams(window.location.search);
      const sub = (params.get('subtab') || params.get('tab') || '').toLowerCase();
      if (['lens', 'config', 'library', 'templates', 'hermes', 'hooks', 'sync'].includes(sub)) {
        return sub;
      }
    }
    return 'lens'; // Default directly to the Mobile-Ready Lens Showcase Manager!
  });

  const [status, setStatus] = useState({ type: '', message: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [pickerConfig, setPickerConfig] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const fetchLibrary = useCallback(async () => {
    try {
      const headers = await getAdminAuthHeaders(false);
      const response = await fetch(getApiUrl('/api/landing-assets-library'), { headers });
      const data = await response.json();
      setLibrary(data.assets || []);
    } catch (err) {
      console.warn('[AssetManager] Failed to fetch library:', err);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch(getApiUrl(`/api/get-landing-assets?t=${Date.now()}`), {
          cache: 'no-store',
        });
        const data = await response.json();
        if (data && Object.keys(data).length > 0) {
          setAssets((prev) => ({
            ...prev,
            ...data,
          }));
        }
      } catch (err) {
        console.warn('[AssetManager] Failed to fetch assets:', err);
      }
      await fetchLibrary();
    };
    load();
  }, [fetchLibrary]);

  const persistAssetsLive = useCallback(async (nextAssets, successMessage = 'Published live to Dashboard & Google Video SEO!') => {
    setIsSaving(true);
    try {
      const headers = await getAdminAuthHeaders(true);
      const response = await fetch(getApiUrl('/api/update-landing-assets'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ assets: nextAssets }),
      });
      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to publish dashboard assets');
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('zerolens_landing_assets_updated'));
      }
      setStatus({ type: 'success', message: successMessage });
      return true;
    } catch (error) {
      console.error('Publish error:', error);
      setStatus({ type: 'error', message: error.message });
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const saveChanges = async () => {
    setStatus({ type: 'info', message: 'Publishing creatives live...' });
    await persistAssetsLive(assets, 'All dashboard & Lens creatives published live!');
  };

  const handleInputChange = (field, value) => {
    setAssets((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleArrayChange = (arrayName, index, field, value) => {
    setAssets((prev) => {
      const newArray = [...(prev[arrayName] || [])];
      newArray[index] = { ...newArray[index], [field]: value };
      return {
        ...prev,
        [arrayName]: newArray,
      };
    });
  };

  const reorderCategoryItem = async (arrayName, index, direction) => {
    const list = [...(assets[arrayName] || [])];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(targetIdx, 0, moved);
    const nextAssets = { ...assets, [arrayName]: list };
    setAssets(nextAssets);
    await persistAssetsLive(nextAssets, 'Reordered & published live!');
  };

  const removeCategoryItem = async (arrayName, index, autoPublish = true) => {
    const list = (assets[arrayName] || []).filter((_, i) => i !== index);
    const nextAssets = { ...assets, [arrayName]: list };
    setAssets(nextAssets);
    if (autoPublish) {
      await persistAssetsLive(nextAssets, 'Creative removed & dashboard updated!');
    }
  };

  const uploadCategoryFiles = async ({
    files,
    arrayName,
    categoryId,
    defaultTag,
    defaultRoute = '/',
    customTitle = '',
    customDescription = '',
  }) => {
    const fileList = Array.from(files || []);
    if (fileList.length === 0) return false;

    setIsUploading(true);
    setStatus({ type: 'info', message: `Uploading ${fileList.length} creative(s) to ZeroLens CDN...` });

    try {
      const newEntries = [];
      for (let i = 0; i < fileList.length; i += 1) {
        const file = fileList[i];
        const rawBaseName = (file.name.substring(0, file.name.lastIndexOf('.')) || file.name)
          .replace(/[-_]+/g, ' ')
          .trim();
        const itemTitle =
          fileList.length === 1 && customTitle.trim()
            ? customTitle.trim()
            : customTitle.trim()
              ? `${customTitle.trim()} ${i + 1}`
              : rawBaseName || `${defaultTag} Creative`;

        setStatus({
          type: 'info',
          message: `Uploading (${i + 1}/${fileList.length}): ${file.name}`,
        });

        const uploaded = await uploadSingleMediaFile(file, categoryId, itemTitle);
        newEntries.push({
          src: uploaded.url,
          poster: uploaded.poster || null,
          mediaType: uploaded.mediaType,
          tag: defaultTag,
          name: itemTitle,
          description:
            customDescription.trim() ||
            `${itemTitle} - ${defaultTag} generated in ZeroLens AI Studio.`,
          alt: `${itemTitle} - ${defaultTag} | ZeroLens AI Studio`,
          ctaUrl: defaultRoute,
          uploadedAt: new Date().toISOString().slice(0, 10),
        });
      }

      const nextAssets = {
        ...assets,
        [arrayName]: [...newEntries, ...(assets[arrayName] || [])],
      };
      setAssets(nextAssets);
      await persistAssetsLive(
        nextAssets,
        `Uploaded & published ${newEntries.length} creative(s) live!`
      );
      void fetchLibrary();
      return true;
    } catch (error) {
      console.error('Category upload error:', error);
      setStatus({ type: 'error', message: error.message });
      return false;
    } finally {
      setIsUploading(false);
    }
  };

  const importCategoryFromLink = async ({
    url,
    arrayName,
    categoryId,
    defaultTag,
    defaultRoute = '/',
    customTitle = '',
    customDescription = '',
  }) => {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl) return false;

    setIsUploading(true);
    setStatus({ type: 'info', message: 'Fetching link & hosting on ZeroLens CDN for fast playback + SEO...' });

    try {
      const headers = await getAdminAuthHeaders(true);
      const response = await fetch(getApiUrl('/api/landing-assets-import-link'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          url: cleanUrl,
          category: categoryId,
          title: customTitle.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.success || !data.url) {
        throw new Error(data?.error || 'Could not import media from that link.');
      }

      const itemTitle =
        customTitle.trim() || data.suggestedTitle || `${defaultTag} Showcase`;
      const newEntry = {
        src: data.url,
        poster: data.poster || null,
        mediaType: data.mediaType || 'video',
        tag: defaultTag,
        name: itemTitle,
        description:
          customDescription.trim() ||
          data.suggestedDescription ||
          `${itemTitle} - ${defaultTag} showcase on ZeroLens AI Studio.`,
        alt: `${itemTitle} - ${defaultTag} | ZeroLens AI Studio`,
        ctaUrl: defaultRoute,
        sourceLink: data.sourceLink || cleanUrl,
        uploadedAt: new Date().toISOString().slice(0, 10),
      };

      const nextAssets = {
        ...assets,
        [arrayName]: [newEntry, ...(assets[arrayName] || [])],
      };
      setAssets(nextAssets);
      await persistAssetsLive(nextAssets, `"${itemTitle}" imported & published live!`);
      void fetchLibrary();
      return true;
    } catch (error) {
      console.error('Link import error:', error);
      setStatus({ type: 'error', message: error.message });
      return false;
    } finally {
      setIsUploading(false);
    }
  };

  const openPicker = (field, type, index = null, arrayName = null) => {
    setPickerConfig({ field, type, index, arrayName });
    setIsLibraryOpen(true);
  };

  const handleSelectFromLibrary = (url) => {
    if (!pickerConfig) return;
    const { field, index, arrayName } = pickerConfig;

    if (arrayName && index !== null) {
      handleArrayChange(arrayName, index, field, url);
    } else if (arrayName && index === null) {
      const isImg = /\.(jpg|jpeg|png|webp|avif)$/i.test(String(url).split('?')[0]);
      const entry = {
        src: url,
        mediaType: isImg ? 'image' : 'video',
        tag: pickerConfig.defaultTag || 'STUDIO',
        name: 'Studio Showcase',
        description: 'Produced inside ZeroLens AI Studio.',
        ctaUrl: pickerConfig.defaultRoute || '/',
        uploadedAt: new Date().toISOString().slice(0, 10),
      };
      const nextAssets = {
        ...assets,
        [arrayName]: [entry, ...(assets[arrayName] || [])],
      };
      setAssets(nextAssets);
      void persistAssetsLive(nextAssets, 'Added from Library & published live!');
    } else if (index !== null) {
      handleArrayChange('gallery', index, field, url);
    } else {
      handleInputChange(field, url);
    }
    setIsLibraryOpen(false);
    setPickerConfig(null);
  };

  const addGalleryItem = () => {
    setAssets((prev) => ({
      ...prev,
      gallery: [
        ...(prev.gallery || []),
        { tag: 'NEW VIDEO', name: 'New Entry', meta: 'AI GENERATED', src: '', big: false },
      ],
    }));
  };

  const removeGalleryItem = (index) => removeCategoryItem('gallery', index, false);

  const addUgcAsset = () => {
    setAssets((prev) => ({
      ...prev,
      ugcAssets: [...(prev.ugcAssets || []), { tag: 'MY AD', name: 'New UGC Video', src: '' }],
    }));
  };

  const removeUgcAsset = (index) => removeCategoryItem('ugcAssets', index, false);

  const addProductAsset = () => {
    setAssets((prev) => ({
      ...prev,
      productAssets: [...(prev.productAssets || []), { tag: 'PRODUCT', name: 'New Product Video', src: '' }],
    }));
  };

  const removeProductAsset = (index) => removeCategoryItem('productAssets', index, false);

  const handleSectionBulkUpload = async (e, sectionName) => {
    await uploadCategoryFiles({
      files: e.target.files,
      arrayName: sectionName,
      categoryId: sectionName,
      defaultTag: sectionName === 'ugcAssets' ? 'MY AD' : 'PRODUCT',
    });
  };

  const handleFileUpload = async (e, category = 'gallery', targetField = null, targetIndex = null) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setStatus({ type: 'info', message: `Uploading ${file.name}...` });
    try {
      const uploaded = await uploadSingleMediaFile(file, category, file.name);
      setStatus({ type: 'success', message: `${file.name} uploaded to CDN!` });
      await fetchLibrary();
      if (targetField) {
        if (targetIndex !== null) {
          handleArrayChange(category === 'gallery' ? 'gallery' : category, targetIndex, targetField, uploaded.url);
        } else {
          handleInputChange(targetField, uploaded.url);
        }
      }
    } catch (error) {
      setStatus({ type: 'error', message: error.message });
    } finally {
      setIsUploading(false);
    }
  };

  const deleteFromLibrary = async (id) => {
    if (!window.confirm('Remove this asset from library?')) return;
    try {
      const headers = await getAdminAuthHeaders(false);
      const response = await fetch(getApiUrl(`/api/admin/landing-assets/library/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers,
      });
      if (response.ok) {
        setLibrary((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  return {
    assets,
    setAssets,
    library,
    activeTab,
    setActiveTab,
    status,
    setStatus,
    isSaving,
    isLibraryOpen,
    setIsLibraryOpen,
    setPickerConfig,
    pickerConfig,
    isUploading,
    handleInputChange,
    handleArrayChange,
    reorderCategoryItem,
    removeCategoryItem,
    uploadCategoryFiles,
    importCategoryFromLink,
    persistAssetsLive,
    openPicker,
    handleSelectFromLibrary,
    addGalleryItem,
    removeGalleryItem,
    addUgcAsset,
    removeUgcAsset,
    addProductAsset,
    removeProductAsset,
    handleSectionBulkUpload,
    saveChanges,
    handleFileUpload,
    deleteFromLibrary,
  };
};
