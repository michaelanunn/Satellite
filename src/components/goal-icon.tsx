import { cn } from "@/lib/utils";

/** A goal's own picture, cropped to a circle, or its emoji when it has none. */
export function GoalIcon({
  icon,
  imageUrl,
  className,
}: {
  icon: string;
  imageUrl: string | null;
  className?: string;
}) {
  return imageUrl ? (
    <img
      src={imageUrl}
      alt=""
      draggable={false}
      className={cn("shrink-0 rounded-full object-cover", className)}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn("flex shrink-0 items-center justify-center leading-none", className)}
    >
      {icon}
    </span>
  );
}
