import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { GripVertical, Palette, X } from "lucide-react";
import { toast } from "sonner";
import { CardFilter } from "@/components/card-filter";
import { SidePage } from "@/components/side-page";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SheetTitle } from "@/components/ui/sheet";
import { useRedact } from "@/hooks/use-redact";
import { setHidden } from "@/lib/core/home";
import {
  IMAGERY_ORBIT_KEY,
  MEMORY_NOTES_MAX,
  type ImageryBoard,
  type Memory,
  type MemoryGroup,
} from "@/lib/core/imagery";
import { GROUP_COLOR_ROW, moveNote, orderNotes } from "@/lib/core/world";
import { NOTE_BG, noteInk, pick } from "@/lib/group-colors";
import {
  createMemory,
  createMemoryGroup,
  deleteMemory,
  deleteMemoryGroup,
  readImageryBoard,
  renameMemoryGroup,
  saveImageryBoard,
  setMemoryGroup,
  setMemoryGroupColor,
  updateMemory,
} from "@/lib/imagery-local";
import { cn } from "@/lib/utils";

const MEMORY_DRAG = "application/x-satellite-memory";
const NOTE_DRAG = "application/x-satellite-imagery-note";

export const Route = createFileRoute("/_authenticated/imagery")({
  head: () => ({
    meta: [
      { title: "Imagery — Satellite" },
      { name: "description", content: "Vivid memories, one line at a time." },
    ],
  }),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ImageryPage,
});

