import type { AuditRow } from "@/lib/core/audit";
import { isLane, isStatus } from "@/lib/core/types";
import { fail, type Db } from "./client";

export const AUDIT_WINDOWS = [30, 90, 180] as const;

/** Per-person energy over the last N days, summed in the database. */
export async function getEnergyAudit(db: Db, days: number): Promise<AuditRow[]> {
  const { data, error } = await db.rpc("energy_audit", { p_days: days });
  if (error) fail("Could not load the audit", error);
  return (data ?? []).map((r) => ({
    person_id: r.person_id,
    name: r.name,
    handle: r.handle,
    lane: isLane(r.lane) ? r.lane : "social",
    status: isStatus(r.status) ? r.status : "prospect",
    interaction_count: r.interaction_count,
    energy_total: r.energy_total,
    weighted_energy: Number(r.weighted_energy),
    self_betrayal_count: r.self_betrayal_count,
    last_interaction_on: r.last_interaction_on,
  }));
}
