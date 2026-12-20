// Thoughts kept for the next conversation, quotes, and the sticky-note wall under the goals.
// No DOM or React here.

/** Something to say to a person the next time you talk; removed once it has been said. */
export interface Thought {
  id: string;
  person_id: string;
  body: string;
  created_at: string;
}

export interface Quote {
  id: string;
  body: string;
  author: string;
}

/** A sticky note on the wall under the goals. */
export interface GoalThought {
  id: string;
  body: string;
  color: number;
  position: number;
}

export const THOUGHT_MAX = 1000;
export const QUOTE_MAX = 1000;
export const QUOTE_AUTHOR_MAX = 200;
export const GOAL_THOUGHT_MAX = 2000;
export const GROUP_DESCRIPTION_MAX = 4000;
/** The notes page is stored as one document; this caps its size as text. */
export const NOTES_DOC_MAX = 350_000;

/**
 * Who there is an unfinished conversation with: each person that has at least one thought
 * waiting, the longest-waiting first.
 */
export function openLoops<P extends { id: string }>(
  thoughts: readonly Thought[],
  people: readonly P[],
): { person: P; thoughts: Thought[] }[] {
  const byId = new Map(people.map((p) => [p.id, p]));
  const out = new Map<string, { person: P; thoughts: Thought[] }>();
  const oldestFirst = [...thoughts].sort((a, b) =>
    a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0,
  );
  for (const t of oldestFirst) {
    const person = byId.get(t.person_id);
    if (!person) continue;
    const loop = out.get(person.id);
    if (loop) loop.thoughts.push(t);
    else out.set(person.id, { person, thoughts: [t] });
  }
  return [...out.values()];
}

/** A list of hidden keys with `key` shown or hidden; keys that no longer exist are dropped. */
export function setHidden(
  hidden: readonly string[],
  key: string,
  hide: boolean,
  existing: readonly string[],
): string[] {
  const keep = hidden.filter((k) => k !== key && existing.includes(k));
  return hide && existing.includes(key) ? [...keep, key] : keep;
}

/**
 * Where a dragged sticky note lands when it is dropped on another: it takes that note's place.
 * Returns the position to save, or null when nothing moves.
 */
export function positionAfterDrop(
  ordered: readonly { id: string; position: number }[],
  dragged: string,
  target: string,
): number | null {
  const to = ordered.findIndex((n) => n.id === target);
  if (dragged === target || to === -1 || !ordered.some((n) => n.id === dragged)) return null;
  const rest = ordered.filter((n) => n.id !== dragged);
  const before = rest[to - 1];
  const after = rest[to];
  if (before && after) return (before.position + after.position) / 2;
  if (before) return before.position + 1;
  if (after) return after.position - 1;
  return null;
}

/** Milliseconds from `now` until the next midnight on this device's clock. */
export function msUntilTomorrow(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1000, next.getTime() - now.getTime());
}
