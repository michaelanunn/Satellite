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

export function downloadText(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
