import { useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent } from "react";
import {
  MONTH_LABELS,
  monthKey,
  spanCovers,
  spanKey,
  type EconomySpan,
} from "@/lib/core/economics";

const PROJECT_SLIME = [
  "var(--blob-0)",
  "var(--blob-1)",
  "var(--blob-2)",
  "var(--blob-3)",
  "var(--blob-4)",
  "var(--blob-5)",
  "var(--blob-12)",
  "var(--blob-13)",
  "var(--blob-14)",
  "var(--blob-15)",
  "var(--blob-16)",
  "var(--blob-17)",
];

const NOTE_SLIME = [
  "var(--note-0)",
  "var(--note-1)",
  "var(--note-2)",
  "var(--note-3)",
  "var(--note-4)",
  "var(--note-5)",
  "var(--note-6)",
  "var(--note-7)",
  "var(--note-8)",
  "var(--note-9)",
  "var(--note-10)",
  "var(--note-11)",
  "var(--note-12)",
  "var(--note-13)",
  "var(--note-14)",
  "var(--note-15)",
  "var(--note-16)",
  "var(--note-17)",
];

const CX = 400;
const CY = 118;
const RX_OUT = 328;
const RY_OUT = 100;
const RX_IN = 214;
const RY_IN = 60;
const THICK = 12;

export type RingDrag = { kind: "project" | "goal" | "person"; id: string };

function polar(cx: number, cy: number, rx: number, ry: number, turn: number) {
  const a = turn * Math.PI * 2 - Math.PI / 2;
  return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
}

function sectorPath(
  cx: number,
  cy: number,
  rxOut: number,
  ryOut: number,
  rxIn: number,
  ryIn: number,
  startTurn: number,
  endTurn: number,
) {
  const large = endTurn - startTurn > 0.5 ? 1 : 0;
  const o0 = polar(cx, cy, rxOut, ryOut, startTurn);
  const o1 = polar(cx, cy, rxOut, ryOut, endTurn);
  const i1 = polar(cx, cy, rxIn, ryIn, endTurn);
  const i0 = polar(cx, cy, rxIn, ryIn, startTurn);
  return [
    `M ${o0.x} ${o0.y}`,
    `A ${rxOut} ${ryOut} 0 ${large} 1 ${o1.x} ${o1.y}`,
    `L ${i1.x} ${i1.y}`,
    `A ${rxIn} ${ryIn} 0 ${large} 0 ${i0.x} ${i0.y}`,
    "Z",
  ].join(" ");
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
  const start = slot / 12;
  return { start, end: start + 1 / 12, mid: start + 1 / 24 };
}

function monthFromPoint(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest("[data-month]")?.getAttribute("data-month") ?? null;
}

function monthFromClient(x: number, y: number): string | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const month = el.closest("[data-month]")?.getAttribute("data-month");
    if (month) return month;
  }
  return null;
}

function spanSweep(span: EconomySpan, year: number) {
  const indexes: number[] = [];
  for (let index = 0; index < 12; index++) {
    if (spanCovers(span, monthKey(year, index))) indexes.push(index);
  }
  if (indexes.length === 0) return null;
  const slot = (indexes[0]! + 6) % 12;
  return {
    startTurn: slot / 12,
    sweep: indexes.length / 12,
    months: indexes.map((index) => monthKey(year, index)),
  };
}

function dripLip(turn: number) {
  return polar(CX, CY, RX_OUT - 4, RY_OUT + 2, turn);
}

function slimeHandlePath(turn: number, dir: -1 | 1) {
  const tip = polar(CX, CY, (RX_OUT + RX_IN) / 2, (RY_OUT + RY_IN) / 2, turn + dir * 0.02);
  const outer = polar(CX, CY, RX_OUT - 8, RY_OUT - 2, turn);
  const inner = polar(CX, CY, RX_IN + 10, RY_IN + 4, turn);
  return `M ${tip.x} ${tip.y} L ${outer.x} ${outer.y} L ${inner.x} ${inner.y} Z`;
}

