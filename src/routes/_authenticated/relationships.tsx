import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { emptyPerson } from "@/components/person-fields";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { createGroup, deleteGroup, renameGroup, setPersonGroup } from "@/lib/api/groups";
import { createPerson } from "@/lib/api/people";
import { ATTENTION_STATUSES, type Person } from "@/lib/core/types";
import { GROUP_COLORS, type Group } from "@/lib/core/world";
import { NOTE_BG, pick } from "@/lib/group-colors";
import { allPeopleQuery, groupsQuery } from "@/lib/queries";
import { useRedact } from "@/hooks/use-redact";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/relationships")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => {
    const q = s["q"];
    return typeof q === "string" && q ? { q: q.slice(0, 80) } : {};
  },
  head: () => ({
    meta: [
      { title: "Relationships — Satellite" },
      { name: "description", content: "Everyone you know, by group, at a glance." },
      { property: "og:title", content: "Relationships — Satellite" },
      { property: "og:description", content: "Everyone you know, by group, at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(allPeopleQuery()),
      context.queryClient.ensureQueryData(groupsQuery()),
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: RelationshipsPage,
});

const SUB_LINKS = [
  { to: "/queue", label: "Queue" },
  { to: "/audit", label: "Audit" },
  { to: "/cards", label: "All cards" },
] as const;

function RelationshipsPage() {
  const { data: people } = useSuspenseQuery(allPeopleQuery());
  const { data: groups } = useSuspenseQuery(groupsQuery());
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const redact = useRedact();
  const [newGroup, setNewGroup] = useState("");

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["people"] }),
      queryClient.invalidateQueries({ queryKey: ["groups"] }),
    ]);
  const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "That didn't save");

  const addGroup = useMutation({
    mutationFn: (name: string) => createGroup(supabase, name, groups.length % GROUP_COLORS),
    onSuccess: async () => {
      setNewGroup("");
      await refresh();
    },
    onError,
  });
  const rename = useMutation({
    mutationFn: (v: { id: string; name: string }) => renameGroup(supabase, v.id, v.name),
    onSettled: refresh,
    onError,
  });
  const removeGroup = useMutation({
    mutationFn: (id: string) => deleteGroup(supabase, id),
    onSuccess: refresh,
    onError,
  });
  const move = useMutation({
    mutationFn: (v: { personId: string; groupId: string | null }) =>
      setPersonGroup(supabase, v.personId, v.groupId),
    onSuccess: refresh,
    onError,
  });
  /** A typed name joins the group: an existing person moves there, a new name gets a card. */
  const addName = useMutation({
    mutationFn: async (v: { name: string; groupId: string | null }) => {
      const wanted = v.name.trim().toLowerCase();
      const existing = people.find((p) => p.name.trim().toLowerCase() === wanted);
      if (existing) {
        if (v.groupId === null)
          throw new Error(`${redact.name(existing.id, existing.name)} is already on file.`);
        await setPersonGroup(supabase, existing.id, v.groupId);
        return;
      }
      const created = await createPerson(supabase, emptyPerson(v.name));
      if (v.groupId) await setPersonGroup(supabase, created.id, v.groupId);
    },
    onSuccess: refresh,
    onError,
  });

  // The private view hides names, so a typed name neither shows nor filters while it is on.
  const q = redact.on ? "" : (search.q ?? "").trim().toLowerCase();
  const shown = q ? people.filter((p) => p.name.toLowerCase().includes(q)) : people;
  const inGroup = (id: string | null) => shown.filter((p) => p.group_id === id);
  const known = new Set(groups.map((g) => g.id));
  const loose = shown.filter((p) => p.group_id === null || !known.has(p.group_id));

  const onNewGroup = (e: FormEvent) => {
    e.preventDefault();
    if (newGroup.trim() && !addGroup.isPending) addGroup.mutate(newGroup);
  };

  return (
    <div className="text-xs">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="font-display text-xl tracking-tight">Relationships</h1>
        <span className="font-mono text-muted-foreground">
          {people.length} {people.length === 1 ? "person" : "people"}
        </span>
        <input
          type="search"
          aria-label="Filter names"
          placeholder="Filter names"
          value={redact.on ? "" : (search.q ?? "")}
          disabled={redact.on}
          onChange={(e) =>
            navigate({
              to: ".",
              search: e.target.value ? { q: e.target.value } : {},
              replace: true,
            })
          }
          className="h-7 w-40 rounded-sm border border-input bg-card px-2 outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
        <nav aria-label="More" className="ml-auto flex flex-wrap items-center gap-3">
          {SUB_LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              {l.label}
            </Link>
          ))}
          <Button asChild size="sm" className="h-7 px-2.5 text-xs">
            <Link to="/debrief">Debrief</Link>
          </Button>
        </nav>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] items-start gap-4">
        {groups.map((g, i) => (
          <Note
            key={g.id}
            group={g}
            tilt={i % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.5deg]"}
            people={inGroup(g.id)}
            busy={addName.isPending}
            onRename={(name) => rename.mutate({ id: g.id, name })}
            onDelete={() => removeGroup.mutate(g.id)}
            onAdd={(name) => addName.mutate({ name, groupId: g.id })}
            onRemove={(personId) => move.mutate({ personId, groupId: null })}
          />
        ))}
        <Note
          group={null}
          tilt=""
          people={loose}
          busy={addName.isPending}
          onAdd={(name) => addName.mutate({ name, groupId: null })}
        />
        <form onSubmit={onNewGroup} className="rounded-sm border border-dashed border-input p-2.5">
          <label
            htmlFor="new-group"
            className="font-mono uppercase tracking-wide text-muted-foreground"
          >
            New group
          </label>
          <input
            id="new-group"
            value={newGroup}
            maxLength={80}
            onChange={(e) => setNewGroup(e.target.value)}
            placeholder="e.g. Exes — press Enter"
            className="mt-1.5 w-full border-0 border-b border-border bg-transparent pb-0.5 text-sm outline-hidden placeholder:text-muted-foreground/70 focus-visible:border-ring"
          />
        </form>
      </div>
    </div>
  );
}

