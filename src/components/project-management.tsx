import { ChevronDown, GripVertical, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { EmojiField } from "@/components/emoji-field";
import { PersonName } from "@/components/person-panel";
import { ProjectDateField } from "@/components/project-date-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useRedact } from "@/hooks/use-redact";
import type { Person } from "@/lib/core/types";
import { projectSpanProblem } from "@/lib/core/project-dates";
import { GOAL_ICON_DEFAULT } from "@/lib/core/world";
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABEL,
  deleteProjectGroup,
  readProjectBoard,
  rowFor,
  writeProjectBoard,
  type ProjectBoard,
  type ProjectStatus,
} from "@/lib/project-board";
import {
  addProjectPerson,
  createProject,
  deleteProject,
  listProjects,
  removeProjectPerson,
  updateProject,
  type Project,
  type ProjectInput,
} from "@/lib/projects-local";
import { cn } from "@/lib/utils";

const STATUS_PILL: Record<ProjectStatus, string> = {
  todo: "bg-sky-100 text-sky-800",
  doing: "bg-emerald-100 text-emerald-800",
  spec: "bg-pink-100 text-pink-800",
  done: "bg-muted text-muted-foreground",
};

const PERSON_DRAG = "text/person-id";
const PROJECT_DRAG = "text/project-id";

function typingInField(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest('[role="dialog"]')) return true;
  if (target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && target.value !== "";
}

function carries(event: DragEvent, type: string) {
  return event.dataTransfer.types.includes(type);
}

function inputOf(project: Project, patch: Partial<ProjectInput> = {}): ProjectInput {
  return {
    title: project.title,
    icon: project.icon,
    one_liner: project.one_liner,
    notes: project.notes,
    start_month: project.start_month,
    end_month: project.end_month,
    person_ids: project.person_ids,
    ...patch,
  };
}

