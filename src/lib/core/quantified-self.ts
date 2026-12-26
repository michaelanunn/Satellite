export interface QuantifiedDay {
  date: string;
  food: string[];
  actions: string[];
  milestones: string[];
  sleepHours: number | null;
  mood: string;
  appearance: string;
}

export function emptyDay(date: string): QuantifiedDay {
  return {
    date,
    food: [],
    actions: [],
    milestones: [],
    sleepHours: null,
    mood: "",
    appearance: "",
  };
}

export function cleanLine(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, 200);
}

/** Monday-start week containing `iso`, as seven YYYY-MM-DD dates. */
export function weekDates(iso: string): string[] {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  const weekday = date.getDay();
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  date.setDate(date.getDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, index) => {
    const next = new Date(date);
    next.setDate(date.getDate() + index);
    const y = next.getFullYear();
    const m = String(next.getMonth() + 1).padStart(2, "0");
    const d = String(next.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  });
}

export function shiftWeek(iso: string, delta: number): string {
  return shiftDay(iso, delta * 7);
}

export function shiftDay(iso: string, delta: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + delta);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
