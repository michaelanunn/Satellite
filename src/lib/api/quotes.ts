import { QUOTE_AUTHOR_MAX, QUOTE_MAX, type Quote } from "@/lib/core/home";
import { fail, type Db } from "./client";

export async function listQuotes(db: Db): Promise<Quote[]> {
  const { data, error } = await db
    .from("quotes")
    .select("id,body,author")
    .order("created_at")
    .order("id")
    .limit(500);
  if (error) fail("Could not load your quotes", error);
  return data ?? [];
}

export async function addQuote(db: Db, body: string, author: string): Promise<void> {
  const clean = body.trim().slice(0, QUOTE_MAX);
  if (!clean) throw new Error("Write the quote first.");
  const { error } = await db.from("quotes").insert({
    body: clean,
    author: author.replace(/\s+/g, " ").trim().slice(0, QUOTE_AUTHOR_MAX),
  });
  if (error) fail("Could not add the quote", error);
}

export async function removeQuote(db: Db, id: string): Promise<void> {
  const { error } = await db.from("quotes").delete().eq("id", id);
  if (error) fail("Could not remove the quote", error);
}
