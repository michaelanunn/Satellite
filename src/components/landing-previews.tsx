import type { ReactNode } from "react";
import { Circle, GripVertical, Maximize, Minus, Paintbrush, Plus } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { MONTH_LABELS } from "@/lib/core/economics";
import { cn } from "@/lib/utils";

const TABS = [
  "Home",
  "Relationships",
  "Projects",
  "World",
  "Economics",
  "Quantified Self",
  "Imagery",
] as const;

const CX = 400;
const CY = 118;
const RX_OUT = 328;
const RY_OUT = 100;
const RX_IN = 214;
const RY_IN = 60;
const THICK = 12;

const GOALS = [
  {
    title: "Builder (Classic)",
    line: "Place 100 blocks of any type.",
    icon: "🧱",
  },
  {
    title: "This Land Is My Land (Classic)",
    line: "Use a World Lock or Signal Jammer.",
    icon: "🔒",
  },
  {
    title: "Expert Builder (Classic)",
    line: "Place 100,000 blocks of any type.",
    icon: "🏗️",
  },
] as const;

const PROJECTS = [
  ["Place 100 blocks of any type.", "Doing", "Bronze", "bg-emerald-100 text-emerald-800"],
  ["Use a World Lock or Signal Jammer.", "To do", "Gold", "bg-sky-100 text-sky-800"],
  ["Place 100,000 blocks of any type.", "Spec", "Gold", "bg-pink-100 text-pink-800"],
] as const;

export function AppFrame({
  active,
  children,
  className,
  bleed,
}: {
  active: (typeof TABS)[number];
  children: ReactNode;
  className?: string;
  bleed?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "landing-frame overflow-hidden rounded-2xl border border-white/10 bg-background shadow-[0_40px_120px_-48px_oklch(0_0_0_/_90%)]",
        className,
      )}
    >
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <BrandMark className="size-5 shrink-0" />
        <span className="font-display text-sm leading-none">Satellite</span>
        <div className="hidden min-w-0 flex-1 gap-0.5 overflow-hidden md:flex">
          {TABS.map((tab) => (
            <span
              key={tab}
              className={cn(
                "rounded-sm px-2 py-1 text-[11px] whitespace-nowrap",
                tab === active ? "bg-accent font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {tab}
            </span>
          ))}
        </div>
      </div>
      <div className={cn("bg-background", bleed ? "p-0" : "p-4 sm:p-5")}>{children}</div>
    </div>
  );
}

export function RelationshipsPreview() {
  return (
    <AppFrame active="Relationships">
      <div className="mb-4 flex items-end justify-between gap-3">
        <p className="font-display text-2xl tracking-tight">Relationships</p>
        <span className="rounded-sm border border-input px-2 py-1 text-xs text-muted-foreground">
          Search
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Note
          color="bg-note-3"
          title="Shopkeepers"
          names={["Crazy Jim", "Sales-Man", "Locke The Salesman"]}
        />
        <Note
          color="bg-note-1"
          title="Carnival"
          names={["Ringmaster", "Shockinator", "Jimmy Snow"]}
        />
        <Note
          className="hidden sm:block"
          color="bg-note-2"
          title="Makers"
          names={["Seth", "Hamumu", "Growganoth"]}
        />
      </div>
    </AppFrame>
  );
}

function Note({
  title,
  names,
  color,
  className,
}: {
  title: string;
  names: string[];
  color: string;
  className?: string;
}) {
  return (
    <div className={cn("sticky-note p-3", color, className)}>
      <p className="text-sm font-semibold">{title}</p>
      <ul className="mt-2 grid gap-0.5 text-sm leading-6">
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">+ name</p>
    </div>
  );
}

