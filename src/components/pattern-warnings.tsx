import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { buildWarnings } from "@/lib/core/patterns";
import type { Status } from "@/lib/core/types";
import { personHistoryQuery } from "@/lib/queries";
import { useRedact } from "@/hooks/use-redact";

interface Props {
  person: { id: string; status: Status; fired_count: number; rehire_count: number };
  className?: string;
}

/** History and pattern warnings for one card: prior firings, re-entries, recurring friction. */
export function PatternWarnings({ person, className }: Props) {
  const history = useQuery(personHistoryQuery(person.id));
  const redact = useRedact();

  if (history.isError) {
    return (
      <p className={cn("text-sm text-danger", className)}>Couldn't load this card's history.</p>
    );
  }
  if (!history.data) {
    return <p className={cn("text-sm text-muted-foreground", className)}>Checking history…</p>;
  }

  const warnings = buildWarnings({
    status: person.status,
    fired_count: person.fired_count,
    rehire_count: person.rehire_count,
    friction: history.data.friction,
    self_betrayal_count: history.data.stats.self_betrayal_count,
  });

  if (warnings.length === 0) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        No prior firings, re-entries or recurring friction on record.
      </p>
    );
  }

  return (
    <ul className={cn("grid gap-1.5", className)} aria-label="History and pattern warnings">
      {warnings.map((w) => (
        <li
          key={w.code}
          className={cn(
            "flex items-start gap-2 rounded-sm border-l-4 px-2.5 py-1.5 text-sm",
            w.level === "danger"
              ? "border-danger bg-danger-soft text-danger"
              : "border-caution bg-caution-soft text-caution",
          )}
        >
          {w.level === "danger" ? (
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          )}
          <span>
            {w.code.startsWith("friction:") && redact.on
              ? "Recurring friction on record."
              : w.message}
          </span>
        </li>
      ))}
    </ul>
  );
}
