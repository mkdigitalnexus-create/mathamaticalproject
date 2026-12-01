import { useMemo, useState, type Dispatch, type PointerEvent as RPointerEvent, type SetStateAction } from "react";
import { motion } from "motion/react";
import { Flame, RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import { cn } from "../../utils/cn";
import type { StudyState } from "../../types";
import { buildBlocks, unitsForDay, type RiskInfo, type StudyModel } from "../../lib/burnout";
import { fmtClock } from "../../lib/route";
import { INITIAL_STUDY } from "../../data/mockData";
import { AnimatedNumber, Button, Card, Disclosure, EASE, Field, Pill, ProgressBar, Reveal, SectionTitle, Slider, Stat, StatStrip, Swap, Switch, Tabs, Unit } from "../ui";

interface Props {
  state: StudyState;
  setState: Dispatch<SetStateAction<StudyState>>;
  model: StudyModel;
}

type View = "schedule" | "stamina" | "queue";

const RISK_STYLE: Record<RiskInfo["level"], { tone: "pos" | "warn" | "neg"; text: string; bg: string; bar: string }> = {
  Low: { tone: "pos", text: "text-pos", bg: "bg-pos/10", bar: "bg-pos" },
  Moderate: { tone: "warn", text: "text-warn", bg: "bg-warn/10", bar: "bg-warn" },
  High: { tone: "neg", text: "text-neg", bg: "bg-neg/10", bar: "bg-neg" },
};

const shortClock = (min: number) => {
  const t = Math.round(min);
  const h24 = Math.floor(t / 60) % 24;
  const m = t % 60;
  const ap = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${h12} ${ap}` : `${h12}:${String(m).padStart(2, "0")}`;
};

const hm = (min: number) => {
  const t = Math.round(min);
  const h24 = Math.floor(t / 60) % 24;
  return { text: `${h24 % 12 === 0 ? 12 : h24 % 12}:${String(t % 60).padStart(2, "0")}`, ap: h24 >= 12 ? "PM" : "AM" };
};
const rangeLabel = (a: number, b: number) => {
  const x = hm(a);
  const y = hm(b);
  return x.ap === y.ap ? `${x.text}–${y.text} ${y.ap}` : `${x.text} ${x.ap} – ${y.text} ${y.ap}`;
};

const fmtNum = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "∞");

const SERIES = [
  { key: "sw", label: "Stamina with breaks", cls: "stroke-pos", dot: "bg-pos" },
  { key: "swo", label: "Stamina, no breaks", cls: "stroke-neg", dot: "bg-neg" },
  { key: "rw", label: "Retention with breaks", cls: "stroke-accent", dot: "bg-accent" },
  { key: "rwo", label: "Retention, no breaks", cls: "stroke-ink-3", dot: "bg-ink-3" },
] as const;
type SeriesKey = (typeof SERIES)[number]["key"];

export default function BurnoutSimulator({ state, setState, model }: Props) {
  const { units, days, hours, hoursPerUnit, startHour, optimalBreaks, runKey } = state;
  const [view, setView] = useState<View>("schedule");
  const [day, setDay] = useState(0);
  const [show, setShow] = useState<Record<SeriesKey, boolean>>({ sw: true, swo: true, rw: true, rwo: false });
  const [hover, setHover] = useState<number | null>(null);

  const activeDay = Math.min(day, days - 1);
  const startClock = startHour * 60;
  const dayUnits = unitsForDay(units, days, activeDay);
  const unitKey = dayUnits.join(",");
  const blocks = useMemo(() => buildBlocks(hours, optimalBreaks, unitKey ? unitKey.split(",").map(Number) : []), [hours, optimalBreaks, unitKey]);
  const dayTotal = blocks.length ? blocks[blocks.length - 1].end : 0;

  const risk = model.riskActive;
  const rs = RISK_STYLE[risk.level];
  const RiskIcon = risk.level === "Low" ? ShieldCheck : risk.level === "Moderate" ? TriangleAlert : Flame;
  const peakLabel = `${fmtClock(model.peak.start)} – ${fmtClock(model.peak.end)}`;
  const q = model.queueActive;
  const alignedStart = startClock >= model.peak.start - 30 && startClock <= model.peak.end - 90;

  /* ------------------------------- chart ------------------------------- */
  const W = 640;
  const H = 300;
  const pL = 42;
  const pR = 14;
  const pT = 16;
  const pB = 34;
  const maxT = Math.max(model.withBreaks.totalMin, model.without.totalMin, 60);
  const sx = (t: number) => pL + (t / maxT) * (W - pL - pR);
  const sy = (v: number) => pT + (1 - v / 100) * (H - pT - pB);
  const pathOf = (pts: { t: number; s: number; r: number }[], key: "s" | "r") =>
    pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1).map((p, i) => `${i ? "L" : "M"}${sx(p.t).toFixed(1)} ${sy(p[key]).toFixed(1)}`).join(" ");
  const paths: Record<SeriesKey, string> = {
    sw: pathOf(model.withBreaks.points, "s"),
    swo: pathOf(model.without.points, "s"),
    rw: pathOf(model.withBreaks.points, "r"),
    rwo: pathOf(model.without.points, "r"),
  };
  const areaSw = `${paths.sw} L ${sx(model.withBreaks.totalMin)} ${sy(0)} L ${sx(0)} ${sy(0)} Z`;
  const bandStart = Math.max(0, model.peak.start - startClock);
  const bandEnd = Math.min(maxT, model.peak.end - startClock);
  const hourTicks: number[] = [];
  for (let t = 0; t <= maxT; t += 60) hourTicks.push(t);
  const tickStep = hourTicks.length > 9 ? 2 : 1;

  const valueAt = (pts: { t: number; s: number; r: number }[], t: number) => pts[Math.max(0, Math.min(pts.length - 1, Math.round(t)))];
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) * W) / r.width;
    const t = ((x - pL) / (W - pL - pR)) * maxT;
    setHover(t >= 0 && t <= maxT ? t : null);
  };
  const hv = hover !== null ? { w: valueAt(model.withBreaks.points, hover), wo: valueAt(model.without.points, hover) } : null;
  const tipLeft = hover !== null && sx(hover) > W * 0.6;

  const set = <K extends keyof StudyState>(k: K, v: StudyState[K]) => setState((s) => ({ ...s, [k]: v }));

  return (
    <div className="space-y-8">
      {/* ------------------------------ RISK ------------------------------ */}
      <Reveal>
        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
            <div className="flex min-w-0 flex-1 basis-80 items-center gap-4">
              <motion.span
                key={risk.level}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 20 }}
                className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-full", rs.bg, rs.text)}
              >
                <RiskIcon className="h-6 w-6" />
              </motion.span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <Pill tone={rs.tone} className="py-1 text-[13px]">{risk.level} Risk</Pill>
                  <span className="text-[15px] font-medium text-ink">
                    Peak Performance Window: <span className="num">{peakLabel}</span>
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-ink-2">
                  {optimalBreaks ? "Pomodoro-optimal plan" : "Marathon mode, no scheduled recovery"} · burnout score <span className={cn("num font-semibold", rs.text)}>{risk.score}</span>/100
                  {!alignedStart && <span className="text-warn"> · start near {fmtClock(model.peak.start)} to ride your peak</span>}
                </p>
              </div>
            </div>
            <div className="flex gap-8">
              {[
                { label: "With breaks", r: model.riskWith },
                { label: "Marathon", r: model.riskWithout },
              ].map((x) => (
                <div key={x.label}>
                  <p className="text-[13px] text-ink-3">{x.label}</p>
                  <p className="mt-0.5 text-sm">
                    <span className={cn("num text-xl font-semibold", RISK_STYLE[x.r.level].text)}>{x.r.score}</span>{" "}
                    <span className="text-ink-3">{x.r.level}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
          <ProgressBar pct={Math.max(3, risk.score)} className="mt-6" barClassName={rs.bar} />
        </Card>
      </Reveal>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* ------------------------------ INPUTS ------------------------------ */}
        <Reveal>
          <Card className="p-6 sm:p-8">
            <SectionTitle title="Study load" description="Describe the exam crunch." />
            <div className="mt-7 space-y-8">
              <Slider label="Syllabus units" value={units} min={1} max={20} onChange={(v) => set("units", v)} format={(v) => `${v} unit${v > 1 ? "s" : ""}`} />
              <Slider label="Days remaining" value={days} min={1} max={14} onChange={(v) => set("days", v)} format={(v) => `${v} day${v > 1 ? "s" : ""}`} />
              <Slider
                label="Daily study hours"
                value={hours}
                min={1}
                max={12}
                step={0.5}
                color={hours > 8 ? "var(--neg)" : hours > 6.5 ? "var(--warn)" : undefined}
                onChange={(v) => set("hours", v)}
                format={(v) => `${v} h`}
                hint={hours > 8 ? <span className="text-neg">Beyond 8 deep-focus hours a day, returns collapse and burnout risk spikes.</span> : "Deep-focus hours only; breaks are extra."}
              />
              <Switch
                checked={optimalBreaks}
                onChange={(v) => setState((s) => ({ ...s, optimalBreaks: v, runKey: s.runKey + 1 }))}
                label="Optimal Pomodoro breaks"
                description="45 min focus, 10 min recovery, 30 min break every 4th block."
              />
            </div>

            <Disclosure title="Advanced" hint="Effort per unit and start time" className="mt-7">
              <div className="space-y-7">
                <Slider
                  label="Hours needed per unit"
                  value={hoursPerUnit}
                  min={0.5}
                  max={4}
                  step={0.25}
                  onChange={(v) => set("hoursPerUnit", v)}
                  format={(v) => `${v.toFixed(2)} h`}
                  hint="Fully-rested focus hours to master one unit."
                />
                <Field label="Study start time">
                  <select className="field" value={startHour} onChange={(e) => set("startHour", Number(e.target.value))}>
                    {Array.from({ length: 11 }, (_, i) => 5 + i).map((h) => (
                      <option key={h} value={h}>{fmtClock(h * 60)}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </Disclosure>

            <Button variant="ghost" size="sm" icon={RotateCcw} className="mt-2 -ml-2" onClick={() => setState((s) => ({ ...INITIAL_STUDY, runKey: s.runKey + 1 }))}>
              Reset to 6 units · 3 days · 6 h
            </Button>
          </Card>
        </Reveal>

        {/* ------------------------------ DASHBOARD ------------------------------ */}
        <div className="min-w-0 space-y-6">
          <Reveal delay={0.06}>
            <StatStrip>
              <Stat label="Focus blocks a day" value={<AnimatedNumber value={model.blocksPerDay} />} caption={optimalBreaks ? "45-minute deep focus" : "One marathon block"} />
              <Stat label="Effective focus" value={<><AnimatedNumber value={model.active.effectiveHours} decimals={1} /><Unit>h</Unit></>} caption={`of ${hours} h scheduled`} />
              <Stat label="Average stamina" value={<AnimatedNumber value={model.active.avgStamina} suffix="%" />} caption={`Floor at ${model.active.minStamina.toFixed(0)}%`} />
              <Stat label="Fatigue reduction" value={<AnimatedNumber value={model.fatigueReduction} suffix="%" />} caption="Compared with marathon study" />
            </StatStrip>
          </Reveal>

          <Reveal delay={0.1}>
            <Card className="p-6 sm:p-8">
              <Tabs<View>
                id="study-view"
                value={view}
                onChange={setView}
                size="sm"
                items={[
                  { value: "schedule", label: "Schedule" },
                  { value: "stamina", label: "Stamina" },
                  { value: "queue", label: "Queue" },
                ]}
              />

              <Swap id={view} className="mt-8">
                {view === "schedule" && (
                  <div>
                    <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
                      {Array.from({ length: days }, (_, d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDay(d)}
                          className={cn("shrink-0 rounded-full px-4 py-1.5 text-[13px] font-medium transition-all duration-200 active:scale-95", d === activeDay ? "bg-ink text-canvas" : "text-ink-2 hover:bg-muted hover:text-ink")}
                        >
                          Day {d + 1}
                        </button>
                      ))}
                    </div>
                    <p className="mt-5 text-sm text-ink-2">
                      {dayUnits.length > 0 ? (
                        <>Covers <span className="font-medium text-ink">unit{dayUnits.length > 1 ? "s" : ""} {dayUnits[0]}{dayUnits.length > 1 ? `–${dayUnits[dayUnits.length - 1]}` : ""}</span></>
                      ) : (
                        <span className="font-medium text-ink">Revision and buffer day</span>
                      )}{" "}
                      · {fmtClock(startClock)} to {fmtClock(startClock + dayTotal)}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-ink-2">
                      <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-accent" />Deep focus</span>
                      <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-pos" />Active recovery</span>
                      <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-[3px] bg-warn" />Long break</span>
                    </div>

                    <div key={`${optimalBreaks}-${runKey}-${hours}-${activeDay}`} className="mt-4">
                      <div className="flex h-14 gap-[3px]">
                        {blocks.map((b, i) => {
                          const dur = b.end - b.start;
                          const label = b.kind === "focus" ? (b.unit ? `U${b.unit}` : "") : b.kind === "marathon" ? `${hours} h non-stop` : "";
                          return (
                            <motion.div
                              key={i}
                              initial={{ opacity: 0, scaleY: 0.3 }}
                              animate={{ opacity: 1, scaleY: 1 }}
                              transition={{ delay: i * 0.035, duration: 0.4, ease: EASE }}
                              title={`${fmtClock(startClock + b.start)} – ${fmtClock(startClock + b.end)} · ${dur} min`}
                              className={cn(
                                "flex origin-bottom items-center justify-center overflow-hidden rounded-md text-xs font-medium",
                                b.kind === "focus" && "bg-accent text-canvas",
                                b.kind === "break" && "bg-pos",
                                b.kind === "long" && "bg-warn",
                                b.kind === "marathon" && "bg-neg text-canvas",
                              )}
                              style={{ flexGrow: dur, flexBasis: 0, minWidth: b.kind === "focus" || b.kind === "marathon" ? 14 : 5 }}
                            >
                              {label}
                            </motion.div>
                          );
                        })}
                      </div>
                      <div className="num mt-2 flex justify-between text-xs text-ink-3">
                        <span>{fmtClock(startClock)}</span>
                        <span>{fmtClock(startClock + dayTotal / 2)}</span>
                        <span>{fmtClock(startClock + dayTotal)}</span>
                      </div>
                    </div>

                    <ul className="scroll-thin mt-6 max-h-72 divide-y divide-line overflow-y-auto border-t border-line pr-1">
                      {blocks.map((b, i) => {
                        const isFocus = b.kind === "focus" || b.kind === "marathon";
                        return (
                          <li key={i} className="flex items-center gap-4 py-3">
                            <i className={cn("h-2.5 w-2.5 shrink-0 rounded-full", isFocus ? (b.kind === "marathon" ? "bg-neg" : "bg-accent") : b.kind === "long" ? "bg-warn" : "bg-pos")} />
                            <span className="num w-36 shrink-0 text-sm font-medium text-ink sm:w-44">{rangeLabel(startClock + b.start, startClock + b.end)}</span>
                            <span className="min-w-0 flex-1 truncate text-sm text-ink-2">
                              {isFocus ? (b.unit ? `Deep focus · Unit ${b.unit}` : "Deep focus · revision") : b.kind === "long" ? `Long break · ${b.tip}` : `Recovery · ${b.tip}`}
                            </span>
                            <span className="num shrink-0 text-[13px] text-ink-3">{b.end - b.start} min</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {view === "stamina" && (
                  <div>
                    <p className="max-w-xl text-sm leading-relaxed text-ink-2">Mental stamina and cumulative memory retention across the study day, with and without optimal breaks. Hover to inspect.</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {SERIES.map((s) => (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => setShow((p) => ({ ...p, [s.key]: !p[s.key] }))}
                          aria-pressed={show[s.key]}
                          className={cn("flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-all duration-200 active:scale-95", show[s.key] ? "border-line-strong bg-surface text-ink" : "border-line text-ink-3")}
                        >
                          <i className={cn("h-2 w-2 rounded-full transition-opacity", s.dot, !show[s.key] && "opacity-30")} />
                          {s.label}
                        </button>
                      ))}
                    </div>

                    <div className="mt-5 overflow-hidden rounded-xl bg-muted/50">
                      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full touch-pan-y" onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label="Line chart of stamina and memory retention over the study day">
                        <defs>
                          <linearGradient id="sw-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" style={{ stopColor: "var(--pos)", stopOpacity: 0.2 }} />
                            <stop offset="100%" style={{ stopColor: "var(--pos)", stopOpacity: 0 }} />
                          </linearGradient>
                        </defs>
                        {bandEnd > bandStart && (
                          <g>
                            <rect x={sx(bandStart)} y={pT} width={sx(bandEnd) - sx(bandStart)} height={H - pT - pB} className="fill-pos/[0.07]" />
                            <text x={(sx(bandStart) + sx(bandEnd)) / 2} y={pT + 14} textAnchor="middle" className="fill-pos text-[11px] font-medium">Peak window</text>
                          </g>
                        )}
                        {[0, 25, 50, 75, 100].map((v) => (
                          <g key={v}>
                            <line x1={pL} x2={W - pR} y1={sy(v)} y2={sy(v)} className="stroke-line" strokeWidth={1} />
                            <text x={pL - 8} y={sy(v) + 3.5} textAnchor="end" className="fill-ink-3 text-[11px]">{v}%</text>
                          </g>
                        ))}
                        {hourTicks.map((t, i) =>
                          i % tickStep === 0 ? (
                            <text key={t} x={sx(t)} y={H - pB + 19} textAnchor="middle" className="fill-ink-3 text-[11px]">{shortClock(startClock + t)}</text>
                          ) : null,
                        )}
                        <line x1={pL} x2={W - pR} y1={sy(35)} y2={sy(35)} className="stroke-neg/40" strokeDasharray="3 5" />
                        <text x={W - pR - 4} y={sy(35) - 6} textAnchor="end" className="fill-neg text-[11px]">Burnout zone</text>

                        <g key={`lines-${runKey}-${optimalBreaks}-${hours}`}>
                          {show.sw && <path d={areaSw} fill="url(#sw-fill)" />}
                          {SERIES.map((s) =>
                            show[s.key] ? (
                              <path key={s.key} d={paths[s.key]} fill="none" className={cn("chart-draw", s.cls)} pathLength={1} strokeWidth={s.key === "sw" ? 2.75 : s.key === "swo" ? 2.25 : 1.75} strokeLinejoin="round" strokeLinecap="round" />
                            ) : null,
                          )}
                        </g>

                        {hover !== null && hv && (
                          <g pointerEvents="none">
                            <line x1={sx(hover)} x2={sx(hover)} y1={pT} y2={H - pB} className="stroke-ink-3" strokeDasharray="3 3" />
                            {show.sw && <circle cx={sx(Math.min(hover, model.withBreaks.totalMin))} cy={sy(hv.w.s)} r={4.5} className="fill-pos stroke-surface" strokeWidth={2} />}
                            {show.swo && hover <= model.without.totalMin && <circle cx={sx(hover)} cy={sy(hv.wo.s)} r={4.5} className="fill-neg stroke-surface" strokeWidth={2} />}
                            <g transform={`translate(${tipLeft ? sx(hover) - 168 : sx(hover) + 12} ${pT + 24})`}>
                              <rect width={156} height={82} rx={12} className="fill-surface stroke-line" />
                              <text x={14} y={22} className="fill-ink text-[12px] font-semibold">{fmtClock(startClock + hover)}</text>
                              <text x={14} y={42} className="fill-pos text-[11.5px]">With breaks · {hv.w.s.toFixed(0)}%</text>
                              <text x={14} y={58} className="fill-neg text-[11.5px]">No breaks · {hover <= model.without.totalMin ? `${hv.wo.s.toFixed(0)}%` : "—"}</text>
                              <text x={14} y={74} className="fill-accent text-[11.5px]">Retention · {hv.w.r.toFixed(0)}%</text>
                            </g>
                          </g>
                        )}
                      </svg>
                    </div>

                    <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
                      {[
                        { l: "Avg stamina, breaks", v: `${model.withBreaks.avgStamina.toFixed(0)}%`, c: "text-pos" },
                        { l: "Avg stamina, marathon", v: `${model.without.avgStamina.toFixed(0)}%`, c: "text-neg" },
                        { l: "Effective hours, breaks", v: `${model.withBreaks.effectiveHours.toFixed(1)} h`, c: "text-ink" },
                        { l: "Effective hours, marathon", v: `${model.without.effectiveHours.toFixed(1)} h`, c: "text-ink" },
                      ].map((m) => (
                        <div key={m.l}>
                          <dt className="text-[13px] text-ink-3">{m.l}</dt>
                          <dd className={cn("num mt-1 text-2xl font-semibold tracking-tight", m.c)}>{m.v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                {view === "queue" && (
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <p className="max-w-xl text-sm leading-relaxed text-ink-2">An M/M/1 queue: syllabus units arrive, and you are the single server working at a fatigue-limited speed.</p>
                      <Pill tone={q.stable ? "pos" : "neg"}>{q.stable ? "Stable" : "Overloaded"}</Pill>
                    </div>
                    <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
                      {[
                        { sym: "λ", k: "Arrival", v: fmtNum(q.lambda, 2), u: "units / day", warn: false },
                        { sym: "μ", k: "Service", v: fmtNum(q.mu, 2), u: "units / day", warn: false },
                        { sym: "ρ", k: "Utilisation", v: fmtNum(q.rho, 2), u: q.rho < 0.85 ? "healthy" : q.rho < 1 ? "tight" : "unstable", warn: q.rho >= 1 },
                        { sym: "L", k: "Backlog", v: fmtNum(q.backlog, 1), u: "units on average", warn: !q.stable },
                      ].map((m) => (
                        <div key={m.k}>
                          <dt className="text-sm text-ink-2">
                            <span className="mr-1.5 font-medium text-ink-3">{m.sym}</span>
                            {m.k}
                          </dt>
                          <dd className={cn("num mt-1.5 text-3xl font-semibold tracking-tight", m.warn ? "text-neg" : "text-ink")}>{m.v}</dd>
                          <dd className="mt-0.5 text-[13px] text-ink-3">{m.u}</dd>
                        </div>
                      ))}
                    </dl>

                    <div className="mt-9 space-y-2.5">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="text-ink-2">Syllabus coverage</span>
                        <span className={cn("num font-semibold", q.coverage >= 100 ? "text-pos" : q.coverage >= 80 ? "text-warn" : "text-neg")}>{q.coverage.toFixed(0)}%</span>
                      </div>
                      <ProgressBar pct={q.coverage} barClassName={q.coverage >= 100 ? "bg-pos" : q.coverage >= 80 ? "bg-warn" : "bg-neg"} />
                    </div>

                    <p className="mt-7 rounded-xl bg-muted px-5 py-4 text-sm leading-relaxed text-ink-2">
                      {q.stable ? (
                        <>On average each unit spends <span className="num font-medium text-ink">{fmtNum(q.turnaroundDays * 24, 0)} h</span> in the system, and the plan clears the syllabus with <span className="num font-medium text-ink">{(100 - q.rho * 100).toFixed(0)}%</span> slack.</>
                      ) : (
                        <>Demand exceeds your effective capacity, so the backlog grows without bound. You would need about <span className="num font-medium text-neg">{fmtNum(q.neededPerDay, 1)} h a day</span> at this stamina — or add breaks.</>
                      )}
                    </p>
                  </div>
                )}
              </Swap>
            </Card>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