function dripPath(turn: number, length: number, width: number) {
  const lip = dripLip(turn);
  const neck = width * 0.58;
  const bulb = width * 1.28;
  const tipY = lip.y + length;
  const sway = ((Math.round(turn * 1000) % 7) - 3) * 0.55;
  return [
    `M ${lip.x - width} ${lip.y - 6}`,
    `C ${lip.x - width * 1.08} ${lip.y + length * 0.2}, ${lip.x - neck + sway} ${lip.y + length * 0.52}, ${lip.x - bulb + sway} ${tipY - bulb}`,
    `A ${bulb} ${bulb * 1.15} 0 1 0 ${lip.x + bulb + sway} ${tipY - bulb}`,
    `C ${lip.x + neck + sway} ${lip.y + length * 0.52}, ${lip.x + width * 1.08} ${lip.y + length * 0.2}, ${lip.x + width} ${lip.y - 6}`,
    "Z",
  ].join(" ");
}

function slimeBodyPath(startTurn: number, sweep: number, layer: number) {
  const rxOut = RX_OUT - 2 - layer * 2;
  const ryOut = RY_OUT + 2 - layer;
  const rxIn = RX_IN + 10 + layer * 2;
  const ryIn = RY_IN + 5 + layer;
  const steps = Math.max(12, Math.round(sweep * 48));
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const turn = startTurn + (sweep * i) / steps;
    const wobble = Math.sin(i * 1.35) * 2.4 + Math.sin(i * 0.55) * 1.2;
    const o = polar(CX, CY, rxOut + wobble, ryOut + wobble * 0.4, turn);
    const n = polar(CX, CY, rxIn, ryIn, turn);
    outer.push(`${i === 0 ? "M" : "L"} ${o.x} ${o.y}`);
    inner.push(`L ${n.x} ${n.y}`);
  }
  return [...outer, ...inner.reverse(), "Z"].join(" ");
}

function skirtPath(startTurn: number, sweep: number) {
  const steps = Math.max(14, Math.round(sweep * 56));
  const top: string[] = [];
  const bot: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const turn = startTurn + (sweep * i) / steps;
    const lip = dripLip(turn);
    const hang = 8 + Math.abs(Math.sin(i * 0.85)) * 7 + Math.abs(Math.cos(i * 0.4)) * 4;
    top.push(`${i === 0 ? "M" : "L"} ${lip.x} ${lip.y - 8}`);
    bot.push(`L ${lip.x} ${lip.y + hang}`);
  }
  return [...top, ...bot.reverse(), "Z"].join(" ");
}

function dripSpecs(startTurn: number, sweep: number) {
  const count = Math.max(5, Math.round(sweep * 72));
  const lengths = [36, 70, 24, 88, 48, 76, 30, 60, 94, 42, 54, 80];
  return Array.from({ length: count }, (_, i) => {
    const turn = startTurn + sweep * ((i + 0.5) / count);
    const length = lengths[i % lengths.length]! + (i % 3) * 3;
    const width = 8.6 + (i % 5) * 1.2;
    return { turn, length, width };
  });
}

function slimeFill(span: EconomySpan): string {
  if (span.person_id) return NOTE_SLIME[span.color % NOTE_SLIME.length] ?? "var(--note-0)";
  return PROJECT_SLIME[span.color % PROJECT_SLIME.length] ?? "var(--blob-0)";
}