function ImageryPage() {
  const redact = useRedact();
  const [board, setBoard] = useState<ImageryBoard>(() =>
    typeof localStorage === "undefined"
      ? { groups: [], memories: [], note_order: [], hidden: [], orbit_name: "Ungrouped" }
      : readImageryBoard(),
  );
  const [query, setQuery] = useState("");
  const [newGroup, setNewGroup] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const open = board.memories.find((memory) => memory.id === openId) ?? null;

  const reload = () => setBoard(readImageryBoard());
  const onError = (error: unknown) =>
    toast.error(error instanceof Error ? error.message : "That didn't save");

  const q = query.trim().toLowerCase();
  const shown = q
    ? board.memories.filter((memory) => memory.line.toLowerCase().includes(q))
    : board.memories;
  const known = new Set(board.groups.map((group) => group.id));
  const homeOf = (memory: Memory) =>
    memory.group_id && known.has(memory.group_id) ? memory.group_id : null;
  const inGroup = (id: string | null) => shown.filter((memory) => homeOf(memory) === id);
  const loose = shown.filter((memory) => homeOf(memory) === null);
  const hasOrbit =
    board.groups.length === 0 || board.memories.some((memory) => homeOf(memory) === null);
  const noteKeys = orderNotes(
    [...board.groups.map((group) => group.id), ...(hasOrbit ? [IMAGERY_ORBIT_KEY] : [])],
    board.note_order,
  );

  const addGroup = (event: FormEvent) => {
    event.preventDefault();
    if (!newGroup.trim()) return;
    try {
      createMemoryGroup(newGroup, board.groups.length % GROUP_COLOR_ROW);
      setNewGroup("");
      reload();
    } catch (error) {
      onError(error);
    }
  };

  return (
    <div className="text-xs sm:w-1/2 sm:pr-4">
      <div
        aria-hidden="true"
        className="fixed top-[var(--shell-top,0px)] right-0 bottom-0 hidden w-1/2 border-l border-border bg-muted sm:block"
      />
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="font-display text-xl tracking-tight">Imagery</h1>
        <span
          className="font-mono text-muted-foreground"
          aria-label={`${shown.length} ${shown.length === 1 ? "memory" : "memories"}`}
        >
          {shown.length}
        </span>
        <input
          type="search"
          aria-label="Search"
          placeholder="Search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-7 w-28 min-w-0 flex-1 max-w-40 rounded-sm border border-input bg-card px-2 outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
        <CardFilter
          label="Filter imagery cards"
          items={noteKeys.map((key) => ({
            id: key,
            name: redact.title(
              board.groups.find((group) => group.id === key)?.name ?? board.orbit_name,
            ),
          }))}
          hidden={board.hidden}
          onChange={(key, show) => {
            saveImageryBoard({ hidden: setHidden(board.hidden, key, !show, noteKeys) });
            reload();
          }}
        />
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] items-start gap-4">
        {noteKeys
          .filter((key) => !board.hidden.includes(key))
          .filter((key) => {
            if (!q) return true;
            if (key === IMAGERY_ORBIT_KEY) return loose.length > 0;
            return inGroup(key).length > 0;
          })
          .map((key, index) => {
            const group = board.groups.find((item) => item.id === key);
            const tilt = index % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.5deg]";
            return group ? (
              <MemoryNote
                key={key}
                noteKey={key}
                title={redact.title(group.name)}
                orbitName={redact.title(board.orbit_name)}
                group={group}
                tilt={tilt}
                memories={inGroup(group.id)}
                selectedId={openId}
                onSelect={setOpenId}
                {...(redact.on
                  ? {}
                  : {
                      onRename: (name: string) => {
                        try {
                          renameMemoryGroup(group.id, name);
                          reload();
                        } catch (error) {
                          onError(error);
                        }
                      },
                    })}
                onColor={(color) => {
                  setMemoryGroupColor(group.id, color);
                  reload();
                }}
                onDelete={() => {
                  deleteMemoryGroup(group.id);
                  reload();
                }}
                onAdd={(line) => {
                  try {
                    const memory = createMemory(line, group.id);
                    reload();
                    setOpenId(memory.id);
                  } catch (error) {
                    onError(error);
                  }
                }}
                onRemove={(memory) => {
                  setMemoryGroup(memory.id, null);
                  reload();
                }}
                onDropMemory={(id) => {
                  setMemoryGroup(id, group.id);
                  reload();
                }}
                onDropNote={(dragged) => {
                  const next = moveNote(noteKeys, dragged, key);
                  if (next.join() !== noteKeys.join()) {
                    saveImageryBoard({ note_order: next });
                    reload();
                  }
                }}
              />
            ) : (
              <MemoryNote
                key={key}
                noteKey={key}
                title={redact.title(board.orbit_name)}
                orbitName={redact.title(board.orbit_name)}
                group={null}
                tilt={tilt}
                memories={loose}
                selectedId={openId}
                onSelect={setOpenId}
                {...(redact.on
                  ? {}
                  : {
                      onRename: (name: string) => {
                        saveImageryBoard({ orbit_name: name });
                        reload();
                      },
                    })}
                onAdd={(line) => {
                  try {
                    const memory = createMemory(line, null);
                    reload();
                    setOpenId(memory.id);
                  } catch (error) {
                    onError(error);
                  }
                }}
                onRemove={(memory) => {
                  deleteMemory(memory.id);
                  if (openId === memory.id) setOpenId(null);
                  reload();
                }}
                onDropMemory={(id) => {
                  setMemoryGroup(id, null);
                  reload();
                }}
                onDropNote={(dragged) => {
                  const next = moveNote(noteKeys, dragged, key);
                  if (next.join() !== noteKeys.join()) {
                    saveImageryBoard({ note_order: next });
                    reload();
                  }
                }}
              />
            );
          })}
        <form onSubmit={addGroup} className="rounded-sm border border-dashed border-input p-2.5">
          <label
            htmlFor="new-memory-group"
            className="font-mono uppercase tracking-wide text-muted-foreground"
          >
            New group
          </label>
          <input
            id="new-memory-group"
            value={newGroup}
            maxLength={80}
            onChange={(event) => setNewGroup(event.target.value)}
            className="mt-1.5 w-full border-0 border-b border-border bg-transparent pb-0.5 text-sm outline-hidden placeholder:text-muted-foreground/70 focus-visible:border-ring"
          />
        </form>
      </div>

      <SidePage open={open !== null} onClose={() => setOpenId(null)}>
        {open && (
          <MemoryPage
            key={open.id}
            memory={open}
            masked={redact.on}
            show={redact.text}
            onSaved={reload}
          />
        )}
      </SidePage>
    </div>
  );
}