interface NoteProps {
  group: Group | null;
  tilt: string;
  people: Person[];
  busy: boolean;
  onAdd: (name: string) => void;
  onRename?: (name: string) => void;
  onDelete?: () => void;
  onRemove?: (personId: string) => void;
}

function Note({ group, tilt, people, busy, onAdd, onRename, onDelete, onRemove }: NoteProps) {
  const redact = useRedact();
  const [name, setName] = useState("");
  const title = group ? group.name : "Ungrouped";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    onAdd(name.trim());
    setName("");
  };

  return (
    <section
      aria-label={title}
      className={cn(
        "sticky-note p-2.5",
        group ? pick(NOTE_BG, group.color, "bg-secondary") : "bg-secondary",
        tilt,
      )}
    >
      <div className="flex items-center gap-1">
        {group && onRename ? (
          <input
            key={group.name}
            aria-label="Group name"
            defaultValue={group.name}
            maxLength={80}
            onBlur={(e) => {
              const next = e.target.value.trim();
              if (next && next !== group.name) onRename(next);
              else e.target.value = group.name;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className="min-w-0 flex-1 border-0 bg-transparent text-sm font-semibold outline-hidden focus-visible:underline"
          />
        ) : (
          <h2 className="min-w-0 flex-1 text-sm font-semibold">{title}</h2>
        )}
        <span className="font-mono text-foreground/60">{people.length}</span>
        {onDelete && (
          <button
            type="button"
            aria-label={`Delete group ${title}`}
            title="Delete group (people are kept)"
            onClick={onDelete}
            className="rounded-sm p-0.5 text-foreground/50 hover:bg-background/30 hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        )}
      </div>
      <ul className="mt-1.5">
        {people.map((p) => (
          <li key={p.id} className="flex items-center gap-1 leading-5">
            <Link
              to="/cards/$personId"
              params={{ personId: p.id }}
              className={cn(
                "min-w-0 flex-1 truncate hover:underline",
                ATTENTION_STATUSES.includes(p.status) && "text-foreground/55",
              )}
            >
              {redact.name(p.id, p.name)}
            </Link>
            {onRemove && (
              <button
                type="button"
                aria-label={`Remove ${redact.name(p.id, p.name)} from ${title}`}
                onClick={() => onRemove(p.id)}
                className="rounded-sm p-0.5 text-foreground/40 hover:bg-background/30 hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="mt-1">
        <input
          aria-label={`Add a name to ${title}`}
          value={name}
          maxLength={200}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          placeholder="+ name"
          className="w-full border-0 bg-transparent leading-5 outline-hidden placeholder:text-foreground/45 focus-visible:placeholder:text-foreground/70"
        />
      </form>
    </section>
  );
}
