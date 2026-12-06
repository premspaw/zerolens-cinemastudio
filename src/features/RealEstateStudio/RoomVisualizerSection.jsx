import React, { useMemo, useState } from 'react';
import { Check, Image as ImageIcon, Loader2, Plus, ScanLine, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const STARTER_ROOMS = [
  'Living Room',
  'Kitchen',
  'Master Bedroom',
  'Veranda / Balcony',
];

export default function RoomVisualizerSection({
  references = [],
  detectedRooms = [],
  selectedRooms = [],
  onSelectedRoomsChange,
  generatedRooms = [],
  isGenerating = false,
  isDetecting = false,
  style = 'Minimalist Indian',
  disabled = false,
  onDetectRooms,
  onAddToReferences,
  onRemoveGenerated,
}) {
  const [customRoom, setCustomRoom] = useState('');
  const setSelectedRooms = (updater) => {
    const next = typeof updater === 'function' ? updater(selectedRooms) : updater;
    onSelectedRoomsChange?.(next);
  };

  const hasScannedRooms = detectedRooms.length > 0;

  const availableRooms = useMemo(() => {
    const source = hasScannedRooms ? detectedRooms : STARTER_ROOMS;
    const merged = [];
    const seen = new Set();
    for (const raw of source) {
      const name = String(raw || '').trim();
      const key = name.toLowerCase();
      if (name && !seen.has(key)) {
        seen.add(key);
        merged.push(name);
      }
    }
    return merged;
  }, [detectedRooms, hasScannedRooms]);

  const toggleRoom = (room) => {
    setSelectedRooms((prev) => (
      prev.includes(room) ? prev.filter((item) => item !== room) : [...prev, room]
    ));
  };

  const addCustomRoom = () => {
    const clean = customRoom.trim();
    if (!clean) return;
    if (!selectedRooms.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      setSelectedRooms((prev) => [...prev, clean]);
    }
    setCustomRoom('');
  };

  const hasRefs = references.length > 0;

  return (
    <section aria-label="Room Photo Visualizer" className="space-y-2.5">
      <div className="rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171a24]/95 via-[#11131b]/95 to-[#0b0d13]/95 p-2.5 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_28px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <ImageIcon className="size-3.5 text-[#D5FF40]" aria-hidden="true" />
            <span>Rooms from 2D Plan</span>
          </h2>
          <button
            type="button"
            disabled={!hasRefs || isDetecting || isGenerating || disabled}
            onClick={async () => {
              const found = await onDetectRooms?.();
              if (Array.isArray(found) && found.length) {
                setSelectedRooms(found);
              }
            }}
            className="inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full border border-[#D5FF40]/40 bg-[#D5FF40]/12 px-2.5 text-[11px] font-semibold text-[#e6ff70] hover:bg-[#D5FF40] hover:text-black transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isDetecting ? (
              <>
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                <span>Analyzing…</span>
              </>
            ) : (
              <>
                <ScanLine className="size-3" aria-hidden="true" />
                <span>Analyze Plan</span>
              </>
            )}
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-white/60">
          Analyze your 2D floor plan to detect exact rooms, walls, doors &amp; windows, then generate consistent interior photos in <strong className="text-white/85">{style}</strong> style.
        </p>

        {!hasRefs && (
          <div className="rounded-xl border border-dashed border-amber-400/35 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200">
            Upload a 2D floor plan or property photo in the <strong>Property</strong> tab first.
          </div>
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-white/75">
              {hasScannedRooms ? `Scanned Rooms (${selectedRooms.length}/${availableRooms.length})` : `Select Rooms (${selectedRooms.length})`}
            </span>
            {!hasScannedRooms && (
              <span className="text-[10px] text-white/45">Scan plan for exact rooms</span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {availableRooms.map((room) => {
              const active = selectedRooms.includes(room);
              return (
                <button
                  key={room}
                  type="button"
                  disabled={isGenerating || disabled}
                  aria-pressed={active}
                  onClick={() => toggleRoom(room)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50',
                    active
                      ? 'border-[#D5FF40]/60 bg-[#D5FF40]/15 text-[#e6ff70]'
                      : 'border-white/10 bg-neutral-950/80 text-white/70 hover:border-white/25 hover:text-white',
                  )}
                >
                  {active && <Check className="size-3 shrink-0" aria-hidden="true" />}
                  <span>{room}</span>
                </button>
              );
            })}
            {selectedRooms
              .filter((room) => !availableRooms.includes(room))
              .map((room) => (
                <button
                  key={room}
                  type="button"
                  disabled={isGenerating || disabled}
                  aria-pressed="true"
                  onClick={() => toggleRoom(room)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D5FF40]/60 bg-[#D5FF40]/15 px-2.5 py-1 text-[11px] font-medium text-[#e6ff70] cursor-pointer disabled:opacity-50"
                >
                  <Check className="size-3 shrink-0" aria-hidden="true" />
                  <span>{room}</span>
                </button>
              ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={customRoom}
            disabled={isGenerating || disabled}
            onChange={(e) => setCustomRoom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomRoom();
              }
            }}
            placeholder="Add custom space (e.g. Pooja Room, Terrace)"
            className="min-w-0 flex-1 rounded-xl border border-white/12 bg-neutral-950/90 px-2.5 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#D5FF40]/60 focus:outline-none"
          />
          <button
            type="button"
            disabled={!customRoom.trim() || isGenerating || disabled}
            onClick={addCustomRoom}
            aria-label="Add custom room"
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/15 bg-neutral-950 text-white/85 hover:border-[#D5FF40]/60 hover:text-[#D5FF40] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {generatedRooms.length > 0 && (
        <div className="rounded-2xl border border-white/[0.1] bg-gradient-to-b from-[#171a24]/95 via-[#11131b]/95 to-[#0b0d13]/95 p-2.5 space-y-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_28px_rgba(0,0,0,0.45)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Generated Room Views ({generatedRooms.length})</span>
            <span className="text-[10.5px] text-white/50">Tap + to use in film</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {generatedRooms.map((item) => {
              const alreadyAdded = references.some((ref) => ref.url === item.url);
              return (
                <div key={item.id} className="overflow-hidden rounded-xl border border-white/10 bg-neutral-950">
                  <div className="relative aspect-[4/3] bg-black">
                    <img src={item.url} alt={item.name} className="size-full object-cover" />
                    <button
                      type="button"
                      onClick={() => onRemoveGenerated?.(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/75 text-white/75 hover:text-white cursor-pointer"
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                    <span className="truncate text-[11px] font-medium text-white/90" title={item.name}>{item.name}</span>
                    <button
                      type="button"
                      disabled={alreadyAdded || references.length >= 9}
                      onClick={() => onAddToReferences?.(item)}
                      className={cn(
                        'shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer disabled:cursor-default',
                        alreadyAdded
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-[#D5FF40]/15 text-[#D5FF40] hover:bg-[#D5FF40] hover:text-black',
                      )}
                    >
                      {alreadyAdded ? 'Added' : '+ Film'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
