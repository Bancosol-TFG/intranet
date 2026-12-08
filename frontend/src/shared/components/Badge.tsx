import type { ReactNode } from "react";
import { cx } from "../utils/cx";
import { SOFT_TONE_CLASSES, type Tone } from "./tone";

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium normal-case tracking-normal before:size-1.5 before:rounded-full before:bg-current before:opacity-80",
        SOFT_TONE_CLASSES[tone],
      )}
    >
      {children}
    </span>
  );
}
