import { isProjectDate } from "@/lib/core/project-dates";
import { GOAL_ICON_DEFAULT } from "@/lib/core/world";

export interface Project {
  id: string;
  title: string;
  icon: string;
  one_liner: string;
  notes: string;
  start_month: string | null;
  end_month: string | null;
  person_ids: string[];
  created_at: string;
}

export interface ProjectInput {
  title: string;
  icon: string;
  one_liner: string;
  notes: string;
  start_month: string | null;
  end_month: string | null;
  person_ids: string[];
}

const KEY = "satellite-projects-v1";

function cleanTitle(title: string) {
  return title.replace(/\s+/g, " ").trim().slice(0, 200);
}

function read(): Project[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { projects?: Project[] };
    if (!Array.isArray(parsed.projects)) return [];
    return parsed.projects.flatMap((project) => {
      if (!project || typeof project.id !== "string" || typeof project.title !== "string")
        return [];
      return [
        {
          id: project.id,
          title: project.title,
          icon: typeof project.icon === "string" && project.icon ? project.icon : GOAL_ICON_DEFAULT,
          one_liner: typeof project.one_liner === "string" ? project.one_liner : "",
          notes: typeof project.notes === "string" ? project.notes : "",
          start_month: isProjectDate(project.start_month) ? project.start_month : null,
          end_month: isProjectDate(project.end_month) ? project.end_month : null,
          person_ids: Array.isArray(project.person_ids)
            ? project.person_ids.filter((id) => typeof id === "string")
            : [],
          created_at:
            typeof project.created_at === "string" ? project.created_at : new Date().toISOString(),
        },
      ];
    });
  } catch {
    return [];
  }
}

function write(projects: Project[]) {
  localStorage.setItem(KEY, JSON.stringify({ projects }));
}

export function listProjects(): Project[] {
  return read();
}

export function createProject(input: Partial<ProjectInput> & { title: string }): Project {
  const title = cleanTitle(input.title);
  if (!title) throw new Error("A project needs a title.");
  const project: Project = {
    id: crypto.randomUUID(),
    title,
    icon: input.icon?.trim() || GOAL_ICON_DEFAULT,
    one_liner: input.one_liner?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    start_month: input.start_month ?? null,
    end_month: input.end_month ?? null,
    person_ids: [...new Set(input.person_ids ?? [])],
    created_at: new Date().toISOString(),
  };
  write([...read(), project]);
  return project;
}

export function updateProject(id: string, input: ProjectInput): Project {
  const title = cleanTitle(input.title);
  if (!title) throw new Error("A project needs a title.");
  const projects = read();
  const current = projects.find((project) => project.id === id);
  if (!current) throw new Error("Could not find that project.");
  const next: Project = {
    ...current,
    title,
    icon: input.icon.trim() || GOAL_ICON_DEFAULT,
    one_liner: input.one_liner.trim(),
    notes: input.notes.trim(),
    start_month: input.start_month,
    end_month: input.end_month,
    person_ids: [...new Set(input.person_ids)],
  };
  write(projects.map((project) => (project.id === id ? next : project)));
  return next;
}

export function deleteProject(id: string) {
  write(read().filter((project) => project.id !== id));
}

export function addProjectPerson(projectId: string, personId: string) {
  const projects = read();
  write(
    projects.map((project) =>
      project.id === projectId && !project.person_ids.includes(personId)
        ? { ...project, person_ids: [...project.person_ids, personId] }
        : project,
    ),
  );
}

export function removeProjectPerson(projectId: string, personId: string) {
  write(
    read().map((project) =>
      project.id === projectId
        ? { ...project, person_ids: project.person_ids.filter((id) => id !== personId) }
        : project,
    ),
  );
}
