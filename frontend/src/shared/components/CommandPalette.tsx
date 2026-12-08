import { CornerDownLeft, Search, type LucideIcon } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { cx } from "../utils/cx";
import { normalizeSearch } from "../utils/normalizeSearch";
import { useScrollLock } from "./floatingUtils";

export type PaletteEntry = {
  id: string;
  label: string;
  group: string;
  icon: LucideIcon;
  hint?: string;
};

type CommandPaletteProps = {
  open: boolean;
  entries: PaletteEntry[];
  onSelect: (entry: PaletteEntry) => void;
  onClose: () => void;
};

export function CommandPalette({ open, ...props }: CommandPaletteProps) {
  return open ? <PaletteDialog {...props} /> : null;
}

function PaletteDialog({ entries, onSelect, onClose }: Omit<CommandPaletteProps, "open">) {
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  useScrollLock(true);
  const results = entries.filter((entry) =>
    normalizeSearch(`${entry.label} ${entry.group}`).includes(normalizeSearch(query)),
  );
  const groups = [...new Set(results.map((entry) => entry.group))];
  const choose = (entry?: PaletteEntry) => {
    if (!entry) return;
    onSelect(entry);
    onClose();
  };
  const handleKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlighted((index) => Math.min(index + 1, results.length - 1));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((index) => Math.max(index - 1, 0));
    }
    if (event.key === "Enter") {
      event.preventDefault();
      choose(results[highlighted]);
    }
    if (event.key === "Escape") onClose();
  };
  return createPortal(
    <>
      <div className="fixed inset-0 z-50 bg-gray-900/40 animate-backdrop-in" onClick={onClose} />
      <div
        role="dialog"
        aria-label="Buscar"
        onKeyDown={handleKey}
        className="fixed top-[14vh] left-1/2 z-51 w-[min(600px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-[14px] border border-line bg-surface shadow-overlay animate-dialog-in"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5 text-fg-3">
          <Search size={18} />
          <input
            autoFocus
            aria-label="Buscar"
            placeholder="Busca pantallas, tiendas, colaboradores…"
            className="flex-1 bg-transparent text-[15px] text-fg outline-none"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setHighlighted(0);
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="max-h-85 overflow-y-auto overscroll-contain p-1.5">
          {groups.map((group) => (
            <div key={group}>
              <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-fg-3 uppercase">
                {group}
              </div>
              {results
                .filter((entry) => entry.group === group)
                .map((entry) => {
                  const index = results.indexOf(entry);
                  const active = index === highlighted;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onMouseEnter={() => setHighlighted(index)}
                      onClick={() => choose(entry)}
                      className={cx(
                        "flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left",
                        active
                          ? "bg-brand-50 text-brand-600 [&>svg]:text-brand"
                          : "text-fg [&>svg]:text-fg-3",
                      )}
                    >
                      <entry.icon size={16} />
                      <span>{entry.label}</span>
                      {entry.hint && <span className="text-xs text-fg-3">{entry.hint}</span>}
                      {active && <CornerDownLeft size={14} className="ml-auto" />}
                    </button>
                  );
                })}
            </div>
          ))}
          {!results.length && (
            <div className="p-2.5 text-center text-xs text-fg-3">Sin resultados para «{query}»</div>
          )}
        </div>
        <div className="flex gap-4 border-t border-line bg-surface-2 px-4 py-2 text-xs text-fg-3">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> moverse
          </span>
          <span>
            <kbd>↵</kbd> abrir
          </span>
          <span>
            <kbd>Esc</kbd> cerrar
          </span>
        </div>
      </div>
    </>,
    document.body,
  );
}
