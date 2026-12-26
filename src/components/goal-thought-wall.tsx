import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { GripVertical, Palette, Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAutosave } from "@/hooks/use-autosave";
import { useRedact } from "@/hooks/use-redact";
import { supabase } from "@/integrations/supabase/client";
import {
  createGoalThought,
  deleteGoalThought,
  moveGoalThought,
  setGoalThoughtBody,
  setGoalThoughtColor,
} from "@/lib/api/goal-thoughts";
import { GOAL_THOUGHT_MAX, positionAfterDrop, type GoalThought } from "@/lib/core/home";
import { NOTE_BG, noteInk, pick } from "@/lib/group-colors";
import { goalThoughtsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

const DRAG = "application/x-satellite-goal-thought";

/** A separate sticky-note wall: ideas about goals, not goals themselves. */
export function GoalThoughtWall() {
  const { data: notes } = useSuspenseQuery(goalThoughtsQuery());
  const queryClient = useQueryClient();
  const redact = useRedact();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["goal-thoughts"] });
  const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "That didn't save");
  const add = useMutation({
    mutationFn: () =>
      createGoalThought(
        supabase,
        notes.length % 6,
        Math.max(-1, ...notes.map((n) => n.position)) + 1,
      ),
    onSuccess: refresh,
    onError,
  });
  const move = useMutation({
    mutationFn: (v: { id: string; position: number }) =>
      moveGoalThought(supabase, v.id, v.position),
    onSuccess: refresh,
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteGoalThought(supabase, id),
    onSuccess: refresh,
    onError,
  });
  const recolor = useMutation({
    mutationFn: (v: { id: string; color: number }) => setGoalThoughtColor(supabase, v.id, v.color),
    onMutate: (v) =>
      queryClient.setQueryData(goalThoughtsQuery().queryKey, (old) =>
        old?.map((note) => (note.id === v.id ? { ...note, color: v.color } : note)),
      ),
    onSettled: refresh,
    onError,
  });
  return (
    <section aria-label="Sticky note wall" className="mt-12 border-t border-border pt-5">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-display text-xl tracking-tight">Sticky note wall</h2>
        <button
          type="button"
          aria-label="New thought"
          disabled={add.isPending || redact.on}
          onClick={() => add.mutate()}
          className="rounded-sm p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Plus className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] items-start gap-5">
        {notes.map((n, i) => (
          <div
            key={n.id}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(DRAG)) e.preventDefault();
            }}
            onDrop={(e) => {
              const id = e.dataTransfer.getData(DRAG);
              if (!id) return;
              e.preventDefault();
              const position = positionAfterDrop(notes, id, n.id);
              if (position !== null) move.mutate({ id, position });
            }}
          >
            <ThoughtNote
              note={n}
              i={i}
              onDelete={() => remove.mutate(n.id)}
              onColor={(color) => recolor.mutate({ id: n.id, color })}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function ThoughtNote({
  note,
  i,
  onDelete,
  onColor,
}: {
  note: GoalThought;
  i: number;
  onDelete: () => void;
  onColor: (color: number) => void;
}) {
  const queryClient = useQueryClient();
  const redact = useRedact();
  const [body, setBody] = useState(note.body);
  const { change, flush, status } = useAutosave(note.body, async (value) => {
    await setGoalThoughtBody(supabase, note.id, value);
    await queryClient.invalidateQueries({ queryKey: ["goal-thoughts"] });
  });
  return (
    <article
      className={cn(
        "sticky-note min-h-40 p-3",
        pick(NOTE_BG, note.color, "bg-secondary"),
        noteInk(note.color),
        i % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.5deg]",
      )}
    >
      <div className="mb-2 flex justify-between">
        <span
          role="img"
          aria-label={`Drag thought ${i + 1}`}
          draggable={!redact.on}
          onDragStart={(e) => {
            e.dataTransfer.setData(DRAG, note.id);
            e.dataTransfer.effectAllowed = "move";
          }}
          className="cursor-grab text-foreground/40 active:cursor-grabbing"
        >
          <GripVertical className="size-3.5" />
        </span>
        <div className="flex items-center gap-0.5">
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={`Change colour of thought ${i + 1}`}
                title="Change colour"
                disabled={redact.on}
                className="text-foreground/40 hover:text-foreground disabled:opacity-50"
              >
                <Palette className="size-3.5" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-2">
              <div role="radiogroup" aria-label="Note colour" className="grid grid-cols-6 gap-1.5">
                {NOTE_BG.map((bg, color) => (
                  <button
                    key={bg}
                    type="button"
                    role="radio"
                    aria-checked={note.color === color}
                    aria-label={`Colour ${color + 1}`}
                    onClick={() => onColor(color)}
                    className={cn(
                      "size-6 rounded-full border-2",
                      bg,
                      note.color === color ? "border-foreground" : "border-transparent",
                    )}
                  />
                ))}
              </div>
            </PopoverContent>
          </Popover>
          <button
            type="button"
            aria-label={`Delete thought ${i + 1}`}
            disabled={redact.on}
            onClick={() => {
              // Finish the last edit before deleting, so a close-save never restores a deleted note.
              void flush().then(onDelete);
            }}
            className="text-foreground/40 hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>
      {redact.on ? (
        <p className="text-sm">{redact.text(note.body)}</p>
      ) : (
        <textarea
          aria-label={`Goal thought ${i + 1}`}
          value={body}
          maxLength={GOAL_THOUGHT_MAX}
          onChange={(e) => {
            setBody(e.target.value);
            change(e.target.value);
          }}
          onBlur={() => void flush()}
          placeholder="A thought about your projects…"
          className="min-h-28 w-full resize-y bg-transparent text-sm leading-6 outline-hidden placeholder:text-foreground/45"
        />
      )}
      <p aria-live="polite" className="h-3 text-[10px] text-foreground/45">
        {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
      </p>
    </article>
  );
}
