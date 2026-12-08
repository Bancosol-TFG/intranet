import { Package, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type EmptyStateProps = { title: string; text: string; icon?: LucideIcon; action?: ReactNode };

export function EmptyState({ title, text, icon: Icon = Package, action }: EmptyStateProps) {
  return (
    <div className="px-5 py-10 text-center text-fg-2">
      <div className="mx-auto mb-3 grid size-12 place-items-center rounded-card bg-muted">
        <Icon size={20} />
      </div>
      <h3 className="font-semibold text-fg">{title}</h3>
      <p className="mt-1 mb-3 text-xs">{text}</p>
      {action}
    </div>
  );
}
