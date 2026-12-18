import type { Lane, Status } from "./types";
import { LANES } from "./types";

export interface AuditRow {
  person_id: string;
  name: string;
  handle: string;
  lane: Lane;
  status: Status;
  interaction_count: number;
  energy_total: number;
  /** Sum of energy deltas, each halved for every 30 days of age. */
  weighted_energy: number;
  self_betrayal_count: number;
  last_interaction_on: string | null;
}

/** How strongly a lane's energy counts in the audit. Closer lanes count more. */
export const LANE_WEIGHTS: Record<Lane, number> = {
  family: 1.5,
  cofounder: 1.5,
  dating: 1.25,
  social: 1,
  industry: 0.75,
  sales: 0.75,
};

export type AuditVerdict =
  "inner_circle_drain" | "promote_candidate" | "drain" | "charge" | "neutral";

export const VERDICT_LABELS: Record<AuditVerdict, string> = {
  inner_circle_drain: "Inner circle, but draining",
  promote_candidate: "Inner-circle candidate",
  drain: "Draining",
  charge: "Energising",
  neutral: "Neutral",
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function auditScore(row: Pick<AuditRow, "weighted_energy" | "lane">): number {
  return round2(row.weighted_energy * LANE_WEIGHTS[row.lane]);
}

export function auditVerdict(row: AuditRow): AuditVerdict {
  const score = auditScore(row);
  if (score < 0 && row.status === "inner_circle") return "inner_circle_drain";
  if (
    score >= 2 &&
    row.interaction_count >= 2 &&
    (row.status === "prospect" || row.status === "interviewing" || row.status === "active")
  ) {
    return "promote_candidate";
  }
  if (score < 0) return "drain";
  if (score > 0) return "charge";
  return "neutral";
}

export interface LaneRollup {
  lane: Lane;
  score: number;
  people: number;
  interactions: number;
}

export function laneRollup(rows: readonly AuditRow[]): LaneRollup[] {
  return LANES.map((lane) => {
    const mine = rows.filter((r) => r.lane === lane);
    return {
      lane,
      score: round2(mine.reduce((sum, r) => sum + auditScore(r), 0)),
      people: mine.length,
      interactions: mine.reduce((sum, r) => sum + r.interaction_count, 0),
    };
  });
}
