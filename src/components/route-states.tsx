import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="index-card mx-auto mt-10 max-w-md p-6 text-center">
      <h1 className="font-display text-xl">This page didn't load</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {error instanceof Error ? error.message : "Something went wrong."}
      </p>
      <Button
        className="mt-4"
        onClick={() => {
          router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="index-card mx-auto mt-10 max-w-md p-6 text-center">
      <h1 className="font-display text-xl">Nothing here</h1>
      <p className="mt-2 text-sm text-muted-foreground">It may have been deleted.</p>
      <Button asChild className="mt-4">
        <Link to="/relationships">Back to Relationships</Link>
      </Button>
    </div>
  );
}

export function PageHeader({
  title,
  lead,
  children,
  size = "lg",
}: {
  title: string;
  lead: string;
  children?: React.ReactNode;
  size?: "lg" | "sm";
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1
          className={
            size === "sm"
              ? "font-display text-xl tracking-tight"
              : "font-display text-3xl tracking-tight"
          }
        >
          {title}
        </h1>
        {lead && <p className="mt-1 text-sm text-muted-foreground">{lead}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
