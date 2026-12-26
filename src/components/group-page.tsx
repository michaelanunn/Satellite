import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { SidePage } from "@/components/side-page";
import { SheetTitle } from "@/components/ui/sheet";
import { useAutosave } from "@/hooks/use-autosave";
import { useRedact } from "@/hooks/use-redact";
import { supabase } from "@/integrations/supabase/client";
import { setGroupDescription } from "@/lib/api/groups";
import { saveSettings } from "@/lib/api/settings";
import { GROUP_DESCRIPTION_MAX } from "@/lib/core/home";

export function GroupPage({
  target,
  onClose,
}: {
  target: { id: string | null; name: string; description: string } | null;
  onClose: () => void;
}) {
  return (
    <SidePage open={target !== null} onClose={onClose}>
      {target && <Description key={target.id ?? "orbit"} target={target} />}
    </SidePage>
  );
}

function Description({
  target,
}: {
  target: { id: string | null; name: string; description: string };
}) {
  const queryClient = useQueryClient();
  const redact = useRedact();
  const [text, setText] = useState(target.description);
  const { change, status, flush } = useAutosave(target.description, async (value) => {
    if (target.id) await setGroupDescription(supabase, target.id, value);
    else await saveSettings(supabase, { orbit_description: value });
    await queryClient.invalidateQueries({ queryKey: [target.id ? "groups" : "settings"] });
  });
  return (
    <div className="flex min-h-full flex-col px-8 py-12 sm:px-14">
      <SheetTitle className="font-display text-4xl tracking-tight">
        {redact.title(target.name)}
      </SheetTitle>
      {redact.on ? (
        <p className="mt-6 text-sm text-muted-foreground">Description is hidden in Private view.</p>
      ) : (
        <textarea
          aria-label="Group description"
          placeholder="What brings these people together…"
          value={text}
          maxLength={GROUP_DESCRIPTION_MAX}
          onChange={(e) => {
            setText(e.target.value);
            change(e.target.value);
          }}
          onBlur={() => void flush()}
          className="mt-6 min-h-[60vh] w-full flex-1 resize-none bg-transparent text-[15px] leading-7 outline-hidden placeholder:text-muted-foreground/60"
        />
      )}
      <p aria-live="polite" className="mt-2 h-4 text-xs text-muted-foreground">
        {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
      </p>
    </div>
  );
}