export function ProjectManagement({
  people,
  onOpen,
}: {
  people: Person[];
  onOpen: (project: Project) => void;
}) {
  const redact = useRedact();
  const [projects, setProjects] = useState<Project[]>(() =>
    typeof localStorage === "undefined" ? [] : listProjects(),
  );
  const [board, setBoard] = useState<ProjectBoard>(() =>
    typeof localStorage === "undefined" ? { groups: ["Projects"], rows: {} } : readProjectBoard(),
  );
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [overGoal, setOverGoal] = useState<string | null>(null);
  const [overGroup, setOverGroup] = useState<string | null>(null);
  const titleTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const placedPeople = useRef<{ goalId: string; personId: string }[]>([]);
  const byId = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
  const visible = projects;
  const refresh = () => {
    setProjects(listProjects());
    window.dispatchEvent(new Event("satellite-projects"));
  };

  useEffect(() => {
    const reload = () => setProjects(listProjects());
    window.addEventListener("satellite-projects", reload);
    return () => window.removeEventListener("satellite-projects", reload);
  }, []);
  const saveBoard = (update: (prev: ProjectBoard) => ProjectBoard) => {
    setBoard((prev) => {
      const next = update(prev);
      writeProjectBoard(next);
      return next;
    });
  };
  const touch = (id: string, patch: Partial<ProjectBoard["rows"][string]> = {}) => {
    saveBoard((prev) => {
      const current = rowFor(prev, id, new Date().toISOString());
      return {
        ...prev,
        rows: {
          ...prev.rows,
          [id]: { ...current, ...patch, editedAt: new Date().toISOString() },
        },
      };
    });
  };

  const save = (id: string, input: ProjectInput) => {
    try {
      updateProject(id, input);
      touch(id);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the project");
    }
  };
  const add = (title: string, group: string) => {
    try {
      const project = createProject({
        title,
        icon: GOAL_ICON_DEFAULT,
        one_liner: "",
        notes: "",
        start_month: null,
        end_month: null,
        person_ids: [],
      });
      touch(project.id, { group, status: "todo" });
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add the project");
    }
  };
  const remove = (id: string) => {
    deleteProject(id);
    refresh();
  };
  const placePerson = (goalId: string, personId: string) => {
    addProjectPerson(goalId, personId);
    placedPeople.current.push({ goalId, personId });
    touch(goalId);
    refresh();
  };
  const undoPlace = () => {
    const place = placedPeople.current.at(-1);
    if (!place) return;
    removeProjectPerson(place.goalId, place.personId);
    placedPeople.current.pop();
    refresh();
  };
  const undoRef = useRef(undoPlace);
  undoRef.current = undoPlace;

  useEffect(() => {
    const undo = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "z" || (!event.ctrlKey && !event.metaKey) || event.shiftKey)
        return;
      if (typingInField(event.target)) return;
      if (!placedPeople.current.length) return;
      event.preventDefault();
      undoRef.current();
    };
    document.addEventListener("keydown", undo);
    return () => document.removeEventListener("keydown", undo);
  }, []);

  const dropPerson = (project: Project, event: DragEvent) => {
    const personId = event.dataTransfer.getData(PERSON_DRAG);
    setOverGoal(null);
    if (!personId || project.person_ids.includes(personId)) return;
    event.preventDefault();
    placePerson(project.id, personId);
  };

  const dropProject = (group: string, event: DragEvent) => {
    const projectId = event.dataTransfer.getData(PROJECT_DRAG);
    setOverGroup(null);
    if (!projectId) return;
    event.preventDefault();
    const project = projects.find((item) => item.id === projectId);
    if (!project) return;
    if (rowFor(board, project.id, project.created_at).group === group) return;
    touch(project.id, { group });
  };

  return (
    <section aria-label="Project Management" className="mb-4">
      <div className="grid gap-8">
        {board.groups.map((group) => {
          const rows = visible.filter(
            (project) => rowFor(board, project.id, project.created_at).group === group,
          );
          const shut = closed[group] === true;
          return (
            <div
              key={group}
              onDragOver={(event) => {
                if (!carries(event, PROJECT_DRAG)) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setOverGroup(group);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                  setOverGroup(null);
              }}
              onDrop={(event) => dropProject(group, event)}
              className={cn(overGroup === group && "rounded-lg ring-2 ring-ring")}
            >
              <div className="mb-1 flex items-center gap-1 text-sm text-muted-foreground">
                <button
                  type="button"
                  aria-expanded={!shut}
                  aria-label={`${shut ? "Open" : "Close"} ${group}`}
                  onClick={() => setClosed((prev) => ({ ...prev, [group]: !shut }))}
                  className="rounded-sm p-0.5 hover:bg-accent"
                >
                  <ChevronDown
                    className={cn("size-4 transition-transform", shut && "-rotate-90")}
                  />
                </button>
                <GroupName
                  key={group}
                  name={group}
                  disabled={redact.on}
                  onRename={(next) => {
                    if (!next || next === group) return;
                    saveBoard((prev) => {
                      if (prev.groups.includes(next)) return prev;
                      return {
                        groups: prev.groups.map((item) => (item === group ? next : item)),
                        rows: Object.fromEntries(
                          Object.entries(prev.rows).map(([id, row]) => [
                            id,
                            row.group === group ? { ...row, group: next } : row,
                          ]),
                        ),
                      };
                    });
                  }}
                />
                <span className="font-mono text-[11px]">({rows.length})</span>
                {board.groups.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Delete group ${redact.title(group)}`}
                    title="Delete group (projects are kept)"
                    disabled={redact.on}
                    onClick={() => saveBoard((prev) => deleteProjectGroup(prev, group))}
                    className="rounded-sm p-0.5 hover:bg-accent hover:text-foreground disabled:opacity-50"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              {!shut && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[52rem] border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th className="px-2 py-2 font-medium">Title</th>
                        <th className="px-2 py-2 font-medium">Status</th>
                        <th className="px-2 py-2 font-medium">Start date</th>
                        <th className="px-2 py-2 font-medium">Due date</th>
                        <th className="px-2 py-2 font-medium">Assignee</th>
                        <th className="px-2 py-2 font-medium">Hours Spent</th>
                        <th className="w-8 px-2 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((project) => {
                        const extra = rowFor(board, project.id, project.created_at);
                        const assignees = project.person_ids.flatMap((id) => {
                          const person = byId.get(id);
                          return person ? [person] : [];
                        });
                        return (
                          <tr
                            key={project.id}
                            onDragOver={(event) => {
                              if (!carries(event, PERSON_DRAG)) return;
                              event.preventDefault();
                              event.dataTransfer.dropEffect = "copy";
                              setOverGoal(project.id);
                            }}
                            onDragLeave={(event) => {
                              if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                                setOverGoal(null);
                            }}
                            onDrop={(event) => dropPerson(project, event)}
                            className={cn(
                              "border-b border-border/70 hover:bg-accent/30",
                              overGoal === project.id && "bg-accent/50",
                            )}
                          >
                            <td className="px-2 py-1.5">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  draggable
                                  onDragStart={(event) => {
                                    event.dataTransfer.setData(PROJECT_DRAG, project.id);
                                    event.dataTransfer.effectAllowed = "move";
                                  }}
                                  className="cursor-grab rounded-sm p-0.5 text-muted-foreground hover:text-foreground active:cursor-grabbing"
                                  aria-label={`Drag ${redact.title(project.title)}`}
                                >
                                  <GripVertical className="size-3.5" />
                                </button>
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <button
                                      type="button"
                                      aria-label={`Emoji for ${redact.title(project.title)}`}
                                      disabled={redact.on}
                                      className="text-base leading-none"
                                    >
                                      {project.icon}
                                    </button>
                                  </PopoverTrigger>
                                  <PopoverContent align="start" className="w-80 p-3">
                                    <EmojiField
                                      value={project.icon}
                                      onChange={(icon) =>
                                        save(project.id, inputOf(project, { icon }))
                                      }
                                    />
                                  </PopoverContent>
                                </Popover>
                                <input
                                  aria-label={`Title of ${redact.title(project.title)}`}
                                  value={redact.on ? redact.title(project.title) : project.title}
                                  disabled={redact.on}
                                  onChange={(event) => {
                                    const title = event.target.value;
                                    setProjects((old) =>
                                      old.map((item) =>
                                        item.id === project.id ? { ...item, title } : item,
                                      ),
                                    );
                                    clearTimeout(titleTimers.current[project.id]);
                                    titleTimers.current[project.id] = setTimeout(() => {
                                      const next = title.replace(/\s+/g, " ").trim();
                                      if (!next) return;
                                      save(
                                        project.id,
                                        inputOf({ ...project, title: next }, { title: next }),
                                      );
                                    }, 400);
                                  }}
                                  onBlur={(event) => {
                                    clearTimeout(titleTimers.current[project.id]);
                                    const title = event.target.value.replace(/\s+/g, " ").trim();
                                    if (!title) {
                                      refresh();
                                      return;
                                    }
                                    save(project.id, inputOf({ ...project, title }, { title }));
                                  }}
                                  className="min-w-0 flex-1 bg-transparent outline-hidden"
                                />
                                <button
                                  type="button"
                                  onClick={() => onOpen(project)}
                                  className="text-xs text-muted-foreground hover:text-foreground"
                                >
                                  Open
                                </button>
                              </div>
                            </td>
                            <td className="px-2 py-1.5">
                              <Popover>
                                <PopoverTrigger asChild>
                                  <button
                                    type="button"
                                    disabled={redact.on}
                                    className={cn(
                                      "rounded-full px-2 py-0.5 text-xs",
                                      STATUS_PILL[extra.status],
                                    )}
                                  >
                                    {PROJECT_STATUS_LABEL[extra.status]}
                                  </button>
                                </PopoverTrigger>
                                <PopoverContent align="start" className="grid w-40 gap-1 p-1">
                                  {PROJECT_STATUSES.map((status) => (
                                    <button
                                      key={status}
                                      type="button"
                                      onClick={() => touch(project.id, { status })}
                                      className="rounded-sm px-2 py-1 text-left hover:bg-accent"
                                    >
                                      <span
                                        className={cn(
                                          "rounded-full px-2 py-0.5 text-xs",
                                          STATUS_PILL[status],
                                        )}
                                      >
                                        {PROJECT_STATUS_LABEL[status]}
                                      </span>
                                    </button>
                                  ))}
                                </PopoverContent>
                              </Popover>
                            </td>
                            <td className="px-2 py-1.5">
                              <ProjectDateField
                                label={`Start date of ${redact.title(project.title)}`}
                                value={project.start_month}
                                disabled={redact.on}
                                onChange={(start_month) => {
                                  if (projectSpanProblem(start_month, project.end_month)) {
                                    toast.error("The timeline can't end before it starts.");
                                    return;
                                  }
                                  save(project.id, inputOf(project, { start_month }));
                                }}
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <ProjectDateField
                                label={`Due date of ${redact.title(project.title)}`}
                                value={project.end_month}
                                edge="end"
                                disabled={redact.on}
                                onChange={(end_month) => {
                                  if (projectSpanProblem(project.start_month, end_month)) {
                                    toast.error("The timeline can't end before it starts.");
                                    return;
                                  }
                                  save(project.id, inputOf(project, { end_month }));
                                }}
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <div className="flex flex-wrap gap-x-1 text-xs">
                                {assignees.length === 0 ? (
                                  <span className="text-muted-foreground">Drop a person</span>
                                ) : (
                                  assignees.map((person, index) => (
                                    <span
                                      key={person.id}
                                      draggable
                                      onDragStart={(event) => {
                                        event.dataTransfer.setData(PERSON_DRAG, person.id);
                                        event.dataTransfer.effectAllowed = "copy";
                                      }}
                                      className="cursor-grab active:cursor-grabbing"
                                    >
                                      {index > 0 && ", "}
                                      <PersonName
                                        id={person.id}
                                        name={person.name}
                                        className="underline-offset-2 hover:underline"
                                      />
                                    </span>
                                  ))
                                )}
                              </div>
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="number"
                                min={0}
                                step={0.5}
                                aria-label={`Hours spent on ${redact.title(project.title)}`}
                                value={extra.hours ?? ""}
                                disabled={redact.on}
                                onChange={(event) => {
                                  const raw = event.target.value;
                                  touch(project.id, {
                                    hours: raw === "" ? null : Math.max(0, Number(raw) || 0),
                                  });
                                }}
                                className="w-16 bg-transparent outline-hidden"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <button
                                type="button"
                                aria-label={`Delete ${redact.title(project.title)}`}
                                onClick={() => remove(project.id)}
                                className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      <tr>
                        <td colSpan={7} className="px-2 py-1.5">
                          <NewProjectRow
                            disabled={redact.on}
                            onAdd={(title) => add(title, group)}
                          />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function GroupName({
  name,
  disabled,
  onRename,
}: {
  name: string;
  disabled: boolean;
  onRename: (name: string) => void;
}) {
  const redact = useRedact();
  const [value, setValue] = useState(name);
  return (
    <input
      aria-label="Group name"
      value={redact.on ? redact.title(name) : value}
      disabled={disabled}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => onRename(value.replace(/\s+/g, " ").trim())}
      className="bg-transparent font-display text-xl tracking-tight text-foreground outline-hidden"
    />
  );
}

function NewProjectRow({ disabled, onAdd }: { disabled: boolean; onAdd: (title: string) => void }) {
  const [title, setTitle] = useState("");
  const commit = () => {
    const next = title.replace(/\s+/g, " ").trim();
    if (!next) return;
    onAdd(next);
    setTitle("");
  };
  return (
    <input
      aria-label="Enter project title"
      placeholder="Enter project title…"
      value={title}
      disabled={disabled}
      onChange={(event) => setTitle(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        commit();
      }}
      onBlur={commit}
      className="w-full bg-transparent text-sm outline-hidden placeholder:text-muted-foreground/60"
    />
  );
}
