import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../utils/cx";
import { buttonClasses, type ButtonSize, type ButtonVariant } from "./buttonStyles";

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  label?: string;
};

export function Button({
  children,
  variant,
  size = "md",
  icon: Icon,
  label,
  type = "button",
  className,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      title={label}
      aria-label={children ? undefined : label}
      className={cx(buttonClasses(variant, size, !children), className)}
      {...rest}
    >
      {Icon && <Icon size={size === "sm" ? 16 : 18} />}
      {children}
    </button>
  );
}
