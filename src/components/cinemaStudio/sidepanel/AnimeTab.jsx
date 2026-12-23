import React, { useState } from 'react';
import { Image as ImageIcon, Film } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store';
import { ReferenceBundleDeck } from './ReferenceBundleDeck';
import { buildNamedRefEntries } from '../utils/projectRefTags';

const ANIME_MAX_IMAGES = 10;

export function AnimeTab({
  magi2Images = [],
  magi2ImageInputRef,
  handleRemoveMagi2Image,
  insertTagAtCursor,
  refMetaByUrl = {},
  renderPromptStudio,
}) {
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [bundleOpen, setBundleOpen] = useState(false);

  const imageEntries = buildNamedRefEntries(magi2Images.slice(0, ANIME_MAX_IMAGES), refMetaByUrl);
  const items = imageEntries.map((entry, idx) => ({
    id: `anime_img_${idx}`,
    type: 'image',
    url: entry.url,
    tag: entry.tag,
    label: entry.isNamed ? `${entry.name} (${entry.roleLabel})` : `Image ${idx + 1}`,
    onRemove: () => handleRemoveMagi2Image(idx),
  }));

  return (
    <div className="flex-1 flex flex-col gap-2.5 min-h-0">
      {/* Reference Images Deck (0 images = Text-to-Video; 1–10 images = Image-to-Video with @image tags) */}
      <div
        className={cn(
          'p-2 pt-1.5 rounded-b-2xl rounded-t-none bg-neutral-900/75 relative transition-all shrink-0',
          addMenuOpen || bundleOpen ? 'z-30' : 'z-10'
        )}
      >
        <ReferenceBundleDeck
          items={items}
          maxTotal={ANIME_MAX_IMAGES}
          emptyLabel="Add Reference Images (Optional)"
          emptySubtitle={`Text-to-video when empty · up to ${ANIME_MAX_IMAGES} images with @tags`}
          countsSummary={`Img ${items.length}/${ANIME_MAX_IMAGES}`}
          bundleOpen={bundleOpen}
          setBundleOpen={setBundleOpen}
          onInsertTag={(tag) => insertTagAtCursor?.(tag)}
          onAddClick={() => {
            setBundleOpen(false);
            setAddMenuOpen((prev) => !prev);
          }}
        />

        {/* Add Image Menu — Device Upload + Project Box ONLY (no Gallery) */}
        {addMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-[240] bg-black/40"
              onClick={() => setAddMenuOpen(false)}
            />
            <div className="absolute left-0 right-0 top-full mt-2 z-[250] bg-neutral-900 border border-white/[0.12] rounded-2xl p-1.5 shadow-2xl space-y-1">
              <button
                type="button"
                disabled={items.length >= ANIME_MAX_IMAGES}
                onClick={() => {
                  setAddMenuOpen(false);
                  magi2ImageInputRef?.current?.click();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-neutral-200 hover:text-white hover:bg-white/[0.07] disabled:opacity-40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <ImageIcon size={13} className="text-rose-400" />
                <span className="tabular-nums">Upload from Device ({items.length}/{ANIME_MAX_IMAGES})</span>
              </button>
              <button
                type="button"
                disabled={items.length >= ANIME_MAX_IMAGES}
                onClick={() => {
                  setAddMenuOpen(false);
                  useAppStore.getState().openProjectVault('character');
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left text-xs font-semibold text-[#d9ff52] hover:text-white hover:bg-[#c8f135]/15 disabled:opacity-40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Film size={13} className="text-[#c8f135]" />
                <span>Pick from Project Box</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Anime Prompt Studio */}
      <div className="flex-1 flex flex-col min-h-0">
        {renderPromptStudio?.(
          'Describe your anime movie scene, characters (@image1), sakuga action, camera motion & dialogue (SFX is always included automatically)...'
        )}
      </div>
    </div>
  );
}
