export type Tone = "ok" | "warn" | "danger" | "info" | "brand" | "neutral";

export const SOFT_TONE_CLASSES: Record<Tone, string> = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  danger: "bg-danger-bg text-danger",
  info: "bg-info-bg text-info",
  brand: "bg-brand-50 text-brand-600",
  neutral: "bg-muted text-fg-2",
};

export const SOLID_TONE_CLASSES: Record<Tone, string> = {
  ok: "bg-ok",
  warn: "bg-amber-500",
  danger: "bg-danger",
  info: "bg-info",
  brand: "bg-brand",
  neutral: "bg-line-strong",
};
