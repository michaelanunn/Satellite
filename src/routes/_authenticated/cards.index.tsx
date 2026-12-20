import { createFileRoute, redirect } from "@tanstack/react-router";

// The old card list is gone; its address leads to Relationships.
export const Route = createFileRoute("/_authenticated/cards/")({
  beforeLoad: () => {
    throw redirect({ to: "/relationships", replace: true });
  },
});
