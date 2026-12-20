import {
  ATTENTION_STATUSES,
  PERSON_NOTES_MAX,
  STATUSES,
  isLane,
  isStatus,
  normalizeTags,
  type FrictionTagCount,
  type Lane,
  type Person,
  type PersonHistory,
  type PersonInput,
  type PersonMatch,
  type Status,
  type StatusEvent,
} from "@/lib/core/types";
import type { Database } from "@/integrations/supabase/types";
import { fail, type Db } from "./client";

const COLS =
  "id,name,handle,city,lane,status,rehire_count,fired_count,tags,group_id,size,ring,notes,last_interaction_on,created_at,updated_at";

interface PersonRow {
  id: string;
  name: string;
  handle: string;
  city: string;
  lane: string;
  status: string;
  rehire_count: number;
  fired_count: number;
  tags: string[];
  group_id: string | null;
  size: number;
  ring: number;
  notes: string;
  last_interaction_on: string | null;
  created_at: string;
  updated_at: string;
}

function toPerson(r: PersonRow): Person {
  return {
    ...r,
    lane: isLane(r.lane) ? r.lane : "social",
    status: isStatus(r.status) ? r.status : "prospect",
  };
}

function cleanInput(input: PersonInput) {
  return {
    name: input.name.trim().slice(0, 200),
    handle: input.handle.trim().slice(0, 200),
    city: input.city.trim().slice(0, 200),
    lane: input.lane,
    status: input.status,
    tags: normalizeTags(input.tags),
  };
}

export interface PeopleFilter {
  q: string;
  lane: Lane | null;
  statuses: readonly Status[] | null;
  page: number;
  pageSize: number;
}

/** Characters with meaning in the Data API filter grammar are dropped from search text. */
export function sanitizeSearch(q: string): string {
  return q
    .replace(/[^\p{L}\p{N} _@.'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export async function listPeople(
  db: Db,
  filter: PeopleFilter,
): Promise<{ rows: Person[]; total: number }> {
  const from = Math.max(0, (filter.page - 1) * filter.pageSize);
  let query = db.from("people").select(COLS, { count: "exact" });
  const q = sanitizeSearch(filter.q);
  if (q) {
    query = query.or(
      `name.ilike.%${q}%,handle.ilike.%${q}%,city.ilike.%${q}%,tags.cs.{"${q.toLowerCase()}"}`,
    );
  }
  if (filter.lane) query = query.eq("lane", filter.lane);
  if (filter.statuses && filter.statuses.length > 0)
    query = query.in("status", [...filter.statuses]);
  const { data, error, count } = await query
    .order("updated_at", { ascending: false })
    .order("id")
    .range(from, from + filter.pageSize - 1);
  if (error) fail("Could not load cards", error);
  return { rows: (data ?? []).map(toPerson), total: count ?? 0 };
}

/** Every card, read page by page (the Data API caps a single response). */
export async function listAllPeople(db: Db): Promise<Person[]> {
  const out: Person[] = [];
  const size = 500;
  for (;;) {
    const { data, error } = await db
      .from("people")
      .select(COLS)
      .order("name")
      .order("id")
      .range(out.length, out.length + size - 1);
    if (error) fail("Could not load cards", error);
    const rows = data ?? [];
    out.push(...rows.map(toPerson));
    if (rows.length === 0 || rows.length < size) return out;
  }
}

export async function getPerson(db: Db, id: string): Promise<Person | null> {
  const { data, error } = await db.from("people").select(COLS).eq("id", id).maybeSingle();
  if (error) fail("Could not load the card", error);
  return data ? toPerson(data) : null;
}

export async function createPerson(
  db: Db,
  input: PersonInput,
  counts?: { fired_count: number; rehire_count: number },
): Promise<Person> {
  const row = cleanInput(input);
  if (!row.name) throw new Error("A card needs a name.");
  const { data, error } = await db
    .from("people")
    .insert(counts ? { ...row, ...counts } : row)
    .select(COLS)
    .single();
  if (error || !data) fail("Could not create the card", error);
  return toPerson(data);
}

export async function updatePerson(
  db: Db,
  id: string,
  patch: Partial<PersonInput> & { rehire_count?: number; notes?: string },
): Promise<Person> {
  const row: Database["public"]["Tables"]["people"]["Update"] = {};
  if (patch.name !== undefined) {
    const name = patch.name.trim().slice(0, 200);
    if (!name) throw new Error("A card needs a name.");
    row.name = name;
  }
  if (patch.handle !== undefined) row.handle = patch.handle.trim().slice(0, 200);
  if (patch.city !== undefined) row.city = patch.city.trim().slice(0, 200);
  if (patch.lane !== undefined) row.lane = patch.lane;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.tags !== undefined) row.tags = normalizeTags(patch.tags);
  if (patch.notes !== undefined) row.notes = patch.notes.slice(0, PERSON_NOTES_MAX);
  if (patch.rehire_count !== undefined)
    row.rehire_count = Math.max(0, Math.round(patch.rehire_count));
  const { data, error } = await db.from("people").update(row).eq("id", id).select(COLS).single();
  if (error || !data) fail("Could not save the card", error);
  return toPerson(data);
}

export async function deletePerson(db: Db, id: string): Promise<void> {
  const { error } = await db.from("people").delete().eq("id", id);
  if (error) fail("Could not delete the card", error);
}

/** Fuzzy match on name and handle, best first. Used for the picker and duplicate checks. */
export async function searchPeople(db: Db, q: string, limit = 8): Promise<PersonMatch[]> {
  const text = q.trim();
  if (text.length < 2) return [];
  const { data, error } = await db.rpc("search_people", { p_query: text, p_limit: limit });
  if (error) fail("Search failed", error);
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    handle: r.handle,
    city: r.city,
    lane: isLane(r.lane) ? r.lane : "social",
    status: isStatus(r.status) ? r.status : "prospect",
    rehire_count: r.rehire_count,
    fired_count: r.fired_count,
    tags: r.tags ?? [],
    score: r.score,
  }));
}

