import { cn } from "@/lib/utils";
import { LANE_LABELS, STATUS_LABELS, formatEnergy, type Lane, type Status } from "@/lib/core/types";

const STATUS_TONE: Record<Status, string> = {
  prospect: "bg-secondary text-secondary-foreground",
  interviewing: "bg-accent text-accent-foreground",
  active: "bg-positive-soft text-positive",
  inner_circle: "bg-positive text-primary-foreground",
  cooling_off: "bg-caution-soft text-caution",
  closure_pending: "bg-caution text-primary-foreground",
  fired_blocked: "bg-danger text-primary-foreground",
};

const chip =
  "inline-flex items-center rounded-sm px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wide whitespace-nowrap";

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return <span className={cn(chip, STATUS_TONE[status], className)}>{STATUS_LABELS[status]}</span>;
}

export function LaneBadge({ lane, className }: { lane: Lane; className?: string }) {
  return (
    <span className={cn(chip, "border border-border text-muted-foreground", className)}>
      {LANE_LABELS[lane]}
    </span>
  );
}

export function EnergyMark({ value, className }: { value: number; className?: string }) {
  const tone =
    value > 0
      ? "bg-positive-soft text-positive"
      : value < 0
        ? "bg-danger-soft text-danger"
        : "bg-secondary text-muted-foreground";
  return (
    <span className={cn(chip, "min-w-8 justify-center font-semibold", tone, className)}>
      {formatEnergy(value)}
    </span>
  );
}

export function TagChip({
  children,
  tone = "plain",
}: {
  children: string;
  tone?: "plain" | "friction";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs",
        tone === "friction"
          ? "bg-danger-soft text-danger"
          : "bg-secondary text-secondary-foreground",
      )}
    >
      {children}
    </span>
  );
}
