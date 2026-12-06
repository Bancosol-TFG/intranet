import { Info } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const TOOLTIP_GAP = 8;
const VIEWPORT_MARGIN = 8;

type TooltipPlacement = "top" | "bottom";
type TooltipProps = { content: ReactNode; placement?: TooltipPlacement; children: ReactNode };

function tooltipPosition(anchor: DOMRect, tooltip: DOMRect, placement: TooltipPlacement) {
  const fitsAbove = anchor.top - tooltip.height - TOOLTIP_GAP >= VIEWPORT_MARGIN;
  const fitsBelow =
    anchor.bottom + tooltip.height + TOOLTIP_GAP <= window.innerHeight - VIEWPORT_MARGIN;
  const below = placement === "bottom" ? fitsBelow || !fitsAbove : !fitsAbove && fitsBelow;
  const centeredLeft = anchor.left + anchor.width / 2 - tooltip.width / 2;
  const left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(centeredLeft, window.innerWidth - VIEWPORT_MARGIN - tooltip.width),
  );
  return {
    left,
    top: below ? anchor.bottom + TOOLTIP_GAP : anchor.top - TOOLTIP_GAP - tooltip.height,
  };
}

export function Tooltip({ content, placement = "top", children }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();
  useLayoutEffect(() => {
    if (!visible || !anchorRef.current || !tooltipRef.current) return;
    setPosition(
      tooltipPosition(
        anchorRef.current.getBoundingClientRect(),
        tooltipRef.current.getBoundingClientRect(),
        placement,
      ),
    );
  }, [visible, placement]);
  const hide = () => {
    setVisible(false);
    setPosition(null);
  };
  return (
    <span
      ref={anchorRef}
      className="inline-flex"
      aria-describedby={visible ? tooltipId : undefined}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={hide}
      onFocus={() => setVisible(true)}
      onBlur={hide}
    >
      {children}
      {visible &&
        createPortal(
          <span
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            style={position ?? { left: 0, top: 0, visibility: "hidden" }}
            className="pointer-events-none fixed z-80 w-max max-w-[min(260px,calc(100vw-16px))] rounded-control bg-gray-900 px-2.5 dark:bg-muted dark:text-fg dark:ring-1 dark:ring-line-strong py-1.5 text-xs leading-snug text-white animate-drop-in"
          >
            {content}
          </span>,
          document.body,
        )}
    </span>
  );
}

export function InfoHint({ text }: { text: string }) {
  return (
    <Tooltip content={text}>
      <button
        type="button"
        aria-label={text}
        className="inline-grid size-5.5 cursor-help place-items-center rounded-full text-fg-3 hover:bg-info-bg hover:text-info"
      >
        <Info size={15} />
      </button>
    </Tooltip>
  );
}
