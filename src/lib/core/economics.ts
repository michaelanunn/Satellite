/** Month rings, cash-flow totals, and stacked project spans. No DOM or React here. */

import { isMonth } from "@/lib/core/world";

export const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const ECONOMY_KINDS = ["income", "expense"] as const;
export type EconomyKind = (typeof ECONOMY_KINDS)[number];

export const STAT_FILTERS = [
  "income-by-month",
  "expense-by-month",
  "net-by-month",
  "income-by-source",
  "expense-by-source",
] as const;
export type StatFilter = (typeof STAT_FILTERS)[number];

export const STAT_FILTER_LABELS: Record<StatFilter, string> = {
  "income-by-month": "Money made each month",
  "expense-by-month": "Money spent each month",
  "net-by-month": "Net cash flow each month",
  "income-by-source": "Cash flow in by source",
  "expense-by-source": "Expenses by source",
};

export interface EconomyEntry {
  id: string;
  month: string;
  kind: EconomyKind;
  amount: number;
  source: string;
  goal_id: string | null;
  note: string;
  created_at: string;
}

export interface EconomyEntryInput {
  month: string;
  kind: EconomyKind;
  amount: number;
  source: string;
  goal_id: string | null;
  note: string;
}

export interface EconomySpan {
  id: string;
  goal_id: string | null;
  person_id: string | null;
  start_month: string;
  end_month: string;
  layer: number;
  color: number;
}

export function spanKey(span: Pick<EconomySpan, "goal_id" | "person_id">): string {
  if (span.person_id) return `person:${span.person_id}`;
  return `project:${span.goal_id ?? ""}`;
}

export interface MonthMoney {
  month: string;
  income: number;
  expense: number;
  net: number;
}

export interface SourceMoney {
  source: string;
  amount: number;
}

export function monthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

export function parseMonth(month: string): { year: number; monthIndex: number } | null {
  if (!isMonth(month)) return null;
  return { year: Number(month.slice(0, 4)), monthIndex: Number(month.slice(5, 7)) - 1 };
}

export function addMonths(month: string, delta: number): string {
  const parsed = parseMonth(month);
  if (!parsed) return month;
  const n = parsed.year * 12 + parsed.monthIndex + delta;
  return monthKey(Math.floor(n / 12), ((n % 12) + 12) % 12);
}

export function monthsInclusive(start: string, end: string): string[] {
  if (!isMonth(start) || !isMonth(end) || end < start) return [];
  const out: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    out.push(cursor);
    cursor = addMonths(cursor, 1);
    if (out.length > 240) break;
  }
  return out;
}

export function spanCovers(span: EconomySpan, month: string): boolean {
  return span.start_month <= month && month <= span.end_month;
}

/** Later layers sit on top of earlier slime; a month with one project stays at floor level. */
export function slimeForMonth(spans: readonly EconomySpan[], month: string): EconomySpan[] {
  return spans.filter((span) => spanCovers(span, month)).sort((a, b) => a.layer - b.layer);
}

export function nextLayer(spans: readonly EconomySpan[]): number {
  return spans.reduce((max, span) => Math.max(max, span.layer), -1) + 1;
}

export function cleanAmount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.max(0, value) * 100) / 100;
}

export function cleanSource(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, 80);
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function monthMoney(entries: readonly EconomyEntry[], month: string): MonthMoney {
  let income = 0;
  let expense = 0;
  for (const entry of entries) {
    if (entry.month !== month) continue;
    if (entry.kind === "income") income += entry.amount;
    else expense += entry.amount;
  }
  return { month, income, expense, net: income - expense };
}

export function yearMonths(year: number): string[] {
  return MONTH_LABELS.map((_, i) => monthKey(year, i));
}

export function yearMoney(entries: readonly EconomyEntry[], year: number): MonthMoney[] {
  return yearMonths(year).map((month) => monthMoney(entries, month));
}

export function yearTotals(entries: readonly EconomyEntry[], year: number): MonthMoney {
  return yearMonths(year).reduce(
    (acc, month) => {
      const row = monthMoney(entries, month);
      return {
        month: String(year),
        income: acc.income + row.income,
        expense: acc.expense + row.expense,
        net: acc.net + row.net,
      };
    },
    { month: String(year), income: 0, expense: 0, net: 0 },
  );
}

export function sourceTotals(
  entries: readonly EconomyEntry[],
  year: number,
  kind: EconomyKind,
): SourceMoney[] {
  const map = new Map<string, number>();
  for (const entry of entries) {
    if (entry.kind !== kind || !entry.month.startsWith(`${year}-`)) continue;
    const source = entry.source || "Unspecified";
    map.set(source, (map.get(source) ?? 0) + entry.amount);
  }
  return [...map.entries()]
    .map(([source, amount]) => ({ source, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export const LIFE_YEARS = 90;

export interface EconomyProfile {
  first_year: number;
  age: number;
  starting_cash: number;
  past_notes: string;
  setup_done: boolean;
}

export const EMPTY_PROFILE: EconomyProfile = {
  first_year: new Date().getFullYear(),
  age: 0,
  starting_cash: 0,
  past_notes: "",
  setup_done: false,
};

export function lifeEndYear(firstYear: number): number {
  return firstYear + LIFE_YEARS - 1;
}

export function clampYear(year: number, firstYear: number): number {
  return Math.min(lifeEndYear(firstYear), Math.max(firstYear, Math.round(year)));
}

export function lifeYears(firstYear: number): number[] {
  const years: number[] = [];
  for (let year = firstYear; year <= lifeEndYear(firstYear); year++) years.push(year);
  return years;
}

export function visibleYears(focusYear: number, firstYear: number, pad = 1): number[] {
  const start = clampYear(focusYear, firstYear);
  const years: number[] = [];
  for (let year = start - pad; year <= start + pad; year++) {
    if (year >= firstYear && year <= lifeEndYear(firstYear)) years.push(year);
  }
  return years;
}

export function birthYearFromAge(age: number, nowYear = new Date().getFullYear()): number {
  return nowYear - Math.max(0, Math.round(age));
}

export function yearRange(focusYear: number, pad = 3): number[] {
  const years: number[] = [];
  for (let year = focusYear - pad; year <= focusYear + pad; year++) years.push(year);
  return years;
}
