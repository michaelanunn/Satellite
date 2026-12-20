import {
  clampEnergy,
  formatEnergy,
  isKind,
  isLane,
  isStatus,
  normalizeTags,
  type Kind,
  type Lane,
  type Status,
} from "./types";

export interface EntryExport {
  occurred_on: string;
  kind: Kind;
  energy_delta: number;
  self_betrayal_flag: boolean;
  friction_tags: string[];
  next_action: string;
  raw_notes: string;
}

export interface CardExport {
  name: string;
  handle: string;
  city: string;
  lane: Lane;
  status: Status;
  tags: string[];
  fired_count: number;
  rehire_count: number;
  /** Free-form notes from the person's page. */
  notes: string;
  entries: EntryExport[];
}

const oneLine = (s: string) => s.replace(/\s*\n\s*/g, " ").trim();
const escapeNote = (line: string) => (/^\\*#/.test(line) ? `\\${line}` : line);
const unescapeNote = (line: string) => (/^\\+#/.test(line) ? line.slice(1) : line);

/** Opens a person's own notes; log entries use "### <date> | …" headings instead. */
const NOTES_HEADING = "### Notes";

export function cardsToMarkdown(cards: readonly CardExport[], exportedOn: string): string {
  const out: string[] = [
    "# Index Cards",
    "",
    `<!-- index-cards v1 · exported ${exportedOn} -->`,
    "",
  ];
  for (const c of cards) {
    out.push(`## ${oneLine(c.name)}`);
    out.push(`- handle: ${oneLine(c.handle)}`);
    out.push(`- city: ${oneLine(c.city)}`);
    out.push(`- lane: ${c.lane}`);
    out.push(`- status: ${c.status}`);
    out.push(`- tags: ${c.tags.join(", ")}`);
    out.push(`- fired_count: ${c.fired_count}`);
    out.push(`- rehire_count: ${c.rehire_count}`);
    out.push("");
    const personNotes = c.notes.replace(/\r\n?/g, "\n").trim();
    if (personNotes) {
      out.push(NOTES_HEADING);
      out.push("");
      for (const line of personNotes.split("\n")) out.push(escapeNote(line));
      out.push("");
    }
    for (const e of c.entries) {
      out.push(
        `### ${e.occurred_on} | ${e.kind} | energy ${formatEnergy(e.energy_delta)} | self_betrayal ${
          e.self_betrayal_flag ? "yes" : "no"
        }`,
      );
      out.push(`- friction: ${e.friction_tags.join(", ")}`);
      out.push(`- next: ${oneLine(e.next_action)}`);
      out.push("");
      const notes = e.raw_notes.replace(/\r\n?/g, "\n").trimEnd();
      if (notes) {
        for (const line of notes.split("\n")) out.push(escapeNote(line));
        out.push("");
      }
    }
  }
  return out.join("\n");
}

const splitList = (v: string) => normalizeTags(v.split(","));
const toCount = (v: string) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export interface ParsedMarkdown {
  cards: CardExport[];
  warnings: string[];
}

export function parseCardsMarkdown(md: string): ParsedMarkdown {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const cards: CardExport[] = [];
  const warnings: string[] = [];
  let card: CardExport | null = null;
  let entry: EntryExport | null = null;
  let notes: string[] = [];
  let mode: "none" | "cardMeta" | "cardNotes" | "entryMeta" | "notes" = "none";
  let cardNotes: string[] = [];

  const flushEntry = () => {
    if (card && entry) {
      entry.raw_notes = notes.join("\n").trim();
      card.entries.push(entry);
    }
    entry = null;
    notes = [];
  };
  const flushCardNotes = () => {
    if (card && cardNotes.length > 0) card.notes = cardNotes.join("\n").trim().slice(0, 20000);
    cardNotes = [];
  };
  const flushCard = () => {
    flushEntry();
    flushCardNotes();
    if (card) cards.push(card);
    card = null;
  };

  for (const line of lines) {
    const h2 = /^## +(.+?)\s*$/.exec(line);
    const h3 = /^### +(.+?)\s*$/.exec(line);
    if (h2) {
      flushCard();
      card = {
        name: (h2[1] ?? "").slice(0, 200),
        handle: "",
        city: "",
        lane: "social",
        status: "prospect",
        tags: [],
        fired_count: 0,
        rehire_count: 0,
        notes: "",
        entries: [],
      };
      mode = "cardMeta";
      continue;
    }
    if (card && line.trimEnd() === NOTES_HEADING) {
      flushEntry();
      flushCardNotes();
      mode = "cardNotes";
      continue;
    }
    if (h3 && card) {
      flushEntry();
      flushCardNotes();
      const parts = (h3[1] ?? "").split("|").map((p) => p.trim());
      const date = parts[0] ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
        warnings.push(`Skipped an entry for ${card.name}: "${date}" is not a date (YYYY-MM-DD).`);
        mode = "none";
        continue;
      }
      const kind = parts[1] ?? "";
      const energy = /(-?\+?\d+)/.exec(parts[2] ?? "");
      entry = {
        occurred_on: date,
        kind: isKind(kind) ? kind : "other",
        energy_delta: clampEnergy(Number.parseInt((energy?.[1] ?? "0").replace("+", ""), 10)),
        self_betrayal_flag: /\b(yes|true)\b/i.test(parts[3] ?? ""),
        friction_tags: [],
        next_action: "",
        raw_notes: "",
      };
      mode = "entryMeta";
      continue;
    }

    if (mode === "cardMeta" && card) {
      const m = /^- ([a-z_]+):\s*(.*)$/.exec(line);
      if (!m) continue;
      const key = m[1] ?? "";
      const value = (m[2] ?? "").trim();
      if (key === "handle") card.handle = value.slice(0, 200);
      else if (key === "city") card.city = value.slice(0, 200);
      else if (key === "tags") card.tags = splitList(value);
      else if (key === "fired_count") card.fired_count = toCount(value);
      else if (key === "rehire_count") card.rehire_count = toCount(value);
      else if (key === "lane") {
        if (isLane(value)) card.lane = value;
        else warnings.push(`${card.name}: unknown lane "${value}", filed under social.`);
      } else if (key === "status") {
        if (isStatus(value)) card.status = value;
        else warnings.push(`${card.name}: unknown status "${value}", set to prospect.`);
      }
      continue;
    }

    if (mode === "cardNotes") {
      cardNotes.push(unescapeNote(line));
      continue;
    }

    if (mode === "entryMeta" && entry) {
      const m = /^- (friction|next):\s*(.*)$/.exec(line);
      if (m) {
        const value = (m[2] ?? "").trim();
        if (m[1] === "friction") entry.friction_tags = splitList(value);
        else entry.next_action = value.slice(0, 2000);
        continue;
      }
      mode = "notes";
      if (line.trim() === "") continue;
    }

    if (mode === "notes" && entry) notes.push(unescapeNote(line));
  }
  flushCard();
  return { cards, warnings };
}
