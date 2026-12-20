import { cardsToMarkdown, type CardExport } from "@/lib/core/markdown";
import type { InteractionInput } from "@/lib/core/types";
import type { Db } from "./client";
import { appendInteractions, listAllInteractions } from "./interactions";
import { createPerson, listAllPeople, updatePerson } from "./people";

export async function loadCardsForExport(db: Db): Promise<CardExport[]> {
  const [people, interactions] = await Promise.all([listAllPeople(db), listAllInteractions(db)]);
  const byPerson = new Map<string, CardExport>();
  const cards = people.map((p) => {
    const card: CardExport = {
      name: p.name,
      handle: p.handle,
      city: p.city,
      lane: p.lane,
      status: p.status,
      tags: p.tags,
      fired_count: p.fired_count,
      rehire_count: p.rehire_count,
      notes: p.notes,
      entries: [],
    };
    byPerson.set(p.id, card);
    return card;
  });
  for (const i of interactions) {
    byPerson.get(i.person_id)?.entries.push({
      occurred_on: i.occurred_on,
      kind: i.kind,
      energy_delta: i.energy_delta,
      self_betrayal_flag: i.self_betrayal_flag,
      friction_tags: i.friction_tags,
      next_action: i.next_action,
      raw_notes: i.raw_notes,
    });
  }
  return cards;
}

export async function exportMarkdown(db: Db, exportedOn: string): Promise<string> {
  return cardsToMarkdown(await loadCardsForExport(db), exportedOn);
}

export interface ImportSummary {
  cardsCreated: number;
  cardsMatched: number;
  entriesAdded: number;
  entriesSkipped: number;
}

const personKey = (name: string, handle: string) =>
  `${name.trim().toLowerCase()}\u0000${handle.trim().toLowerCase()}`;
const entryKey = (personId: string, on: string, kind: string, notes: string) =>
  `${personId}\u0000${on}\u0000${kind}\u0000${notes.trim()}`;

/**
 * Adds cards and log entries from a parsed Markdown file. Cards that already exist
 * (same name and handle) are reused, and entries already in their log are skipped,
 * so importing the same file twice changes nothing. A person's notes are brought in
 * only when their page here has none.
 */
export async function importCards(db: Db, cards: readonly CardExport[]): Promise<ImportSummary> {
  const [people, interactions] = await Promise.all([listAllPeople(db), listAllInteractions(db)]);
  const known = new Map(people.map((p) => [personKey(p.name, p.handle), p.id]));
  // Notes from the file fill an empty page; notes already written here are never replaced.
  const hasNotes = new Set(people.filter((p) => p.notes.trim()).map((p) => p.id));
  const seen = new Set(
    interactions.map((i) => entryKey(i.person_id, i.occurred_on, i.kind, i.raw_notes)),
  );
  const summary: ImportSummary = {
    cardsCreated: 0,
    cardsMatched: 0,
    entriesAdded: 0,
    entriesSkipped: 0,
  };
  const toAdd: InteractionInput[] = [];

  for (const card of cards) {
    if (!card.name.trim()) continue;
    const key = personKey(card.name, card.handle);
    let personId = known.get(key);
    if (personId) {
      summary.cardsMatched += 1;
    } else {
      const created = await createPerson(
        db,
        {
          name: card.name,
          handle: card.handle,
          city: card.city,
          lane: card.lane,
          status: card.status,
          tags: card.tags,
        },
        { fired_count: card.fired_count, rehire_count: card.rehire_count },
      );
      personId = created.id;
      known.set(key, personId);
      summary.cardsCreated += 1;
    }
    if (card.notes.trim() && !hasNotes.has(personId)) {
      await updatePerson(db, personId, { notes: card.notes });
      hasNotes.add(personId);
    }
    for (const e of card.entries) {
      const k = entryKey(personId, e.occurred_on, e.kind, e.raw_notes);
      if (seen.has(k)) {
        summary.entriesSkipped += 1;
        continue;
      }
      seen.add(k);
      toAdd.push({ person_id: personId, ...e });
    }
  }
  summary.entriesAdded = await appendInteractions(db, toAdd);
  return summary;
}