export function WorldPreview({ tall }: { tall?: boolean }) {
  return (
    <AppFrame active="World" bleed>
      <div
        className={cn("relative overflow-hidden bg-background", tall ? "h-[34rem]" : "h-[28rem]")}
      >
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1 rounded-md bg-background/80 p-1.5 backdrop-blur-sm">
          <Tool>
            <Minus className="size-3.5" />
          </Tool>
          <span className="w-10 text-center font-mono text-[11px] text-muted-foreground">77%</span>
          <Tool>
            <Plus className="size-3.5" />
          </Tool>
          <Tool>
            <Maximize className="size-3.5" />
          </Tool>
          <Tool>
            <Paintbrush className="size-3.5" />
          </Tool>
          <Tool>
            <Circle className="size-3.5" />
          </Tool>
        </div>
        <div className="absolute inset-0 origin-top scale-[0.62] sm:scale-90 lg:scale-100">
          <WorldCluster
            className="top-[16%] left-[6%]"
            label="Builder (Classic)"
            tone="bg-transparent"
            ring
            icon="🧱"
            people={[]}
          />
          <WorldCluster
            className="top-[10%] left-[36%]"
            label="Shopkeepers"
            tone="bg-note-2/40"
            people={[
              { name: "Crazy Jim", color: "bg-blob-2", x: 42, y: 44 },
              { name: "Sales-Man", color: "bg-blob-2", x: 104, y: 38 },
              { name: "Locke", color: "bg-blob-8", x: 72, y: 98 },
            ]}
          />
          <WorldCluster
            className="top-[14%] right-[6%]"
            label="Carnival"
            tone="bg-note-1/40"
            people={[
              { name: "Ringmaster", color: "bg-blob-1", x: 46, y: 42 },
              { name: "Shockinator", color: "bg-blob-1", x: 112, y: 50 },
              { name: "Jimmy Snow", color: "bg-blob-7", x: 70, y: 104 },
            ]}
          />
          <WorldCluster
            className="bottom-[8%] left-[10%]"
            label="This Land Is My Land"
            tone="bg-transparent"
            ring
            icon="🔒"
            people={[]}
          />
          <WorldCluster
            className="bottom-[6%] left-[40%]"
            label="Expert Builder"
            tone="bg-transparent"
            ring
            icon="🏗️"
            people={[]}
          />
          <WorldCluster
            className="right-[8%] bottom-[8%]"
            label="Makers"
            tone="bg-note-8/50"
            people={[
              { name: "Seth", color: "bg-blob-8", x: 44, y: 46 },
              { name: "Hamumu", color: "bg-blob-2", x: 108, y: 40 },
              { name: "Growganoth", color: "bg-blob-14", x: 74, y: 100 },
            ]}
          />
        </div>
      </div>
    </AppFrame>
  );
}

function Tool({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-8 items-center justify-center rounded-md border border-input bg-background text-foreground">
      {children}
    </span>
  );
}

