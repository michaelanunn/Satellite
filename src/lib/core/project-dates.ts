import { formatMonth, isMonth } from "@/lib/core/world";

const DAY_RE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function isProjectDay(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const match = DAY_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function isProjectDate(value: unknown): value is string {
  return typeof value === "string" && (isMonth(value) || isProjectDay(value));
}

/** Month-only values stay comparable with day values. */
export function projectDateBound(value: string, edge: "start" | "end"): string {
  if (isProjectDay(value)) return value;
  if (value.length !== 7) return value;
  if (edge === "start") return `${value}-01`;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const last = new Date(year, month, 0).getDate();
  return `${value}-${String(last).padStart(2, "0")}`;
}

export function projectSpanProblem(start: string | null, end: string | null): string | null {
  if (!start || !end) return null;
  if (projectDateBound(end, "end") < projectDateBound(start, "start"))
    return "The timeline can't end before it starts.";
  return null;
}

export function formatProjectDate(value: string | null): string {
  if (!value) return "";
  if (isProjectDay(value)) {
    const day = Number(value.slice(8, 10));
    return `${formatMonth(value.slice(0, 7))} ${day}`;
  }
  if (isMonth(value)) return formatMonth(value);
  return value;
}

export function parseProjectDate(value: string, edge: "start" | "end" = "start"): Date | undefined {
  if (!isProjectDate(value)) return undefined;
  const iso = projectDateBound(value, edge);
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  return new Date(year, month - 1, day);
}

export function toProjectDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
