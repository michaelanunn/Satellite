// Domain model shared by every client (web today, Expo later). No DOM or React here.

export const LANES = ["cofounder", "sales", "industry", "dating", "social", "family"] as const;
export type Lane = (typeof LANES)[number];

export const STATUSES = [
  "prospect",
  "interviewing",
  "active",
  "inner_circle",
  "cooling_off",
  "fired_blocked",
  "closure_pending",
] as const;
export type Status = (typeof STATUSES)[number];

export const KINDS = ["call", "date", "interview", "encounter", "other"] as const;
export type Kind = (typeof KINDS)[number];

export const ENERGY_VALUES = [-2, -1, 0, 1, 2] as const;

export const LANE_LABELS: Record<Lane, string> = {
  cofounder: "Cofounder",
  sales: "Sales",
  industry: "Industry",
  dating: "Dating",
  social: "Social",
  family: "Family",
};

export const STATUS_LABELS: Record<Status, string> = {
  prospect: "Prospect",
  interviewing: "Interviewing",
  active: "Active",
  inner_circle: "Inner circle",
  cooling_off: "Cooling off",
  fired_blocked: "Incompatible",
  closure_pending: "Closure pending",
};

export const KIND_LABELS: Record<Kind, string> = {
  call: "Call",
  date: "Date",
  interview: "Interview",
  encounter: "Chance encounter",
  other: "Other",
};

/** Statuses the triage queue surfaces first, in priority order. */
export const ATTENTION_STATUSES: readonly Status[] = ["closure_pending", "fired_blocked"];

export const SUGGESTED_FRICTION_TAGS = [
  "dishonesty",
  "coldness",
  "poor boundaries",
  "flakiness",
  "pressure",
  "disrespect",
] as const;

export const PERSON_NOTES_MAX = 20000;

/** Similarity (0-1) at or above which an existing card is flagged as a likely duplicate. */
export const DUPLICATE_SCORE = 0.5;

export interface Person {
  id: string;
  name: string;
  handle: string;
  city: string;
  lane: Lane;
  status: Status;
  rehire_count: number;
  fired_count: number;
  tags: string[];
  /** The group (ecosystem) this person sits in, if any. */
  group_id: string | null;
  /** Blob size on the World page, 1-10. */
  size: number;
  /** Decorative ring on the World page, 0 for none. */
  ring: number;
  /** Free-form notes on the person's page. */
  notes: string;
  last_interaction_on: string | null;
  created_at: string;
  updated_at: string;
}

export interface PersonInput {
  name: string;
  handle: string;
  city: string;
  lane: Lane;
  status: Status;
  tags: string[];
}

export interface PersonMatch {
  id: string;
  name: string;
  handle: string;
  city: string;
  lane: Lane;
  status: Status;
  rehire_count: number;
  fired_count: number;
  tags: string[];
  score: number;
}

export interface Interaction {
  id: string;
  person_id: string;
  occurred_on: string;
  kind: Kind;
  raw_notes: string;
  energy_delta: number;
  self_betrayal_flag: boolean;
  next_action: string;
  friction_tags: string[];
  created_at: string;
}

export interface InteractionInput {
  person_id: string;
  occurred_on: string;
  kind: Kind;
  raw_notes: string;
  energy_delta: number;
  self_betrayal_flag: boolean;
  next_action: string;
  friction_tags: string[];
}

export interface StatusEvent {
  id: string;
  from_status: Status | null;
  to_status: Status;
  created_at: string;
}

export interface FrictionTagCount {
  tag: string;
  occurrences: number;
  last_seen: string | null;
}

export interface PersonStats {
  interaction_count: number;
  energy_total: number;
  self_betrayal_count: number;
}

export interface PersonHistory {
  events: StatusEvent[];
  friction: FrictionTagCount[];
  stats: PersonStats;
}

export function isLane(v: unknown): v is Lane {
  return typeof v === "string" && (LANES as readonly string[]).includes(v);
}
export function isStatus(v: unknown): v is Status {
  return typeof v === "string" && (STATUSES as readonly string[]).includes(v);
}
export function isKind(v: unknown): v is Kind {
  return typeof v === "string" && (KINDS as readonly string[]).includes(v);
}

export function clampEnergy(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(-2, Math.min(2, Math.round(n)));
}

export function normalizeTag(raw: string): string {
  return raw.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 40);
}

export function normalizeTags(raw: readonly string[]): string[] {
  const out: string[] = [];
  for (const r of raw) {
    const t = normalizeTag(r);
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}

export function formatEnergy(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}
