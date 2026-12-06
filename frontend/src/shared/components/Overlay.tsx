import { Maximize2, Minimize2, X } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "../utils/cx";
import { Button } from "./Button";
import { hasOpenFloatingPanel, useScrollLock } from "./floatingUtils";

const DRAWER_ANIMATION_MS = 300;
const BACKDROP_CLASSES = "fixed inset-0 z-50 overscroll-contain bg-gray-900/40";
const HEAD_CLASSES = "flex items-center justify-between border-b border-line px-6 py-4.5";
const FOOT_CLASSES = "flex justify-end gap-2 border-t border-line bg-surface-2 px-6 py-3.5";

function useEscape(active: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!active) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !hasOpenFloatingPanel()) onEscape();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [active, onEscape]);
}

function useAnimatedPresence(open: boolean) {
  const [rendered, setRendered] = useState(open);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (open) {
      setRendered(true);
      let innerFrame = 0;
      const outerFrame = requestAnimationFrame(() => {
        innerFrame = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(outerFrame);
        cancelAnimationFrame(innerFrame);
      };
    }
    setShown(false);
    const timer = setTimeout(() => setRendered(false), DRAWER_ANIMATION_MS);
    return () => clearTimeout(timer);
  }, [open]);
  return { rendered, shown };
}

type DrawerProps = {
  open: boolean;
  title: string;
  subtitle?: string;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

export function Drawer({ open, title, subtitle, footer, onClose, children }: DrawerProps) {
  const [fullScreen, setFullScreen] = useState(false);
  const { rendered, shown } = useAnimatedPresence(open);
  const titleId = useId();
  useEscape(open, onClose);
  useScrollLock(rendered);
  if (!rendered) return null;
  return createPortal(
    <>
      <div
        className={cx(
          BACKDROP_CLASSES,
          "transition-opacity duration-300",
          shown ? "opacity-100" : "opacity-0",
        )}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-hidden={!open}
        className={cx(
          "fixed inset-y-0 right-0 z-51 flex flex-col bg-surface transition-[translate,width,box-shadow] duration-300 ease-[cubic-bezier(.32,.72,0,1)]",
          fullScreen ? "w-screen" : "w-[min(520px,100vw)]",
          shown ? "translate-x-0 shadow-overlay" : "translate-x-full",
        )}
      >
        <div className={HEAD_CLASSES}>
          <div>
            <h2 id={titleId} className="text-base font-semibold">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-fg-2">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              icon={fullScreen ? Minimize2 : Maximize2}
              label={fullScreen ? "Salir de pantalla completa" : "Pantalla completa"}
              onClick={() => setFullScreen(!fullScreen)}
            />
            <Button variant="ghost" icon={X} label="Cerrar" onClick={onClose} />
          </div>
        </div>
        <div
          className={cx(
            "@container flex-1 overflow-x-hidden overflow-y-auto overscroll-contain py-6 transition-[padding] duration-300",
            fullScreen ? "px-[max(24px,calc((100vw-960px)/2))]" : "px-6",
          )}
        >
          {children}
        </div>
        {footer && <div className={FOOT_CLASSES}>{footer}</div>}
      </aside>
    </>,
    document.body,
  );
}

type ModalProps = {
  open: boolean;
  title: string;
  size?: "md" | "sm";
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

export function Modal({ open, title, size = "md", footer, onClose, children }: ModalProps) {
  const titleId = useId();
  useEscape(open, onClose);
  useScrollLock(open);
  if (!open) return null;
  return createPortal(
    <>
      <div className={cx(BACKDROP_CLASSES, "animate-backdrop-in")} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          "fixed top-[12vh] left-1/2 z-51 -translate-x-1/2 overflow-hidden rounded-card bg-surface shadow-overlay animate-dialog-in",
          size === "sm" ? "w-[min(420px,calc(100vw-32px))]" : "w-[min(560px,calc(100vw-32px))]",
        )}
      >
        <div className={HEAD_CLASSES}>
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          <Button variant="ghost" icon={X} label="Cerrar" onClick={onClose} />
        </div>
        <div className="@container max-h-[60vh] overflow-y-auto overscroll-contain px-6 py-5">
          {children}
        </div>
        {footer && <div className={FOOT_CLASSES}>{footer}</div>}
      </div>
    </>,
    document.body,
  );
}

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  text: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel = "Eliminar",
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      title={title}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="danger-solid" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-fg-2">{text}</p>
    </Modal>
  );
}
