import type { ReactNode } from "react";

export function PageHeader({
  title,
  count,
  actions,
}: {
  title: string;
  count?: number;
  actions?: ReactNode;
}) {
  return (
    <div className="mt-1 mb-4.5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-2.5">
        <h1 className="text-xl font-semibold">{title}</h1>
        {count != null && (
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-fg-2">
            {count}
          </span>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
