import { useState, useEffect } from 'react';
import { LANDING_ASSETS as INITIAL_ASSETS } from '../../../../config/landingAssets';
import { getApiUrl } from '../../../../config/apiConfig';
import { supabase } from '../../../../lib/supabase';

export const useAssetManagerState = () => {
    const [assets, setAssets] = useState(INITIAL_ASSETS);
    const [library, setLibrary] = useState([]);
    const [activeTab, setActiveTab] = useState(() => {
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const sub = params.get('subtab') || params.get('tab');
            if (sub && ['config', 'library', 'templates', 'hermes', 'hooks', 'sync'].includes(sub.toLowerCase())) {
                return sub.toLowerCase();
            }
        }
        return 'sync'; // Default directly to the Sync KIE Video & Audit tool!
    });
    const [status, setStatus] = useState({ type: '', message: '' });
    const [isSaving, setIsSaving] = useState(false);
    const [isLibraryOpen, setIsLibraryOpen] = useState(false);
    const [pickerConfig, setPickerConfig] = useState(null); // { field, index (optional), type }
    const [isUploading, setIsUploading] = useState(false);

    const fetchLibrary = async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const headers = {};
            if (session?.access_token) {
                headers['Authorization'] = `Bearer ${session.access_token}`;
            }
            const response = await fetch(getApiUrl('/api/landing-assets-library'), { headers });
            const data = await response.json();
            setLibrary(data.assets || []);
        } catch (err) {
            console.warn("[AssetManager] Failed to fetch library:", err);
        }
    };

    useEffect(() => {
        const load = async () => {
            // 1. Fetch Active Config
            try {
                const response = await fetch(getApiUrl(`/api/get-landing-assets?t=${Date.now()}`));
                const data = await response.json();
                if (data && Object.keys(data).length > 0) {
                    setAssets(prev => ({
                        ...prev,
                        ...data,
                        ugcAssets: data.ugcAssets || prev.ugcAssets,
                        productAssets: data.productAssets || prev.productAssets,
                        cinemaAssets: data.cinemaAssets || prev.cinemaAssets
                    }));
                }
            } catch (err) {
                console.warn("[AssetManager] Failed to fetch assets:", err);
            }
            // 2. Fetch Library
            await fetchLibrary();
        };
        load();
    }, []);

    const handleInputChange = (field, value) => {
        setAssets(prev => ({
            ...prev,
            [field]: value
        }));
    };

    const handleArrayChange = (arrayName, index, field, value) => {
        const newArray = [...(assets[arrayName] || [])];
        newArray[index] = { ...newArray[index], [field]: value };
        setAssets(prev => ({
            ...prev,
            [arrayName]: newArray
        }));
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
        } else if (index !== null) {
            handleArrayChange('gallery', index, field, url);
        } else {
            handleInputChange(field, url);
        }
        setIsLibraryOpen(false);
        setPickerConfig(null);
    };

    const addGalleryItem = () => {
        const newItem = {
            tag: "NEW VIDEO",
            name: "New Entry",
            meta: "AI GENERATED",
            src: "",
            big: false
        };
        setAssets(prev => ({
            ...prev,
            gallery: [...prev.gallery, newItem]
        }));
    };

    const removeGalleryItem = (index) => {
        const newGallery = assets.gallery.filter((_, i) => i !== index);
        setAssets(prev => ({
            ...prev,
            gallery: newGallery
        }));
    };

    const addUgcAsset = () => {
        const newItem = {
            tag: "NEW TAG",
            name: "New UGC Video",
            src: ""
        };
        setAssets(prev => ({
            ...prev,
            ugcAssets: [...(prev.ugcAssets || []), newItem]
        }));
    };

    const removeUgcAsset = (index) => {
        const newUgc = (assets.ugcAssets || []).filter((_, i) => i !== index);
        setAssets(prev => ({
            ...prev,
            ugcAssets: newUgc
        }));
    };

    const addProductAsset = () => {
        const newItem = {
            tag: "PRODUCT",
            name: "New Product Video",
            src: ""
        };
        setAssets(prev => ({
            ...prev,
            productAssets: [...(prev.productAssets || []), newItem]
        }));
    };

    const removeProductAsset = (index) => {
        const newProduct = (assets.productAssets || []).filter((_, i) => i !== index);
        setAssets(prev => ({
            ...prev,
            productAssets: newProduct
        }));
    };

    const handleSectionBulkUpload = async (e, sectionName) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        setIsUploading(true);
        setStatus({ type: 'info', message: `Uploading ${files.length} file(s)...` });

        try {
            const uploadedUrls = [];
            for (let file of files) {
                setStatus({ type: 'info', message: `Uploading ${file.name}...` });
                const base64 = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.readAsDataURL(file);
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = (err) => reject(err);
                });

                const { data: { session } } = await supabase.auth.getSession();
                const headers = { 'Content-Type': 'application/json' };
                if (session?.access_token) {
                    headers['Authorization'] = `Bearer ${session.access_token}`;
                }
                const response = await fetch(getApiUrl('/api/landing-assets-upload'), {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({
                        fileName: file.name,
                        category: sectionName,
                        type: file.type.startsWith('video') ? 'video' : 'image',
                        base64
                    })
                });

                if (!response.ok) {
                    if (response.status === 413) {
                        throw new Error(`File "${file.name}" is too large. Please upload a smaller video (under 100MB).`);
                    }
                    const text = await response.text();
                    let errMsg = `Upload failed for ${file.name}`;
                    try {
                        const parsed = JSON.parse(text);
                        errMsg = parsed.error || errMsg;
                    } catch (_) {
                        errMsg = `Error ${response.status} uploading ${file.name}: ${response.statusText}`;
                    }
                    throw new Error(errMsg);
                }

                const data = await response.json();
                if (data.success) {
                    uploadedUrls.push({
                        url: data.url,
                        name: file.name.substring(0, file.name.lastIndexOf('.')) || file.name,
                        tag: sectionName === 'ugcAssets' ? 'UGC' : 'PRODUCT'
                    });
                } else {
                    throw new Error(data.error || `Upload failed for ${file.name}`);
                }
            }

            // Append new slots
            setAssets(prev => {
                const existing = prev[sectionName] || [];
                const newItems = uploadedUrls.map(item => ({
                    tag: item.tag,
                    name: item.name,
                    src: item.url
                }));
                return {
                    ...prev,
                    [sectionName]: [...existing, ...newItems]
                };
            });

            setStatus({ type: 'success', message: `Successfully uploaded and added ${files.length} video(s)!` });
            await fetchLibrary(); // Refresh library
        } catch (error) {
            console.error('Bulk upload error:', error);
            setStatus({ type: 'error', message: error.message });
        } finally {
            setIsUploading(false);
        }
    };

    const saveChanges = async () => {
        setIsSaving(true);
        setStatus({ type: 'info', message: 'Saving changes...' });
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const headers = { 'Content-Type': 'application/json' };
            if (session?.access_token) {
                headers['Authorization'] = `Bearer ${session.access_token}`;
            }
            const response = await fetch(getApiUrl('/api/update-landing-assets'), {
                method: 'POST',
                headers,
                body: JSON.stringify({ assets })
            });
            const data = await response.json();
            if (data.success) {
                setStatus({ type: 'success', message: 'Assets updated! Refresh the page to see changes.' });
            } else {
                throw new Error(data.error || 'Failed to update assets');
            }
        } catch (error) {
            console.error('Save error:', error);
            setStatus({ type: 'error', message: error.message });
        } finally {
            setIsSaving(false);
        }
    };

    const handleFileUpload = async (e, category = 'gallery', targetField = null, targetIndex = null) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        setStatus({ type: 'info', message: `Uploading ${file.name}...` });

        try {
            const base64 = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onload = () => resolve(reader.result);
                reader.onerror = (err) => reject(err);
            });

            const { data: { session } } = await supabase.auth.getSession();
            const headers = { 'Content-Type': 'application/json' };
            if (session?.access_token) {
                headers['Authorization'] = `Bearer ${session.access_token}`;
            }
            const response = await fetch(getApiUrl('/api/landing-assets-upload'), {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    fileName: file.name,
                    category,
                    type: file.type.startsWith('video') ? 'video' : 'image',
                    base64
                })
            });

            if (!response.ok) {
                if (response.status === 413) {
                    throw new Error("File is too large. Please upload a smaller video (under 100MB).");
                }
                const text = await response.text();
                let errMsg = "Upload failed";
                try {
                    const parsed = JSON.parse(text);
                    errMsg = parsed.error || errMsg;
                } catch (_) {
                    errMsg = `Error ${response.status}: ${response.statusText}`;
                }
                throw new Error(errMsg);
            }

            const data = await response.json();
            if (data.success) {
                setStatus({ type: 'success', message: `${file.name} uploaded to library!` });
                await fetchLibrary(); // Refresh library
                
                // If target provided, auto-fill it
                if (targetField) {
                    if (targetIndex !== null) {
                        handleArrayChange(category === 'gallery' ? 'gallery' : category, targetIndex, targetField, data.url);
                    } else {
                        handleInputChange(targetField, data.url);
                    }
                }
            } else {
                throw new Error(data.error || 'Upload failed');
            }
        } catch (error) {
            console.error('Upload error:', error);
            setStatus({ type: 'error', message: error.message });
        } finally {
            setIsUploading(false);
        }
    };

    const deleteFromLibrary = async (id) => {
        if (!window.confirm("Remove this asset from library? (It won't break live site if used)")) return;
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const headers = {};
            if (session?.access_token) {
                headers['Authorization'] = `Bearer ${session.access_token}`;
            }
            const response = await fetch(getApiUrl(`/api/admin/landing-assets/library/${id}`), {
                method: 'DELETE',
                headers
            });
            if (response.ok) {
                setLibrary(prev => prev.filter(item => item.id !== id));
            }
        } catch (err) {
            console.error("Delete failed:", err);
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
        pickerConfig,
        isUploading,
        handleInputChange,
        handleArrayChange,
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

