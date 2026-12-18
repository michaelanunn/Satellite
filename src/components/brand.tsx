export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect
        x="2"
        y="6"
        width="28"
        height="20"
        rx="2.5"
        className="fill-card stroke-foreground"
        strokeWidth="2"
      />
      <path d="M3 12.5h26" className="stroke-rule-red" strokeWidth="2" />
      <path
        d="M7 17.5h18M7 21.5h12"
        className="stroke-rule-blue"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
