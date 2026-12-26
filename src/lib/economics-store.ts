import { supabase } from "@/integrations/supabase/client";
import {
  addEconomyEntry,
  EconomicsTablesMissing,
  getEconomyProfile,
  listEconomyEntries,
  listEconomySpans,
  removeEconomyEntry,
  removeEconomySpan,
  saveEconomyProfile,
  saveEconomySpan,
} from "@/lib/api/economics";
import type {
  EconomyEntry,
  EconomyEntryInput,
  EconomyProfile,
  EconomySpan,
} from "@/lib/core/economics";
import {
  localAddEntry,
  localGetProfile,
  localListEntries,
  localListSpans,
  localRemoveEntry,
  localRemoveSpan,
  localSaveProfile,
  localSaveSpan,
} from "@/lib/economics-local";

let remoteReady: boolean | null = null;

async function remoteAvailable(): Promise<boolean> {
  if (remoteReady !== null) return remoteReady;
  try {
    await listEconomyEntries(supabase);
    await listEconomySpans(supabase);
    await getEconomyProfile(supabase);
    remoteReady = true;
  } catch (error) {
    if (error instanceof EconomicsTablesMissing) remoteReady = false;
    else throw error;
  }
  return remoteReady;
}

export async function economicsBackend(): Promise<"supabase" | "local"> {
  return (await remoteAvailable()) ? "supabase" : "local";
}

export async function loadEconomyEntries(): Promise<EconomyEntry[]> {
  return (await remoteAvailable()) ? listEconomyEntries(supabase) : localListEntries();
}

export async function loadEconomySpans(): Promise<EconomySpan[]> {
  return (await remoteAvailable()) ? listEconomySpans(supabase) : localListSpans();
}

export async function createEconomyEntry(input: EconomyEntryInput): Promise<EconomyEntry> {
  return (await remoteAvailable()) ? addEconomyEntry(supabase, input) : localAddEntry(input);
}

export async function deleteEconomyEntry(id: string): Promise<void> {
  if (await remoteAvailable()) await removeEconomyEntry(supabase, id);
  else localRemoveEntry(id);
}

export async function upsertEconomySpan(
  span: Omit<EconomySpan, "id"> & { id?: string },
): Promise<EconomySpan> {
  return (await remoteAvailable()) ? saveEconomySpan(supabase, span) : localSaveSpan(span);
}

export async function deleteEconomySpan(key: string): Promise<void> {
  if (await remoteAvailable()) await removeEconomySpan(supabase, key);
  else localRemoveSpan(key);
}

export async function loadEconomyProfile(): Promise<EconomyProfile> {
  return (await remoteAvailable()) ? getEconomyProfile(supabase) : localGetProfile();
}

export async function persistEconomyProfile(profile: EconomyProfile): Promise<EconomyProfile> {
  return (await remoteAvailable())
    ? saveEconomyProfile(supabase, profile)
    : localSaveProfile(profile);
}
