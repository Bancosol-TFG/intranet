import { cx } from "../utils/cx";
import { SOLID_TONE_CLASSES, type Tone } from "./tone";

export function ProgressBar({ value, tone = "brand" }: { value: number; tone?: Tone }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div
      className="h-2 min-w-20 flex-1 overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuenow={width}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <i className={cx("block h-full", SOLID_TONE_CLASSES[tone])} style={{ width: `${width}%` }} />
    </div>
  );
}