export async function countByStatus(db: Db): Promise<Record<Status, number>> {
  const counts = await Promise.all(
    STATUSES.map(async (status) => {
      const { count, error } = await db
        .from("people")
        .select("id", { count: "exact", head: true })
        .eq("status", status);
      if (error) fail("Could not count cards", error);
      return [status, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(counts) as Record<Status, number>;
}

export const QUEUE_PAGE_SIZE = 200;

/** Triage queue: one status, or everything with closure-pending and fired/blocked first. */
export async function listQueue(
  db: Db,
  status: Status | null,
): Promise<{ rows: Person[]; total: number }> {
  const base: PeopleFilter = {
    q: "",
    lane: null,
    statuses: null,
    page: 1,
    pageSize: QUEUE_PAGE_SIZE,
  };
  if (status) return listPeople(db, { ...base, statuses: [status] });
  const rest = STATUSES.filter((s) => !ATTENTION_STATUSES.includes(s));
  const [attention, others] = await Promise.all([
    listPeople(db, { ...base, statuses: ATTENTION_STATUSES }),
    listPeople(db, { ...base, statuses: rest }),
  ]);
  const rank = (s: Status) => {
    const i = ATTENTION_STATUSES.indexOf(s);
    return i === -1 ? ATTENTION_STATUSES.length : i;
  };
  const sorted = [...attention.rows].sort((a, b) => rank(a.status) - rank(b.status));
  return { rows: [...sorted, ...others.rows], total: attention.total + others.total };
}

export async function getPersonHistory(db: Db, personId: string): Promise<PersonHistory> {
  const [events, friction, stats] = await Promise.all([
    db
      .from("status_events")
      .select("id,from_status,to_status,created_at")
      .eq("person_id", personId)
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("person_friction_tags")
      .select("tag,occurrences,last_seen")
      .eq("person_id", personId)
      .order("occurrences", { ascending: false })
      .limit(100),
    db
      .from("person_stats")
      .select("interaction_count,energy_total,self_betrayal_count")
      .eq("person_id", personId)
      .maybeSingle(),
  ]);
  if (events.error) fail("Could not load status history", events.error);
  if (friction.error) fail("Could not load friction patterns", friction.error);
  if (stats.error) fail("Could not load card totals", stats.error);

  const eventRows: StatusEvent[] = [];
  for (const e of events.data ?? []) {
    if (!isStatus(e.to_status)) continue;
    eventRows.push({
      id: e.id,
      from_status: isStatus(e.from_status) ? e.from_status : null,
      to_status: e.to_status,
      created_at: e.created_at,
    });
  }
  const frictionRows: FrictionTagCount[] = [];
  for (const f of friction.data ?? []) {
    if (!f.tag) continue;
    frictionRows.push({ tag: f.tag, occurrences: f.occurrences ?? 0, last_seen: f.last_seen });
  }
  return {
    events: eventRows,
    friction: frictionRows,
    stats: {
      interaction_count: stats.data?.interaction_count ?? 0,
      energy_total: stats.data?.energy_total ?? 0,
      self_betrayal_count: stats.data?.self_betrayal_count ?? 0,
    },
  };
}
