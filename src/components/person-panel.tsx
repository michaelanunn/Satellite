import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { useMatches } from "@tanstack/react-router";
import { PersonThoughts } from "@/components/thoughts";
import { SidePage } from "@/components/side-page";
import { SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { updatePerson } from "@/lib/api/people";
import { PERSON_NOTES_MAX, type Person } from "@/lib/core/types";
import { personQuery } from "@/lib/queries";
import { useRedact } from "@/hooks/use-redact";
import { cn } from "@/lib/utils";

const OpenPersonContext = createContext<(id: string) => void>(() => {});
const ClosePersonContext = createContext<() => void>(() => {});
const CurrentPersonContext = createContext<string | null>(null);

export function useClosePerson() {
  return useContext(ClosePersonContext);
}
export function useCurrentPerson() {
  return useContext(CurrentPersonContext);
}

/** Opens a person's page: a panel over the right half of the screen with their notes. */
export function useOpenPerson() {
  return useContext(OpenPersonContext);
}

export function PersonPanelProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<string | null>(null);
  // The page belongs to the tab it was opened on.
  const pathname = useMatches({ select: (matches) => matches.at(-1)?.pathname ?? "" });
  const seen = useRef(pathname);
  useEffect(() => {
    if (seen.current === pathname) return;
    seen.current = pathname;
    setId(null);
  }, [pathname]);
  return (
    <OpenPersonContext.Provider value={setId}>
      <ClosePersonContext.Provider value={() => setId(null)}>
        <CurrentPersonContext.Provider value={id}>
          {children}
          {/* In the World a click anywhere else puts the page away; elsewhere it stays for the next name. */}
          <SidePage
            open={id !== null}
            onClose={() => setId(null)}
            closeOnOutside={pathname === "/world"}
          >
            {id && <PanelBody key={id} id={id} />}
          </SidePage>
        </CurrentPersonContext.Provider>
      </ClosePersonContext.Provider>
    </OpenPersonContext.Provider>
  );
}

/** A person's name that opens their page when clicked. */
export function PersonName({
  id,
  name,
  className,
}: {
  id: string;
  name: string;
  className?: string;
}) {
  const open = useOpenPerson();
  const redact = useRedact();
  return (
    <button
      type="button"
      onClick={() => open(id)}
      className={cn("cursor-pointer text-left", className)}
    >
      {redact.name(id, name)}
    </button>
  );
}

function PanelBody({ id }: { id: string }) {
  const person = useQuery(personQuery(id));
  if (person.isPending)
    return (
      <div className="p-10">
        <SheetTitle className="sr-only">Person</SheetTitle>
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  if (!person.data)
    return (
      <div className="p-10">
        <SheetTitle className="font-display text-2xl">Not found</SheetTitle>
        <SheetDescription className="mt-2">
          {person.error ? person.error.message : "This person is no longer here."}
        </SheetDescription>
      </div>
    );
  return <PersonPage person={person.data} />;
}

function PersonPage({ person }: { person: Person }) {
  const redact = useRedact();
  const queryClient = useQueryClient();
  const [name, setName] = useState(person.name);
  const [notes, setNotes] = useState(person.notes);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const saved = useRef({ name: person.name, notes: person.notes });
  const latest = useRef({ name, notes });
  latest.current = { name, notes };

  const flush = useCallback(async () => {
    const next = { name: latest.current.name.trim(), notes: latest.current.notes };
    const patch: { name?: string; notes?: string } = {};
    if (next.name && next.name !== saved.current.name) patch.name = next.name;
    if (next.notes !== saved.current.notes) patch.notes = next.notes;
    if (patch.name === undefined && patch.notes === undefined) return;
    const before = saved.current;
    saved.current = { name: patch.name ?? before.name, notes: patch.notes ?? before.notes };
    setStatus("saving");
    try {
      const fresh = await updatePerson(supabase, person.id, patch);
      queryClient.setQueryData(personQuery(person.id).queryKey, fresh);
      await queryClient.invalidateQueries({ queryKey: ["people"] });
      setStatus("saved");
    } catch (e) {
      saved.current = before;
      setStatus("idle");
      toast.error(e instanceof Error ? e.message : "Could not save the notes");
    }
  }, [person.id, queryClient]);

  // Save a moment after typing stops, and once more when the page closes.
  useEffect(() => {
    if (redact.on) return;
    const t = setTimeout(() => void flush(), 700);
    return () => clearTimeout(t);
  }, [name, notes, flush, redact.on]);
  useEffect(() => () => void flush(), [flush]);

  if (redact.on)
    return (
      <div className="px-8 py-12 sm:px-14">
        <SheetTitle className="font-display text-4xl tracking-tight">
          {redact.name(person.id, person.name)}
        </SheetTitle>
        <PersonThoughts id={person.id} />
        <p className="mt-6 text-sm whitespace-pre-wrap break-words text-muted-foreground">
          {person.notes ? redact.text(person.notes) : "Notes are hidden in the private view."}
        </p>
      </div>
    );

  return (
    <div className="flex min-h-full flex-col px-8 py-12 sm:px-14">
      <SheetTitle className="sr-only">{person.name}</SheetTitle>
      <input
        aria-label="Name"
        value={name}
        maxLength={200}
        autoComplete="off"
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (!name.trim()) setName(saved.current.name);
        }}
        className="w-full border-0 bg-transparent font-display text-4xl tracking-tight outline-hidden placeholder:text-muted-foreground/60"
        placeholder="Name"
      />
      <PersonThoughts id={person.id} />
      <textarea
        aria-label="Notes"
        value={notes}
        maxLength={PERSON_NOTES_MAX}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Write anything about them…"
        className="mt-6 min-h-[60vh] w-full flex-1 resize-none border-0 bg-transparent text-[15px] leading-7 outline-hidden placeholder:text-muted-foreground/60"
      />
      <p aria-live="polite" className="mt-2 h-4 font-mono text-xs text-muted-foreground">
        {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
      </p>
    </div>
  );
}
