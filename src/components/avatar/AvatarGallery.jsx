import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  FilmSlate,
  Sparkle,
  DownloadSimple,
  ArrowUpRight,
  ClockCounterClockwise,
  UserCircle,
  Images,
  FolderPlus,
  Check,
} from '@phosphor-icons/react';
import { resolveUrl, getApiUrl } from '../../config/apiConfig';

export default function AvatarGallery({
  isOpen,
  onClose,
  gallery = [],
  onLoadGeneration,
  onSelect,
  onSaveToProjectBox,
  getNextDefaultSaveName,
}) {
  const [filterType, setFilterType] = useState('all'); // 'all' | 'sheet' | 'scene'
  const [brokenIds, setBrokenIds] = useState(new Set());
  const [namingItemId, setNamingItemId] = useState(null);
  const [namingText, setNamingText] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setNamingItemId(null);
      setNamingText('');
      return;
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleSelect = (item) => {
    if (onLoadGeneration) onLoadGeneration(item);
    else if (onSelect) onSelect(item);
    onClose();
  };

  const filteredGallery = gallery.filter((item) => {
    if (brokenIds.has(item.id)) return false;
    if (filterType === 'all') return true;
    if (filterType === 'sheet') return item.type !== 'LOCATION';
    if (filterType === 'scene') return item.type === 'LOCATION';
    return item.type === filterType;
  });

  const formatDate = (dateStr) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const handleDownloadDirect = (e, url, name) => {
    e.stopPropagation();
    const filename = `zerolens-${name || 'avatar'}.png`;

    if (url.startsWith('data:') || url.startsWith('blob:')) {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    const downloadUrl = getApiUrl(
      `/api/proxy-image?url=${encodeURIComponent(url)}&download=${encodeURIComponent(filename)}`
    );
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const getCategoryForItem = (item) =>
    item?.type === 'LOCATION'
      ? 'location'
      : item?.type === 'OBJECT'
      ? 'prop'
      : 'character_sheet';

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'sheet', label: 'Sheets' },
    { id: 'scene', label: 'Locations' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end overflow-hidden font-sans">
          {/* Animated Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          {/* Animated Slide-over Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            className="relative w-full max-w-md bg-[#0A0B0E] border-l border-[#242836] h-full flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#242836] flex items-center justify-between bg-[#12141C]/90">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-xl bg-[#D5FF40]/10 border border-[#D5FF40]/25 flex items-center justify-center shrink-0">
                  <Images weight="duotone" className="size-5 text-[#D5FF40]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate">Character History</h3>
                  <p className="text-xs text-[#9CA3AF] tabular-nums">
                    {gallery.length} saved generations
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close gallery"
                className="size-9 rounded-xl bg-[#181C26] border border-[#242836] text-[#9CA3AF] hover:text-white hover:border-[#3A4056] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X weight="bold" className="size-4" />
              </button>
            </div>

            {/* Animated Filter Tabs */}
            <div className="px-5 py-3 border-b border-[#242836] flex gap-1.5 bg-[#0A0B0E]">
              {tabs.map((tab) => {
                const isActive = filterType === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterType(tab.id)}
                    className={`relative px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      isActive ? 'text-[#0A0B0E]' : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="avatar-gallery-filter-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-[#D5FF40]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Gallery Grid */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 custom-scrollbar">
              {filteredGallery.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="h-full flex flex-col items-center justify-center text-center space-y-3 py-16"
                >
                  <div className="size-12 rounded-2xl bg-[#12141C] border border-[#242836] flex items-center justify-center text-[#6B7280]">
                    <ClockCounterClockwise weight="duotone" className="size-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-white">No saved items</p>
                    <p className="text-xs text-[#9CA3AF] max-w-[220px]">
                      {filterType === 'all'
                        ? 'Generate a character, location, or prop to see it here.'
                        : `No generations found in ${filterType} view.`}
                    </p>
                  </div>
                </motion.div>
              ) : (
                <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <AnimatePresence mode="popLayout">
                    {filteredGallery.map((item, idx) => {
                      const cat = getCategoryForItem(item);
                      const defaultName =
                        getNextDefaultSaveName?.(cat) ||
                        (cat === 'location'
                          ? 'Location 1'
                          : cat === 'prop'
                          ? 'Prop 1'
                          : 'Character 1');
                      const isNamingThis = namingItemId === item.id;

                      return (
                        <motion.div
                          key={item.id}
                          layout
                          initial={{ opacity: 0, y: 14, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.94 }}
                          transition={{
                            duration: 0.22,
                            delay: Math.min(idx * 0.035, 0.24),
                            ease: 'easeOut',
                          }}
                          whileHover={{ y: -2 }}
                          onClick={() => !isNamingThis && handleSelect(item)}
                          className="group bg-[#12141C] border border-[#242836] hover:border-[#D5FF40]/50 rounded-2xl overflow-hidden cursor-pointer transition-colors shadow-lg flex flex-col"
                        >
                          {/* Thumbnail */}
                          <div className="aspect-square bg-[#0A0B0E] overflow-hidden relative border-b border-[#242836]">
                            <img
                              src={resolveUrl(item.output_url)}
                              alt={item.character_name || 'Generated Asset'}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              loading="lazy"
                              onError={() =>
                                setBrokenIds((prev) => {
                                  const next = new Set(prev);
                                  next.add(item.id);
                                  return next;
                                })
                              }
                            />

                            {/* Type Badge */}
                            <div className="absolute top-2.5 left-2.5">
                              <span className="bg-black/80 backdrop-blur-md border border-white/10 text-white px-2 py-0.5 rounded-lg text-[11px] font-medium flex items-center gap-1 capitalize">
                                {item.type === 'LOCATION' ? (
                                  <FilmSlate weight="fill" className="size-3 text-[#D5FF40]" />
                                ) : (
                                  <Sparkle weight="fill" className="size-3 text-[#D5FF40]" />
                                )}
                                {item.type || 'sheet'}
                              </span>
                            </div>

                            {/* Always-accessible Quick Actions */}
                            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                              {onSaveToProjectBox && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setNamingItemId((prev) => (prev === item.id ? null : item.id));
                                    setNamingText('');
                                  }}
                                  aria-label="Save to Project"
                                  title="Save to Project"
                                  className="size-8 rounded-lg bg-black/80 hover:bg-[#D5FF40] border border-white/15 text-white hover:text-[#0A0B0E] flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <FolderPlus weight="bold" className="size-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleDownloadDirect(e, item.output_url, item.character_name)
                                }
                                aria-label="Download image"
                                title="Download"
                                className="size-8 rounded-lg bg-black/80 hover:bg-[#D5FF40] border border-white/15 text-white hover:text-[#0A0B0E] flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <DownloadSimple weight="bold" className="size-4" />
                              </button>
                            </div>

                            {/* Subtle Load Indicator on Hover */}
                            <div className="hidden sm:flex absolute bottom-2.5 right-2.5 items-center gap-1 px-2 py-1 rounded-lg bg-black/80 border border-white/10 text-[11px] font-medium text-[#D5FF40] opacity-0 group-hover:opacity-100 transition-opacity">
                              <span>Inspect</span>
                              <ArrowUpRight weight="bold" className="size-3" />
                            </div>
                          </div>

                          {/* Optional Name Save Row OR Details */}
                          {isNamingThis ? (
                            <form
                              onClick={(e) => e.stopPropagation()}
                              onSubmit={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onSaveToProjectBox?.(item, namingText.trim() || defaultName, cat);
                                setNamingItemId(null);
                                setNamingText('');
                              }}
                              className="p-2.5 space-y-1.5 bg-[#0E121B]"
                            >
                              <span className="block text-[10px] font-bold text-[#D5FF40]">
                                {cat === 'location'
                                  ? 'Location Name (Optional)'
                                  : cat === 'prop'
                                  ? 'Prop Name (Optional)'
                                  : 'Character Name (Optional)'}
                              </span>
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  autoFocus
                                  value={namingText}
                                  onChange={(e) => setNamingText(e.target.value)}
                                  placeholder={defaultName}
                                  className="flex-1 min-w-0 bg-[#07090D] border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white placeholder:text-[#7E8596] focus:outline-none focus:border-[#D5FF40]"
                                />
                                <button
                                  type="submit"
                                  className="px-2 py-1 rounded-lg bg-[#D5FF40] text-[#090B0F] text-[11px] font-extrabold flex items-center gap-0.5 cursor-pointer shrink-0"
                                >
                                  <Check weight="bold" className="size-3" />
                                  <span>Save</span>
                                </button>
                              </div>
                            </form>
                          ) : (
                            <div className="p-3 space-y-1">
                              <h4 className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                                <UserCircle weight="duotone" className="size-4 text-[#D5FF40] shrink-0" />
                                <span className="truncate">
                                  {item.character_name || 'Character Sheet'}
                                </span>
                              </h4>
                              <div className="flex justify-between items-center gap-2 text-[11px] text-[#9CA3AF]">
                                <span className="truncate">{item.style || 'Ultra Realistic'}</span>
                                <span className="shrink-0 tabular-nums">{formatDate(item.created_at)}</span>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
