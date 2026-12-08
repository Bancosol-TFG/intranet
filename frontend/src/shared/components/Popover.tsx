import type { LucideIcon } from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";
import { cx } from "../utils/cx";
import { FloatingPanel } from "./floating";
import { useDismiss } from "./floatingUtils";

type PopoverProps = {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  width?: number;
};

export function Popover({ trigger, children, align = "left", width }: PopoverProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  return (
    <div className="relative inline-flex" ref={ref}>
      {trigger({ open, toggle: () => setOpen(!open) })}
      {open && (
        <FloatingPanel
          align={align}
          minWidth={200}
          style={{ width }}
          className="overflow-hidden rounded-[10px] border border-line bg-surface shadow-floating animate-drop-in"
        >
          {children(close)}
        </FloatingPanel>
      )}
    </div>
  );
}

export type MenuEntry =
  | { label: string; icon?: LucideIcon; onSelect: () => void; danger?: boolean }
  | "divider";

export function Menu({
  items,
  onClose,
  header,
}: {
  items: MenuEntry[];
  onClose: () => void;
  header?: ReactNode;
}) {
  return (
    <div role="menu" className="flex flex-col p-1">
      {header && <div className="-m-1 mb-1 border-b border-line px-3.5 pt-3 pb-2.5">{header}</div>}
      {items.map((item, index) =>
        item === "divider" ? (
          <hr key={`divider-${index}`} className="-mx-1 my-1 border-line" />
        ) : (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            onClick={() => {
              item.onSelect();
              onClose();
            }}
            className={cx(
              "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left",
              item.danger
                ? "text-danger hover:bg-danger-bg"
                : "text-fg hover:bg-muted [&>svg]:text-fg-3",
            )}
          >
            {item.icon && <item.icon size={16} />}
            {item.label}
          </button>
        ),
      )}
    </div>
  );
}
