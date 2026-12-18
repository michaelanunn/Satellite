import { Link, createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LaneBadge, StatusBadge } from "@/components/badges";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { AUDIT_WINDOWS } from "@/lib/api/audit";
import {
  LANE_WEIGHTS,
  VERDICT_LABELS,
  auditScore,
  auditVerdict,
  laneRollup,
  type AuditVerdict,
} from "@/lib/core/audit";
import { LANE_LABELS, formatEnergy } from "@/lib/core/types";
import { formatDay } from "@/lib/format";
import { auditQuery } from "@/lib/queries";
import { useRedact } from "@/hooks/use-redact";
import { cn } from "@/lib/utils";

const parseDays = (v: number | undefined): number =>
  (AUDIT_WINDOWS as readonly number[]).includes(v ?? 0) ? (v ?? 90) : 90;

export const Route = createFileRoute("/_authenticated/audit")({
  validateSearch: (s: Record<string, unknown>): { days?: number } => {
    const days = Number(s["days"]);
    return Number.isFinite(days) && days > 0 ? { days } : {};
  },
  loaderDeps: ({ search }) => ({ days: parseDays(search.days) }),
  head: () => ({
    meta: [
      { title: "Energy & inner-circle audit — Index Cards" },
      {
        name: "description",
        content: "Who gives you energy and who drains it, weighted by recency and lane.",
      },
      { property: "og:title", content: "Energy & inner-circle audit — Index Cards" },
      {
        property: "og:description",
        content: "Who gives you energy and who drains it, weighted by recency and lane.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(auditQuery(deps.days)),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: AuditPage,
});

const VERDICT_TONE: Record<AuditVerdict, string> = {
  inner_circle_drain: "bg-danger text-primary-foreground",
  promote_candidate: "bg-positive text-primary-foreground",
  drain: "bg-danger-soft text-danger",
  charge: "bg-positive-soft text-positive",
  neutral: "bg-secondary text-muted-foreground",
};

const signed = (n: number) => (n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2));

function AuditPage() {
  const days = parseDays(Route.useSearch().days);
  const { data } = useSuspenseQuery(auditQuery(days));
  const redact = useRedact();

  const rows = data
    .map((r) => ({ ...r, score: auditScore(r), verdict: auditVerdict(r) }))
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name));
  const lanes = laneRollup(data);
  const maxLane = Math.max(1, ...lanes.map((l) => Math.abs(l.score)));
  const decisions = rows.filter(
    (r) => r.verdict === "inner_circle_drain" || r.verdict === "promote_candidate",
  );

  return (
    <>
      <PageHeader
        title="Energy & inner-circle audit"
        lead="Recent entries count most: an entry's energy halves every 30 days, then is multiplied by its lane's weight."
      >
        <div className="flex gap-1" role="group" aria-label="Time window">
          {AUDIT_WINDOWS.map((d) => (
            <Link
              key={d}
              to="/audit"
              search={{ days: d }}
              aria-current={d === days ? "true" : undefined}
              className={cn(
                "rounded-sm border px-2.5 py-1 font-mono text-xs",
                d === days
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card hover:bg-accent",
              )}
            >
              {d} days
            </Link>
          ))}
        </div>
      </PageHeader>

      {rows.length === 0 ? (
        <div className="index-card p-8 text-center text-sm text-muted-foreground">
          No entries in the last {days} days. Log a debrief and it will show up here.
        </div>
      ) : (
        <div className="grid gap-6">
          <section className="index-card p-5">
            <h2 className="font-display text-xl">By lane</h2>
            <ul className="mt-4 grid gap-2.5">
              {lanes.map((l) => (
                <li
                  key={l.lane}
                  className="grid grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm"
                >
                  <span>
                    {LANE_LABELS[l.lane]}{" "}
                    <span className="font-mono text-xs text-muted-foreground">
                      ×{LANE_WEIGHTS[l.lane]}
                    </span>
                  </span>
                  <div className="relative h-4 rounded-sm bg-secondary" aria-hidden="true">
                    <span className="absolute inset-y-0 left-1/2 w-px bg-input" />
                    <span
                      className={cn(
                        "absolute inset-y-0.5 rounded-sm",
                        l.score >= 0 ? "left-1/2 bg-positive" : "right-1/2 bg-danger",
                      )}
                      style={{ width: `${(Math.abs(l.score) / maxLane) * 50}%` }}
                    />
                  </div>
                  <span className="text-right font-mono text-xs">
                    {signed(l.score)}
                    <span className="block text-muted-foreground">
                      {l.people} {l.people === 1 ? "person" : "people"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {decisions.length > 0 && (
            <section className="index-card p-5">
              <h2 className="font-display text-xl">Worth a decision</h2>
              <ul className="mt-3 grid gap-2">
                {decisions.map((r) => (
                  <li key={r.person_id} className="flex flex-wrap items-center gap-2 text-sm">
                    <span
                      className={cn(
                        "rounded-sm px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wide",
                        VERDICT_TONE[r.verdict],
                      )}
                    >
                      {VERDICT_LABELS[r.verdict]}
                    </span>
                    <Link
                      to="/cards/$personId"
                      params={{ personId: r.person_id }}
                      className="font-medium underline underline-offset-2"
                    >
                      {redact.name(r.person_id, r.name)}
                    </Link>
                    <span className="font-mono text-xs text-muted-foreground">
                      score {signed(r.score)} over {r.interaction_count} entries
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="index-card overflow-x-auto">
            <table className="w-full min-w-[44rem] text-sm">
              <caption className="px-5 pt-5 pb-3 text-left font-display text-xl">
                Everyone, biggest drain first
              </caption>
              <thead>
                <tr className="border-y border-border text-left font-mono text-xs uppercase tracking-wide text-muted-foreground">
                  <th scope="col" className="px-5 py-2 font-medium">
                    Person
                  </th>
                  <th scope="col" className="px-2 py-2 font-medium">
                    Lane / status
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">
                    Entries
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">
                    Raw
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">
                    Score
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">
                    Self-betrayals
                  </th>
                  <th scope="col" className="px-5 py-2 font-medium">
                    Last entry
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.person_id} className="border-b border-border last:border-b-0">
                    <th scope="row" className="px-5 py-2 text-left font-normal">
                      <Link
                        to="/cards/$personId"
                        params={{ personId: r.person_id }}
                        className="font-medium hover:underline"
                      >
                        {redact.name(r.person_id, r.name)}
                      </Link>
                      <span
                        className={cn(
                          "ml-2 rounded-sm px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-wide",
                          VERDICT_TONE[r.verdict],
                        )}
                      >
                        {VERDICT_LABELS[r.verdict]}
                      </span>
                    </th>
                    <td className="px-2 py-2">
                      <span className="flex flex-wrap gap-1">
                        <LaneBadge lane={r.lane} />
                        <StatusBadge status={r.status} />
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right font-mono">{r.interaction_count}</td>
                    <td className="px-2 py-2 text-right font-mono">
                      {formatEnergy(r.energy_total)}
                    </td>
                    <td
                      className={cn(
                        "px-2 py-2 text-right font-mono font-semibold",
                        r.score < 0 ? "text-danger" : r.score > 0 ? "text-positive" : "",
                      )}
                    >
                      {signed(r.score)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono">{r.self_betrayal_count}</td>
                    <td className="px-5 py-2 font-mono text-xs text-muted-foreground">
                      {formatDay(r.last_interaction_on)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </>
  );
}
