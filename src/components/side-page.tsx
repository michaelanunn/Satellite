import type { ReactNode } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";

/**
 * A page over the right half of the screen, like a Notion side page. The rest of the app is
 * neither dimmed nor blocked, so another name can be clicked while it is open.
 */
export function SidePage({
  open,
  onClose,
  closeOnOutside = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Where a click on the rest of the screen should put the page away. */
  closeOnOutside?: boolean;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} modal={false} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        aria-describedby={undefined}
        onInteractOutside={(e) => {
          if (!closeOnOutside) e.preventDefault();
        }}
        className="top-[var(--shell-top,0px)] bottom-0 z-20 flex h-auto w-full flex-col gap-0 overflow-y-auto p-0 shadow-none sm:w-1/2 sm:max-w-none"
      >
        {children}
      </SheetContent>
    </Sheet>
  );
}
