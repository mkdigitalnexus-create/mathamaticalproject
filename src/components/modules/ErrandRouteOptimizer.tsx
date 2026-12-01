import { useMemo, useRef, useState, type Dispatch, type PointerEvent as RPointerEvent, type SetStateAction } from "react";
import { motion } from "motion/react";
import { Plus, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { cn } from "../../utils/cn";
import type { RouteNode, RouteState } from "../../types";
import { edgeKm, edgeMultiplier, fmtClock, fmtDuration, type RouteModel } from "../../lib/route";
import { INITIAL_ROUTE } from "../../data/mockData";
import { AnimatedNumber, Button, Card, EASE, Field, Modal, NumInput, Pill, Reveal, SectionTitle, Slider, Stat, StatStrip, Swap, Switch, Tabs, Unit, fmtINR } from "../ui";
import { NODE_ICONS } from "../icons";

const VIEW_W = 720;
const VIEW_H = 440;
const MAX_NODES = 8;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

interface Props {
  state: RouteState;
  setState: Dispatch<SetStateAction<RouteState>>;
  model: RouteModel;
}

type Detail = "directions" | "matrix" | "log";

function trafficTone(t: number) {
  if (t < 1.6) return { label: "Free-flowing", color: "var(--pos)", tone: "pos" as const };
  if (t < 2.4) return { label: "Rush hour", color: "var(--warn)", tone: "warn" as const };
  return { label: "Gridlock", color: "var(--neg)", tone: "neg" as const };
}

export default function ErrandRouteOptimizer({ state, setState, model }: Props) {
  const { nodes, edges, traffic, engineOn, runKey, departMin } = state;
  const [addOpen, setAddOpen] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  const [detail, setDetail] = useState<Detail>("directions");
  const svgRef = useRef<SVGSVGElement>(null);

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const shown = engineOn ? model.optimized : model.original;
  const orderIndex = useMemo(() => new Map(shown.order.map((id, i) => [id, i])), [shown]);
  const tt = trafficTone(traffic);
  const home = nodes[0];

  const patchNode = (id: number, patch: Partial<RouteNode>) =>
    setState((s) => ({ ...s, nodes: s.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));

  const removeNode = (id: number) =>
    setState((s) => ({
      ...s,
      nodes: s.nodes.filter((n) => n.id !== id),
      edges: s.edges.filter((e) => e.a !== id && e.b !== id),
      originalOrder: s.originalOrder.filter((x) => x !== id),
      runKey: s.runKey + 1,
    }));

  const addNode = (name: string, x: number, y: number, dwell: number) =>
    setState((s) => {
      const id = Math.max(...s.nodes.map((n) => n.id)) + 1;
      const base = s.nodes
        .filter((n) => n.kind !== "custom")
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
        .slice(0, 2);
      const node: RouteNode = { id, name, x, y, dwell, kind: "custom", active: true };
      return {
        ...s,
        nodes: [...s.nodes, node],
        edges: [...s.edges, ...base.map((b) => ({ a: id, b: b.id, congestion: 0.5 }))],
        originalOrder: [...s.originalOrder, id],
        runKey: s.runKey + 1,
      };
    });

  /* ----------------------------- dragging ----------------------------- */
  const toSvg = (e: RPointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * VIEW_W) / r.width, y: ((e.clientY - r.top) * VIEW_H) / r.height };
  };
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    if (dragId === null) return;
    const p = toSvg(e);
    patchNode(dragId, { x: clamp(Math.round(p.x), 36, VIEW_W - 36), y: clamp(Math.round(p.y), 36, VIEW_H - 48) });
  };

  const polyline = (path: number[]) =>
    path
      .map((id) => byId.get(id))
      .filter((n): n is RouteNode => !!n)
      .map((n) => `${n.x},${n.y}`)
      .join(" ");

  const pctOf = (a: number, b: number) => (a > 0 ? Math.round(((a - b) / a) * 100) : 0);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ----------------------------- MAP ----------------------------- */}
        <Reveal>
          <Card className="p-4 sm:p-6">
            <SectionTitle
              title="Road network"
              description="Drag any stop to re-plan. Road colour shows live congestion."
              right={
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone={engineOn ? "pos" : "warn"}>{engineOn ? "Optimal circuit" : "Original plan"}</Pill>
                  <Pill tone={tt.tone}>
                    {traffic.toFixed(1)}× · {tt.label}
                  </Pill>
                </div>
              }
            />

            <div className="relative mt-5 overflow-hidden rounded-xl bg-muted/60">
              <svg
                ref={svgRef}
                viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                className="block h-auto w-full select-none"
                onPointerMove={onMove}
                onPointerUp={() => setDragId(null)}
                onPointerCancel={() => setDragId(null)}
                role="img"
                aria-label="Road network graph of errand locations with the highlighted optimal route"
              >
                <defs>
                  <pattern id="map-dots" width="24" height="24" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="1" className="fill-line-strong" />
                  </pattern>
                </defs>
                <rect width={VIEW_W} height={VIEW_H} fill="url(#map-dots)" opacity={0.7} />

                {/* roads */}
                {edges.map((e, i) => {
                  const a = byId.get(e.a);
                  const b = byId.get(e.b);
                  if (!a || !b) return null;
                  const mult = edgeMultiplier(e.congestion, traffic);
                  const km = edgeKm(a, b);
                  const road = mult < 1.3 ? "stroke-pos/25" : mult < 1.9 ? "stroke-warn/30" : "stroke-neg/30";
                  return (
                    <g key={`${e.a}-${e.b}-${i}`}>
                      <title>{`${a.name} ↔ ${b.name} · ${km.toFixed(1)} km · traffic ×${mult.toFixed(1)}`}</title>
                      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={cn("transition-all duration-500", road)} strokeWidth={9} strokeLinecap="round" />
                      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="stroke-ink-3/35" strokeWidth={1} strokeDasharray="3 6" />
                    </g>
                  );
                })}

                {/* original plan: ghost when engine is on, primary when off */}
                {engineOn &&
                  model.original.legs.map((leg, i) => (
                    <polyline key={`ghost-${i}`} points={polyline(leg.path)} fill="none" className="route-ghost stroke-neg/55" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  ))}
                {!engineOn &&
                  model.original.legs.map((leg, i) => (
                    <polyline key={`orig-${i}`} points={polyline(leg.path)} fill="none" className="stroke-warn" strokeWidth={3.5} strokeDasharray="9 7" strokeLinecap="round" strokeLinejoin="round" />
                  ))}

                {/* optimal circuit */}
                {engineOn && (
                  <g key={`opt-${runKey}`}>
                    {model.optimized.legs.map((leg, i) => (
                      <g key={i}>
                        <polyline
                          points={polyline(leg.path)}
                          pathLength={1}
                          fill="none"
                          className="route-draw stroke-accent/20"
                          strokeWidth={11}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          style={{ animationDelay: `${i * 0.26}s` }}
                        />
                        <polyline
                          points={polyline(leg.path)}
                          pathLength={1}
                          fill="none"
                          className="route-draw stroke-accent"
                          strokeWidth={3.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          style={{ animationDelay: `${i * 0.26}s` }}
                        />
                        <polyline
                          points={polyline(leg.path)}
                          fill="none"
                          className="route-flow"
                          stroke="#fff"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          style={{ animationDelay: `${i * 0.26 + 0.95}s, 0s` }}
                        />
                      </g>
                    ))}
                  </g>
                )}

                {/* distance labels sit above the route so they stay readable */}
                {edges.map((e, i) => {
                  const a = byId.get(e.a);
                  const b = byId.get(e.b);
                  if (!a || !b) return null;
                  const t = i % 2 === 0 ? 0.42 : 0.58;
                  const mx = a.x + (b.x - a.x) * t;
                  const my = a.y + (b.y - a.y) * t;
                  return (
                    <g key={`lbl-${e.a}-${e.b}-${i}`} transform={`translate(${mx} ${my})`} pointerEvents="none">
                      <rect x={-23} y={-9} width={46} height={18} rx={9} className="fill-surface stroke-line" strokeWidth={1} />
                      <text textAnchor="middle" dy={3.8} className="fill-ink-2 text-[10.5px] font-medium">
                        {edgeKm(a, b).toFixed(1)} km
                      </text>
                    </g>
                  );
                })}

                {/* nodes */}
                {nodes.map((n) => {
                  const Icon = NODE_ICONS[n.kind];
                  const idx = orderIndex.get(n.id);
                  const onRoute = idx !== undefined && n.active;
                  return (
                    <g
                      key={n.id}
                      transform={`translate(${n.x} ${n.y})`}
                      className={cn("transition-opacity duration-300", dragId === n.id ? "cursor-grabbing" : "cursor-grab")}
                      style={{ touchAction: "none", opacity: n.active ? 1 : 0.4 }}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        svgRef.current?.setPointerCapture(e.pointerId);
                        setDragId(n.id);
                      }}
                    >
                      <title>{`${n.name} · ${n.dwell} min stop${n.active ? "" : " (skipped)"}`}</title>
                      {onRoute && engineOn && <circle r={24} className="pulse-ring stroke-accent" fill="none" strokeWidth={1.5} />}
                      <circle
                        r={dragId === n.id ? 25 : 23}
                        className={cn("fill-surface transition-all duration-200", onRoute ? "stroke-ink" : "stroke-line-strong")}
                        strokeWidth={onRoute ? 2 : 1.5}
                        strokeDasharray={n.active ? undefined : "3 3"}
                      />
                      <Icon x={-10} y={-10} size={20} className="text-ink" strokeWidth={1.9} />
                      {onRoute && n.id !== home.id && (
                        <g transform="translate(18 -18)" key={`b-${runKey}-${idx}`}>
                          <motion.circle initial={{ r: 0 }} animate={{ r: 9.5 }} transition={{ type: "spring", stiffness: 400, damping: 18, delay: 0.5 + (idx ?? 0) * 0.1 }} className="fill-ink" />
                          <text textAnchor="middle" dy={3.6} className="fill-canvas text-[10.5px] font-semibold">
                            {idx}
                          </text>
                        </g>
                      )}
                      <text
                        y={41}
                        textAnchor="middle"
                        className="fill-ink text-[13px] font-medium"
                        style={{ paintOrder: "stroke", stroke: "var(--canvas)", strokeWidth: 4, strokeLinejoin: "round" }}
                      >
                        {n.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-ink-2">
              <span className="flex items-center gap-2"><i className="h-1.5 w-5 rounded-full bg-pos/40" />Free</span>
              <span className="flex items-center gap-2"><i className="h-1.5 w-5 rounded-full bg-warn/45" />Busy</span>
              <span className="flex items-center gap-2"><i className="h-1.5 w-5 rounded-full bg-neg/45" />Jammed</span>
              <span className="flex items-center gap-2"><i className="h-[3px] w-5 rounded-full bg-accent" />Optimal</span>
              <span className="flex items-center gap-2"><i className="h-0 w-5 border-t-2 border-dotted border-neg/60" />Original</span>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-ink-3">The engine minimises travel time, not geometry — a loop can cross itself when that dodges jammed roads.</p>
          </Card>
        </Reveal>

        {/* --------------------------- CONTROLS --------------------------- */}
        <Reveal delay={0.08}>
          <Card className="flex h-full flex-col gap-7 p-6">
            <SectionTitle
              title="Controls"
              right={
                <Button variant="ghost" size="sm" icon={RefreshCw} disabled={!engineOn} onClick={() => setState((s) => ({ ...s, runKey: s.runKey + 1 }))}>
                  Replay
                </Button>
              }
            />

            <Slider
              label="Traffic penalty"
              value={traffic}
              min={1}
              max={3}
              step={0.1}
              color={tt.color}
              format={(v) => `${v.toFixed(1)}×`}
              onChange={(v) => setState((s) => ({ ...s, traffic: Math.round(v * 10) / 10 }))}
              hint={
                <span className="flex justify-between">
                  <span>1.0×</span>
                  <span className="font-medium" style={{ color: tt.color }}>{tt.label}</span>
                  <span>3.0×</span>
                </span>
              }
            />

            <Switch
              checked={engineOn}
              onChange={(v) => setState((s) => ({ ...s, engineOn: v, runKey: v ? s.runKey + 1 : s.runKey }))}
              label="Run Dijkstra / TSP engine"
              description={engineOn ? "Showing the optimal single circuit" : "Showing your original errand order"}
            />

            <Field label="Depart at">
              <select className="field" value={departMin} onChange={(e) => setState((s) => ({ ...s, departMin: Number(e.target.value) }))}>
                {Array.from({ length: 13 }, (_, i) => 6 * 60 + i * 30).map((m) => (
                  <option key={m} value={m}>{fmtClock(m)}</option>
                ))}
              </select>
            </Field>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-medium text-ink">Stops</span>
                <span className="num text-[13px] text-ink-3">{model.activeCount} of {nodes.length} active</span>
              </div>
              <ul className="divide-y divide-line">
                {nodes.map((n) => {
                  const Icon = NODE_ICONS[n.kind];
                  const isHome = n.id === home.id;
                  return (
                    <li key={n.id} className={cn("flex items-center gap-3 py-2.5 transition-opacity", !n.active && "opacity-50")}>
                      <input
                        type="checkbox"
                        checked={n.active}
                        disabled={isHome}
                        onChange={(e) => patchNode(n.id, { active: e.target.checked })}
                        className="h-4 w-4 shrink-0 cursor-pointer rounded accent-ink"
                        aria-label={`Include ${n.name}`}
                      />
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-ink-2">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{n.name}</span>
                      {!isHome && (
                        <span className="flex items-center gap-1.5">
                          <NumInput value={n.dwell} min={0} max={180} className="w-14 px-2 py-1 text-center text-[13px]" ariaLabel={`${n.name} stay minutes`} onCommit={(v) => patchNode(n.id, { dwell: Math.round(v) })} />
                          <span className="text-[13px] text-ink-3">min</span>
                        </span>
                      )}
                      {n.kind === "custom" && (
                        <button type="button" onClick={() => removeNode(n.id)} aria-label={`Remove ${n.name}`} className="rounded-full p-1.5 text-ink-3 transition-colors hover:bg-neg/10 hover:text-neg">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-auto flex gap-2">
              <Button variant="primary" icon={Plus} className="flex-1" disabled={nodes.length >= MAX_NODES} onClick={() => setAddOpen(true)}>
                Add location
              </Button>
              <Button
                variant="secondary"
                icon={RotateCcw}
                aria-label="Reset layout and stops"
                title="Reset layout and stops"
                onClick={() => setState((s) => ({ ...INITIAL_ROUTE, traffic: s.traffic, engineOn: s.engineOn, departMin: s.departMin, runKey: s.runKey + 1 }))}
              />
            </div>
            {nodes.length >= MAX_NODES && <p className="-mt-3 text-[13px] text-warn">Limit of {MAX_NODES} locations reached.</p>}
          </Card>
        </Reveal>
      </div>

      {/* ---------------------------- HEADLINE NUMBERS ---------------------------- */}
      <Reveal>
        <StatStrip>
          <Stat
            label="Total distance"
            value={<><AnimatedNumber value={shown.totalKm} decimals={1} /><Unit>km</Unit></>}
            caption={engineOn ? `${pctOf(model.original.totalKm, model.optimized.totalKm)}% shorter than the ${model.original.totalKm.toFixed(1)} km original` : "Original errand order"}
          />
          <Stat
            label="Original → optimized"
            value={
              <>
                <span className="mr-2 text-2xl font-normal text-ink-3 line-through decoration-1 sm:text-3xl">{Math.round(model.original.totalMin)}</span>
                <AnimatedNumber value={shown.totalMin} />
                <Unit>min</Unit>
              </>
            }
            caption={engineOn ? `Saves ${Math.round(model.savedMin)} min (${pctOf(model.original.totalMin, model.optimized.totalMin)}%)` : "Engine paused — nothing saved yet"}
          />
          <Stat
            label="Petrol saved"
            value={<AnimatedNumber value={engineOn ? model.savedFuel : 0} prefix="₹" />}
            caption={`${fmtINR(shown.fuel)} total fuel cost`}
          />
          <Stat
            label="Back home by"
            value={<span className="num">{fmtClock(shown.endAt)}</span>}
            caption={`${fmtDuration(shown.travelMin)} driving, ${fmtDuration(shown.dwellMin)} at stops`}
          />
        </StatStrip>
      </Reveal>

      {/* ---------------------------- DETAIL TABS ---------------------------- */}
      <Reveal>
        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Tabs
              id="route-detail"
              value={detail}
              onChange={setDetail}
              size="sm"
              items={[
                { value: "directions", label: "Directions" },
                { value: "matrix", label: "Travel times" },
                { value: "log", label: "Engine log" },
              ]}
            />
            <span className="text-[13px] text-ink-3">
              {engineOn ? "Optimal circuit" : "Original plan"} · {shown.legs.length} legs
            </span>
          </div>

          <Swap id={detail} className="mt-8">
            {detail === "directions" && (
              <ol className="max-w-2xl">
                <li className="relative flex gap-4 pb-7">
                  <span className="absolute top-8 bottom-0 left-[13px] w-px bg-line-strong" aria-hidden />
                  <span className="z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-canvas">
                    <i className="h-2 w-2 rounded-full bg-canvas" />
                  </span>
                  <div className="flex flex-1 flex-wrap items-baseline justify-between gap-x-6">
                    <p className="text-[15px] font-medium text-ink">Leave {home.name}</p>
                    <p className="num text-sm font-medium text-ink">{fmtClock(departMin)}</p>
                  </div>
                </li>
                {shown.legs.map((leg, i) => {
                  const last = i === shown.legs.length - 1;
                  return (
                    <motion.li
                      key={`${engineOn}-${i}`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.05 + i * 0.06, duration: 0.4, ease: EASE }}
                      className={cn("relative flex gap-4", !last && "pb-7")}
                    >
                      {!last && <span className="absolute top-8 bottom-0 left-[13px] w-px bg-line-strong" aria-hidden />}
                      <span className={cn("z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium", last ? "border-pos bg-pos/10 text-pos" : "border-line-strong bg-surface text-ink")}>
                        {last ? "✓" : i + 1}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                        <div>
                          <p className="text-[15px] font-medium text-ink">
                            {byId.get(leg.from)?.name} <span className="text-ink-3">→</span> {byId.get(leg.to)?.name}
                          </p>
                          <p className="mt-0.5 text-sm text-ink-3">
                            {leg.km.toFixed(1)} km · {fmtDuration(leg.min)}
                            {leg.via.length > 0 && ` · via ${leg.via.map((id) => byId.get(id)?.name).join(", ")}`}
                            {leg.dwell > 0 && ` · stay ${leg.dwell} min`}
                          </p>
                        </div>
                        <p className="num text-sm font-medium text-ink">{last ? "Home at" : "Arrive"} {fmtClock(leg.arriveAt)}</p>
                      </div>
                    </motion.li>
                  );
                })}
                {shown.legs.length === 0 && <li className="text-sm text-ink-2">Activate at least one errand to plan a route.</li>}
              </ol>
            )}

            {detail === "matrix" && (
              <div>
                <p className="mb-5 max-w-xl text-sm leading-relaxed text-ink-2">
                  Fastest travel time in minutes between every pair of active stops (Dijkstra). Highlighted cells are the legs of the chosen loop.
                </p>
                <div className="scroll-thin overflow-x-auto">
                  <table className="w-full min-w-[420px] border-separate border-spacing-1 text-center font-mono text-[13px]">
                    <thead>
                      <tr>
                        <th />
                        {model.matrixIds.map((id) => (
                          <th key={id} className="px-1 py-1.5 font-sans text-[13px] font-medium text-ink-2">{byId.get(id)?.name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {model.matrixIds.map((a, ai) => (
                        <tr key={a}>
                          <th className="pr-3 text-right font-sans text-[13px] font-medium whitespace-nowrap text-ink-2">{byId.get(a)?.name}</th>
                          {model.matrixIds.map((b, bi) => {
                            const ia = shown.order.indexOf(a);
                            const ib = shown.order.indexOf(b);
                            const n = shown.order.length;
                            const onTour = ai !== bi && ia >= 0 && ib >= 0 && (ib === (ia + 1) % n || ia === (ib + 1) % n);
                            return (
                              <td key={b} className={cn("rounded-lg px-2 py-2.5 transition-colors", ai === bi ? "text-ink-3/60" : onTour ? "bg-accent/10 font-semibold text-accent" : "bg-muted/60 text-ink-2")}>
                                {ai === bi ? "·" : model.timeMatrix[ai][bi].toFixed(1)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {detail === "log" && (
              <div key={`${runKey}-${engineOn}`} className="rounded-xl bg-muted p-5 font-mono text-[13px] leading-7 text-ink-2 sm:p-6">
                {engineOn ? (
                  <>
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-ink">
                      $ optilife solve --traffic {traffic.toFixed(1)} --stops {model.activeCount}
                    </motion.p>
                    {model.log.map((line, i) => (
                      <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.14 }}>
                        <span className="text-accent">›</span> {line}
                      </motion.p>
                    ))}
                    <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + model.log.length * 0.14 }} className="text-pos">
                      ✓ done · saved {Math.round(model.savedMin)} min and ₹{Math.round(model.savedFuel)}
                    </motion.p>
                  </>
                ) : (
                  <p className="text-warn">› Engine paused. Turn on “Run Dijkstra / TSP engine” to optimise the route.</p>
                )}
              </div>
            )}
          </Swap>
        </Card>
      </Reveal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add a location" subtitle="Pin it on the map — roads to the two nearest hubs are built automatically.">
        <AddNodeForm
          nodes={nodes}
          onCancel={() => setAddOpen(false)}
          onAdd={(name, x, y, dwell) => {
            addNode(name, x, y, dwell);
            setAddOpen(false);
          }}
        />
      </Modal>
    </div>
  );
}

/* ------------------------------ Add-node form ------------------------------ */
function AddNodeForm({
  nodes,
  onAdd,
  onCancel,
}: {
  nodes: RouteNode[];
  onAdd: (name: string, x: number, y: number, dwell: number) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [dwell, setDwell] = useState(15);
  const [pos, setPos] = useState({ x: 400, y: 220 });
  const ref = useRef<SVGSVGElement>(null);
  const trimmed = name.trim();
  const nearest = nodes
    .filter((n) => n.kind !== "custom")
    .sort((a, b) => Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y))
    .slice(0, 2);

  const place = (e: RPointerEvent<SVGSVGElement>) => {
    const r = ref.current!.getBoundingClientRect();
    setPos({
      x: clamp(Math.round(((e.clientX - r.left) * VIEW_W) / r.width), 36, VIEW_W - 36),
      y: clamp(Math.round(((e.clientY - r.top) * VIEW_H) / r.height), 36, VIEW_H - 48),
    });
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (trimmed) onAdd(trimmed.slice(0, 16), pos.x, pos.y, dwell);
      }}
    >
      <Field label="Name">
        <input autoFocus type="text" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} placeholder="Pharmacy, post office, café…" className="field" />
      </Field>
      <Slider label="Time spent there" value={dwell} min={5} max={90} step={5} format={(v) => `${v} min`} onChange={setDwell} />
      <div className="space-y-2">
        <p className="text-sm font-medium text-ink">Location</p>
        <div className="overflow-hidden rounded-xl bg-muted/60">
          <svg ref={ref} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="block h-auto w-full cursor-crosshair" onPointerDown={place} role="img" aria-label="Mini map: click to place the new location">
            <defs>
              <pattern id="mini-dots" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" className="fill-line-strong" />
              </pattern>
            </defs>
            <rect width={VIEW_W} height={VIEW_H} fill="url(#mini-dots)" opacity={0.7} />
            {nearest.map((n) => (
              <line key={n.id} x1={pos.x} y1={pos.y} x2={n.x} y2={n.y} className="stroke-accent/60" strokeWidth={3} strokeDasharray="6 6" />
            ))}
            {nodes.map((n) => (
              <g key={n.id}>
                <circle cx={n.x} cy={n.y} r={9} className="fill-surface stroke-line-strong" strokeWidth={2} />
                <text x={n.x} y={n.y + 27} textAnchor="middle" className="fill-ink-2 text-[14px] font-medium">{n.name}</text>
              </g>
            ))}
            <circle cx={pos.x} cy={pos.y} r={15} className="fill-accent/20 stroke-accent" strokeWidth={2.5} />
            <circle cx={pos.x} cy={pos.y} r={5} className="fill-accent" />
          </svg>
        </div>
        <p className="text-[13px] text-ink-3">
          Click to place · connects to <span className="font-medium text-ink">{nearest.map((n) => n.name).join(" & ")}</span> · {nodes.length + 1} of {MAX_NODES} locations
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button variant="primary" type="submit" icon={Plus} disabled={!trimmed}>Add to route</Button>
      </div>
    </form>
  );
}
