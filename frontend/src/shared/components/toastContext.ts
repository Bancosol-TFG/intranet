import { createContext, useContext } from "react";

export type ShowToast = (message: string, onUndo?: () => void) => void;

export const ToastContext = createContext<ShowToast>(() => {});

export function useToast() {
  return useContext(ToastContext);
}
