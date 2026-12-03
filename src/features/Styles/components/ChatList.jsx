import React from 'react';
import { Check, Loader2, MessageSquarePlus, PanelLeftClose, RefreshCw, Trash2, X } from 'lucide-react';
import { formatSavedStoryDate } from '../stylesHelpers';

export default function ChatList({
  activeStoryId,
  activeTitle,
  activeStatus,
  hasActiveContent,
  savedStories = [],
  savedStoriesLoading = false,
  savedStoriesError = '',
  openingStoryId = '',
  deletingStoryId = '',
  startingNewStory = false,
  busy = false,
  r2SyncStatus = 'idle',
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onRefreshChats,
  onCloseMobileDrawer,
  onCollapseDesktop,
  isMobileDrawer = false,
}) {
  // Ensure the active story appears at the top even before its first R2 list refresh completes
  const mergedChats = React.useMemo(() => {
    const list = Array.isArray(savedStories) ? [...savedStories] : [];
    if (activeStoryId && hasActiveContent && !list.some((s) => s.storyId === activeStoryId)) {
      list.unshift({
        storyId: activeStoryId,
        topic: activeTitle || 'Current chat',
        status: activeStatus || 'draft',
        updatedAt: new Date().toISOString(),
      });
    }
    return list;
  }, [savedStories, activeStoryId, hasActiveContent, activeTitle, activeStatus]);

  return (
    <div className="flex h-full w-full flex-col bg-[#0D0F14] text-white select-none">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] px-3.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-semibold tracking-tight text-white">Chats</span>
          {r2SyncStatus === 'saving' && (
            <Loader2 size={12} className="animate-spin text-white/45" title="Saving to cloud" />
          )}
          {r2SyncStatus === 'saved' && (
            <Check size={12} className="text-white/40" title="Saved" />
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onRefreshChats?.()}
            disabled={savedStoriesLoading}
            title="Refresh chats"
            aria-label="Refresh chats"
            className="grid h-9 w-9 lg:h-8 lg:w-8 place-items-center rounded-xl text-white/55 transition hover:bg-white/[0.06] hover:text-white cursor-pointer disabled:opacity-40"
          >
            <RefreshCw size={14} className={savedStoriesLoading ? 'animate-spin' : ''} />
          </button>
          {!isMobileDrawer && onCollapseDesktop && (
            <button
              type="button"
              onClick={onCollapseDesktop}
              title="Hide chat history"
              aria-label="Hide chat history"
              className="hidden lg:grid h-8 w-8 place-items-center rounded-xl text-white/55 transition hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              <PanelLeftClose size={15} />
            </button>
          )}
          {isMobileDrawer && onCloseMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobileDrawer}
              aria-label="Close chats drawer"
              className="grid h-10 w-10 place-items-center rounded-xl text-white/65 transition hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* + New Chat button */}
      <div className="shrink-0 p-3 pb-2">
        <button
          type="button"
          disabled={busy || startingNewStory}
          onClick={() => {
            onNewChat?.();
            onCloseMobileDrawer?.();
          }}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#111318] px-3 text-[13px] font-semibold text-white transition hover:border-white/25 hover:bg-white/[0.06] active:scale-[0.99] cursor-pointer disabled:opacity-45"
        >
          {startingNewStory ? <Loader2 size={15} className="animate-spin" /> : <MessageSquarePlus size={15} />}
          <span>New chat</span>
        </button>
      </div>

      {/* Error notice */}
      {savedStoriesError && (
        <div className="mx-3 mb-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-[12px] text-rose-200">
          <p className="leading-snug">Could not load saved chats.</p>
          <button
            type="button"
            onClick={() => onRefreshChats?.()}
            className="mt-1 font-semibold text-white underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Scrollable chats list */}
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-2.5 pb-4 space-y-1">
        {savedStoriesLoading && mergedChats.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-8 text-[12px] text-white/45">
            <Loader2 size={14} className="animate-spin" />
            <span>Loading chats…</span>
          </div>
        ) : mergedChats.length === 0 ? (
          <div className="px-3 py-8 text-center text-[12px] leading-relaxed text-white/45">
            Your video chats appear here automatically once you send a prompt or file.
          </div>
        ) : (
          mergedChats.map((item) => {
            const isSelected = Boolean(activeStoryId && item.storyId === activeStoryId);
            const isOpening = openingStoryId === item.storyId;
            const isDeleting = deletingStoryId === item.storyId;
            const status = String(item.status || '').toLowerCase();
            const dotClass =
              status === 'complete'
                ? 'bg-emerald-400'
                : status === 'error'
                  ? 'bg-rose-400'
                  : ['planning', 'character', 'keyframes', 'motion', 'voice'].includes(status)
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-white/30';

            return (
              <div
                key={item.storyId}
                className={`group relative flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 py-2 transition ${
                  isSelected
                    ? 'border-[#D5FF40]/45 bg-[#D5FF40]/[0.09] text-white'
                    : 'border-transparent bg-transparent text-white/75 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <button
                  type="button"
                  disabled={busy || Boolean(openingStoryId)}
                  onClick={() => {
                    if (!isSelected) onSelectChat?.(item.storyId);
                    onCloseMobileDrawer?.();
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer disabled:opacity-50"
                >
                  {isOpening ? (
                    <Loader2 size={12} className="shrink-0 animate-spin text-[#D5FF40]" />
                  ) : (
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${isSelected ? 'bg-[#D5FF40]' : dotClass}`}
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium leading-snug">
                      {item.topic || 'Untitled chat'}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-white/45">
                      {item.totalDuration ? `${item.totalDuration}s · ` : ''}
                      {formatSavedStoryDate(item.updatedAt)}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(deletingStoryId)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteChat?.(item.storyId);
                  }}
                  title="Delete chat"
                  aria-label={`Delete ${item.topic || 'chat'}`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/35 opacity-100 lg:opacity-0 transition group-hover:opacity-100 hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer disabled:opacity-30"
                >
                  {isDeleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

