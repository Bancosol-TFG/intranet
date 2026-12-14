import { Check, XCircle } from "lucide-react";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { ToastContext, type ShowToast, type ToastTone } from "./toastContext";

const TOAST_DURATION_MS = 4000;

type ToastMessage = {
  id: number;
  message: string;
  tone: ToastTone;
  onUndo?: () => void;
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const nextId = useRef(0);
  const remove = useCallback(
    (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    [],
  );
  const show = useCallback<ShowToast>(
    (message, options) => {
      const tone: ToastTone = typeof options === "object" && options?.tone ? options.tone : "ok";
      const onUndo = typeof options === "function" ? options : options?.onUndo;
      nextId.current += 1;
      const id = nextId.current;
      setToasts((current) => [...current, { id, message, tone, onUndo }]);
      setTimeout(() => remove(id), TOAST_DURATION_MS);
    },
    [remove],
  );
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="fixed right-5 bottom-5 z-90 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "danger" ? "alert" : "status"}
            className="flex min-w-70 items-center gap-2.5 rounded-[10px] bg-gray-900 px-4 py-3 text-white dark:bg-muted dark:text-fg dark:ring-1 dark:ring-line-strong shadow-overlay animate-drop-in"
          >
            {toast.tone === "danger" ? (
              <XCircle size={18} className="shrink-0 text-danger" />
            ) : (
              <Check size={18} className="shrink-0 text-green-400" />
            )}
            <span>{toast.message}</span>
            {toast.onUndo && (
              <button
                type="button"
                className="ml-auto font-semibold text-amber-400"
                onClick={() => {
                  toast.onUndo?.();
                  remove(toast.id);
                }}
              >
                Deshacer
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
