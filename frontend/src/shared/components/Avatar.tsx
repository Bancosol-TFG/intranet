import { cx } from "../utils/cx";

const AVATAR_COLORS = ["#e8590c", "#2563eb", "#7c3aed", "#0f9d58", "#db2777", "#0891b2", "#ca8a04"];

const SIZE_CLASSES = {
  sm: "size-6 text-[10px]",
  md: "size-8 text-xs",
  lg: "size-14 text-xl",
};

export type AvatarSize = keyof typeof SIZE_CLASSES;

function initialsOf(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function colorOf(name: string) {
  const charSum = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return AVATAR_COLORS[charSum % AVATAR_COLORS.length];
}

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: AvatarSize;
  className?: string;
}) {
  return (
    <span
      title={name}
      style={{ background: colorOf(name) }}
      className={cx(
        "grid shrink-0 place-items-center rounded-full font-semibold text-white",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

export function AvatarGroup({ names }: { names: string[] }) {
  return (
    <div className="flex">
      {names.map((name) => (
        <Avatar
          key={name}
          name={name}
          size="sm"
          className="-ml-2 border-2 border-surface first:ml-0"
        />
      ))}
    </div>
  );
}
