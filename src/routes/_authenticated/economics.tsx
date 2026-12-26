import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type PointerEvent,
} from "react";
import { ChevronDown, ChevronLeft, GripVertical, X } from "lucide-react";
import { toast } from "sonner";
import { EconomicsRings, type RingDrag } from "@/components/economics-rings";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Input } from "@/components/ui/input";
import { ORBIT_NAME, type Goal } from "@/lib/core/world";
import { createProject, listProjects, type Project } from "@/lib/projects-local";
import {
  MONTH_LABELS,
  clampYear,
  monthKey,
  nextLayer,
  visibleYears,
  type EconomySpan,
} from "@/lib/core/economics";
import { deleteEconomySpan, upsertEconomySpan } from "@/lib/economics-store";
import {
  allPeopleQuery,
  economyProfileQuery,
  economySpansQuery,
  goalsQuery,
  groupsQuery,
} from "@/lib/queries";
import { NOTE_BG, pick } from "@/lib/group-colors";
import { useRedact } from "@/hooks/use-redact";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/economics")({
  head: () => ({
    meta: [
      { title: "Economics — Satellite" },
      {
        name: "description",
        content: "Year rings for projects and the people who belong on them.",
      },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(economySpansQuery()),
      context.queryClient.ensureQueryData(economyProfileQuery()),
      context.queryClient.ensureQueryData(allPeopleQuery()),
      context.queryClient.ensureQueryData(groupsQuery()),
      context.queryClient.ensureQueryData(goalsQuery()),
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: EconomicsPage,
});

function EconomicsPage() {
  const queryClient = useQueryClient();
  const redact = useRedact();
  const [projects, setProjects] = useState<Project[]>(() =>
    typeof localStorage === "undefined" ? [] : listProjects(),
  );
  const { data: spans } = useSuspenseQuery(economySpansQuery());
  const { data: profile } = useSuspenseQuery(economyProfileQuery());
  const { data: people } = useSuspenseQuery(allPeopleQuery());
  const { data: groups } = useSuspenseQuery(groupsQuery());
  const { data: goals } = useSuspenseQuery(goalsQuery());
  const today = new Date();
  const firstYear = profile.first_year || today.getFullYear();
  const [focusYear, setFocusYear] = useState(() => clampYear(today.getFullYear(), firstYear));
  const [selectedMonth, setSelectedMonth] = useState(
    monthKey(clampYear(today.getFullYear(), firstYear), today.getMonth()),
  );
  const [dragging, setDragging] = useState<RingDrag | null>(null);
  const [openMonth, setOpenMonth] = useState<string | null>(null);
  const placedPeople = useRef<{ personId: string; before: EconomySpan | null }[]>([]);
  const draggingRef = useRef<RingDrag | null>(null);
  const dragFrom = useRef<{ x: number; y: number } | null>(null);
  draggingRef.current = dragging;
  const years = visibleYears(focusYear, firstYear, 2);
  const groupById = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["economics"] });

  const saveSpan = useMutation({
    mutationFn: upsertEconomySpan,
    onSuccess: refresh,
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Could not place that on the ring"),
  });
  const clearSpan = useMutation({
    mutationFn: deleteEconomySpan,
    onSuccess: refresh,
  });
  useEffect(() => {
    const reload = () => setProjects(listProjects());
    reload();
    window.addEventListener("satellite-projects", reload);
    return () => window.removeEventListener("satellite-projects", reload);
  }, []);
  const addProject = useMutation({
    mutationFn: async (title: string) => createProject({ title }),
    onSuccess: () => {
      setProjects(listProjects());
      window.dispatchEvent(new Event("satellite-projects"));
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not add that project"),
  });

  const setYear = (year: number) => {
    const next = clampYear(year, firstYear);
    setFocusYear(next);
    setSelectedMonth((month) => `${next}-${month.slice(5)}`);
  };

  const ownerSpan = (item: RingDrag) =>
    spans.find((span) =>
      item.kind === "person" ? span.person_id === item.id : span.goal_id === item.id,
    );

  const rememberPerson = (item: RingDrag) => {
    if (item.kind !== "person") return;
    const existing = ownerSpan(item);
    placedPeople.current.push({
      personId: item.id,
      before: existing ? { ...existing } : null,
    });
  };

  const stretchItem = (item: RingDrag, month: string) => {
    const existing = ownerSpan(item);
    if (!existing) {
      dropItem(item, month);
      return;
    }
    const start = month < existing.start_month ? month : existing.start_month;
    const end = month > existing.end_month ? month : existing.end_month;
    if (start === existing.start_month && end === existing.end_month) return;
    saveSpan.mutate({ ...existing, start_month: start, end_month: end });
  };
  const resizeItem = (item: RingDrag, edge: "start" | "end", month: string) => {
    const existing = ownerSpan(item);
    if (!existing) return;
    const start_month =
      edge === "start"
        ? month > existing.end_month
          ? existing.end_month
          : month
        : existing.start_month;
    const end_month =
      edge === "end"
        ? month < existing.start_month
          ? existing.start_month
          : month
        : existing.end_month;
    if (start_month === existing.start_month && end_month === existing.end_month) return;
    saveSpan.mutate({ ...existing, start_month, end_month });
  };

  const dropItem = (item: RingDrag, month: string) => {
    const existing = ownerSpan(item);
    if (existing) {
      if (item.kind === "person" && (month < existing.start_month || month > existing.end_month))
        rememberPerson(item);
      stretchItem(item, month);
      return;
    }
    rememberPerson(item);
    const person = item.kind === "person" ? people.find((row) => row.id === item.id) : null;
    const group = person?.group_id ? groupById.get(person.group_id) : null;
    setYear(Number(month.slice(0, 4)));
    setSelectedMonth(month);
    saveSpan.mutate({
      goal_id: item.kind === "person" ? null : item.id,
      person_id: item.kind === "person" ? item.id : null,
      start_month: month,
      end_month: month,
      layer: nextLayer(spans),
      color: item.kind === "person" ? (group?.color ?? 0) : spans.length % 12,
    });
  };

  const undoPerson = () => {
    const action = placedPeople.current.at(-1);
    if (!action) return;
    placedPeople.current.pop();
    if (!action.before) clearSpan.mutate(`person:${action.personId}`);
    else saveSpan.mutate(action.before);
  };
  const undoRef = useRef(undoPerson);
  undoRef.current = undoPerson;
  const dropRef = useRef(dropItem);
  dropRef.current = dropItem;

  useEffect(() => {
    const undo = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "z" || (!event.ctrlKey && !event.metaKey) || event.shiftKey)
        return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable || target.closest('[role="dialog"]')) return;
        if (target instanceof HTMLTextAreaElement) return;
        if (target instanceof HTMLInputElement && target.value !== "") return;
      }
      if (!placedPeople.current.length || saveSpan.isPending || clearSpan.isPending) return;
      event.preventDefault();
      undoRef.current();
    };
    const drop = (event: globalThis.PointerEvent) => {
      const item = draggingRef.current;
      const from = dragFrom.current;
      if (!item) return;
      dragFrom.current = null;
      setDragging(null);
      if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) < 6) return;
      for (const el of document.elementsFromPoint(event.clientX, event.clientY)) {
        const month =
          el.closest("[data-month]")?.getAttribute("data-month") ??
          el.closest("[data-open-month]")?.getAttribute("data-open-month");
        if (month) {
          dropRef.current(item, month);
          return;
        }
      }
    };
    document.addEventListener("keydown", undo);
    window.addEventListener("pointerup", drop);
    return () => {
      document.removeEventListener("keydown", undo);
      window.removeEventListener("pointerup", drop);
    };
  }, [clearSpan.isPending, saveSpan.isPending]);

  return (
    <div
      className="relative h-[calc(100vh-var(--shell-top,57px))] overflow-hidden"
      onPointerDown={(event) => {
        dragFrom.current = { x: event.clientX, y: event.clientY };
      }}
    >
      {/* Temporary. Delete this note when Economics is ready for version 3. */}
      <p
        role="note"
        className="absolute inset-x-0 top-0 z-40 border-b border-border/60 bg-background/85 px-4 py-1.5 text-center text-xs text-muted-foreground"
      >
        {"<will be available in version 3>"}
      </p>
      <EconomicsRings
        years={years}
        focusYear={focusYear}
        selectedMonth={selectedMonth}
        spans={spans}
        dragging={dragging}
        onSelectYear={setYear}
        onSelectMonth={setSelectedMonth}
        onDropItem={dropItem}
        onStretchItem={stretchItem}
        onResizeItem={resizeItem}
        onGrabItem={setDragging}
        onDeleteItem={(item) =>
          clearSpan.mutate(item.kind === "person" ? `person:${item.id}` : `project:${item.id}`)
        }
        onOpenMonth={setOpenMonth}
        onYearStep={(delta) => setYear(focusYear + delta)}
      />

      <aside className="absolute left-4 top-20 z-20 flex max-h-[calc(100%-6rem)] w-64 flex-col gap-3 overflow-auto">
        <ProjectNote
          goals={projects.map((project) => ({
            id: project.id,
            title: redact.title(project.title),
          }))}
          spans={spans}
          onDragStart={setDragging}
          onDragEnd={() => setDragging(null)}
          onRemoveSpan={(goalId) => clearSpan.mutate(`project:${goalId}`)}
          onAdd={(title) => addProject.mutate(title)}
        />
        <GoalNote
          goals={goals.map((goal) => ({ id: goal.id, title: redact.title(goal.title) }))}
          spans={spans}
          onDragStart={setDragging}
          onDragEnd={() => setDragging(null)}
          onRemoveSpan={(goalId) => clearSpan.mutate(`project:${goalId}`)}
        />
        <PeopleNote
          people={people.map((person) => ({
            id: person.id,
            name: redact.name(person.id, person.name),
            group_id: person.group_id,
          }))}
          groups={groups.map((group) => ({
            id: group.id,
            name: redact.title(group.name),
            color: group.color,
          }))}
          spans={spans}
          onDragStart={setDragging}
          onDragEnd={() => setDragging(null)}
          onRemoveSpan={(personId) => clearSpan.mutate(`person:${personId}`)}
        />
      </aside>

      {openMonth && (
        <MonthPage
          month={openMonth}
          spans={spans}
          goals={[
            ...projects.map((project) => ({ id: project.id, title: redact.title(project.title) })),
            ...goals.map((goal: Goal) => ({ id: goal.id, title: redact.title(goal.title) })),
          ]}
          people={people.map((person) => ({
            id: person.id,
            name: redact.name(person.id, person.name),
          }))}
          onDropItem={dropItem}
          onClose={() => setOpenMonth(null)}
        />
      )}
    </div>
  );
}