function WorldCluster({
  className,
  label,
  tone,
  people,
  ring,
  icon,
}: {
  className: string;
  label: string;
  tone: string;
  people: { name: string; color: string; x: number; y: number }[];
  ring?: boolean;
  icon?: string;
}) {
  const size = people.length > 0 ? 156 : 136;
  return (
    <div className={cn("absolute", className)} style={{ width: size }}>
      <p className="mb-1 text-center font-mono text-[10px] leading-tight tracking-wide whitespace-nowrap text-muted-foreground uppercase">
        {label}
      </p>
      <div className="relative" style={{ width: size, height: size }}>
        <div className={cn("absolute inset-0 rounded-full", tone)} />
        {ring && (
          <div
            className="world-ring-1 pointer-events-none absolute rounded-full"
            style={{ inset: -7 }}
          />
        )}
        {icon && (
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl">
            {icon}
          </span>
        )}
        {people.map((person, index) => (
          <span
            key={person.name}
            className="absolute size-0"
            style={{ left: person.x, top: person.y }}
          >
            <span
              className={cn(
                "animate-drift absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-card",
                person.color,
              )}
              style={{ animationDelay: `${index * 0.4}s` }}
            />
            <span className="absolute top-4 left-0 -translate-x-1/2 text-[11px] whitespace-nowrap text-foreground/80">
              {person.name}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function ProjectsPreview() {
  return (
    <AppFrame active="Projects">
      <p className="font-display text-2xl tracking-tight">Project Management</p>
      <div className="mt-3 overflow-hidden rounded-md border border-border text-sm">
        <div className="grid grid-cols-[1.4fr_0.7fr_0.8fr] gap-2 border-b border-border bg-muted/40 px-3 py-2 font-mono text-xs text-muted-foreground">
          <span>Title</span>
          <span>Status</span>
          <span>Due</span>
        </div>
        {PROJECTS.map(([title, status, due, pill]) => (
          <div
            key={title}
            className="grid grid-cols-[1.4fr_0.7fr_0.8fr] items-center gap-2 border-b border-border px-3 py-2 last:border-b-0"
          >
            <span>{title}</span>
            <span className={cn("w-fit rounded-full px-2 py-0.5 text-xs", pill)}>{status}</span>
            <span className="text-muted-foreground">{due}</span>
          </div>
        ))}
      </div>
      <p className="mt-5 text-sm text-muted-foreground">Goals</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        {GOALS.map((goal) => (
          <div key={goal.title} className="index-card p-4">
            <p className="text-2xl leading-none">{goal.icon}</p>
            <p className="mt-2 font-display text-lg">{goal.title}</p>
            <p className="mt-1 text-xs text-muted-foreground">{goal.line}</p>
          </div>
        ))}
      </div>
    </AppFrame>
  );
}

export function EconomicsPreview() {
  return (
    <AppFrame active="Economics" bleed>
      <div className="relative h-[36rem] overflow-hidden bg-background">
        <aside className="absolute top-4 left-4 z-10 hidden w-64 flex-col gap-3 sm:flex">
          <SideNote
            title="Projects"
            count={3}
            items={[
              "Place 100 blocks of any type.",
              "Use a World Lock or Signal Jammer.",
              "Place 100,000 blocks of any type.",
            ]}
            add
          />
          <SideNote
            title="Goals"
            count={3}
            items={[
              "Builder (Classic)",
              "This Land Is My Land (Classic)",
              "Expert Builder (Classic)",
            ]}
          />
          <SideNote title="People" count={9} items={["Shopkeepers", "Carnival", "Makers"]} groups />
        </aside>
        <div className="absolute inset-y-0 right-14 left-0 flex flex-col items-center justify-center sm:left-56">
          <div className="w-full max-w-[40rem]">
            <PreviewRing year={2027} dim />
            <div className="-mt-20">
              <PreviewRing year={2026} />
            </div>
          </div>
        </div>
        <div className="absolute top-0 right-0 flex h-full w-14 flex-col items-center justify-center gap-16 font-medium text-neutral-100 sm:w-16">
          <span className="text-base opacity-40">2027</span>
          <span className="text-xl">2026</span>
          <span className="text-base opacity-40">2025</span>
        </div>
      </div>
    </AppFrame>
  );
}

function SideNote({
  title,
  count,
  items,
  add,
  groups,
}: {
  title: string;
  count: number;
  items: string[];
  add?: boolean;
  groups?: boolean;
}) {
  return (
    <div className="index-card sticky-note overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2">
        <p className="text-sm font-medium">{title}</p>
        <span className="font-mono text-[11px] text-muted-foreground">{count}</span>
      </div>
      {groups && (
        <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          Search groups or names
        </div>
      )}
      <ul className="px-1 pb-1">
        {items.map((item) => (
          <li key={item} className="flex items-center gap-1 px-2 py-1.5 text-sm">
            <GripVertical className="size-3.5 text-muted-foreground" />
            <span className="leading-5">{item}</span>
          </li>
        ))}
      </ul>
      {add && (
        <p className="border-t border-border px-3 py-2 text-sm text-muted-foreground">+ name</p>
      )}
    </div>
  );
}

function PreviewRing({ year, dim }: { year: number; dim?: boolean }) {
  return (
    <svg
      viewBox="0 0 860 390"
      className={cn("h-auto w-full overflow-visible", dim && "opacity-40")}
    >
      <defs>
        <linearGradient id={`land-face-${year}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8d8d8d" />
          <stop offset="38%" stopColor="#6a6a6a" />
          <stop offset="100%" stopColor="#4e4e4e" />
        </linearGradient>
        <linearGradient id={`land-side-${year}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b9b9b9" />
          <stop offset="18%" stopColor="#7a7a7a" />
          <stop offset="55%" stopColor="#3a3a3a" />
          <stop offset="100%" stopColor="#1a1a1a" />
        </linearGradient>
        <linearGradient id={`land-inner-${year}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a2a2a" />
          <stop offset="100%" stopColor="#111111" />
        </linearGradient>
        <filter id={`land-soft-${year}`} x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="14" stdDeviation="10" floodColor="#000" floodOpacity="0.45" />
        </filter>
      </defs>
      <g filter={`url(#land-soft-${year})`}>
        <path
          d={ringBand(CX, CY + THICK, RX_OUT, RY_OUT, RX_IN, RY_IN)}
          fill={`url(#land-side-${year})`}
          fillRule="evenodd"
        />
        <path
          d={ringBand(CX, CY + THICK, RX_IN + 1, RY_IN + 1, RX_IN - 7, RY_IN - 4)}
          fill={`url(#land-inner-${year})`}
          fillRule="evenodd"
        />
      </g>
      <path
        d={ringBand(CX, CY, RX_OUT, RY_OUT, RX_IN, RY_IN)}
        fill={`url(#land-face-${year})`}
        fillRule="evenodd"
      />
      <ellipse
        cx={CX}
        cy={CY}
        rx={RX_OUT - 0.6}
        ry={RY_OUT - 0.4}
        fill="none"
        stroke="#d8d8d8"
        strokeOpacity="0.28"
        strokeWidth="1.1"
      />
      {MONTH_LABELS.map((label, index) => {
        const turns = monthTurns(index);
        const mid = polar(CX, CY, (RX_OUT + RX_IN) / 2, (RY_OUT + RY_IN) / 2, turns.mid);
        return (
          <text
            key={`${year}-${label}`}
            x={mid.x}
            y={mid.y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-neutral-100 text-[14px] font-medium"
          >
            {label}
          </text>
        );
      })}
    </svg>
  );
}

export function QuantifiedPreview() {
  const days = [
    { d: "21", food: "Oats", sleep: "7.5h" },
    { d: "22", food: "Soup", sleep: "8h" },
    { d: "23", food: "Rice", sleep: "6.5h" },
    { d: "24", food: "Eggs", sleep: "7h" },
    { d: "25", food: "Bread", sleep: "8h" },
    { d: "26", food: "—", sleep: "" },
    { d: "27", food: "—", sleep: "" },
  ];
  return (
    <AppFrame active="Quantified Self">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex rounded-md border border-border p-0.5 text-sm">
          <span className="rounded-sm bg-accent px-3 py-1 font-medium">Week</span>
          <span className="px-3 py-1 text-muted-foreground">Day</span>
        </div>
        <p className="font-mono text-xs text-muted-foreground">21-27 December '26</p>
      </div>
      <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-border">
        {days.map((day, index) => (
          <div
            key={day.d}
            className={cn(
              "min-h-36 border-l border-border px-2 py-3 first:border-l-0",
              index === 4 && "bg-accent/30",
            )}
          >
            <p className="font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index]}
            </p>
            <p className="font-display text-2xl leading-none">{day.d}</p>
            {day.sleep && (
              <p className="mt-3 font-mono text-[11px] text-muted-foreground">{day.sleep}</p>
            )}
            <p className="mt-1 truncate text-xs text-muted-foreground">{day.food}</p>
          </div>
        ))}
      </div>
    </AppFrame>
  );
}

export function ImageryPreview() {
  return (
    <AppFrame active="Imagery">
      <div className="grid gap-4 sm:grid-cols-[1fr_0.9fr]">
        <div className="grid grid-cols-2 gap-3">
          <div className="sticky-note bg-note-4 p-3">
            <p className="text-sm font-semibold">Carnival</p>
            <ul className="mt-2 grid gap-1.5 text-sm leading-5">
              <li className="rounded-sm bg-background/20 px-1">
                The Ringmaster under the tent lights
              </li>
              <li>Shockinator sparking in the dark</li>
              <li>Jimmy Snow on the midway</li>
            </ul>
          </div>
          <div className="sticky-note bg-secondary p-3">
            <p className="text-sm font-semibold">Shop</p>
            <ul className="mt-2 grid gap-1.5 text-sm leading-5 text-muted-foreground">
              <li>Locke counting World Locks</li>
            </ul>
          </div>
        </div>
        <div className="rounded-md border border-border bg-card p-4">
          <p className="font-display text-lg">The Ringmaster under the tent lights</p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The canvas glowed. Crazy Jim was somewhere in the crowd. I can still hear the call for
            the next act.
          </p>
        </div>
      </div>
    </AppFrame>
  );
}

export function HomePreview() {
  return (
    <AppFrame active="Home">
      <div className="index-card px-5 py-4">
        <p className="font-mono text-xs tracking-wide text-muted-foreground uppercase">
          Person of the day
        </p>
        <p className="mt-1 font-display text-3xl tracking-tight">Seth</p>
      </div>
      <p className="mt-5 text-sm text-muted-foreground">Thoughts for…</p>
      <ul className="mt-2 grid gap-2 text-base">
        <li>Ask Crazy Jim about the surgery.</li>
        <li>Tell Locke The Salesman about the World Lock.</li>
      </ul>
    </AppFrame>
  );
}

function polar(cx: number, cy: number, rx: number, ry: number, turn: number) {
  const a = turn * Math.PI * 2 - Math.PI / 2;
  return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
}

function ringBand(
  cx: number,
  cy: number,
  rxOut: number,
  ryOut: number,
  rxIn: number,
  ryIn: number,
) {
  return [
    `M ${cx} ${cy - ryOut}`,
    `A ${rxOut} ${ryOut} 0 1 1 ${cx} ${cy + ryOut}`,
    `A ${rxOut} ${ryOut} 0 1 1 ${cx} ${cy - ryOut}`,
    `M ${cx} ${cy - ryIn}`,
    `A ${rxIn} ${ryIn} 0 1 0 ${cx} ${cy + ryIn}`,
    `A ${rxIn} ${ryIn} 0 1 0 ${cx} ${cy - ryIn}`,
  ].join(" ");
}

function monthTurns(index: number) {
  const slot = (index + 6) % 12;
  return { mid: slot / 12 + 1 / 24 };
}
