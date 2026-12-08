import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Info,
  Mail,
  Phone,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { cx } from "../utils/cx";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { buttonClasses } from "./buttonStyles";
import { useToast } from "./toastContext";
import { SOFT_TONE_CLASSES, SOLID_TONE_CLASSES, type Tone } from "./tone";
import { Tooltip } from "./Tooltip";

export function DescriptionList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="m-0 grid grid-cols-[140px_1fr] gap-x-4 gap-y-2.5">
      {items.map(([term, detail]) => (
        <Fragment key={term}>
          <dt className="text-fg-3">{term}</dt>
          <dd className="m-0 font-medium">{detail}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-2.5">
      {steps.map((step, index) => (
        <Fragment key={step}>
          {index > 0 && <li aria-hidden className="h-0.5 min-w-5 flex-1 bg-line" />}
          <li
            aria-current={index === current ? "step" : undefined}
            className={cx(
              "flex items-center gap-2 font-medium",
              index === current ? "text-fg" : "text-fg-3",
            )}
          >
            <span
              className={cx(
                "grid size-7 place-items-center rounded-full text-[13px]",
                index === current
                  ? "bg-brand text-white"
                  : index < current
                    ? "bg-ok-bg text-ok"
                    : "bg-muted",
              )}
            >
              {index < current ? <Check size={14} /> : index + 1}
            </span>
            {step}
          </li>
        </Fragment>
      ))}
    </ol>
  );
}

type AccordionProps = {
  title: ReactNode;
  meta?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
};

export function Accordion({ title, meta, defaultOpen = false, children }: AccordionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-line last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left hover:bg-surface-2"
      >
        <ChevronRight
          size={16}
          className={cx("shrink-0 text-fg-3 transition-transform", open && "rotate-90")}
        />
        <span className="flex-1 font-semibold">{title}</span>
        {meta}
      </button>
      <Collapse open={open}>
        <div className="flex flex-col gap-2.5 pt-0.5 pr-4 pb-3.5 pl-10">{children}</div>
      </Collapse>
    </div>
  );
}

