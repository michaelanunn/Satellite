import type {
  EconomyEntry,
  EconomyEntryInput,
  EconomyProfile,
  EconomySpan,
} from "@/lib/core/economics";
import { EMPTY_PROFILE, cleanAmount, cleanSource, spanKey } from "@/lib/core/economics";
import { isMonth } from "@/lib/core/world";

const KEY = "satellite-economics-v1";

interface LocalState {
  entries: EconomyEntry[];
  spans: EconomySpan[];
  profile: EconomyProfile;
}

function empty(): LocalState {
  return { entries: [], spans: [], profile: { ...EMPTY_PROFILE } };
}

function read(): LocalState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as LocalState;
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      spans: Array.isArray(parsed.spans)
        ? parsed.spans.map((span) => ({
            ...span,
            goal_id: span.goal_id ?? null,
            person_id: span.person_id ?? null,
          }))
        : [],
      profile: parsed.profile ? { ...EMPTY_PROFILE, ...parsed.profile } : { ...EMPTY_PROFILE },
    };
  } catch {
    return empty();
  }
}

function write(state: LocalState) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function localListEntries(): EconomyEntry[] {
  return read().entries;
}

export function localGetProfile(): EconomyProfile {
  return read().profile;
}

export function localSaveProfile(profile: EconomyProfile): EconomyProfile {
  const state = read();
  state.profile = profile;
  write(state);
  return profile;
}

export function localListSpans(): EconomySpan[] {
  return read().spans;
}

export function localAddEntry(input: EconomyEntryInput): EconomyEntry {
  if (!isMonth(input.month)) throw new Error("Pick a month for that entry.");
  const entry: EconomyEntry = {
    id: crypto.randomUUID(),
    month: input.month,
    kind: input.kind,
    amount: cleanAmount(input.amount),
    source: cleanSource(input.source),
    goal_id: input.goal_id,
    note: input.note.trim().slice(0, 400),
    created_at: new Date().toISOString(),
  };
  const state = read();
  state.entries = [entry, ...state.entries];
  write(state);
  return entry;
}

export function localRemoveEntry(id: string) {
  const state = read();
  state.entries = state.entries.filter((entry) => entry.id !== id);
  write(state);
}

export function localSaveSpan(span: Omit<EconomySpan, "id"> & { id?: string }): EconomySpan {
  if (!isMonth(span.start_month) || !isMonth(span.end_month) || span.end_month < span.start_month) {
    throw new Error("A project span needs a start month and an end month.");
  }
  const state = read();
  const key = spanKey(span);
  const existing = state.spans.find((row) => spanKey(row) === key);
  const saved: EconomySpan = {
    id: span.id ?? existing?.id ?? crypto.randomUUID(),
    goal_id: span.goal_id ?? null,
    person_id: span.person_id ?? null,
    start_month: span.start_month,
    end_month: span.end_month,
    layer: span.layer,
    color: span.color,
  };
  state.spans = [...state.spans.filter((row) => spanKey(row) !== key), saved];
  write(state);
  return saved;
}

export function localRemoveSpan(key: string) {
  const state = read();
  state.spans = state.spans.filter((span) => spanKey(span) !== key && span.goal_id !== key);
  write(state);
}
