export interface MemoryGroup {
  id: string;
  name: string;
  color: number;
}

export interface Memory {
  id: string;
  line: string;
  notes: string;
  group_id: string | null;
  created_at: string;
}

export interface ImageryBoard {
  groups: MemoryGroup[];
  memories: Memory[];
  note_order: string[];
  hidden: string[];
  orbit_name: string;
}

export const MEMORY_LINE_MAX = 200;
export const MEMORY_NOTES_MAX = 20000;
export const MEMORY_GROUP_MAX = 80;
export const IMAGERY_ORBIT_KEY = "orbit";
export const IMAGERY_ORBIT_NAME = "Ungrouped";

export function cleanMemoryLine(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, MEMORY_LINE_MAX);
}

export function cleanMemoryNotes(value: string): string {
  return value.slice(0, MEMORY_NOTES_MAX);
}

export function cleanMemoryGroup(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, MEMORY_GROUP_MAX);
}

export function emptyImageryBoard(): ImageryBoard {
  return {
    groups: [],
    memories: [],
    note_order: [],
    hidden: [],
    orbit_name: IMAGERY_ORBIT_NAME,
  };
}
