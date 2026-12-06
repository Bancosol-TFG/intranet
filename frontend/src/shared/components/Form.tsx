import { Lock, Search } from "lucide-react";
import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { cx } from "../utils/cx";
import { Badge } from "./Badge";
import { Tooltip } from "./Tooltip";

export const INPUT_CLASSES =
  "h-9 w-full rounded-control border border-line bg-surface px-3 text-fg outline-none placeholder:text-fg-3 hover:border-line-strong focus:border-brand focus:ring-3 focus:ring-brand-50";

type FieldProps = {
  label: string;
  required?: boolean;
  hint?: string;
  full?: boolean;
  group?: boolean;
  children: ReactNode;
};

export function Field({ label, required, hint, full, group, children }: FieldProps) {
  const labelId = useId();
  const content = (
    <>
      <span id={labelId} className="text-[13px] font-medium">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {children}
      {hint && <span className="text-xs text-fg-3">{hint}</span>}
    </>
  );
  const classes = cx("flex min-w-0 flex-col gap-1.5", full && "col-span-full");
  return group ? (
    <div role="group" aria-labelledby={labelId} className={classes}>
      {content}
    </div>
  ) : (
    <label className={classes}>{content}</label>
  );
}

export function FormGrid({ children }: { children: ReactNode }) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">{children}</div>
    </div>
  );
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(INPUT_CLASSES, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cx(INPUT_CLASSES, "h-24 resize-none py-2 leading-normal", className)}
      {...props}
    />
  );
}

type SearchInputProps = { placeholder: string; value: string; onChange: (value: string) => void };

export function SearchInput({ placeholder, value, onChange }: SearchInputProps) {
  return (
    <div className="relative min-w-60">
      <Search size={16} className="pointer-events-none absolute top-2.5 left-2.5 text-fg-3" />
      <input
        type="search"
        className={cx(INPUT_CLASSES, "pl-8.5")}
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

type ReadonlyFieldProps = { label: string; value: ReactNode; proposed?: boolean };

export function ReadonlyField({ label, value, proposed }: ReadonlyFieldProps) {
  const labelId = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={labelId} className="flex items-center gap-1.5 text-[13px] font-medium">
        {label}
        {proposed && (
          <Tooltip content="Este campo no existe todavía en el modelo de datos">
            <Badge tone="brand">Propuesta</Badge>
          </Tooltip>
        )}
      </span>
      <div
        aria-labelledby={labelId}
        className="flex h-9 items-center gap-2 rounded-control border border-dashed border-line-strong bg-surface-2 px-3 text-fg-2 tabular-nums"
      >
        <Lock size={13} className="text-fg-3" />
        {value}
      </div>
    </div>
  );
}
