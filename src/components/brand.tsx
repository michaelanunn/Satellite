export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <ellipse
        cx="16"
        cy="16"
        rx="13"
        ry="5.5"
        transform="rotate(-28 16 16)"
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth="1.6"
      />
      <circle cx="16" cy="16" r="5" className="fill-foreground" />
      <circle cx="26.2" cy="9.4" r="2.6" className="fill-primary" />
    </svg>
  );
}
