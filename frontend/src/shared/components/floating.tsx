import { useLayoutEffect, useRef, type HTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { cx } from "../utils/cx";
import { registerFloatingAnchor, unregisterFloatingAnchor } from "./floatingUtils";

const VIEWPORT_MARGIN = 8;
const FLOATING_GAP = 6;

type Placement = { matchAnchorWidth?: boolean; minWidth?: number; align?: "left" | "right" };

function positionPanel(
  panel: HTMLElement,
  anchor: Element,
  { matchAnchorWidth, minWidth, align = "left" }: Placement,
) {
  const anchorRect = anchor.getBoundingClientRect();
  panel.style.maxHeight = "";
  panel.style.overflowY = "";
  panel.style.minWidth = `${matchAnchorWidth ? anchorRect.width : (minWidth ?? 0)}px`;
  const panelRect = panel.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  let left = align === "right" ? anchorRect.right - panelRect.width : anchorRect.left;
  if (left + panelRect.width > viewportWidth - VIEWPORT_MARGIN)
    left = anchorRect.right - panelRect.width;
  left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(left, viewportWidth - VIEWPORT_MARGIN - panelRect.width),
  );
  const spaceBelow = viewportHeight - anchorRect.bottom - VIEWPORT_MARGIN - FLOATING_GAP;
  const spaceAbove = anchorRect.top - VIEWPORT_MARGIN - FLOATING_GAP;
  const openUpwards = panelRect.height > spaceBelow && spaceAbove > spaceBelow;
  const availableHeight = openUpwards ? spaceAbove : spaceBelow;
  const finalHeight = Math.min(panelRect.height, availableHeight);
  if (panelRect.height > availableHeight) {
    panel.style.maxHeight = `${availableHeight}px`;
    panel.style.overflowY = "auto";
  }
  panel.style.left = `${left}px`;
  panel.style.top = `${openUpwards ? anchorRect.top - FLOATING_GAP - finalHeight : anchorRect.bottom + FLOATING_GAP}px`;
}

type FloatingPanelProps = HTMLAttributes<HTMLDivElement> &
  Placement & { onAttach?: (element: HTMLElement) => void };

export function FloatingPanel({
  matchAnchorWidth,
  minWidth,
  align,
  onAttach,
  className,
  ...rest
}: FloatingPanelProps) {
  const placeholderRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const anchor = placeholderRef.current?.parentElement;
    if (!panel || !anchor) return;
    registerFloatingAnchor(panel, anchor);
    const reposition = () => positionPanel(panel, anchor, { matchAnchorWidth, minWidth, align });
    reposition();
    onAttach?.(panel);
    const resizeObserver = new ResizeObserver(reposition);
    resizeObserver.observe(panel);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      unregisterFloatingAnchor(panel);
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <span ref={placeholderRef} hidden />
      {createPortal(
        <div
          {...rest}
          ref={panelRef}
          data-floating-panel=""
          className={cx("fixed z-70", className)}
        />,
        document.body,
      )}
    </>
  );
}