export function EconomicsRings({
  years,
  focusYear,
  selectedMonth,
  spans,
  dragging,
  onSelectYear,
  onSelectMonth,
  onDropItem,
  onStretchItem,
  onResizeItem,
  onGrabItem,
  onDeleteItem,
  onOpenMonth,
  onYearStep,
}: {
  years: number[];
  focusYear: number;
  selectedMonth: string;
  spans: EconomySpan[];
  dragging: RingDrag | null;
  onSelectYear: (year: number) => void;
  onSelectMonth: (month: string) => void;
  onDropItem: (item: RingDrag, month: string) => void;
  onStretchItem: (item: RingDrag, month: string) => void;
  onResizeItem: (item: RingDrag, edge: "start" | "end", month: string) => void;
  onGrabItem: (item: RingDrag) => void;
  onDeleteItem: (item: RingDrag) => void;
  onOpenMonth: (month: string) => void;
  onYearStep: (delta: number) => void;
}) {
  const stack = useMemo(() => [...years].sort((a, b) => b - a), [years]);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const yearColRef = useRef<HTMLDivElement>(null);
  const pending = useRef(0);
  const wheelLock = useRef(0);
  const dragY = useRef<number | null>(null);
  const [glide, setGlide] = useState(0);
  const [stepPx, setStepPx] = useState(220);
  const [ringH, setRingH] = useState(220);
  const [pull, setPull] = useState(96);
  const focusIndex = Math.max(0, stack.indexOf(focusYear));

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const first = stackRef.current?.querySelector("[data-year-ring]");
      if (!(first instanceof HTMLElement)) return;
      const height = first.offsetHeight;
      const available = Math.max(0, stage.clientHeight - 16);
      const neededPull = Math.max(0, Math.ceil((height * 3 - available) / 2));
      const nextPull = Math.min(height - 180, Math.max(80, neededPull));
      setRingH(height);
      setPull(nextPull);
      setStepPx(height - nextPull);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    const first = stackRef.current?.querySelector("[data-year-ring]");
    if (first instanceof HTMLElement) observer.observe(first);
    return () => observer.disconnect();
  }, [years]);

  const requestStep = (delta: number) => {
    if (glide !== 0 || delta === 0) return;
    const next = focusYear + delta;
    if (!stack.includes(next) && !years.includes(next)) {
      const min = Math.min(...stack);
      const max = Math.max(...stack);
      if (next < min || next > max) return;
    }
    pending.current = delta;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onYearStep(delta);
      return;
    }
    setGlide(delta > 0 ? 1 : -1);
  };

  useEffect(() => {
    const col = yearColRef.current;
    if (!col) return;
    const onWheel = (event: globalThis.WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const now = Date.now();
      if (now < wheelLock.current) return;
      if (Math.abs(event.deltaY) < 8) return;
      wheelLock.current = now + 780;
      requestStep(event.deltaY > 0 ? 1 : -1);
    };
    col.addEventListener("wheel", onWheel, { passive: false });
    return () => col.removeEventListener("wheel", onWheel);
  });

  const restY = (1 - focusIndex) * stepPx;
  const visualFocus = focusIndex - glide;

  return (
    <div
      ref={stageRef}
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <div
        ref={viewportRef}
        className="pointer-events-auto relative w-[min(72vw,880px)] overflow-hidden pr-24"
        style={{ height: stepPx * 3 }}
      >
        <div
          ref={stackRef}
          className="relative flex flex-col items-center"
          style={{
            transform: `translateY(${restY + glide * stepPx}px)`,
            transition: glide === 0 ? "none" : "transform 760ms cubic-bezier(0.22, 1.12, 0.36, 1)",
          }}
          onTransitionEnd={(event) => {
            if (event.target !== event.currentTarget || event.propertyName !== "transform") return;
            if (glide === 0) return;
            onYearStep(pending.current);
            setGlide(0);
          }}
        >
          {stack.map((year, index) => {
            const dist = index - visualFocus;
            const scale = Math.max(0.78, 1 - Math.abs(dist) * 0.1);
            const opacity = Math.max(0.28, 1 - Math.abs(dist) * 0.24);
            return (
              <div
                key={year}
                className="w-full"
                style={{
                  marginTop: index === 0 ? 0 : -pull,
                  transform: `scale(${scale})`,
                  opacity,
                  zIndex: 20 - Math.round(Math.abs(dist)),
                  transformOrigin: "center center",
                  transition:
                    "transform 760ms cubic-bezier(0.22, 1.12, 0.36, 1), opacity 760ms ease",
                }}
              >
                <YearRing
                  year={year}
                  selectedMonth={selectedMonth}
                  spans={spans}
                  dragging={dragging}
                  onSelectYear={() => onSelectYear(year)}
                  onSelectMonth={onSelectMonth}
                  onDropItem={onDropItem}
                  onStretchItem={onStretchItem}
                  onResizeItem={onResizeItem}
                  onGrabItem={onGrabItem}
                  onDeleteItem={onDeleteItem}
                  {...(year === focusYear ? { onOpenMonth } : {})}
                />
              </div>
            );
          })}
          <div className="pointer-events-none absolute top-0 right-0 flex h-full w-28 flex-col">
            {stack.map((year, index) => {
              const dist = index - visualFocus;
              return (
                <div
                  key={year}
                  className="flex items-center justify-center font-sans font-medium text-neutral-100"
                  style={{
                    height: stepPx,
                    fontSize: Math.abs(dist) < 0.5 ? 22 : 16,
                    opacity: Math.max(0.35, 1 - Math.abs(dist) * 0.32),
                    transform: `scale(${Math.max(0.82, 1 - Math.abs(dist) * 0.08)})`,
                    transition:
                      "transform 760ms cubic-bezier(0.22, 1.12, 0.36, 1), opacity 760ms ease, font-size 760ms ease",
                  }}
                >
                  {year}
                </div>
              );
            })}
          </div>
        </div>
        <div
          ref={yearColRef}
          className="absolute top-0 right-0 z-10 h-full w-28 cursor-ns-resize touch-none"
          aria-label="Year column"
          onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
            dragY.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
            if (dragY.current == null) return;
            const dy = event.clientY - dragY.current;
            if (Math.abs(dy) < 36) return;
            dragY.current = event.clientY;
            requestStep(dy < 0 ? 1 : -1);
          }}
          onPointerUp={() => {
            dragY.current = null;
          }}
        >
          <div className="flex h-full flex-col">
            {stack.slice(Math.max(0, focusIndex - 1), focusIndex + 2).map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => onSelectYear(year)}
                className="flex flex-1 items-center justify-center font-sans text-[20px] font-medium text-transparent"
              >
                {year}
              </button>
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only">{focusYear}</span>
    </div>
  );
}

