import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { useRedact } from "@/hooks/use-redact";
import { supabase } from "@/integrations/supabase/client";
import { addThought, removeThought } from "@/lib/api/thoughts";
import { THOUGHT_MAX } from "@/lib/core/home";
import { thoughtsQuery } from "@/lib/queries";

/** The little list of things to say at the next conversation, on a person's page. */
export function PersonThoughts({ id }: { id: string }) {
  const { data: thoughts = [], error, isPending } = useQuery(thoughtsQuery());
  const queryClient = useQueryClient();
  const redact = useRedact();
  const [body, setBody] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["thoughts"] });
  const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "That didn't save");
  const add = useMutation({
    mutationFn: (text: string) => addThought(supabase, id, text),
    onSuccess: async () => {
      setBody("");
      await refresh();
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: (thoughtId: string) => removeThought(supabase, thoughtId),
    onSuccess: refresh,
    onError,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (body.trim() && !add.isPending && !redact.on) add.mutate(body);
  };
  const mine = thoughts.filter((t) => t.person_id === id);
  return (
    <section
      aria-label="Thoughts for next conversation"
      className="mt-6 border-y border-border py-4"
    >
      <h3 className="mb-2 text-xs font-medium text-muted-foreground">
        Thoughts for next conversation
      </h3>
      {isPending && <p className="text-xs text-muted-foreground">Loading thoughts…</p>}
      {error && <p className="text-xs text-danger">{error.message}</p>}
      {mine.length > 0 && (
        <ul className="mb-2 grid gap-2">
          {mine.map((t) => (
            <li key={t.id} className="flex items-start gap-3 text-sm">
              <p className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                {redact.text(t.body)}
              </p>
              {!redact.on && (
                <button
                  type="button"
                  aria-label={`Remove thought: ${t.body}`}
                  title="Said it — remove thought"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(t.id)}
                  className="shrink-0 rounded-sm p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!redact.on && (
        <form onSubmit={submit} className="flex items-center gap-2">
          <input
            aria-label="New thought for next conversation"
            placeholder="Something to say next time…"
            value={body}
            maxLength={THOUGHT_MAX}
            onChange={(e) => setBody(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground/60"
          />
          <button
            type="submit"
            disabled={add.isPending || !body.trim()}
            className="rounded-sm px-2 py-1 text-xs text-muted-foreground hover:bg-accent disabled:opacity-40"
          >
            {add.isPending ? "Keeping…" : "Keep thought"}
          </button>
        </form>
      )}
    </section>
  );
}
