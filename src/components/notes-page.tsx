import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Node, mergeAttributes, type JSONContent } from "@tiptap/core";
import {
  EditorContent,
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  type NodeViewProps,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { Highlighter, MessageSquarePlus, MoreHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { EmojiField } from "@/components/emoji-field";
import { SidePage } from "@/components/side-page";
import { SheetTitle } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useAutosave } from "@/hooks/use-autosave";
import { useRedact } from "@/hooks/use-redact";
import { supabase } from "@/integrations/supabase/client";
import { saveNotesDoc } from "@/lib/api/settings";
import { notesDocQuery } from "@/lib/queries";

/** One full-width notes page, opened from Relationships. Nothing behind it is blurred. */
export function NotesPage({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <SidePage open={open} fullWidth onClose={onClose}>
      {open && <NotesBody />}
    </SidePage>
  );
}

function NotesBody() {
  const doc = useQuery(notesDocQuery());
  if (doc.isPending)
    return (
      <div className="p-12">
        <SheetTitle>Notes</SheetTitle>
        <p className="mt-6 text-sm text-muted-foreground">Loading notes…</p>
      </div>
    );
  if (doc.error)
    return (
      <div className="p-12">
        <SheetTitle>Notes</SheetTitle>
        <p className="mt-6 text-sm text-danger">{doc.error.message}</p>
      </div>
    );
  return <NotesEditor initial={doc.data} />;
}

/** A callout is a block with an editable emoji and normal paragraph content, not raw HTML. */
const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return { emoji: { default: "💡" } };
  },
  parseHTML() {
    return [{ tag: 'div[data-callout="true"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-callout": "true" }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});

function CalloutView({ node, updateAttributes, editor }: NodeViewProps) {
  const [open, setOpen] = useState(false);
  const emoji = typeof node.attrs["emoji"] === "string" ? node.attrs["emoji"] : "💡";
  return (
    <NodeViewWrapper className="my-3 flex items-start gap-3 rounded-sm bg-muted px-4 py-3">
      <div contentEditable={false}>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button type="button" aria-label="Callout emoji" className="text-xl">
              {emoji}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-3" align="start">
            <EmojiField
              value={emoji}
              onChange={(next) => {
                updateAttributes({ emoji: next });
                setOpen(false);
                editor.commands.focus();
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      <NodeViewContent className="min-w-0 flex-1" />
    </NodeViewWrapper>
  );
}

function NotesEditor({ initial }: { initial: unknown }) {
  const redact = useRedact();
  const queryClient = useQueryClient();
  // Only a document is handed to the editor; its schema ignores anything it doesn't support.
  const content =
    typeof initial === "object" && initial !== null && "type" in initial
      ? (initial as JSONContent)
      : { type: "doc", content: [{ type: "paragraph" }] };
  const { change, flush, status } = useAutosave(content, async (value) => {
    await saveNotesDoc(supabase, value);
    queryClient.setQueryData(notesDocQuery().queryKey, value);
  });
  const changeRef = useRef(change);
  changeRef.current = change;
  const flushRef = useRef(flush);
  flushRef.current = flush;
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Highlight.configure({ multicolor: true }),
      Callout,
    ],
    content,
    immediatelyRender: false,
    editorProps: {
      attributes: { role: "textbox", "aria-label": "Notes document", "aria-multiline": "true" },
    },
    onUpdate: ({ editor: current }) => changeRef.current(current.getJSON()),
    onBlur: () => void flushRef.current(),
  });
  const highlight = (color: "yellow" | "pink") => {
    editor
      ?.chain()
      .focus()
      .toggleHighlight({ color: `var(--hl-${color})` })
      .run();
  };
  const callout = () => {
    if (!editor) return;
    // A callout goes after the current text, never over the selected words.
    editor
      .chain()
      .focus()
      .setTextSelection(editor.state.selection.to)
      .insertContent({
        type: "callout",
        attrs: { emoji: "💡" },
        content: [
          { type: "paragraph", content: [{ type: "text", text: "A thought worth keeping…" }] },
        ],
      })
      .run();
  };
  // Keep the editor and its save queue alive while its contents are hidden. Turning
  // Private view off must restore this draft, not reopen an older saved document.
  if (redact.on)
    return (
      <div className="p-12">
        <SheetTitle>Notes</SheetTitle>
        <p className="mt-6 text-sm text-muted-foreground">Notes are hidden in Private view.</p>
      </div>
    );
  return (
    <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col px-8 pt-12 pb-10 sm:px-14">
      <div className="mb-8 flex items-center gap-3">
        <SheetTitle className="font-display text-4xl tracking-tight">Notes</SheetTitle>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Notes formatting"
              title="Highlight or add a callout"
              className="rounded-sm p-1 text-muted-foreground/60 hover:bg-accent"
            >
              <MoreHorizontal className="size-4" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="grid w-48 gap-1 p-2">
            <button
              type="button"
              onClick={() => highlight("yellow")}
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
            >
              <Highlighter className="size-4 text-blob-0" /> Yellow highlight
            </button>
            <button
              type="button"
              onClick={() => highlight("pink")}
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
            >
              <Highlighter className="size-4 text-blob-1" /> Pink highlight
            </button>
            <button
              type="button"
              onClick={callout}
              className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
            >
              <MessageSquarePlus className="size-4" /> Add callout
            </button>
          </PopoverContent>
        </Popover>
        <span aria-live="polite" className="ml-auto text-xs text-muted-foreground">
          {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
        </span>
      </div>
      <ContextMenu>
        <ContextMenuTrigger className="notes-doc flex-1">
          <EditorContent editor={editor} />
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onSelect={() => highlight("yellow")}>Yellow highlight</ContextMenuItem>
          <ContextMenuItem onSelect={() => highlight("pink")}>Pink highlight</ContextMenuItem>
          <ContextMenuItem onSelect={() => editor?.chain().focus().unsetHighlight().run()}>
            Remove highlight
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={callout}>Add callout</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <p className="mt-8 text-xs text-muted-foreground/60">
        Select words to highlight. Right-click or two-finger tap for highlights and callouts.
      </p>
    </div>
  );
}
