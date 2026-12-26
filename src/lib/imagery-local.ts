import {
  cleanMemoryGroup,
  cleanMemoryLine,
  cleanMemoryNotes,
  emptyImageryBoard,
  IMAGERY_ORBIT_NAME,
  type ImageryBoard,
  type Memory,
  type MemoryGroup,
} from "@/lib/core/imagery";
import { GROUP_COLORS } from "@/lib/core/world";

const KEY = "satellite-imagery-v1";

function asGroup(value: unknown): MemoryGroup | null {
  if (!value || typeof value !== "object") return null;
  const group = value as Partial<MemoryGroup>;
  if (typeof group.id !== "string" || typeof group.name !== "string") return null;
  const name = cleanMemoryGroup(group.name);
  if (!name) return null;
  return {
    id: group.id,
    name,
    color:
      typeof group.color === "number" && Number.isFinite(group.color)
        ? Math.max(0, Math.min(GROUP_COLORS - 1, Math.round(group.color)))
        : 0,
  };
}

function asMemory(value: unknown): Memory | null {
  if (!value || typeof value !== "object") return null;
  const memory = value as Partial<Memory>;
  if (typeof memory.id !== "string" || typeof memory.line !== "string") return null;
  const line = cleanMemoryLine(memory.line);
  if (!line) return null;
  return {
    id: memory.id,
    line,
    notes: typeof memory.notes === "string" ? cleanMemoryNotes(memory.notes) : "",
    group_id: typeof memory.group_id === "string" ? memory.group_id : null,
    created_at:
      typeof memory.created_at === "string" ? memory.created_at : new Date().toISOString(),
  };
}

function read(): ImageryBoard {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyImageryBoard();
    const parsed = JSON.parse(raw) as Partial<ImageryBoard> & { memories?: unknown };
    const groups = Array.isArray(parsed.groups)
      ? parsed.groups.flatMap((group) => {
          const next = asGroup(group);
          return next ? [next] : [];
        })
      : [];
    const known = new Set(groups.map((group) => group.id));
    const memories = Array.isArray(parsed.memories)
      ? parsed.memories.flatMap((memory) => {
          const next = asMemory(memory);
          if (!next) return [];
          return [
            { ...next, group_id: next.group_id && known.has(next.group_id) ? next.group_id : null },
          ];
        })
      : [];
    return {
      groups,
      memories,
      note_order: Array.isArray(parsed.note_order)
        ? parsed.note_order.filter((key) => typeof key === "string")
        : [],
      hidden: Array.isArray(parsed.hidden)
        ? parsed.hidden.filter((key) => typeof key === "string")
        : [],
      orbit_name:
        typeof parsed.orbit_name === "string" && cleanMemoryGroup(parsed.orbit_name)
          ? cleanMemoryGroup(parsed.orbit_name)
          : IMAGERY_ORBIT_NAME,
    };
  } catch {
    return emptyImageryBoard();
  }
}

function write(board: ImageryBoard) {
  localStorage.setItem(KEY, JSON.stringify(board));
}

export function readImageryBoard(): ImageryBoard {
  return read();
}

export function listMemories(): Memory[] {
  return read().memories;
}

export function createMemoryGroup(name: string, color: number): MemoryGroup {
  const board = read();
  const group: MemoryGroup = {
    id: crypto.randomUUID(),
    name: cleanMemoryGroup(name),
    color: Math.max(0, Math.min(GROUP_COLORS - 1, Math.round(color))),
  };
  if (!group.name) throw new Error("A group needs a name.");
  write({ ...board, groups: [...board.groups, group] });
  return group;
}

export function renameMemoryGroup(id: string, name: string): MemoryGroup {
  const board = read();
  const current = board.groups.find((group) => group.id === id);
  if (!current) throw new Error("That group is gone.");
  const next = { ...current, name: cleanMemoryGroup(name) };
  if (!next.name) throw new Error("A group needs a name.");
  write({
    ...board,
    groups: board.groups.map((group) => (group.id === id ? next : group)),
  });
  return next;
}

export function setMemoryGroupColor(id: string, color: number): MemoryGroup {
  const board = read();
  const current = board.groups.find((group) => group.id === id);
  if (!current) throw new Error("That group is gone.");
  const next = {
    ...current,
    color: Math.max(0, Math.min(GROUP_COLORS - 1, Math.round(color))),
  };
  write({
    ...board,
    groups: board.groups.map((group) => (group.id === id ? next : group)),
  });
  return next;
}

export function deleteMemoryGroup(id: string) {
  const board = read();
  write({
    ...board,
    groups: board.groups.filter((group) => group.id !== id),
    memories: board.memories.map((memory) =>
      memory.group_id === id ? { ...memory, group_id: null } : memory,
    ),
    note_order: board.note_order.filter((key) => key !== id),
    hidden: board.hidden.filter((key) => key !== id),
  });
}

export function createMemory(line: string, groupId: string | null = null): Memory {
  const board = read();
  const memory: Memory = {
    id: crypto.randomUUID(),
    line: cleanMemoryLine(line),
    notes: "",
    group_id: groupId && board.groups.some((group) => group.id === groupId) ? groupId : null,
    created_at: new Date().toISOString(),
  };
  if (!memory.line) throw new Error("A memory needs a line.");
  write({ ...board, memories: [...board.memories, memory] });
  return memory;
}

export function updateMemory(
  id: string,
  patch: Partial<Pick<Memory, "line" | "notes" | "group_id">>,
): Memory {
  const board = read();
  const current = board.memories.find((memory) => memory.id === id);
  if (!current) throw new Error("That memory is gone.");
  const groupId =
    patch.group_id === undefined
      ? current.group_id
      : patch.group_id && board.groups.some((group) => group.id === patch.group_id)
        ? patch.group_id
        : null;
  const next: Memory = {
    ...current,
    line: patch.line === undefined ? current.line : cleanMemoryLine(patch.line),
    notes: patch.notes === undefined ? current.notes : cleanMemoryNotes(patch.notes),
    group_id: groupId,
  };
  if (!next.line) throw new Error("A memory needs a line.");
  write({
    ...board,
    memories: board.memories.map((memory) => (memory.id === id ? next : memory)),
  });
  return next;
}

export function setMemoryGroup(id: string, groupId: string | null): Memory {
  return updateMemory(id, { group_id: groupId });
}

export function deleteMemory(id: string) {
  const board = read();
  write({ ...board, memories: board.memories.filter((memory) => memory.id !== id) });
}

export function saveImageryBoard(
  patch: Partial<Pick<ImageryBoard, "note_order" | "hidden" | "orbit_name">>,
) {
  const board = read();
  write({
    ...board,
    note_order: patch.note_order ?? board.note_order,
    hidden: patch.hidden ?? board.hidden,
    orbit_name:
      patch.orbit_name === undefined
        ? board.orbit_name
        : cleanMemoryGroup(patch.orbit_name) || board.orbit_name,
  });
}
