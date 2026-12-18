import type { FrictionTagCount, Status } from "./types";

export type WarningLevel = "danger" | "caution";

export interface PatternWarning {
  level: WarningLevel;
  code: string;
  message: string;
}

export interface PatternInput {
  status: Status;
  fired_count: number;
  rehire_count: number;
  friction: readonly FrictionTagCount[];
  self_betrayal_count: number;
}

/** A friction tag counts as a pattern once it shows up this many times. */
export const RECURRING_THRESHOLD = 2;

const times = (n: number) => (n === 1 ? "once" : `${n} times`);

/** History and pattern warnings shown whenever a card is opened or picked. */
export function buildWarnings(input: PatternInput): PatternWarning[] {
  const out: PatternWarning[] = [];

  if (input.status === "fired_blocked") {
    out.push({
      level: "danger",
      code: "currently_fired",
      message: `Currently fired / blocked (${times(Math.max(1, input.fired_count))} in total).`,
    });
  } else if (input.fired_count > 0) {
    out.push({
      level: "danger",
      code: "prior_firing",
      message: `Fired or blocked ${times(input.fired_count)} before.`,
    });
  }

  if (input.rehire_count > 0) {
    out.push({
      level: "caution",
      code: "re_entry",
      message: `Let back in ${times(input.rehire_count)} after being fired or blocked.`,
    });
  }

  if (input.status === "closure_pending") {
    out.push({ level: "caution", code: "closure_pending", message: "Closure is still pending." });
  }

  const recurring = input.friction
    .filter((f) => f.occurrences >= RECURRING_THRESHOLD)
    .sort((a, b) => b.occurrences - a.occurrences || a.tag.localeCompare(b.tag));
  for (const f of recurring) {
    out.push({
      level: f.occurrences >= 3 ? "danger" : "caution",
      code: `friction:${f.tag}`,
      message: `Recurring friction: ${f.tag} (×${f.occurrences}).`,
    });
  }

  if (input.self_betrayal_count >= 2) {
    out.push({
      level: "caution",
      code: "self_betrayal",
      message: `You agreed when you didn't want to ${times(input.self_betrayal_count)}.`,
    });
  }

  return out;
}