function MonthPage({
  month,
  spans,
  goals,
  people,
  onDropItem,
  onClose,
}: {
  month: string;
  spans: {
    goal_id: string | null;
    person_id: string | null;
    start_month: string;
    end_month: string;
  }[];
  goals: { id: string; title: string }[];
  people: { id: string; name: string }[];
  onDropItem: (item: RingDrag, month: string) => void;
  onClose: () => void;
}) {
  const year = month.slice(0, 4);
  const label = MONTH_LABELS[Number(month.slice(5)) - 1] ?? month;
  const here = spans.filter((span) => span.start_month <= month && month <= span.end_month);
  const projects = here
    .map((span) => goals.find((goal) => goal.id === span.goal_id)?.title)
    .filter((title): title is string => Boolean(title));
  const names = here
    .map((span) => people.find((person) => person.id === span.person_id)?.name)
    .filter((name): name is string => Boolean(name));
  return (
    <aside
      aria-label={`${label} ${year}`}
      data-open-month={month}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const personId = event.dataTransfer.getData("text/person-id");
        const projectId = event.dataTransfer.getData("text/project-id");
        const goalId = event.dataTransfer.getData("text/goal-id");
        if (personId) onDropItem({ kind: "person", id: personId }, month);
        else if (projectId) onDropItem({ kind: "project", id: projectId }, month);
        else if (goalId) onDropItem({ kind: "goal", id: goalId }, month);
      }}
      className="absolute top-10 right-4 bottom-4 z-30 flex w-[min(34rem,calc(100%-2rem))] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-xl"
    >
      <div className="flex items-start justify-between px-8 pt-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{year}</p>
          <h2 className="mt-1 font-display text-4xl tracking-tight">{label}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close month page"
          className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-8 py-6">
        <h3 className="text-xs font-medium text-muted-foreground">Projects</h3>
        {projects.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nothing placed here yet.</p>
        ) : (
          <ul className="mt-2 grid gap-1">
            {projects.map((title) => (
              <li key={title} className="font-display text-xl tracking-tight">
                {title}
              </li>
            ))}
          </ul>
        )}
        <h3 className="mt-8 text-xs font-medium text-muted-foreground">People</h3>
        {names.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No one placed here yet.</p>
        ) : (
          <ul className="mt-2 grid gap-1">
            {names.map((name) => (
              <li key={name} className="font-display text-xl tracking-tight">
                {name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

function NoteChevron({
  open,
  label,
  onToggle,
}: {
  open: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`${open ? "Close" : "Open"} ${label}`}
      onClick={onToggle}
      className="rounded-sm p-0.5 hover:bg-accent"
    >
      <ChevronDown className={cn("size-4 transition-transform", !open && "-rotate-90")} />
    </button>
  );
}

function ProjectNote({
  goals,
  spans,
  onDragStart,
  onDragEnd,
  onRemoveSpan,
  onAdd,
}: {
  goals: { id: string; title: string }[];
  spans: { goal_id: string | null }[];
  onDragStart: (item: RingDrag) => void;
  onDragEnd: () => void;
  onRemoveSpan: (goalId: string) => void;
  onAdd: (title: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(true);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const title = draft.replace(/\s+/g, " ").trim();
    if (!title) return;
    onAdd(title);
    setDraft("");
    setAdding(false);
  };

  return (
    <div className="index-card sticky-note overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-1">
          <NoteChevron open={open} label="Projects" onToggle={() => setOpen((value) => !value)} />
          <h2 className="text-sm font-medium">Projects</h2>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">{goals.length}</span>
      </div>
      {open && (
        <>
          <ul className="max-h-[28vh] overflow-auto px-1 pb-1">
            {goals.map((goal) => {
              const placed = spans.some((item) => item.goal_id === goal.id);
              return (
                <li
                  key={goal.id}
                  draggable
                  onPointerDown={(event: PointerEvent<HTMLLIElement>) => {
                    if ((event.target as HTMLElement).closest("button[aria-label^='Remove']"))
                      return;
                    onDragStart({ kind: "project", id: goal.id });
                  }}
                  onDragStart={(event: DragEvent<HTMLLIElement>) => {
                    event.dataTransfer.setData("text/project-id", goal.id);
                    event.dataTransfer.effectAllowed = "copy";
                    onDragStart({ kind: "project", id: goal.id });
                  }}
                  onDragEnd={onDragEnd}
                  className="flex cursor-grab items-center gap-1 px-2 active:cursor-grabbing"
                >
                  <span className="rounded-sm p-1 text-muted-foreground" aria-hidden>
                    <GripVertical className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1 truncate py-1.5 text-sm leading-tight">
                    {goal.title}
                  </span>
                  {placed && (
                    <button
                      type="button"
                      className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                      onClick={() => onRemoveSpan(goal.id)}
                      aria-label={`Remove ${goal.title} from the year ring`}
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
            {goals.length === 0 && (
              <li className="px-3 py-2 text-sm text-muted-foreground">No projects yet.</li>
            )}
          </ul>
          {adding ? (
            <form onSubmit={submit} className="border-t border-border px-3 py-2">
              <Input
                autoFocus
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="name"
                aria-label="Project name"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="w-full border-t border-border px-3 py-2 text-left text-sm text-muted-foreground hover:text-foreground"
            >
              + name
            </button>
          )}
        </>
      )}
    </div>
  );
}

function GoalNote({
  goals,
  spans,
  onDragStart,
  onDragEnd,
  onRemoveSpan,
}: {
  goals: { id: string; title: string }[];
  spans: { goal_id: string | null }[];
  onDragStart: (item: RingDrag) => void;
  onDragEnd: () => void;
  onRemoveSpan: (goalId: string) => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="index-card sticky-note overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-1">
          <NoteChevron open={open} label="Goals" onToggle={() => setOpen((value) => !value)} />
          <h2 className="text-sm font-medium">Goals</h2>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">{goals.length}</span>
      </div>
      {open && (
        <ul className="max-h-[28vh] overflow-auto px-1 pb-1">
          {goals.map((goal) => {
            const placed = spans.some((item) => item.goal_id === goal.id);
            return (
              <li
                key={goal.id}
                draggable
                onPointerDown={(event: PointerEvent<HTMLLIElement>) => {
                  if ((event.target as HTMLElement).closest("button[aria-label^='Remove']")) return;
                  onDragStart({ kind: "goal", id: goal.id });
                }}
                onDragStart={(event: DragEvent<HTMLLIElement>) => {
                  event.dataTransfer.setData("text/goal-id", goal.id);
                  event.dataTransfer.effectAllowed = "copy";
                  onDragStart({ kind: "goal", id: goal.id });
                }}
                onDragEnd={onDragEnd}
                className="flex cursor-grab items-center gap-1 px-2 active:cursor-grabbing"
              >
                <span className="rounded-sm p-1 text-muted-foreground" aria-hidden>
                  <GripVertical className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate py-1.5 text-sm leading-tight">
                  {goal.title}
                </span>
                {placed && (
                  <button
                    type="button"
                    className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                    onClick={() => onRemoveSpan(goal.id)}
                    aria-label={`Remove ${goal.title} from the year ring`}
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </li>
            );
          })}
          {goals.length === 0 && (
            <li className="px-3 py-2 text-sm text-muted-foreground">No goals yet.</li>
          )}
        </ul>
      )}
    </div>
  );
}

function PeopleNote({
  people,
  groups,
  spans,
  onDragStart,
  onDragEnd,
  onRemoveSpan,
}: {
  people: {
    id: string;
    name: string;
    group_id: string | null;
  }[];
  groups: { id: string; name: string; color: number }[];
  spans: { person_id: string | null }[];
  onDragStart: (item: RingDrag) => void;
  onDragEnd: () => void;
  onRemoveSpan: (personId: string) => void;
}) {
  const redact = useRedact();
  const orbitName = redact.title(ORBIT_NAME);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(true);
  const [openGroup, setOpenGroup] = useState<string | "orbit" | null>(null);
  const needle = query.replace(/\s+/g, " ").trim().toLowerCase();
  const orbit = people.filter((person) => !person.group_id);
  const visibleGroups = groups.filter((group) => {
    const members = people.filter((person) => person.group_id === group.id);
    if (members.length === 0) return false;
    if (!needle) return true;
    if (group.name.toLowerCase().includes(needle)) return true;
    return members.some((person) => person.name.toLowerCase().includes(needle));
  });
  const matchedPeople = needle
    ? people.filter((person) => person.name.toLowerCase().includes(needle))
    : [];
  const groupPeople =
    openGroup === "orbit"
      ? orbit
      : openGroup
        ? people.filter((person) => person.group_id === openGroup)
        : [];
  const openGroupMeta = groups.find((group) => group.id === openGroup);

  return (
    <div className="index-card sticky-note overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-1">
          <NoteChevron open={open} label="People" onToggle={() => setOpen((value) => !value)} />
          {openGroup ? (
            <button
              type="button"
              onClick={() => setOpenGroup(null)}
              className="flex items-center gap-1 text-sm font-medium"
            >
              <ChevronLeft className="size-4" />
              {openGroup === "orbit" ? orbitName : (openGroupMeta?.name ?? "Group")}
            </button>
          ) : (
            <h2 className="text-sm font-medium">People</h2>
          )}
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">{people.length}</span>
      </div>
      {open && (
        <>
          <div className="border-t border-border px-3 py-2">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search groups or names"
              aria-label="Search groups or names"
            />
          </div>
          <ul className="max-h-[32vh] overflow-auto px-1 pb-2">
            {openGroup
              ? groupPeople
                  .filter((person) => !needle || person.name.toLowerCase().includes(needle))
                  .map((person) => (
                    <PersonRow
                      key={person.id}
                      person={person}
                      placed={spans.some((span) => span.person_id === person.id)}
                      onDragStart={onDragStart}
                      onDragEnd={onDragEnd}
                      onRemoveSpan={onRemoveSpan}
                    />
                  ))
              : null}
            {!openGroup &&
              visibleGroups.map((group) => (
                <li key={group.id}>
                  <button
                    type="button"
                    onClick={() => setOpenGroup(group.id)}
                    className="flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-accent"
                  >
                    <span
                      className={cn(
                        "size-2.5 shrink-0 rounded-full",
                        pick(NOTE_BG, group.color, "bg-secondary"),
                      )}
                    />
                    <span className="min-w-0 truncate text-sm leading-tight">{group.name}</span>
                  </button>
                </li>
              ))}
            {!openGroup &&
              (orbit.some((person) => !needle || person.name.toLowerCase().includes(needle)) ||
                orbitName.toLowerCase().includes(needle)) &&
              (orbit.length > 0 || !needle) && (
                <li>
                  <button
                    type="button"
                    onClick={() => setOpenGroup("orbit")}
                    className="flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-accent"
                  >
                    <span className="size-2.5 shrink-0 rounded-full bg-secondary" />
                    <span className="min-w-0 truncate text-sm leading-tight">{orbitName}</span>
                  </button>
                </li>
              )}
            {!openGroup &&
              matchedPeople.map((person) => (
                <PersonRow
                  key={`search-${person.id}`}
                  person={person}
                  placed={spans.some((span) => span.person_id === person.id)}
                  onDragStart={onDragStart}
                  onDragEnd={onDragEnd}
                  onRemoveSpan={onRemoveSpan}
                />
              ))}
            {!openGroup &&
              visibleGroups.length === 0 &&
              matchedPeople.length === 0 &&
              orbit.length === 0 && (
                <li className="px-3 py-2 text-sm text-muted-foreground">
                  {people.length === 0 ? "No people yet." : "No people match that search."}
                </li>
              )}
          </ul>
        </>
      )}
    </div>
  );
}

function PersonRow({
  person,
  placed,
  onDragStart,
  onDragEnd,
  onRemoveSpan,
}: {
  person: { id: string; name: string };
  placed: boolean;
  onDragStart: (item: RingDrag) => void;
  onDragEnd: () => void;
  onRemoveSpan: (personId: string) => void;
}) {
  return (
    <li
      draggable
      onPointerDown={(event: PointerEvent<HTMLLIElement>) => {
        if ((event.target as HTMLElement).closest("button[aria-label^='Remove']")) return;
        onDragStart({ kind: "person", id: person.id });
      }}
      onDragStart={(event: DragEvent<HTMLLIElement>) => {
        event.dataTransfer.setData("text/person-id", person.id);
        event.dataTransfer.effectAllowed = "copy";
        onDragStart({ kind: "person", id: person.id });
      }}
      onDragEnd={onDragEnd}
      className="flex cursor-grab items-center gap-1 px-2 active:cursor-grabbing"
      aria-label={`Drag ${person.name}`}
    >
      <span className="rounded-sm p-1 text-muted-foreground" aria-hidden>
        <GripVertical className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1 truncate py-1.5 text-sm leading-tight">{person.name}</span>
      {placed && (
        <button
          type="button"
          className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => onRemoveSpan(person.id)}
          aria-label={`Remove ${person.name} from the year ring`}
        >
          <X className="size-3.5" />
        </button>
      )}
    </li>
  );
}