function YearRing({
  year,
  selectedMonth,
  spans,
  dragging,
  onSelectYear,
  onSelectMonth,
  onDropItem,
  onStretchItem,
  onResizeItem,
  onGrabItem,
  onDeleteItem,
  onOpenMonth,
}: {
  year: number;
  selectedMonth: string;
  spans: EconomySpan[];
  dragging: RingDrag | null;
  onSelectYear: () => void;
  onSelectMonth: (month: string) => void;
  onDropItem: (item: RingDrag, month: string) => void;
  onStretchItem: (item: RingDrag, month: string) => void;
  onResizeItem: (item: RingDrag, edge: "start" | "end", month: string) => void;
  onGrabItem: (item: RingDrag) => void;
  onDeleteItem: (item: RingDrag) => void;
  onOpenMonth?: (month: string) => void;
}) {
  const resizing = useRef<{ item: RingDrag; edge: "start" | "end" } | null>(null);
  useEffect(() => {
    const move = (event: globalThis.PointerEvent) => {
      const current = resizing.current;
      if (!current) return;
      const month = monthFromClient(event.clientX, event.clientY);
      if (month) onResizeItem(current.item, current.edge, month);
    };
    const up = () => {
      resizing.current = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [onResizeItem]);
  const itemFromDrag = (event: DragEvent<SVGElement>): RingDrag | null => {
    const personId = event.dataTransfer.getData("text/person-id");
    if (personId) return { kind: "person", id: personId };
    const projectId = event.dataTransfer.getData("text/project-id");
    if (projectId) return { kind: "project", id: projectId };
    const goalId = event.dataTransfer.getData("text/goal-id");
    if (goalId) return { kind: "goal", id: goalId };
    return dragging;
  };

  const drop = (event: DragEvent<SVGElement>, month: string) => {
    event.preventDefault();
    const item = itemFromDrag(event);
    if (item) onDropItem(item, month);
  };

  const stretch = (month: string) => {
    if (dragging && !resizing.current) onStretchItem(dragging, month);
  };

  const finishDrop = (event: PointerEvent<SVGElement>) => {
    if (!dragging) return;
    const month = monthFromPoint(event.target);
    if (!month) return;
    const existing = spans.some((span) =>
      dragging.kind === "person" ? span.person_id === dragging.id : span.goal_id === dragging.id,
    );
    if (existing) onStretchItem(dragging, month);
    else onDropItem(dragging, month);
  };

  const itemFromSpan = (span: EconomySpan): RingDrag | null => {
    if (span.person_id) return { kind: "person", id: span.person_id };
    if (span.goal_id) return { kind: "project", id: span.goal_id };
    return null;
  };

  return (
    <div className="relative w-full" data-year-ring>
      <svg viewBox="0 0 860 390" className="h-auto w-full overflow-visible">
        <defs>
          <linearGradient id={`face-${year}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8d8d8d" />
            <stop offset="38%" stopColor="#6a6a6a" />
            <stop offset="100%" stopColor="#4e4e4e" />
          </linearGradient>
          <linearGradient id={`side-${year}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b9b9b9" />
            <stop offset="18%" stopColor="#7a7a7a" />
            <stop offset="55%" stopColor="#3a3a3a" />
            <stop offset="100%" stopColor="#1a1a1a" />
          </linearGradient>
          <linearGradient id={`inner-${year}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2a2a2a" />
            <stop offset="100%" stopColor="#111111" />
          </linearGradient>
          <linearGradient id={`sheen-${year}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fff" stopOpacity="0" />
            <stop offset="28%" stopColor="#fff" stopOpacity="0.22" />
            <stop offset="46%" stopColor="#fff" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <filter id={`soft-${year}`} x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx="0" dy="14" stdDeviation="10" floodColor="#000" floodOpacity="0.45" />
          </filter>
          <filter id={`goo-${year}`} x="-40%" y="-20%" width="180%" height="220%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.4" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              result="goo"
            />
            <feBlend in="SourceGraphic" in2="goo" />
          </filter>
          <linearGradient id={`slime-shine-${year}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.86" />
            <stop offset="22%" stopColor="#fff" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#fff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <g filter={`url(#soft-${year})`}>
          <path
            d={ringBand(CX, CY + THICK, RX_OUT, RY_OUT, RX_IN, RY_IN)}
            fill={`url(#side-${year})`}
            fillRule="evenodd"
          />
          <path
            d={ringBand(CX, CY + THICK, RX_IN + 1, RY_IN + 1, RX_IN - 7, RY_IN - 4)}
            fill={`url(#inner-${year})`}
            fillRule="evenodd"
          />
        </g>
        <path
          d={ringBand(CX, CY, RX_OUT, RY_OUT, RX_IN, RY_IN)}
          fill={`url(#face-${year})`}
          fillRule="evenodd"
        />
        <path
          d={ringBand(CX, CY, RX_OUT - 1.5, RY_OUT - 1.2, RX_OUT - 7, RY_OUT - 4.5)}
          fill={`url(#sheen-${year})`}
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
        <ellipse
          cx={CX}
          cy={CY}
          rx={RX_IN + 0.4}
          ry={RY_IN + 0.3}
          fill="none"
          stroke="#1c1c1c"
          strokeOpacity="0.55"
          strokeWidth="1.4"
        />
        {MONTH_LABELS.map((_, index) => {
          const month = monthKey(year, index);
          const turns = monthTurns(index);
          const active = selectedMonth === month;
          return (
            <path
              key={month}
              d={sectorPath(CX, CY, RX_OUT, RY_OUT, RX_IN, RY_IN, turns.start, turns.end)}
              fill={active ? "#ffffff" : "transparent"}
              fillOpacity={active ? 0.06 : 0}
              className="cursor-pointer"
              data-month={month}
              onPointerDown={() => {
                onSelectYear();
                onSelectMonth(month);
              }}
              onPointerUp={finishDrop}
              onClick={() => {
                onSelectYear();
                onSelectMonth(month);
                onOpenMonth?.(month);
              }}
              onPointerEnter={() => stretch(month)}
              onMouseEnter={() => stretch(month)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => drop(event, month)}
            />
          );
        })}
        {[...spans]
          .filter((span) => spanSweep(span, year))
          .sort((a, b) => a.layer - b.layer)
          .map((span) => {
            const sweep = spanSweep(span, year);
            if (!sweep) return null;
            const item = itemFromSpan(span);
            const fill = slimeFill(span);
            const layer = Math.max(0, span.layer);
            const body = slimeBodyPath(sweep.startTurn, sweep.sweep, layer);
            const skirt = skirtPath(sweep.startTurn, sweep.sweep);
            const drips = dripSpecs(sweep.startTurn, sweep.sweep);
            return (
              <g
                key={spanKey(span)}
                className="slime-blob cursor-grab"
                style={{ animationDelay: `${layer * 0.35}s` }}
                onPointerDown={(event: PointerEvent<SVGGElement>) => {
                  if (!item || resizing.current) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  onGrabItem(item);
                  const month = monthFromClient(event.clientX, event.clientY);
                  if (month) onStretchItem(item, month);
                }}
                onPointerMove={(event: PointerEvent<SVGGElement>) => {
                  if (!item || !dragging || resizing.current) return;
                  const over = monthFromClient(event.clientX, event.clientY);
                  if (over) onStretchItem(item, over);
                }}
                onPointerUp={(event: PointerEvent<SVGGElement>) => {
                  if (!item || resizing.current) return;
                  const over = monthFromClient(event.clientX, event.clientY);
                  if (!over) onDeleteItem(item);
                }}
              >
                <path d={body} fill="#000" opacity={0.28} transform="translate(0 8)" />
                <path d={skirt} fill="#000" opacity={0.22} transform="translate(1 10)" />
                <g filter={`url(#goo-${year})`}>
                  <path d={body} fill={fill} />
                  <path d={skirt} fill={fill} />
                  {drips.map((drip, index) => (
                    <path
                      key={`${spanKey(span)}-drip-${index}`}
                      d={dripPath(drip.turn, drip.length, drip.width)}
                      fill={fill}
                    />
                  ))}
                </g>
                <path d={body} fill={`url(#slime-shine-${year})`} />
                {item && span.start_month.startsWith(String(year)) && (
                  <path
                    d={slimeHandlePath(sweep.startTurn, -1)}
                    fill="#f4f4f4"
                    stroke="#1a1a1a"
                    strokeWidth="1"
                    className="cursor-ew-resize"
                    aria-label="Drag to stretch the start"
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      event.currentTarget.setPointerCapture(event.pointerId);
                      resizing.current = { item, edge: "start" };
                    }}
                  />
                )}
                {item && span.end_month.startsWith(String(year)) && (
                  <path
                    d={slimeHandlePath(sweep.startTurn + sweep.sweep, 1)}
                    fill="#f4f4f4"
                    stroke="#1a1a1a"
                    strokeWidth="1"
                    className="cursor-ew-resize"
                    aria-label="Drag to stretch the end"
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      event.currentTarget.setPointerCapture(event.pointerId);
                      resizing.current = { item, edge: "end" };
                    }}
                  />
                )}
              </g>
            );
          })}
        {MONTH_LABELS.map((label, index) => {
          const month = monthKey(year, index);
          const turns = monthTurns(index);
          const mid = polar(CX, CY, (RX_OUT + RX_IN) / 2, (RY_OUT + RY_IN) / 2, turns.mid);
          return (
            <text
              key={`label-${month}`}
              x={mid.x}
              y={mid.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="pointer-events-none fill-neutral-100 text-[14px] font-medium"
            >
              {label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
