import { createFileRoute, redirect } from "@tanstack/react-router";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The old card page is gone; its address opens the person's notes over Relationships.
export const Route = createFileRoute("/_authenticated/cards/$personId")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/relationships",
      search: UUID.test(params.personId) ? { person: params.personId } : {},
      replace: true,
    });
  },
});
