import { Check, ChevronDown, Filter, Search, X, type LucideIcon } from "lucide-react";
import { useCallback, useState, type KeyboardEvent } from "react";
import { cx } from "../utils/cx";
import { normalizeSearch } from "../utils/normalizeSearch";
import { FloatingPanel } from "./floating";
import { FLOATING_PANEL_CLASSES, useDismiss } from "./floatingUtils";
import { INPUT_CLASSES } from "./Form";
import type { Option } from "./option";

const ALL_PREFIX_PATTERN = /^Todas? (las |los )?/i;

type OptionListProps = {
  options: Option[];
  value: string;
  onSelect: (value: string) => void;
  emptyOption?: string;
  initialQuery?: string;
};

function OptionList({ options, value, onSelect, emptyOption, initialQuery = "" }: OptionListProps) {
  const [query, setQuery] = useState(initialQuery);
  const [highlighted, setHighlighted] = useState(0);
  const allOptions = emptyOption ? [{ value: "", label: emptyOption }, ...options] : options;
  const visibleOptions = allOptions.filter((option) =>
    normalizeSearch(option.label).includes(normalizeSearch(query)),
  );
  const handleKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlighted((index) => Math.min(index + 1, visibleOptions.length - 1));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((index) => Math.max(index - 1, 0));
    }
    if (event.key === "Enter" && visibleOptions[highlighted]) {
      event.preventDefault();
      onSelect(visibleOptions[highlighted].value);
    }
  };
  return (
    <FloatingPanel
      matchAnchorWidth
      role="listbox"
      tabIndex={-1}
      onKeyDown={handleKey}
      onAttach={(element) => element.querySelector("input")?.focus()}
      className={cx(FLOATING_PANEL_CLASSES, "max-w-80")}
    >
      <div className="mb-1 flex items-center gap-1.5 border-b border-line px-2 py-1.5 text-fg-3">
        <Search size={14} />
        <input
          aria-label="Buscar opción"
          placeholder="Buscar…"
          className="w-full bg-transparent text-fg outline-none"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlighted(0);
          }}
        />
      </div>
      <div className="flex max-h-60 flex-col gap-px overflow-y-auto overscroll-contain">
        {visibleOptions.map((option, index) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value || "empty"}
              type="button"
              role="option"
              aria-selected={selected}
              onMouseEnter={() => setHighlighted(index)}
              onClick={() => onSelect(option.value)}
              className={cx(
                "flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left",
                index === highlighted && "bg-muted",
                selected
                  ? "font-semibold text-brand-600 [&>svg]:text-brand"
                  : option.value
                    ? "text-fg"
                    : "text-fg-2",
              )}
            >
              <span>{option.label}</span>
              {selected && <Check size={15} />}
            </button>
          );
        })}
        {!visibleOptions.length && (
          <div className="p-2.5 text-center text-xs text-fg-3">Sin coincidencias</div>
        )}
      </div>
    </FloatingPanel>
  );
}

function useOptionMenu() {
  const [open, setOpen] = useState(false);
  const [initialQuery, setInitialQuery] = useState("");
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const openWith = (query: string) => {
    setInitialQuery(query);
    setOpen(true);
  };
  const handleTriggerKey = (event: KeyboardEvent) => {
    if (open) return;
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      openWith(event.key);
    }
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openWith("");
    }
  };
  const toggle = () => (open ? close() : openWith(""));
  return { open, close, ref, initialQuery, handleTriggerKey, toggle };
}

type SelectProps = {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
};

export function Select({
  options,
  value,
  onChange,
  placeholder = "Selecciona…",
  ariaLabel,
}: SelectProps) {
  const { ref: menuRef, ...menu } = useOptionMenu();
  const label = options.find((option) => option.value === value)?.label;
  return (
    <div className="relative inline-flex w-full" ref={menuRef}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={menu.open}
        aria-label={ariaLabel}
        onClick={menu.toggle}
        onKeyDown={menu.handleTriggerKey}
        className={cx(
          INPUT_CLASSES,
          "flex items-center justify-between gap-2 text-left",
          menu.open && "border-brand ring-3 ring-brand-50",
        )}
      >
        <span className={cx(!label && "text-fg-3")}>{label ?? placeholder}</span>
        <ChevronDown
          size={16}
          className={cx("shrink-0 text-fg-3 transition-transform", menu.open && "rotate-180")}
        />
      </button>
      {menu.open && (
        <OptionList
          options={options}
          value={value}
          initialQuery={menu.initialQuery}
          onSelect={(next) => {
            onChange(next);
            menu.close();
          }}
        />
      )}
    </div>
  );
}

type FilterSelectProps = {
  allLabel: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  icon?: LucideIcon;
};

export function FilterSelect({
  allLabel,
  options,
  value,
  onChange,
  icon: Icon = Filter,
}: FilterSelectProps) {
  const { ref: menuRef, ...menu } = useOptionMenu();
  const label = options.find((option) => option.value === value)?.label;
  const active = Boolean(value);
  return (
    <div className="relative inline-flex items-center" ref={menuRef}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={menu.open}
        aria-label={allLabel}
        onClick={menu.toggle}
        onKeyDown={(event) => {
          if ((event.key === "Backspace" || event.key === "Delete") && active) {
            event.preventDefault();
            onChange("");
            return;
          }
          menu.handleTriggerKey(event);
        }}
        className={cx(
          INPUT_CLASSES,
          "flex w-auto max-w-70 min-w-45 items-center gap-2 whitespace-nowrap text-left",
          active
            ? "border-brand-100 bg-brand-50 font-medium text-brand-600 hover:border-brand"
            : "text-fg-2",
          menu.open && "border-brand ring-3 ring-brand-50",
        )}
      >
        <Icon
          size={15}
          strokeWidth={1.8}
          className={cx("shrink-0", active ? "text-brand" : "text-fg-3")}
        />
        <span className="min-w-0 flex-1 truncate">
          {active && (
            <span className="mr-1 font-normal capitalize opacity-70">
              {allLabel.replace(ALL_PREFIX_PATTERN, "")}:
            </span>
          )}
          {label ?? allLabel}
        </span>
        {active ? (
          <span className="w-4.5 shrink-0" />
        ) : (
          <ChevronDown
            size={16}
            className={cx(
              "ml-auto shrink-0 text-fg-3 transition-transform",
              menu.open && "rotate-180",
            )}
          />
        )}
      </button>
      {active && (
        <button
          type="button"
          aria-label={`Quitar filtro: ${allLabel}`}
          title="Quitar filtro"
          onClick={() => onChange("")}
          className="absolute right-1.5 grid size-6 place-items-center rounded-full text-brand-600 hover:bg-brand-100"
        >
          <X size={14} />
        </button>
      )}
      {menu.open && (
        <OptionList
          options={options}
          value={value}
          emptyOption={allLabel}
          initialQuery={menu.initialQuery}
          onSelect={(next) => {
            onChange(next);
            menu.close();
          }}
        />
      )}
    </div>
  );
}
