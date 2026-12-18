import { EnergyMark, TagChip } from "@/components/badges";
import { KIND_LABELS, type Interaction } from "@/lib/core/types";
import { formatDay } from "@/lib/format";
import { useRedact } from "@/hooks/use-redact";

export function LogEntry({ entry, heading }: { entry: Interaction; heading?: string }) {
  const redact = useRedact();
  return (
    <article className="border-b border-border py-3 last:border-b-0">
      <header className="flex flex-wrap items-center gap-2">
        <EnergyMark value={entry.energy_delta} />
        <span className="font-mono text-xs text-muted-foreground">
          {formatDay(entry.occurred_on)}
        </span>
        <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
          {KIND_LABELS[entry.kind]}
        </span>
        {heading && <span className="min-w-0 truncate text-sm font-medium">{heading}</span>}
        {entry.self_betrayal_flag && (
          <span className="rounded-sm bg-caution-soft px-1.5 py-0.5 text-xs text-caution">
            Self-betrayal
          </span>
        )}
      </header>
      {entry.raw_notes && (
        <p className="mt-1.5 text-sm whitespace-pre-wrap break-words">
          {redact.text(entry.raw_notes)}
        </p>
      )}
      {entry.friction_tags.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {entry.friction_tags.map((t) => (
            <TagChip key={t} tone="friction">
              {redact.text(t)}
            </TagChip>
          ))}
        </div>
      )}
      {entry.next_action && (
        <p className="mt-1.5 text-sm text-muted-foreground">
          <span className="font-mono text-xs uppercase tracking-wide">Next </span>
          {redact.text(entry.next_action)}
        </p>
      )}
    </article>
  );
}
