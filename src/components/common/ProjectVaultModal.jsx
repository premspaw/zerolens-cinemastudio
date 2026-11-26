import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clapperboard,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Package,
  Pencil,
  Plus,
  Shirt,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  X,
  Check,
  Copy,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store';
import { getApiUrl } from '../../config/apiConfig';

const CATEGORIES = [
  { id: 'all', label: 'All', icon: Layers },
  { id: 'character', label: 'Characters', icon: User },
  { id: 'character_sheet', label: 'Character Sheets', icon: Users },
  { id: 'location', label: 'Locations', icon: MapPin },
  { id: 'prop', label: 'Props', icon: Package },
  { id: 'wardrobe', label: 'Wardrobe', icon: Shirt },
];

const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v|avi|mkv)(\?|$)/i;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ProjectVaultModal() {
  const isOpen = useAppStore((s) => s.isProjectVaultOpen);
  const closeVault = useAppStore((s) => s.closeProjectVault);
  const initialCategory = useAppStore((s) => s.projectVaultInitialCategory);
  const selectCallback = useAppStore((s) => s.projectVaultSelectCallback);
  const userProfile = useAppStore((s) => s.userProfile);
  const unifiedGallery = useAppStore((s) => s.unifiedGallery || []);
  const showToast = useAppStore((s) => s.showToast);

  const userId = userProfile?.id || 'local_creator';

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Create / Rename project inline states
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameText, setRenameText] = useState('');

  // Gallery image picker overlay inside Project Box (images ONLY, zero videos)
  const [showGalleryPicker, setShowGalleryPicker] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const fileInputRef = useRef(null);

  const loadProjects = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await fetch(getApiUrl(`/api/project-box?userId=${encodeURIComponent(userId)}`));
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data.projects) ? data.projects : [];
        setProjects(list);
        setSelectedProjectId((prev) => {
          if (prev && list.some((p) => p.id === prev)) return prev;
          return list[0]?.id || '';
        });
      }
    } catch (err) {
      console.warn('[ProjectBox] Load error:', err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveCategory(initialCategory && CATEGORIES.some((c) => c.id === initialCategory) ? initialCategory : 'all');
    setShowGalleryPicker(false);
    void loadProjects();
  }, [isOpen, initialCategory, loadProjects]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || projects[0] || null,
    [projects, selectedProjectId]
  );

  const filteredItems = useMemo(() => {
    const items = Array.isArray(activeProject?.items) ? activeProject.items : [];
    if (activeCategory === 'all') return items;
    return items.filter((it) => it.category === activeCategory);
  }, [activeProject, activeCategory]);

  // Only generated IMAGES from gallery (strictly excluding videos)
  const galleryImagesOnly = useMemo(() => {
    const seen = new Set();
    return (unifiedGallery || []).filter((item) => {
      if (!item?.url) return false;
      if (item.type === 'video' || VIDEO_EXT_RE.test(item.url)) return false;
      if (item.loading || item.status === 'failed' || item.status === 'error') return false;
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });
  }, [unifiedGallery]);

  const handleCreateProject = async (e) => {
    e?.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    try {
      const res = await fetch(getApiUrl('/api/project-box/projects'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, title, description: newNotes.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create project');
      setProjects(data.projects || []);
      if (data.project?.id) setSelectedProjectId(data.project.id);
      setNewTitle('');
      setNewNotes('');
      setShowCreateForm(false);
      showToast?.(`Created "${title}" project box!`, 'success');
    } catch (err) {
      showToast?.(err.message || 'Failed to create project', 'error');
    }
  };

  const handleRenameProject = async (projectId) => {
    const title = renameText.trim();
    if (!title) {
      setRenamingId(null);
      return;
    }
    try {
      const res = await fetch(getApiUrl(`/api/project-box/projects/${encodeURIComponent(projectId)}`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, title }),
      });
      const data = await res.json();
      if (res.ok) {
        setProjects(data.projects || []);
        showToast?.('Project renamed.', 'success');
      }
    } catch (_) {}
    setRenamingId(null);
  };

  const handleDeleteProject = async (projectId, projectTitle) => {
    try {
      const res = await fetch(
        getApiUrl(`/api/project-box/projects/${encodeURIComponent(projectId)}?userId=${encodeURIComponent(userId)}`),
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (res.ok) {
        const nextList = data.projects || [];
        setProjects(nextList);
        if (selectedProjectId === projectId) {
          setSelectedProjectId(nextList[0]?.id || '');
        }
        showToast?.(`Deleted "${projectTitle}".`, 'success');
      }
    } catch (_) {}
  };

  const targetUploadCategory = activeCategory === 'all' ? 'character' : activeCategory;

  const handleUploadFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length || !activeProject) return;

    setUploading(true);
    let added = 0;
    try {
      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          showToast?.(`Skipped "${file.name}" — reference images only (no videos).`, 'error');
          continue;
        }
        const imageData = await readFileAsDataUrl(file);
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 60);
        const res = await fetch(
          getApiUrl(`/api/project-box/projects/${encodeURIComponent(activeProject.id)}/items`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId,
              imageData,
              name: cleanName,
              category: targetUploadCategory,
            }),
          }
        );
        const data = await res.json();
        if (res.ok && data.projects) {
          setProjects(data.projects);
          added += 1;
        } else if (data.error) {
          showToast?.(data.error, 'error');
        }
      }
      if (added > 0) {
        showToast?.(`Saved ${added} reference image${added > 1 ? 's' : ''} to "${activeProject.title}".`, 'success');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAddFromGallery = async (galleryItem) => {
    if (!activeProject || !galleryItem?.url) return;
    setUploading(true);
    try {
      const res = await fetch(
        getApiUrl(`/api/project-box/projects/${encodeURIComponent(activeProject.id)}/items`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            url: galleryItem.url,
            name: (galleryItem.name || galleryItem.prompt || 'Reference Image').slice(0, 60),
            category: targetUploadCategory,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not add image');
      setProjects(data.projects || []);
      showToast?.(`Saved to "${activeProject.title}" (${targetUploadCategory.replace('_', ' ')}).`, 'success');
    } catch (err) {
      showToast?.(err.message || 'Failed to add image', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!activeProject) return;
    try {
      const res = await fetch(
        getApiUrl(
          `/api/project-box/projects/${encodeURIComponent(activeProject.id)}/items/${encodeURIComponent(itemId)}?userId=${encodeURIComponent(userId)}`
        ),
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (res.ok) {
        setProjects(data.projects || []);
      }
    } catch (_) {}
  };

  const handleUseReference = (item) => {
    if (!item?.url) return;
    if (typeof selectCallback === 'function') {
      selectCallback(item);
      closeVault();
      return;
    }
    window.dispatchEvent(
      new CustomEvent('zerolens:project-box-use-ref', {
        detail: {
          url: item.url,
          name: item.name,
          category: item.category,
          projectTitle: activeProject?.title || '',
        },
      })
    );
    showToast?.(`Attached "${item.name}" to Studio references!`, 'success');
    closeVault();
  };

  const handleCopyUrl = (item) => {
    navigator.clipboard?.writeText(item.url).catch(() => {});
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-5">
        <div className="fixed inset-0" onClick={closeVault} />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-5xl h-[88dvh] max-h-[760px] rounded-3xl border border-white/[0.1] bg-[#0B0D13] shadow-[0_30px_90px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-white"
        >
          {/* Hidden image-only file uploader */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={handleUploadFiles}
          />

          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/[0.08] bg-[#0E111A] shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-9 rounded-xl bg-[#D5FF40]/15 border border-[#D5FF40]/35 flex items-center justify-center shrink-0">
                <Clapperboard className="size-4 text-[#D5FF40]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
                    Project Box
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-[#D5FF40]/12 border border-[#D5FF40]/30 font-mono text-[9.5px] font-bold uppercase text-[#D5FF40]">
                    Reference Images Only
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400 truncate hidden sm:block">
                  Organize movie characters, character sheets, locations & props in cloud storage for instant Studio use.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={closeVault}
              aria-label="Close Project Box"
              className="size-8 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-neutral-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Body: Sidebar (Projects) + Main Canvas (Categories & Reference Grid) */}
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            {/* Projects Column */}
            <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-white/[0.08] bg-[#0D1018] p-3 flex flex-col gap-2.5 shrink-0 max-h-[200px] md:max-h-none overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  Movie Projects ({projects.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D5FF40] hover:bg-[#E2FF6A] text-[#08090C] text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <Plus className="size-3 stroke-[2.5]" />
                  <span>New</span>
                </button>
              </div>

              {showCreateForm && (
                <form
                  onSubmit={handleCreateProject}
                  className="p-2.5 rounded-xl bg-[#141926] border border-[#D5FF40]/35 space-y-2"
                >
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Movie / Short Film Title"
                    autoFocus
                    className="w-full rounded-lg bg-[#0A0D14] border border-white/10 focus:border-[#D5FF40]/60 px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 outline-none"
                  />
                  <input
                    type="text"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Optional notes (genre, style)"
                    className="w-full rounded-lg bg-[#0A0D14] border border-white/10 focus:border-[#D5FF40]/60 px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 outline-none"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      disabled={!newTitle.trim()}
                      className="flex-1 py-1.5 rounded-lg bg-[#D5FF40] text-[#08090C] text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Create
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] text-neutral-300 text-[11px] font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {loading && projects.length === 0 ? (
                <div className="py-6 flex items-center justify-center text-neutral-500">
                  <Loader2 className="size-4 animate-spin text-[#D5FF40]" />
                </div>
              ) : projects.length === 0 ? (
                <div className="p-3 rounded-xl border border-dashed border-white/10 bg-white/[0.02] text-center space-y-1.5">
                  <p className="text-xs font-semibold text-neutral-300">No projects yet</p>
                  <p className="text-[10.5px] text-neutral-500">
                    Click <strong>New</strong> to create a short-film project box.
                  </p>
                </div>
              ) : (
                <div className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-x-visible no-scrollbar">
                  {projects.map((proj) => {
                    const active = proj.id === activeProject?.id;
                    const isRenaming = renamingId === proj.id;
                    return (
                      <div
                        key={proj.id}
                        onClick={() => {
                          if (!isRenaming) {
                            setSelectedProjectId(proj.id);
                            setShowGalleryPicker(false);
                          }
                        }}
                        className={cn(
                          'group flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors cursor-pointer shrink-0 md:shrink',
                          active
                            ? 'bg-[#D5FF40]/12 border-[#D5FF40]/45 text-white'
                            : 'bg-white/[0.02] border-white/[0.06] text-neutral-300 hover:bg-white/[0.05] hover:text-white'
                        )}
                      >
                        {isRenaming ? (
                          <input
                            type="text"
                            value={renameText}
                            autoFocus
                            onChange={(e) => setRenameText(e.target.value)}
                            onBlur={() => handleRenameProject(proj.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleRenameProject(proj.id);
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full bg-[#090B10] border border-[#D5FF40]/50 rounded px-1.5 py-0.5 text-xs text-white outline-none"
                          />
                        ) : (
                          <>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold truncate">{proj.title}</p>
                              <p className="text-[10px] font-mono text-neutral-500 tabular-nums">
                                {(proj.items || []).length} ref{(proj.items || []).length === 1 ? '' : 's'}
                              </p>
                            </div>
                            <div className="flex items-center gap-0.5 opacity-80 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRenamingId(proj.id);
                                  setRenameText(proj.title);
                                }}
                                aria-label="Rename project"
                                className="p-1 rounded-md hover:bg-white/10 text-neutral-400 hover:text-white cursor-pointer"
                              >
                                <Pencil className="size-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteProject(proj.id, proj.title);
                                }}
                                aria-label="Delete project"
                                className="p-1 rounded-md hover:bg-rose-500/20 text-neutral-400 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>

            {/* Main Reference Image Workspace */}
            <div className="flex-1 min-w-0 flex flex-col overflow-hidden bg-[#090B10]">
              {!activeProject ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                  <div className="size-14 rounded-2xl bg-[#D5FF40]/12 border border-[#D5FF40]/30 flex items-center justify-center">
                    <FolderPlus className="size-6 text-[#D5FF40]" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <h3 className="text-base font-extrabold text-white">Create Your First Movie Project Box</h3>
                    <p className="text-xs text-neutral-400 leading-relaxed">
                      Keep all character sheets, heroes, locations, and props for your short film saved in one cloud box — ready to click and use in Studio Generator or Cinema Studio anytime.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D5FF40] hover:bg-[#E2FF6A] text-[#08090C] text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="size-4 stroke-[2.5]" />
                    <span>New Movie Project</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Category Tabs + Add Actions */}
                  <div className="px-4 py-3 border-b border-white/[0.07] bg-[#0D1018]/80 flex flex-col gap-2.5 shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-white truncate">{activeProject.title}</h3>
                        {activeProject.description && (
                          <p className="text-[11px] text-neutral-400 truncate">{activeProject.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D5FF40] hover:bg-[#E2FF6A] text-[#08090C] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                          <span>Upload Image</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowGalleryPicker((v) => !v)}
                          className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer',
                            showGalleryPicker
                              ? 'bg-white/15 border-[#D5FF40]/50 text-[#D5FF40]'
                              : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-neutral-200'
                          )}
                        >
                          <ImageIcon className="size-3.5" />
                          <span>{showGalleryPicker ? 'Back to Box' : 'Add from Gallery'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Category Filter Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {CATEGORIES.map((cat) => {
                        const CatIcon = cat.icon;
                        const isSelected = activeCategory === cat.id;
                        const count =
                          cat.id === 'all'
                            ? (activeProject.items || []).length
                            : (activeProject.items || []).filter((i) => i.category === cat.id).length;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setActiveCategory(cat.id)}
                            className={cn(
                              'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors shrink-0 cursor-pointer border',
                              isSelected
                                ? 'bg-[#D5FF40]/15 text-[#D5FF40] border-[#D5FF40]/45'
                                : 'bg-white/[0.03] text-neutral-400 hover:text-white border-white/[0.07]'
                            )}
                          >
                            <CatIcon className="size-3" />
                            <span>{cat.label}</span>
                            <span className="font-mono text-[10px] opacity-75 tabular-nums">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Grid Area: Either Gallery Image Picker OR Project Reference Grid */}
                  <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4">
                    {showGalleryPicker ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-neutral-200">
                            Pick Generated Images to save into{' '}
                            <span className="text-[#D5FF40]">{targetUploadCategory.replace('_', ' ')}</span>
                          </p>
                          <span className="text-[11px] text-neutral-500 font-mono">
                            {galleryImagesOnly.length} images
                          </span>
                        </div>

                        {galleryImagesOnly.length === 0 ? (
                          <div className="py-16 text-center text-xs text-neutral-500">
                            No generated images found in your gallery yet. Use Upload Image above instead.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                            {galleryImagesOnly.map((img) => {
                              const alreadyIn = (activeProject.items || []).some((it) => it.url === img.url);
                              return (
                                <button
                                  key={img.id || img.url}
                                  type="button"
                                  disabled={alreadyIn || uploading}
                                  onClick={() => handleAddFromGallery(img)}
                                  className={cn(
                                    'group relative aspect-square rounded-2xl overflow-hidden border text-left transition-all cursor-pointer',
                                    alreadyIn
                                      ? 'border-[#00FF87]/50 opacity-60 cursor-default'
                                      : 'border-white/10 hover:border-[#D5FF40]/70 hover:-translate-y-0.5'
                                  )}
                                >
                                  <img src={img.url} alt={img.name || 'Gallery'} className="w-full h-full object-cover" />
                                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-2">
                                    <span className="text-[10.5px] font-bold text-white line-clamp-1">
                                      {alreadyIn ? 'Saved in Project ✓' : '+ Save to Project'}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : filteredItems.length === 0 ? (
                      <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3 p-6 border border-dashed border-white/[0.08] rounded-2xl bg-white/[0.015]">
                        <ImageIcon className="size-8 text-neutral-600" />
                        <div className="space-y-1 max-w-xs">
                          <p className="text-sm font-bold text-neutral-200">
                            No {activeCategory === 'all' ? 'reference images' : activeCategory.replace('_', ' ') + 's'} yet
                          </p>
                          <p className="text-xs text-neutral-500">
                            Upload JPG/PNG/WebP reference images or pull generated images from your gallery.
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D5FF40] text-[#08090C] text-xs font-bold cursor-pointer"
                          >
                            <Upload className="size-3.5" />
                            <span>Upload Image</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowGalleryPicker(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-neutral-200 cursor-pointer"
                          >
                            <ImageIcon className="size-3.5" />
                            <span>From Gallery</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        {filteredItems.map((item) => (
                          <div
                            key={item.id}
                            className="group relative rounded-2xl overflow-hidden border border-white/[0.09] hover:border-[#D5FF40]/60 bg-[#121520] flex flex-col transition-all"
                          >
                            <div
                              onClick={() => handleUseReference(item)}
                              className="relative aspect-square w-full overflow-hidden cursor-pointer bg-black"
                            >
                              <img
                                src={item.url}
                                alt={item.name}
                                loading="lazy"
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[9.5px] font-mono font-bold uppercase text-[#D5FF40]">
                                {item.category.replace('_', ' ')}
                              </span>
                              <div className="absolute top-2 right-2 flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCopyUrl(item);
                                  }}
                                  aria-label="Copy reference URL"
                                  className="size-6 rounded-lg bg-black/75 hover:bg-black text-neutral-200 flex items-center justify-center border border-white/15 cursor-pointer"
                                  title="Copy image URL"
                                >
                                  {copiedId === item.id ? (
                                    <Check className="size-3 text-[#00FF87]" />
                                  ) : (
                                    <Copy className="size-3" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteItem(item.id);
                                  }}
                                  aria-label="Remove reference"
                                  className="size-6 rounded-lg bg-black/75 hover:bg-rose-600 text-neutral-200 hover:text-white flex items-center justify-center border border-white/15 cursor-pointer"
                                  title="Remove from project"
                                >
                                  <Trash2 className="size-3" />
                                </button>
                              </div>
                            </div>

                            <div className="p-2.5 flex items-center justify-between gap-2 bg-[#10131C]">
                              <p className="text-xs font-bold text-neutral-100 truncate">{item.name}</p>
                              <button
                                type="button"
                                onClick={() => handleUseReference(item)}
                                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D5FF40] hover:bg-[#E2FF6A] text-[#08090C] text-[10.5px] font-extrabold cursor-pointer"
                              >
                                <Sparkles className="size-3" />
                                <span>Use</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

export default ProjectVaultModal;
