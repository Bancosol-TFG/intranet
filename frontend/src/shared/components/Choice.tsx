import { Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { cx } from "../utils/cx";
import type { Option } from "./option";

type SwitchProps = { checked: boolean; onChange: (checked: boolean) => void; label: string };

export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative h-5 w-9 shrink-0 rounded-full transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform",
        checked ? "bg-brand after:translate-x-4" : "bg-line-strong",
      )}
    />
  );
}

type CheckboxProps = {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  ariaLabel?: string;
  description?: string;
  disabled?: boolean;
};

export function Checkbox({
  checked,
  indeterminate,
  onChange,
  label,
  ariaLabel,
  description,
  disabled,
}: CheckboxProps) {
  return (
    <label
      className={cx(
        "group inline-flex items-start gap-2.5 select-none",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
      )}
    >
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        ref={(element) => {
          if (element) element.indeterminate = Boolean(indeterminate);
        }}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        aria-hidden
        className={cx(
          "mt-px grid size-4.5 shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-colors group-hover:border-brand peer-focus-visible:ring-3 peer-focus-visible:ring-brand-50",
          checked || indeterminate
            ? "border-brand bg-brand text-white"
            : "border-line-strong bg-surface text-transparent",
        )}
      >
        {indeterminate ? (
          <span className="h-0.5 w-2 rounded-sm bg-white" />
        ) : (
          <Check size={12} strokeWidth={3} />
        )}
      </span>
      {(label || description) && (
        <span className="flex flex-col gap-0.5 leading-snug">
          {label && <span>{label}</span>}
          {description && <span className="text-xs text-fg-2">{description}</span>}
        </span>
      )}
    </label>
  );
}

type CheckboxChipsProps = {
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
};

export function CheckboxChips({ options, value, onChange }: CheckboxChipsProps) {
  const toggle = (optionValue: string) =>
    onChange(
      value.includes(optionValue)
        ? value.filter((item) => item !== optionValue)
        : [...value, optionValue],
    );
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <label key={option.value} className="cursor-pointer">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={value.includes(option.value)}
            onChange={() => toggle(option.value)}
          />
          <span className="inline-block rounded-full border border-line px-3 py-1 text-[13px] peer-checked:border-brand peer-checked:bg-brand-50 peer-checked:font-medium peer-checked:text-brand-600 peer-focus-visible:ring-3 peer-focus-visible:ring-brand-50">
            {option.label}
          </span>
        </label>
      ))}
    </div>
  );
}

export type RadioCardOption = Option & { description?: string };

type RadioCardsProps = {
  value: string;
  onChange: (value: string) => void;
  options: RadioCardOption[];
  columns?: number;
};

export function RadioCards({ value, onChange, options, columns = 3 }: RadioCardsProps) {
  const gridStyle = {
    gridTemplateColumns: `repeat(auto-fit, minmax(max(150px, calc((100% - ${columns - 1} * 10px) / ${columns})), 1fr))`,
  } satisfies CSSProperties;
  return (
    <div role="radiogroup" className="grid gap-2.5" style={gridStyle}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cx(
              "flex min-w-0 items-start gap-2.5 rounded-[10px] border px-3.5 py-3 text-left transition-colors",
              selected
                ? "border-brand bg-brand-50 ring-3 ring-brand-50/70"
                : "border-line bg-surface hover:border-line-strong",
            )}
          >
            <span
              aria-hidden
              className={cx(
                "mt-px size-4.5 shrink-0 rounded-full bg-surface",
                selected ? "border-[5px] border-brand" : "border-[1.5px] border-line-strong",
              )}
            />
            <span className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
              <span
                className={cx(
                  "inline-flex items-center gap-1.5 font-semibold",
                  selected ? "text-brand-600" : "text-fg",
                )}
              >
                {option.label}
              </span>
              {option.description && (
                <span className="text-xs text-fg-2">{option.description}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
