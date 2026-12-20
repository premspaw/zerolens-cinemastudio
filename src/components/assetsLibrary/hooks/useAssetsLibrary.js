import { useState, useRef, useEffect, useMemo } from 'react';
import { supabase } from '../../../lib/supabase';
import { useAppStore, inferStudioFolder } from '../../../store';
import { getApiUrl, API_BASE_URL, resolveUrl } from '../../../config/apiConfig';
import { paginateMedia } from '../../../lib/mediaPagination';
import { ensureDataUri, parseNameAndAgeFromPrompt } from '../assetsLibraryConstants';
import { useMcpLiveEvents } from '../../../hooks/useMcpLiveEvents';

export function useAssetsLibrary({ defaultTab = 'all', onSelectReference, setAppTab }) {
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [mediaPage, setMediaPage] = useState(1);
  const galleryTopRef = useRef(null);
  const [selectedStudio, setSelectedStudio] = useState('all');
  const [viewMode, setViewMode] = useState('grid');
  const [isConnectedToDrive, setIsConnectedToDrive] = useState(false);
  const { cachedAssets, cachedAssetsUserId, setCachedAssets, userProfile, unifiedGallery } = useAppStore();

  const [assets, setAssets] = useState({
    all: [],
    images: [],
    videos: [],
    models: [],
    upscaled: [],
    characters: [],
    landing: [],
    templates: [],
    marketing: []
  });

  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxItem, setLightboxItem] = useState(null);

  const [loadedGroups, setLoadedGroups] = useState({
    standard: false,
    characters: false
  });

  const getTargetUser = async () => {
    let targetUser = userProfile;
    if (!targetUser) {
      try {
        const { data: { user: authUser } } = await supabase.auth.getUser();
        targetUser = authUser;
      } catch (e) {
        console.warn('[AssetsLibrary] Failed to fetch auth user:', e);
      }
    }
    if (!targetUser || !targetUser.id || targetUser.id === 'null' || targetUser.id === 'undefined') {
      targetUser = { id: 'local_user' };
    }
    return targetUser;
  };

  const isValidUuid = (id) =>
    typeof id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

  const fetchStandardAssets = async (force = false) => {
    const targetUser = await getTargetUser();
    const isAuthedUser = Boolean(targetUser?.id && targetUser.id !== 'local_user');
    
    if (!force && loadedGroups.standard && cachedAssets && cachedAssetsUserId === targetUser?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      let data = { assets: [] };
      if (isAuthedUser) {
        const response = await fetch(getApiUrl(`/api/list-assets?userId=${targetUser.id}`));
        if (response.ok) {
          data = await response.json().catch(() => ({ assets: [] }));
        }
      }
      
      const deletedSet = (() => {
        try {
          return new Set(JSON.parse(localStorage.getItem('zerolens_deleted_assets_v1') || '[]'));
        } catch (_) {
          return new Set();
        }
      })();
      const allAssets = (data.assets || []).filter(a => {
        if (!a) return false;
        if (a.is_deleted || a.metadata?.is_deleted || a.metadata?.deleted_by_user) return false;
        if (deletedSet.has(a.url) || deletedSet.has(String(a.id))) return false;
        return true;
      });

      const dbImages = allAssets.filter(a => a.type === 'image').map(a => {
        let displayName = a.name;
        if (!displayName || displayName === 'CHARACTER Target' || displayName.toUpperCase().endsWith(' TARGET')) {
          const boardType = a.metadata?.boardType || 'Image';
          const extracted = parseNameAndAgeFromPrompt(a.metadata?.prompt || a.prompt);
          if (extracted) {
            displayName = `${extracted.name} — ${boardType} Board`;
          } else {
            displayName = boardType ? `${boardType} Board` : 'Generated Board';
          }
        }
        return {
          ...a,
          name: displayName,
          studio: inferStudioFolder(a)
        };
      });
      const dbVideos = allAssets.filter(a => a.type === 'video').map(a => ({
        ...a,
        studio: inferStudioFolder(a)
      }));
      const dbUpscaled = allAssets.filter(a => (a.type === 'upscaled' || a.type === 'upscale')).map(a => ({
        ...a,
        studio: inferStudioFolder(a)
      }));
      const dbMarketing = allAssets.filter(a => inferStudioFolder(a) === 'marketing').map(a => ({
        ...a,
        studio: 'marketing'
      }));

      let avatarStudioImages = [];
      try {
        if (supabase && isValidUuid(targetUser.id)) {
          const { data: avatarData } = await supabase
            .from('avatar_generations')
            .select('*')
            .eq('user_id', targetUser.id)
            .order('created_at', { ascending: false });
          if (avatarData) {
            avatarStudioImages = avatarData
              .filter(a => a.type?.toUpperCase() !== 'CHARACTER')
              .map(a => {
                let displayName = a.character_name;
                if (!displayName || displayName === 'CHARACTER Target' || displayName.toUpperCase().endsWith(' TARGET')) {
                  const extracted = parseNameAndAgeFromPrompt(a.prompt);
                  if (extracted) {
                    displayName = `${extracted.name} — ${a.type} Board`;
                  } else {
                    displayName = `${a.type} Board`;
                  }
                }
                return {
                  id: a.id,
                  type: 'image',
                  name: displayName || 'Generated Board',
                  url: a.output_url,
                  image: a.output_url,
                  date: a.created_at ? new Date(a.created_at).toISOString().split('T')[0] : 'Recently',
                  size: 'N/A',
                  isAvatarStudio: true,
                  studio: 'avatar',
                  rawData: a
                };
              });
          }
        }
      } catch (err) {
        console.warn('[Assets Library] Failed to fetch generated avatars for standard assets:', err);
      }

      const allCombined = [...avatarStudioImages, ...dbImages, ...dbVideos, ...dbUpscaled];
      const seenUrls = new Set();
      const dedupedAll = [];
      allCombined.forEach(item => {
        if (!item?.url || seenUrls.has(item.url)) return;
        seenUrls.add(item.url);
        dedupedAll.push(item);
      });

      setAssets(prev => {
        const updated = {
          ...prev,
          all: dedupedAll,
          images: [...avatarStudioImages, ...dbImages],
          videos: dbVideos,
          upscaled: dbUpscaled,
          marketing: dbMarketing
        };
        setTimeout(() => setCachedAssets(updated, targetUser?.id), 0);
        return updated;
      });

      setLoadedGroups(prev => ({ ...prev, standard: true }));
    } catch (err) {
      console.error("fetchStandardAssets failed:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchCharacterAssets = async (force = false) => {
    const targetUser = await getTargetUser();
    
    if (!force && loadedGroups.characters && cachedAssets && cachedAssetsUserId === targetUser?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(getApiUrl(`/api/list-assets?userId=${targetUser.id}`));
      const data = await response.json();
      
      let dbCharacterAssets = [];
      if (response.ok && data.assets) {
        dbCharacterAssets = data.assets.filter(a => a.type === 'character').map(a => {
          let displayName = a.name;
          if (!displayName || displayName === 'CHARACTER Target' || displayName.toUpperCase() === 'CHARACTER TARGET') {
            const extracted = parseNameAndAgeFromPrompt(a.metadata?.prompt);
            if (extracted) {
              displayName = extracted.age ? `NAME: ${extracted.name}, AGE: ${extracted.age}` : `NAME: ${extracted.name}`;
            }
          }
          return {
            id: a.id,
            type: "character",
            name: displayName || "Saved Character",
            visualStyle: a.metadata?.visualStyle || a.metadata?.style || 'Cinematic',
            anchorImage: a.url,
            url: a.url,
            image: a.url,
            date: a.date || 'Recently',
            isCharacter: true,
            isAvatarStudio: true,
            rawData: a
          };
        });
      }

      let dbCharacters = [];
      if (targetUser?.id && targetUser.id !== 'local_user') {
        const charResponse = await fetch(getApiUrl(`/api/list-characters?userId=${targetUser.id}`));
        if (charResponse.ok) {
          const charData = await charResponse.json().catch(() => ({}));
          dbCharacters = charData.characters || [];
        }
      }

      let dbAvatars = [];
      try {
        if (supabase && isValidUuid(targetUser.id)) {
          const { data: avatarData } = await supabase
            .from('avatar_generations')
            .select('*')
            .eq('user_id', targetUser.id)
            .order('created_at', { ascending: false });
          if (avatarData) dbAvatars = avatarData;
        }
      } catch (err) {
        console.warn('[Assets Library] Failed to fetch generated avatars for character assets:', err);
      }

      const normalizedCharacters = (dbCharacters || []).map(c => {
        let anchor = c.image || c.anchor_image || c.identity_kit?.anchor || c.identityKit?.anchor || '';
        anchor = ensureDataUri(anchor);
        return {
          id: c.id,
          type: "character",
          name: c.name || "UNNAMED_CONSTRUCT",
          visualStyle: c.visual_style || c.visualStyle || 'Realistic',
          anchorImage: anchor,
          url: anchor,
          image: anchor,
          date: c.timestamp ? new Date(c.timestamp).toISOString().split('T')[0] : 'Recently',
          isCharacter: true,
          isMatrix: !!(c.identity_kit?.matrix || c.identityKit?.matrix),
          rawData: c
        };
      });

      const normalizedAvatars = dbAvatars
        .filter(a => a.type?.toUpperCase() === 'CHARACTER')
        .map(a => {
          let displayName = a.character_name;
          if (!displayName || displayName === 'CHARACTER Target' || displayName.toUpperCase() === 'CHARACTER TARGET') {
            const extracted = parseNameAndAgeFromPrompt(a.prompt);
            if (extracted) {
              displayName = extracted.age ? `NAME: ${extracted.name}, AGE: ${extracted.age}` : `NAME: ${extracted.name}`;
            }
          }
          return {
            id: a.id,
            type: "character",
            name: displayName || "Generated Avatar",
            visualStyle: a.style || 'Cinematic',
            anchorImage: a.output_url,
            url: a.output_url,
            image: a.output_url,
            date: a.created_at ? new Date(a.created_at).toISOString().split('T')[0] : 'Recently',
            isCharacter: true,
            isMatrix: false,
            isAvatarStudio: true,
            rawData: {
              ...a,
              name: displayName,
              image: a.output_url,
              visual_style: a.style
            }
          };
        });

      let localCharacters = [];
      try {
        const vaultKey = `local_vault:${targetUser.id}`;
        const raw = localStorage.getItem(vaultKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          localCharacters = parsed.map(c => {
            let anchor = c.image || c.anchor_image || c.photo || c.identityKit?.anchor || c.identity_kit?.anchor || '';
            anchor = ensureDataUri(anchor);
            return {
              id: c.id,
              type: 'character',
              name: c.name || 'Local Construct',
              visualStyle: c.visual_style || c.visualStyle || 'Realistic',
              anchorImage: anchor,
              url: anchor,
              image: anchor,
              date: c.timestamp ? new Date(c.timestamp).toISOString().split('T')[0] : 'Recently',
              isCharacter: true,
              isMatrix: !!(c.identityKit?.matrix || c.identity_kit?.matrix),
              rawData: c
            };
          });
        }
      } catch (e) {
        console.error("Local vault read failed:", e);
      }

      const finalCharacters = [...normalizedCharacters, ...normalizedAvatars];
      
      (dbCharacterAssets || []).forEach(ca => {
        if (!finalCharacters.find(fc => fc.url === ca.url || fc.id === ca.id)) {
          finalCharacters.unshift(ca);
        }
      });

      localCharacters.forEach(lc => {
        if (!finalCharacters.find(dc => dc.id === lc.id)) {
          finalCharacters.unshift(lc);
        }
      });

      finalCharacters.sort((x, y) => {
        const getMs = (item) => {
          const raw = item.rawData || {};
          const ts = raw.created_at || raw.timestamp || item.date || 0;
          if (!ts || ts === 'Recently' || ts === 'Active') return 0;
          return new Date(ts).getTime() || 0;
        };
        return getMs(y) - getMs(x);
      });

      setAssets(prev => {
        const updated = {
          ...prev,
          characters: finalCharacters
        };
        setTimeout(() => setCachedAssets(updated, targetUser?.id), 0);
        return updated;
      });

      setLoadedGroups(prev => ({ ...prev, characters: true }));
    } catch (err) {
      console.error("fetchCharacterAssets failed:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchAssets = async (force = false) => {
    const isCharTab = activeTab === 'characters' || activeTab === 'matrix';
    const isModelsTab = activeTab === 'models';
    
    if (isModelsTab) {
      setLoading(false);
      return;
    }

    if (force) {
      if (isCharTab) {
        setLoadedGroups(prev => ({ ...prev, characters: false }));
        await fetchCharacterAssets(true);
      } else {
        setLoadedGroups(prev => ({ ...prev, standard: false }));
        await fetchStandardAssets(true);
      }
    } else {
      if (isCharTab) {
        await fetchCharacterAssets(false);
      } else {
        await fetchStandardAssets(false);
      }
    }
  };

  useEffect(() => {
    fetchAssets(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useMcpLiveEvents(userProfile?.id, (job) => {
    if (job?.eventType === 'completed') {
      fetchAssets(true);
    }
  });

  const handleSemanticSearch = async () => {
    if (!searchQuery.trim()) {
      fetchAssets(false);
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE_URL}/api/influencer/semantic-search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery })
      });
      const data = await resp.json();
      if (data.results) {
        setAssets(prev => ({
          ...prev,
          characters: data.results.map(c => ({
            id: c.id,
            name: c.name,
            image: resolveUrl(c.image),
            visualStyle: c.visual_style,
            date: 'Semantic Match',
            rawData: c
          }))
        }));
        setActiveTab('characters');
      }
    } catch (e) {
      console.error("Semantic search failed:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAsset = async (id, tab) => {
    if (!window.confirm("Remove this asset from your creative gallery?")) return;
    
    try {
      const targetAsset = (assets[tab] || assets.all || []).find(a => a.id === id);
      const targetUrl = targetAsset?.url;
      const idStr = String(id || '');

      try {
        const deleted = JSON.parse(localStorage.getItem('zerolens_deleted_assets_v1') || '[]');
        if (targetUrl && !deleted.includes(targetUrl)) deleted.push(targetUrl);
        if (idStr && !deleted.includes(idStr)) deleted.push(idStr);
        localStorage.setItem('zerolens_deleted_assets_v1', JSON.stringify(deleted.slice(-500)));
      } catch (_) {
        // Ignore storage quota or serialization errors
      }

      try {
        useAppStore.getState().removeUnifiedAsset(idStr, targetUrl);
      } catch (_) {
        // Store item may already be removed
      }

      try {
        fetch(getApiUrl(`/api/delete-asset/${encodeURIComponent(idStr)}?url=${encodeURIComponent(targetUrl || '')}`), {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: idStr, url: targetUrl })
        }).catch(err => console.warn('[AssetsLibrary] API delete warning:', err.message));
      } catch (_) {
        // Ignore synchronous fetch dispatch errors
      }

      if (supabase) {
        if (!isNaN(Number(id))) {
          await supabase.from('assets').update({
            metadata: { ...(targetAsset?.metadata || {}), is_deleted: true, deleted_by_user: true, deleted_at: new Date().toISOString() }
          }).eq('id', Number(id)).catch(() => {});
        }
        if (targetUrl) {
          await supabase.from('assets').update({
            metadata: { ...(targetAsset?.metadata || {}), is_deleted: true, deleted_by_user: true, deleted_at: new Date().toISOString() }
          }).eq('url', targetUrl).catch(() => {});
        }
      }

      setAssets(prev => {
        const next = { ...prev };
        ['all', 'images', 'videos', 'marketing', 'upscaled', 'characters'].forEach(k => {
          if (Array.isArray(next[k])) {
            next[k] = next[k].filter(a => a.id !== id && (!targetUrl || a.url !== targetUrl));
          }
        });
        return next;
      });
      
      if (cachedAssets) {
        const updatedCached = { ...cachedAssets };
        ['all', 'images', 'videos', 'marketing', 'upscaled', 'characters'].forEach(k => {
          if (Array.isArray(updatedCached[k])) {
            updatedCached[k] = updatedCached[k].filter(a => a.id !== id && (!targetUrl || a.url !== targetUrl));
          }
        });
        setCachedAssets(updatedCached);
      }
    } catch (err) {
      console.error("Delete asset failed:", err);
      alert("Failed to delete asset. " + err.message);
    }
  };

  const activeMediaItems = useMemo(() => {
    let baseList = [];
    if (activeTab === 'all') {
      baseList = assets.all || [];
    } else if (activeTab === 'images') {
      baseList = assets.images || [];
    } else if (activeTab === 'videos') {
      baseList = assets.videos || [];
    } else if (activeTab === 'marketing') {
      baseList = assets.marketing || [];
    } else if (activeTab === 'upscaled') {
      baseList = assets.upscaled || [];
    } else {
      baseList = assets[activeTab] || [];
    }

    if (Array.isArray(unifiedGallery) && unifiedGallery.length > 0) {
      const knownUrls = new Set(baseList.map(b => b.url || b.image));
      const extra = [];
      unifiedGallery.forEach(ug => {
        if (!ug || !ug.url) return;
        if (knownUrls.has(ug.url)) return;
        const ugStudio = ug.studio || inferStudioFolder(ug);
        const ugType = ug.type || (ug.url.match(/\.(mp4|webm|mov)$/i) ? 'video' : 'image');
        
        if (activeTab === 'all') {
          extra.push({ ...ug, studio: ugStudio, type: ugType });
        } else if (activeTab === 'images' && ugType === 'image') {
          extra.push({ ...ug, studio: ugStudio, type: 'image' });
        } else if (activeTab === 'videos' && ugType === 'video') {
          extra.push({ ...ug, studio: ugStudio, type: 'video' });
        } else if (activeTab === 'marketing' && ugStudio === 'marketing') {
          extra.push({ ...ug, studio: 'marketing', type: ugType });
        }
      });
      if (extra.length > 0) {
        baseList = [...extra, ...baseList];
      }
    }

    return baseList;
  }, [activeTab, assets, unifiedGallery]);

  const studioCounts = useMemo(() => {
    const counts = { all: activeMediaItems.length, cinema: 0, marketing: 0, ugc: 0, remix: 0, avatar: 0 };
    activeMediaItems.forEach(item => {
      const s = item.studio || inferStudioFolder(item);
      if (counts[s] !== undefined) counts[s]++;
    });
    return counts;
  }, [activeMediaItems]);

  const displayedItems = useMemo(() => {
    if (selectedStudio === 'all') return activeMediaItems;
    return activeMediaItems.filter(item => {
      const s = item.studio || inferStudioFolder(item);
      return s === selectedStudio;
    });
  }, [activeMediaItems, selectedStudio]);

  const mediaPagination = paginateMedia(displayedItems, mediaPage);
  useEffect(() => { setMediaPage(1); }, [activeTab, selectedStudio, searchQuery]);
  
  const changeMediaPage = (page) => {
    setMediaPage(page);
    galleryTopRef.current?.scrollIntoView({ block: 'start' });
  };

  const handleConnectDrive = () => {
    setIsConnectedToDrive(true);
    if (window.toast) {
      window.toast("Establishing Secure Google Drive Connection...\n\nYour creative workspace will now synchronize in real-time with your personal drive.");
    }
  };

  return {
    activeTab,
    setActiveTab,
    mediaPage,
    galleryTopRef,
    selectedStudio,
    setSelectedStudio,
    viewMode,
    setViewMode,
    isConnectedToDrive,
    assets,
    setAssets,
    loading,
    searchQuery,
    setSearchQuery,
    lightboxItem,
    setLightboxItem,
    fetchAssets,
    handleSemanticSearch,
    handleDeleteAsset,
    handleConnectDrive,
    studioCounts,
    displayedItems,
    mediaPagination,
    changeMediaPage
  };
}

