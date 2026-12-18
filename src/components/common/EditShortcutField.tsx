import React, { useEffect, useId, useRef, useState } from "react";
import { filterShortcuts } from "../../config/editShortcuts";
import { cn } from "../../lib/utils";

type Shortcut = { id: string; label: string };
type Props = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & {
  value: string;
  commands: Shortcut[];
  onChange: (value: string) => void;
  onPick: (id: string) => void;
  suggested?: boolean;
  inputRef?: React.RefObject<HTMLTextAreaElement>;
};

/** Choosing a shortcut always leaves an editable draft. Only the host can submit it. */
export default function EditShortcutField({
  value, commands, onChange, onPick, onKeyDown, inputRef, className, suggested, ...props
}: Props) {
  const localRef = useRef<HTMLTextAreaElement>(null);
  const field = inputRef || localRef;
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const slash = value.trimStart().startsWith("/");
  const options = filterShortcuts(commands, slash ? value : "/") as Shortcut[];
  const visible = open && commands.length > 0 && !props.disabled;
  const current = options[index] ? index : 0;

  useEffect(() => {
    if (visible) document.getElementById(menuId + current)?.scrollIntoView({ block: "nearest" });
  }, [visible, current, menuId]);

  function pick(id: string) {
    setOpen(false);
    onPick(id);
    field.current?.focus();
  }

  return (
    <div className="relative min-w-0" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      {visible && (
        <div id={menuId} role="listbox" aria-label="Editing shortcuts"
          className="absolute inset-x-0 bottom-full z-40 mb-2 max-h-[min(260px,36dvh)] overflow-y-auto overscroll-contain rounded-xl border border-white/15 bg-[#14161D] p-1 shadow-xl">
          {options.map((item, i) => (
            <button key={item.id} id={menuId + i} type="button" role="option" aria-selected={current === i}
              onMouseDown={e => e.preventDefault()} onClick={() => pick(item.id)} tabIndex={-1}
              className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-1 rounded-lg px-2.5 text-left text-xs font-semibold text-white hover:bg-white/10 aria-selected:bg-[#D5FF40]/10 aria-selected:text-[#D5FF40]">
              {item.label}<span className="font-mono text-[11px] text-[#C0C2B8]">/{item.id}</span>
            </button>
          ))}
          {!options.length && <div className="p-3 text-xs text-[#C0C2B8]">No matching edits. Try /split or /zoom.</div>}
        </div>
      )}
      <div className="flex items-start gap-2">
        {commands.length > 0 && (
          <button type="button" aria-label="Show editing shortcuts" aria-expanded={visible}
            aria-haspopup="listbox" aria-controls={visible ? menuId : undefined} disabled={props.disabled}
            title="Show editing shortcuts (/)" onMouseDown={e => e.preventDefault()}
            onClick={() => {
              setIndex(0);
              setOpen(!visible);
              field.current?.focus();
            }}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-white/15 bg-white/5 font-mono text-sm font-bold text-[#D5FF40] hover:border-[#D5FF40]/60 focus-visible:ring-2 focus-visible:ring-[#D5FF40]">
            /
          </button>
        )}
        <textarea {...props} ref={field} value={value} className={cn("min-w-0 flex-1", className)}
          aria-controls={visible ? menuId : undefined}
          aria-activedescendant={visible && options.length ? menuId + current : undefined}
          aria-autocomplete={commands.length ? "list" : undefined}
          onChange={e => {
            const text = e.target.value;
            setIndex(0);
            setOpen(text.trimStart().startsWith("/"));
            onChange(text);
          }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (visible && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              if (options.length) setIndex((current + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
            } else if (visible && e.key === "Escape") {
              e.preventDefault();
              setOpen(false);
              if (slash) onChange("");
            } else if (visible && e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (options[current]) pick(options[current].id);
            } else if (suggested && e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
              e.preventDefault();
              setIndex(0);
              setOpen(true);
              onChange("/");
            } else {
              onKeyDown?.(e);
            }
          }}
        />
      </div>
    </div>
  );
}
