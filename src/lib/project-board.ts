export const PROJECT_STATUSES = ["todo", "doing", "spec", "done"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  todo: "To do",
  doing: "Doing",
  spec: "Specification",
  done: "Done",
};

export interface ProjectBoardRow {
  status: ProjectStatus;
  hours: number | null;
  group: string;
  editedAt: string;
}

export interface ProjectBoard {
  groups: string[];
  rows: Record<string, ProjectBoardRow>;
}

const KEY = "satellite-project-board-v1";
const DEFAULT_GROUP = "Projects";

function empty(): ProjectBoard {
  return { groups: [DEFAULT_GROUP], rows: {} };
}

function isStatus(value: unknown): value is ProjectStatus {
  return typeof value === "string" && (PROJECT_STATUSES as readonly string[]).includes(value);
}

export function readProjectBoard(): ProjectBoard {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as ProjectBoard;
    const groups = Array.isArray(parsed.groups)
      ? parsed.groups.filter((name) => typeof name === "string" && name.trim())
      : [];
    const rows: Record<string, ProjectBoardRow> = {};
    if (parsed.rows && typeof parsed.rows === "object") {
      for (const [id, row] of Object.entries(parsed.rows)) {
        if (!row || typeof row !== "object") continue;
        rows[id] = {
          status: isStatus(row.status) ? row.status : "todo",
          hours: typeof row.hours === "number" && Number.isFinite(row.hours) ? row.hours : null,
          group: typeof row.group === "string" && row.group.trim() ? row.group : DEFAULT_GROUP,
          editedAt: typeof row.editedAt === "string" ? row.editedAt : "",
        };
      }
    }
    return { groups: groups.length > 0 ? groups : [DEFAULT_GROUP], rows };
  } catch {
    return empty();
  }
}

export function writeProjectBoard(board: ProjectBoard) {
  localStorage.setItem(KEY, JSON.stringify(board));
}

export function rowFor(board: ProjectBoard, id: string, createdAt: string): ProjectBoardRow {
  return (
    board.rows[id] ?? {
      status: "todo",
      hours: null,
      group: board.groups[0] ?? DEFAULT_GROUP,
      editedAt: createdAt,
    }
  );
}

/** Drop a group and keep its projects, moving them into the first group that remains. */
export function deleteProjectGroup(board: ProjectBoard, group: string): ProjectBoard {
  const remaining = board.groups.filter((name) => name !== group);
  const groups = remaining.length > 0 ? remaining : [DEFAULT_GROUP];
  const fallback = groups[0] ?? DEFAULT_GROUP;
  return {
    groups,
    rows: Object.fromEntries(
      Object.entries(board.rows).map(([id, row]) => [
        id,
        row.group === group ? { ...row, group: fallback } : row,
      ]),
    ),
  };
}

export function daysAgo(iso: string, now = Date.now()): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const days = Math.max(0, Math.floor((now - then) / 86_400_000));
  if (days === 0) return "Today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}
