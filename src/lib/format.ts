import { format, parseISO } from "date-fns";

export function todayIso(): string {
  return format(new Date(), "yyyy-MM-dd");
}

/** Dates read like '25 December 18. */
export function formatDay(iso: string | null): string {
  if (!iso) return "—";
  try {
    return format(parseISO(iso), "''yy MMMM d");
  } catch {
    return iso;
  }
}