export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      aria-hidden={!open}
      inert={!open}
      className={cx(
        "grid transition-[grid-template-rows,opacity] duration-300",
        open ? "grid-rows-[1fr]" : "pointer-events-none grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

export function ListIcon({ icon: Icon, tone = "neutral" }: { icon: LucideIcon; tone?: Tone }) {
  return (
    <span
      className={cx(
        "flex size-7 items-center justify-center rounded-control",
        SOFT_TONE_CLASSES[tone],
      )}
    >
      <Icon size={14} strokeWidth={2} />
    </span>
  );
}

export function List({ children }: { children: ReactNode }) {
  return <div className="flex flex-col">{children}</div>;
}

type ListItemProps = {
  leading?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  unread?: boolean;
};

export function ListItem({ leading, title, meta, trailing, onClick, unread }: ListItemProps) {
  const classes = cx(
    "relative flex min-h-15 w-full items-center gap-3 border-b border-line px-4 py-3 text-left text-fg last:border-b-0",
    onClick && "cursor-pointer transition-colors hover:bg-surface-2",
    unread && "bg-brand-50/55",
  );
  const content = (
    <>
      {leading && (
        <span className="grid size-7 shrink-0 place-items-center self-center">{leading}</span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[13px] leading-snug">{title}</span>
        {meta && <span className="text-xs text-fg-3">{meta}</span>}
      </span>
      {trailing && <span className="flex shrink-0 items-center gap-1.5">{trailing}</span>}
      {unread && (
        <span
          aria-label="No leído"
          className="absolute top-4 right-3.5 size-2 rounded-full bg-brand"
        />
      )}
    </>
  );
  return onClick ? (
    <button type="button" className={classes} onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className={classes}>{content}</div>
  );
}

export type AlertTone = "info" | "ok" | "warn" | "danger";

const ALERT_ICONS: Record<AlertTone, LucideIcon> = {
  info: Info,
  ok: CheckCircle2,
  warn: AlertTriangle,
  danger: XCircle,
};
const ALERT_CLASSES: Record<AlertTone, { box: string; accent: string }> = {
  info: { box: "bg-info-bg border-info/20", accent: "text-info" },
  ok: { box: "bg-ok-bg border-ok/20", accent: "text-ok" },
  warn: { box: "bg-warn-bg border-warn/20", accent: "text-warn" },
  danger: { box: "bg-danger-bg border-danger/20", accent: "text-danger" },
};

type AlertProps = {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
};

export function Alert({ tone = "info", title, children, action, onDismiss }: AlertProps) {
  const Icon = ALERT_ICONS[tone];
  const classes = ALERT_CLASSES[tone];
  return (
    <div
      role={tone === "danger" || tone === "warn" ? "alert" : "status"}
      className={cx(
        "flex items-start gap-2.5 rounded-[10px] border px-3.5 py-3 text-[13px] leading-normal",
        classes.box,
      )}
    >
      <Icon size={18} className={cx("mt-px shrink-0", classes.accent)} />
      <div className="flex flex-1 flex-col gap-0.5">
        {title && <b className={classes.accent}>{title}</b>}
        <div>{children}</div>
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
      {onDismiss && (
        <button
          type="button"
          aria-label="Cerrar aviso"
          onClick={onDismiss}
          className="grid size-6 shrink-0 place-items-center rounded-md opacity-70 hover:bg-current/10 hover:opacity-100"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

const CHIP_TONE_CLASSES: Record<Tone, string> = {
  neutral: "border-line bg-surface-2 text-fg-2",
  brand: "border-brand-100 bg-brand-50 text-brand-600",
  info: "border-transparent bg-info-bg text-info",
  ok: "border-transparent bg-ok-bg text-ok",
  warn: "border-transparent bg-warn-bg text-warn",
  danger: "border-transparent bg-danger-bg text-danger",
};

export function Chip({
  children,
  tone = "neutral",
  onRemove,
}: {
  children: ReactNode;
  tone?: Tone;
  onRemove?: () => void;
}) {
  return (
    <span
      className={cx(
        "inline-flex h-6.5 items-center gap-1 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap",
        CHIP_TONE_CLASSES[tone],
      )}
    >
      {children}
      {onRemove && (
        <button
          type="button"
          aria-label="Quitar"
          onClick={onRemove}
          className="-mr-1.5 grid size-4.5 place-items-center rounded-full opacity-70 hover:bg-current/15 hover:opacity-100"
        >
          <X size={12} />
        </button>
      )}
    </span>
  );
}

export function StatusDot({ tone = "neutral", children }: { tone?: Tone; children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-fg-2">
      <span
        className={cx(
          "size-2.5 shrink-0 rounded-[3px]",
          tone === "neutral" ? "border border-line-strong bg-muted" : SOLID_TONE_CLASSES[tone],
        )}
      />
      {children}
    </span>
  );
}

export function Legend({ items }: { items: { tone: Tone; label: string }[] }) {
  return (
    <div className="flex flex-wrap gap-3.5">
      {items.map((item) => (
        <StatusDot key={item.label} tone={item.tone}>
          {item.label}
        </StatusDot>
      ))}
    </div>
  );
}

type ContactCardProps = { name: string; role: string; phone?: string; email?: string };

export function ContactCard({ name, role, phone, email }: ContactCardProps) {
  const toast = useToast();
  const linkClasses = buttonClasses("ghost", "sm", true);
  const copyPhone = async (value: string) => {
    await navigator.clipboard?.writeText(value);
    toast("Teléfono copiado");
  };
  return (
    <div className="flex items-center gap-3 rounded-[10px] border border-line bg-surface px-3.5 py-3">
      <Avatar name={name} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-[13px]">{name}</b>
        <span className="text-xs text-fg-2">{role}</span>
      </div>
      <div className="flex gap-0.5 text-fg-2">
        {phone && (
          <Tooltip content={phone}>
            <a className={linkClasses} href={`tel:${phone}`} aria-label={`Llamar a ${name}`}>
              <Phone size={16} />
            </a>
          </Tooltip>
        )}
        {email && (
          <Tooltip content={email}>
            <a className={linkClasses} href={`mailto:${email}`} aria-label={`Escribir a ${name}`}>
              <Mail size={16} />
            </a>
          </Tooltip>
        )}
        {phone && (
          <Tooltip content="Copiar teléfono">
            <Button
              variant="ghost"
              size="sm"
              icon={Copy}
              label="Copiar teléfono"
              onClick={() => void copyPhone(phone)}
            />
          </Tooltip>
        )}
      </div>
    </div>
  );
}
