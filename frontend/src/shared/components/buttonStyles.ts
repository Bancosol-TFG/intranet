import { cx } from "../utils/cx";

export type ButtonVariant = "secondary" | "primary" | "ghost" | "danger" | "danger-solid";
export type ButtonSize = "md" | "sm";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  secondary: "border-line bg-surface hover:bg-muted",
  primary: "border-brand bg-brand text-white hover:bg-brand-600",
  ghost: "border-transparent bg-transparent hover:bg-muted",
  danger: "border-line bg-surface text-danger hover:bg-danger-bg",
  "danger-solid": "border-danger bg-danger text-white hover:opacity-90",
};

const SIZE_CLASSES: Record<ButtonSize, { text: string; iconOnly: string }> = {
  md: { text: "h-9 px-3.5", iconOnly: "size-9 justify-center" },
  sm: { text: "h-[30px] px-2.5 text-[13px]", iconOnly: "size-[30px] justify-center" },
};

export const BUTTON_BASE_CLASSES =
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control border font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export function buttonClasses(
  variant: ButtonVariant = "secondary",
  size: ButtonSize = "md",
  iconOnly = false,
) {
  return cx(
    BUTTON_BASE_CLASSES,
    VARIANT_CLASSES[variant],
    iconOnly ? SIZE_CLASSES[size].iconOnly : SIZE_CLASSES[size].text,
  );
}