function MemoryNote({
  noteKey,
  title,
  orbitName,
  group,
  tilt,
  memories,
  selectedId,
  onSelect,
  onAdd,
  onRename,
  onColor,
  onDelete,
  onRemove,
  onDropMemory,
  onDropNote,
}: {
  noteKey: string;
  title: string;
  orbitName: string;
  group: MemoryGroup | null;
  tilt: string;
  memories: Memory[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: (line: string) => void;
  onRename?: (name: string) => void;
  onColor?: (color: number) => void;
  onDelete?: () => void;
  onRemove: (memory: Memory) => void;
  onDropMemory: (id: string) => void;
  onDropNote: (noteKey: string) => void;
}) {
  const redact = useRedact();
  const [line, setLine] = useState("");
  const [over, setOver] = useState(false);
  const note = useRef<HTMLElement>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!line.trim()) return;
    onAdd(line.trim());
    setLine("");
  };
  const carries = (event: DragEvent) =>
    event.dataTransfer.types.includes(MEMORY_DRAG) || event.dataTransfer.types.includes(NOTE_DRAG);

  return (
    <section
      ref={note}
      aria-label={title}
      onDragOver={(event) => {
        if (!carries(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(event) => {
        setOver(false);
        const id = event.dataTransfer.getData(MEMORY_DRAG);
        const other = event.dataTransfer.getData(NOTE_DRAG);
        if (!id && !other) return;
        event.preventDefault();
        if (id) onDropMemory(id);
        else onDropNote(other);
      }}
      className={cn(
        "sticky-note p-2.5",
        group ? pick(NOTE_BG, group.color, "bg-secondary") : "bg-secondary",
        noteInk(group?.color),
        tilt,
        over && "ring-2 ring-ring",
      )}
    >
      <div className="flex items-center gap-1">
        <span
          role="img"
          draggable
          aria-label={`Drag ${title} to another place`}
          title="Drag to rearrange"
          onDragStart={(event) => {
            event.dataTransfer.setData(NOTE_DRAG, noteKey);
            event.dataTransfer.effectAllowed = "move";
            if (note.current) event.dataTransfer.setDragImage(note.current, 12, 12);
          }}
          className="-ml-1 cursor-grab rounded-sm text-foreground/40 hover:text-foreground active:cursor-grabbing"
        >
          <GripVertical className="size-3.5" />
        </span>
        {onRename ? (
          <input
            key={title}
            aria-label="Group name"
            defaultValue={title}
            maxLength={80}
            onBlur={(event) => {
              const next = event.target.value.trim();
              if (next && next !== title) onRename(next);
              else event.target.value = title;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            className="min-w-0 flex-1 border-0 bg-transparent text-sm font-semibold outline-hidden focus-visible:underline"
          />
        ) : (
          <h2 className="min-w-0 flex-1 text-sm font-semibold">{title}</h2>
        )}
        <span className="font-mono text-foreground/60">{memories.length}</span>
        {group && onColor && (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={`Change colour of ${title}`}
                title="Change colour"
                className="rounded-sm p-0.5 text-foreground/50 hover:bg-background/30 hover:text-foreground"
              >
                <Palette className="size-3" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-2">
              <div role="radiogroup" aria-label="Note colour" className="grid grid-cols-6 gap-1.5">
                {NOTE_BG.map((bg, index) => (
                  <button
                    key={bg}
                    type="button"
                    role="radio"
                    aria-checked={group.color === index}
                    aria-label={`Colour ${index + 1}`}
                    onClick={() => onColor(index)}
                    className={cn(
                      "size-6 rounded-full border-2",
                      bg,
                      group.color === index ? "border-foreground" : "border-transparent",
                    )}
                  />
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}
        {onDelete && (
          <button
            type="button"
            aria-label={`Delete group ${title}`}
            title="Delete group (memories are kept)"
            onClick={onDelete}
            className="rounded-sm p-0.5 text-foreground/50 hover:bg-background/30 hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        )}
      </div>
      <ul className="mt-1.5">
        {memories.map((memory) => {
          const label = redact.on ? redact.text(memory.line) : memory.line;
          return (
            <li
              key={memory.id}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData(MEMORY_DRAG, memory.id);
                event.dataTransfer.effectAllowed = "move";
              }}
              className="flex cursor-grab items-center gap-1 leading-5 active:cursor-grabbing"
            >
              <button
                type="button"
                onClick={() => onSelect(memory.id)}
                aria-pressed={selectedId === memory.id}
                className={cn(
                  "min-w-0 flex-1 truncate text-left hover:underline",
                  selectedId === memory.id && "underline",
                )}
              >
                {label}
              </button>
              <button
                type="button"
                aria-label={group ? `Remove ${label} from ${title}` : `Remove ${label} for good`}
                title={group ? `Back to ${orbitName}` : "Remove this memory"}
                onClick={() => onRemove(memory)}
                className="rounded-sm p-0.5 text-foreground/40 hover:bg-background/30 hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            </li>
          );
        })}
      </ul>
      <form onSubmit={submit} className="mt-1">
        <input
          aria-label={`Add a memory to ${title}`}
          value={line}
          maxLength={200}
          autoComplete="off"
          disabled={redact.on}
          onChange={(event) => setLine(event.target.value)}
          placeholder="+ memory"
          className="w-full border-0 bg-transparent leading-5 outline-hidden placeholder:text-foreground/45 focus-visible:placeholder:text-foreground/70"
        />
      </form>
    </section>
  );
}

function MemoryPage({
  memory,
  masked,
  show,
  onSaved,
}: {
  memory: Memory;
  masked: boolean;
  show: (value: string) => string;
  onSaved: () => void;
}) {
  const [line, setLine] = useState(memory.line);
  const [notes, setNotes] = useState(memory.notes);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const latest = useRef({ line, notes });
  latest.current = { line, notes };
  const saved = useRef({ line: memory.line, notes: memory.notes });

  const flush = () => {
    if (masked) return;
    const next = {
      line: latest.current.line,
      notes: latest.current.notes,
    };
    if (next.line === saved.current.line && next.notes === saved.current.notes) return;
    setStatus("saving");
    try {
      const fresh = updateMemory(memory.id, next);
      saved.current = { line: fresh.line, notes: fresh.notes };
      setStatus("saved");
      onSaved();
    } catch (error) {
      setStatus("idle");
      toast.error(error instanceof Error ? error.message : "Could not save that memory");
    }
  };

  useEffect(() => {
    if (masked) return;
    const timer = setTimeout(flush, 500);
    return () => clearTimeout(timer);
    // Save shortly after the line or notes change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line, notes, masked]);

  if (masked)
    return (
      <div className="px-8 py-12 sm:px-14">
        <SheetTitle className="font-display text-4xl tracking-tight">
          {show(memory.line)}
        </SheetTitle>
        <p className="mt-8 text-sm whitespace-pre-wrap text-muted-foreground">
          {memory.notes ? show(memory.notes) : "Notes are hidden in the private view."}
        </p>
      </div>
    );

  return (
    <div className="flex min-h-full flex-col px-8 py-12 sm:px-14">
      <SheetTitle className="sr-only">{line || "Memory"}</SheetTitle>
      <input
        aria-label="Memory"
        value={line}
        onChange={(event) => setLine(event.target.value)}
        onBlur={flush}
        placeholder="A vivid memory"
        className="w-full border-0 bg-transparent font-display text-4xl tracking-tight outline-hidden placeholder:text-muted-foreground/60"
      />
      <textarea
        aria-label="Notes"
        value={notes}
        maxLength={MEMORY_NOTES_MAX}
        onChange={(event) => setNotes(event.target.value)}
        placeholder="Write the memory…"
        className="mt-8 min-h-[60vh] w-full flex-1 resize-none border-0 bg-transparent text-[15px] leading-7 outline-hidden placeholder:text-muted-foreground/60"
      />
      <p aria-live="polite" className="mt-2 h-4 font-mono text-xs text-muted-foreground">
        {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
      </p>
    </div>
  );
}
