import type { LucideIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { cx } from "../utils/cx";

const INDICATOR_TRANSITION =
  "left .28s cubic-bezier(.4,0,.2,1), width .28s cubic-bezier(.4,0,.2,1)";

function useSlidingIndicator(activeValue: string) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasMeasured = useRef(false);
  const [indicatorStyle, setIndicatorStyle] = useState<CSSProperties>({ opacity: 0 });
  useLayoutEffect(() => {
    const activeElement = containerRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    if (!activeElement) {
      setIndicatorStyle({ opacity: 0 });
      return;
    }
    setIndicatorStyle({
      left: activeElement.offsetLeft,
      width: activeElement.offsetWidth,
      top: activeElement.offsetTop,
      height: activeElement.offsetHeight,
      opacity: 1,
      transition: hasMeasured.current ? INDICATOR_TRANSITION : "none",
    });
    hasMeasured.current = true;
  }, [activeValue]);
  return { containerRef, indicatorStyle };
}

type TabItem = { value: string; label: string; count?: number };

export function Tabs({
  items,
  value,
  onChange,
}: {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { containerRef, indicatorStyle } = useSlidingIndicator(value);
  return (
    <div
      role="tablist"
      ref={containerRef}
      className="relative mb-3 flex gap-1 border-b border-line"
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            data-active={active}
            onClick={() => onChange(item.value)}
            className={cx(
              "inline-flex items-center gap-1.5 px-3 py-2 font-medium transition-colors",
              active ? "text-brand-600" : "text-fg-2 hover:text-fg",
            )}
          >
            {item.label}
            {item.count != null && (
              <span
                className={cx(
                  "rounded-full px-1.5 text-[11px]",
                  active ? "bg-brand-50 text-brand-600" : "bg-muted",
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
      <span
        className="pointer-events-none absolute bottom-0 h-0.5 rounded-t-sm bg-brand"
        style={{
          left: indicatorStyle.left,
          width: indicatorStyle.width,
          opacity: indicatorStyle.opacity,
          transition: indicatorStyle.transition,
        }}
      />
    </div>
  );
}

type SegmentItem = { value: string; label: string; icon?: LucideIcon };

export function SegmentedControl({
  items,
  value,
  onChange,
}: {
  items: SegmentItem[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { containerRef, indicatorStyle } = useSlidingIndicator(value);
  return (
    <div
      role="group"
      ref={containerRef}
      className="relative isolate inline-flex gap-0.5 rounded-[9px] bg-muted p-[3px]"
    >
      <span
        className="pointer-events-none absolute z-0 rounded-[7px] bg-surface shadow-card ring-1 ring-line/60"
        style={indicatorStyle}
      />
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            data-active={active}
            aria-pressed={active}
            title={item.label}
            aria-label={item.label}
            onClick={() => onChange(item.value)}
            className={cx(
              "relative z-10 inline-flex items-center rounded-[7px] px-2.5 py-1 text-[13px] font-medium transition-colors",
              active ? "text-fg" : "text-fg-2",
            )}
          >
            {item.icon ? <item.icon size={16} /> : item.label}
          </button>
        );
      })}
    </div>
  );
}
