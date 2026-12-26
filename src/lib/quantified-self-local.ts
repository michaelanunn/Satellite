import { cleanLine, emptyDay, type QuantifiedDay } from "@/lib/core/quantified-self";

const KEY = "satellite-quantified-self-v1";

function readAll(): Record<string, QuantifiedDay> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { days?: Record<string, QuantifiedDay> };
    if (!parsed.days || typeof parsed.days !== "object") return {};
    const days: Record<string, QuantifiedDay> = {};
    for (const [date, day] of Object.entries(parsed.days)) {
      if (!day || typeof day !== "object") continue;
      days[date] = {
        ...emptyDay(date),
        food: Array.isArray(day.food) ? day.food.filter((item) => typeof item === "string") : [],
        actions: Array.isArray(day.actions)
          ? day.actions.filter((item) => typeof item === "string")
          : [],
        milestones: Array.isArray(day.milestones)
          ? day.milestones.filter((item) => typeof item === "string")
          : [],
        sleepHours:
          typeof day.sleepHours === "number" && Number.isFinite(day.sleepHours)
            ? day.sleepHours
            : null,
        mood: typeof day.mood === "string" ? day.mood : "",
        appearance: typeof day.appearance === "string" ? day.appearance : "",
      };
    }
    return days;
  } catch {
    return {};
  }
}

function writeAll(days: Record<string, QuantifiedDay>) {
  localStorage.setItem(KEY, JSON.stringify({ days }));
}

export function readQuantifiedDay(date: string): QuantifiedDay {
  return readAll()[date] ?? emptyDay(date);
}

export function readQuantifiedDays(dates: readonly string[]): QuantifiedDay[] {
  const days = readAll();
  return dates.map((date) => days[date] ?? emptyDay(date));
}

export function writeQuantifiedDay(day: QuantifiedDay) {
  const days = readAll();
  days[day.date] = {
    ...day,
    food: day.food.map(cleanLine).filter(Boolean),
    actions: day.actions.map(cleanLine).filter(Boolean),
    milestones: day.milestones.map(cleanLine).filter(Boolean),
    mood: cleanLine(day.mood),
    appearance: cleanLine(day.appearance),
  };
  writeAll(days);
}
