import { useEffect, useRef } from "react";

const floatingAnchors = new WeakMap<Element, Element>();
let activeScrollLocks = 0;

export const FLOATING_PANEL_CLASSES =
  "rounded-[10px] border border-line bg-surface p-1 shadow-floating outline-none animate-drop-in";

function isInsideFloatingTree(container: Element | null, target: Element | null) {
  let current: Element | null | undefined = target;
  while (current && container) {
    if (container.contains(current)) return true;
    const panel = current.closest("[data-floating-panel]");
    if (!panel) return false;
    current = floatingAnchors.get(panel);
  }
  return false;
}

export function hasOpenFloatingPanel() {
  return document.querySelector("[data-floating-panel]") !== null;
}

export function useDismiss<T extends HTMLElement = HTMLDivElement>(
  open: boolean,
  onDismiss: () => void,
) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: PointerEvent) => {
      if (!isInsideFloatingTree(ref.current, event.target as Element)) onDismiss();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, onDismiss]);
  return ref;
}

export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    if (activeScrollLocks === 0) {
      const scrollbarWidth = window.innerWidth - root.clientWidth;
      root.style.overflow = "hidden";
      document.body.style.paddingRight = scrollbarWidth > 0 ? `${scrollbarWidth}px` : "";
    }
    activeScrollLocks += 1;
    return () => {
      activeScrollLocks -= 1;
      if (activeScrollLocks > 0) return;
      root.style.overflow = "";
      document.body.style.paddingRight = "";
    };
  }, [active]);
}

export function registerFloatingAnchor(panel: Element, anchor: Element) {
  floatingAnchors.set(panel, anchor);
}

export function unregisterFloatingAnchor(panel: Element) {
  floatingAnchors.delete(panel);
}
