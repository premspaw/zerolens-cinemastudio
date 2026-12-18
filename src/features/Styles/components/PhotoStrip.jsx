import React, { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Image as ImageIcon, X } from 'lucide-react';

const roles = ['auto', 'storyboard', 'character', 'product', 'location', 'style'];
const label = role => role[0].toUpperCase() + role.slice(1);

export default function PhotoStrip({ photos, editable = false, disabled, onRole, onRemove }) {
  const frame = useRef(null);
  const rail = useRef(null);
  const [overflow, setOverflow] = useState(false);
  const [edges, setEdges] = useState({ first: true, last: false });

  const checkEdges = () => {
    const el = rail.current;
    const first = el.scrollLeft < 1;
    const last = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    setEdges(old => old.first === first && old.last === last ? old : { first, last });
  };

  useLayoutEffect(() => {
    const measure = () => {
      setOverflow(rail.current.firstElementChild.offsetWidth > frame.current.clientWidth);
      checkEdges();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(frame.current);
    observer.observe(rail.current);
    measure();
    return () => observer.disconnect();
  }, [photos.length]);

  const arrow = (forward) => (
    <button
      type="button"
      aria-label={forward ? 'Next photos' : 'Previous photos'}
      disabled={forward ? edges.last : edges.first}
      onClick={() => {
        const el = rail.current;
        el.scrollBy({ left: (forward ? 1 : -1) * Math.max(84, el.clientWidth - 84) });
      }}
      className="grid h-11 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#D5FF40] disabled:cursor-default disabled:opacity-30"
    >
      {forward ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
    </button>
  );

  return (
    <div ref={frame} role="group" aria-label={`${photos.length} attached photos`} className="flex min-w-0 max-w-full items-center">
      {overflow && arrow(false)}
      <div ref={rail} onScroll={checkEdges} className="no-scrollbar min-w-0 flex-1 overflow-x-auto overscroll-x-contain">
        <div className="flex w-max gap-2">
          {photos.map((photo, index) => {
            const title = photo.title || photo.name || `Photo ${index + 1}`;
            const role = photo.referenceType || 'auto';
            return (
              <div key={photo.id || index} title={title}
                className="relative h-16 w-[76px] overflow-hidden rounded-xl border border-[#353C50] bg-[#181C26] focus-within:border-[#D5FF40]">
                {photo.url
                  ? <img src={photo.url} alt={title} className="size-full object-cover" loading="lazy" />
                  : <ImageIcon size={18} className="mx-auto mt-3 text-white/70" />}
                {editable && (
                  <>
                    <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex h-5 items-center justify-center gap-0.5 bg-black/85 text-[11px] font-medium text-white">
                      {label(role)}<ChevronDown size={11} className="text-[#D5FF40]" />
                    </div>
                    <select
                      aria-label={`Role for ${title}`}
                      disabled={disabled}
                      value={role}
                      onChange={event => onRole(photo, event.target.value)}
                      className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
                    >
                      {roles.map(value => <option key={value} value={value}>{label(value)}</option>)}
                    </select>
                    <button type="button" aria-label={`Remove ${title}`} disabled={disabled}
                      onClick={() => onRemove(photo)}
                      className="absolute right-0 top-0 grid size-7 cursor-pointer place-items-center rounded-bl-xl bg-black/75 text-white hover:bg-rose-600 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D5FF40]">
                      <X size={14} />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {overflow && arrow(true)}
    </div>
  );
}
