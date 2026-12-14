import { createContext, useContext } from "react";

export type ToastTone = "ok" | "danger";

export type ToastOptions = {
  tone?: ToastTone;
  onUndo?: () => void;
};

export type ShowToast = (message: string, options?: (() => void) | ToastOptions) => void;

export const ToastContext = createContext<ShowToast>(() => {});

export function useToast() {
  return useContext(ToastContext);
}
