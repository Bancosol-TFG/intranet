import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../utils/cx";

export const CARD_CLASSES = "rounded-card border border-line bg-surface shadow-card";

type CardProps = {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  padded?: boolean;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
};

export function Card({
  title,
  subtitle,
  actions,
  padded,
  className,
  contentClassName,
  children,
}: CardProps) {
  return (
    <section className={cx(CARD_CLASSES, className)}>
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {subtitle && <p className="text-xs text-fg-2">{subtitle}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={cx(padded && "@container p-5", contentClassName)}>{children}</div>
    </section>
  );
}

export function KpiCard({
  label,
  value,
  icon: Icon,
  foot,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  foot?: string;
}) {
  return (
    <div className={cx(CARD_CLASSES, "px-5 py-4.5")}>
      <div className="flex items-center gap-2 text-[13px] text-fg-2">
        {label}
        <span className="ml-auto grid size-8 place-items-center rounded-control bg-brand-50 text-brand">
          <Icon size={18} />
        </span>
      </div>
      <div className="mt-2 mb-1 text-[28px] font-bold">{value}</div>
      {foot && <div className="text-xs text-fg-2">{foot}</div>}
    </div>
  );
}
