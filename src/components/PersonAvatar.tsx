import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/types";

const SIZES = {
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-sm",
};

export function PersonAvatar({
  profile,
  size = "md",
  className,
}: {
  profile: Pick<Profile, "display_name" | "avatar_color">;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const initials = profile.display_name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        SIZES[size],
        className,
      )}
      style={{ backgroundColor: profile.avatar_color ?? "#6366f1" }}
      title={profile.display_name}
      aria-label={profile.display_name}
    >
      {initials || "?"}
    </span>
  );
}
