import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { motion } from "motion/react";
import { RotateCcw } from "lucide-react";
import { cn } from "../../utils/cn";
import type { FeatureWeights, PricingMode, RentState, Roommate } from "../../types";
import { buildChoreGrid, ENVY_TOLERANCE, type RentModel } from "../../lib/fairshare";
import { CHORES, ROOMS } from "../../data/mockData";
import { AnimatedNumber, Button, Card, EASE, NumInput, Pill, ProgressBar, Reveal, Slider, Swap, Switch, Tabs, fmtINR } from "../ui";
import { ChoreIcon } from "../icons";

interface Props {
  state: RentState;
  setState: Dispatch<SetStateAction<RentState>>;
  model: RentModel;
}

type View = "values" | "envy" | "chores";

const FEATURES: { key: keyof FeatureWeights; label: string; hint: string }[] = [
  { key: "balcony", label: "Balcony", hint: "How much a private balcony matters" },
  { key: "quiet", label: "Window & quiet", hint: "Natural light and low street noise" },
  { key: "size", label: "Room size", hint: "How much floor space matters" },
];

const PREF_LABEL: Record<keyof FeatureWeights, string> = { balcony: "Balcony", quiet: "Window / Quiet", size: "Room size" };

const MODE_COPY: Record<PricingMode, string> = {
  envyFree: "Rooms go to whoever values them most, then prices are set so no one would swap.",
  equal: "Everyone pays rent ÷ 3 whatever the room — simple, but usually creates envy.",
  size: "Price follows square footage and ignores balconies, noise and personal taste.",
};

const topPref = (w: FeatureWeights) => (Object.keys(w) as (keyof FeatureWeights)[]).reduce((a, b) => (w[a] >= w[b] ? a : b));
const signed = (n: number) => `${n >= 0 ? "+" : "−"}${fmtINR(Math.abs(n))}`;

function Avatar({ rm, size = "h-9 w-9" }: { rm: Roommate; size?: string }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full text-sm font-semibold", size)} style={{ backgroundColor: `${rm.color}22`, color: rm.color }}>
      {(rm.name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

export default function FairShareSplitter({ state, setState, model }: Props) {
  const { roommates, totalRent, mode, revealKey } = state;
  const [view, setView] = useState<View>("values");
  const [selected, setSelected] = useState(0);
  const [showRaw, setShowRaw] = useState(false);

  const patchRoommate = (id: string, patch: Partial<Roommate>) =>
    setState((s) => ({ ...s, roommates: s.roommates.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const patchWeight = (id: string, key: keyof FeatureWeights, v: number) =>
    setState((s) => ({
      ...s,
      roommates: s.roommates.map((r) => {
        if (r.id !== id) return r;
        const weights = { ...r.weights, [key]: v };
        return { ...r, weights, valuation: Math.max(weights.balcony, weights.quiet, weights.size), roomPref: PREF_LABEL[topPref(weights)] };
      }),
    }));

  const chores = useMemo(
    () => buildChoreGrid(CHORES, roommates, model.paid, state.rentWeightedChores, state.choreOverrides),
    [roommates, model.paid, state.rentWeightedChores, state.choreOverrides],
  );
  const maxLoad = Math.max(1, ...chores.load);
  const n = roommates.length;
  const sel = roommates[Math.min(selected, n - 1)];
  const selIdx = roommates.indexOf(sel);
  const selRoom = ROOMS[model.assignment[selIdx]];

  const cycleChore = (choreId: string, week: number, current: number) =>
    setState((s) => ({ ...s, choreOverrides: { ...s.choreOverrides, [`${choreId}:${week}`]: (current + 1) % n } }));

  const envyPairs: string[] = [];
  model.envy.forEach((row, i) =>
    row.forEach((e, j) => {
      if (e >= ENVY_TOLERANCE && j !== model.assignment[i]) envyPairs.push(`${roommates[i].name} envies ${ROOMS[j].label} by ${fmtINR(e)}`);
    }),
  );
  const scoreTone = model.score >= 95 ? "pos" : model.score >= 60 ? "warn" : "neg";
  const scoreStroke = { pos: "stroke-pos", warn: "stroke-warn", neg: "stroke-neg" }[scoreTone];
  const scoreText = { pos: "text-pos", warn: "text-warn", neg: "text-neg" }[scoreTone];

  return (
    <div className="space-y-8">
      {/* ------------------------------ SETUP ------------------------------ */}
      <Reveal>
        <Card className="p-6 sm:p-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:gap-14">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-ink">Total monthly rent</span>
                <span className="flex items-center gap-2">
                  <span className="text-ink-2">₹</span>
                  <NumInput value={totalRent} min={6000} max={150000} step={500} className="w-28 py-1.5 text-right font-semibold" ariaLabel="Total monthly rent" onCommit={(v) => setState((s) => ({ ...s, totalRent: Math.round(v / 50) * 50 }))} />
                </span>
              </div>
              <Slider value={totalRent} min={10000} max={100000} step={500} onChange={(v) => setState((s) => ({ ...s, totalRent: v }))} />
            </div>
            <div className="space-y-3">
              <span className="text-sm font-medium text-ink">Pricing method</span>
              <div>
                <Tabs<PricingMode>
                  id="rent-mode"
                  value={mode}
                  onChange={(v) => setState((s) => ({ ...s, mode: v, revealKey: s.revealKey + 1 }))}
                  items={[
                    { value: "envyFree", label: "Envy-free" },
                    { value: "equal", label: "Equal" },
                    { value: "size", label: "By size" },
                  ]}
                />
              </div>
            </div>
          </div>
          <p className="mt-6 text-sm text-ink-2">{MODE_COPY[mode]}</p>
        </Card>
      </Reveal>

      {/* ---------------------------- ALLOCATION ---------------------------- */}
      <Reveal>
        <div>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-xl font-semibold tracking-tight text-ink">{mode === "envyFree" ? "Envy-free allocation" : mode === "equal" ? "Equal-split allocation" : "Size-based allocation"}</h3>
              <p className="mt-1 text-sm text-ink-2">Prices add up to exactly {fmtINR(totalRent)} a month.</p>
            </div>
            <Pill tone={model.envyFree ? "pos" : "neg"}>{model.envyFree ? "Zero envy" : "Envy detected"}</Pill>
          </div>
          <div key={revealKey} className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {ROOMS.map((room, j) => {
              const owner = roommates[model.roomOwner[j]];
              const share = totalRent > 0 ? (model.prices[j] / totalRent) * 100 : 0;
              return (
                <motion.div
                  key={room.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: j * 0.09, duration: 0.5, ease: EASE }}
                  className="rounded-2xl border border-line bg-surface p-6 shadow-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-semibold text-ink">{room.label}</p>
                      <p className="text-sm text-ink-3">{room.tag}</p>
                    </div>
                    <span className="num text-[13px] text-ink-3">{room.sqft} sq ft</span>
                  </div>
                  <p className="mt-6 text-4xl font-semibold tracking-tight text-ink">
                    <AnimatedNumber value={model.prices[j]} prefix="₹" grouping />
                  </p>
                  <p className="mt-1 text-[13px] text-ink-3">per month · {share.toFixed(0)}% of rent · ₹{(model.prices[j] / room.sqft).toFixed(0)}/sq ft</p>
                  <ProgressBar pct={share} className="mt-4" />
                  <div className="mt-5 flex items-center gap-3 border-t border-line pt-4">
                    <Avatar rm={owner} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">{owner.name}</p>
                      <p className="truncate text-[13px] text-ink-3">
                        Balcony {room.features.balcony} · Quiet {room.features.quiet} · Size {room.features.size}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </Reveal>

      {/* ------------------------------ DETAILS ------------------------------ */}
      <Reveal>
        <Card className="p-6 sm:p-8">
          <Tabs<View>
            id="rent-view"
            value={view}
            onChange={setView}
            size="sm"
            items={[
              { value: "values", label: "Valuations" },
              { value: "envy", label: "Envy check" },
              { value: "chores", label: "Chores" },
            ]}
          />

          <Swap id={view} className="mt-8">
            {view === "values" && (
              <div className="grid grid-cols-1 gap-8 md:grid-cols-[250px_minmax(0,1fr)] md:gap-12">
                <div>
                  <h4 className="text-base font-semibold text-ink">Private valuations</h4>
                  <p className="mt-1 mb-5 text-sm leading-relaxed text-ink-2">Each roommate rates what they care about. Pick someone and move their sliders.</p>
                  <div className="space-y-1" role="tablist" aria-label="Roommates">
                    {roommates.map((rm, i) => {
                      const active = i === selIdx;
                      return (
                        <button
                          key={rm.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelected(i)}
                          className="relative z-0 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left"
                        >
                          {active && <motion.span layoutId="rm-selected" className="absolute inset-0 -z-10 rounded-xl bg-muted" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                          <Avatar rm={rm} />
                          <span className="relative min-w-0">
                            <span className="block text-sm font-medium text-ink">{rm.name || "Roommate"}</span>
                            <span className="block truncate text-[13px] text-ink-3">Loves {PREF_LABEL[topPref(rm.weights)].toLowerCase()}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Swap id={sel.id}>
                  <div className="space-y-8">
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        value={sel.name}
                        maxLength={12}
                        onChange={(e) => patchRoommate(sel.id, { name: e.target.value })}
                        aria-label="Roommate name"
                        className="min-w-0 rounded-lg bg-transparent px-1 py-0.5 text-xl font-semibold tracking-tight text-ink outline-none focus:bg-muted"
                      />
                    </div>
                    {FEATURES.map((f) => (
                      <Slider key={f.key} label={f.label} value={sel.weights[f.key]} min={0} max={10} color={sel.color} format={(v) => `${v} / 10`} hint={f.hint} onChange={(v) => patchWeight(sel.id, f.key, v)} />
                    ))}
                    <p className="rounded-xl bg-muted px-5 py-4 text-sm leading-relaxed text-ink-2">
                      <span className="font-medium text-ink">{sel.name || "They"}</span> gets <span className="font-medium text-ink">{selRoom.label}</span> for{" "}
                      <span className="num font-medium text-ink">{fmtINR(model.paid[selIdx])}</span> — a net benefit of{" "}
                      <span className="num font-medium text-ink">{signed(model.utility[selIdx][model.assignment[selIdx]])}</span> compared with their own valuation.
                    </p>
                  </div>
                </Swap>
              </div>
            )}

            {view === "envy" && (
              <div className="grid grid-cols-1 gap-10 md:grid-cols-[190px_minmax(0,1fr)] md:items-center md:gap-14">
                <div className="flex flex-col items-center text-center">
                  <div className="relative h-36 w-36">
                    <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                      <circle cx="50" cy="50" r="43" fill="none" className="stroke-line" strokeWidth="7" />
                      <circle
                        cx="50"
                        cy="50"
                        r="43"
                        fill="none"
                        pathLength={100}
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={`${Math.max(0.5, model.score)} 100`}
                        className={cn("transition-all duration-1000 ease-out", scoreStroke)}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <AnimatedNumber value={model.score} suffix="%" className={cn("text-3xl font-semibold tracking-tight", scoreText)} />
                      <span className="text-[13px] text-ink-3">zero-envy</span>
                    </div>
                  </div>
                  <p className="mt-4 text-sm font-medium text-ink">{model.envyFree ? "Everyone is happy" : "Someone wants to swap"}</p>
                  <p className="mt-1 text-[13px] leading-snug text-ink-3">{model.envyFree ? "Nobody prefers another room at these prices." : `${envyPairs.length} envy relation${envyPairs.length === 1 ? "" : "s"} found.`}</p>
                </div>

                <div className="min-w-0">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-md text-sm leading-relaxed text-ink-2">
                      {showRaw ? "What each person would pay for each room." : "Value minus price. Envy exists if another room beats your own."}
                    </p>
                    <Tabs id="rent-matrix" size="sm" value={showRaw ? "raw" : "net"} onChange={(v) => setShowRaw(v === "raw")} items={[{ value: "net", label: "Net utility" }, { value: "raw", label: "Valuations" }]} />
                  </div>
                  <div className="scroll-thin overflow-x-auto">
                    <table className="w-full min-w-[460px] border-separate border-spacing-1.5 text-center">
                      <thead>
                        <tr className="text-[13px] font-medium text-ink-3">
                          <th />
                          {ROOMS.map((r, j) => (
                            <th key={r.id} className="pb-1 font-medium">
                              {r.label}
                              <span className="num block text-xs font-normal">{fmtINR(model.prices[j])}</span>
                            </th>
                          ))}
                          <th className="pb-1 font-medium">Max envy</th>
                        </tr>
                      </thead>
                      <tbody>
                        {roommates.map((rm, i) => {
                          const maxE = Math.max(0, ...model.envy[i]);
                          return (
                            <tr key={rm.id}>
                              <td className="pr-2 text-left">
                                <span className="flex items-center gap-2.5 text-sm font-medium text-ink">
                                  <Avatar rm={rm} size="h-7 w-7 text-xs" />
                                  {rm.name}
                                </span>
                              </td>
                              {ROOMS.map((r, j) => {
                                const own = model.assignment[i] === j;
                                const envy = model.envy[i][j] >= ENVY_TOLERANCE;
                                return (
                                  <td
                                    key={r.id}
                                    className={cn(
                                      "num rounded-xl px-2 py-3 text-sm transition-colors duration-300",
                                      own && !envy && "bg-pos/10 font-semibold text-pos",
                                      !own && envy && "bg-neg/10 font-semibold text-neg",
                                      !own && !envy && "bg-muted/70 text-ink-2",
                                    )}
                                  >
                                    {showRaw ? fmtINR(model.valuations[i][j]) : signed(model.utility[i][j])}
                                    {own && <span className="block text-[11px] font-medium opacity-80">assigned</span>}
                                    {envy && !own && <span className="block text-[11px] font-medium">envy {fmtINR(model.envy[i][j])}</span>}
                                  </td>
                                );
                              })}
                              <td className={cn("num text-sm font-semibold", maxE >= ENVY_TOLERANCE ? "text-neg" : "text-pos")}>{maxE >= ENVY_TOLERANCE ? fmtINR(maxE) : "₹0"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-5 text-sm leading-relaxed text-ink-3">
                    {model.envyFree ? (
                      <>
                        Every highlighted cell is the best in its row. Together the roommates would pay <span className="num font-medium text-ink-2">{fmtINR(model.welfare)}</span> against a rent of{" "}
                        <span className="num font-medium text-ink-2">{fmtINR(totalRent)}</span>; the <span className="num font-medium text-ink-2">{fmtINR(model.surplus)}</span> surplus is shared out.
                      </>
                    ) : (
                      <>{envyPairs.slice(0, 3).join(" · ")}. Switch to the envy-free method to fix it.</>
                    )}
                  </p>
                </div>
              </div>
            )}

            {view === "chores" && (
              <div className="space-y-8">
                <div className="flex flex-wrap items-start justify-between gap-6">
                  <Switch
                    className="max-w-md flex-1"
                    checked={state.rentWeightedChores}
                    onChange={(v) => setState((s) => ({ ...s, rentWeightedChores: v, choreOverrides: {} }))}
                    label="Balance by rent"
                    description="Roommates in cheaper rooms take slightly more effort points."
                  />
                  <Button variant="ghost" size="sm" icon={RotateCcw} disabled={Object.keys(state.choreOverrides).length === 0} onClick={() => setState((s) => ({ ...s, choreOverrides: {} }))}>
                    Reset edits
                  </Button>
                </div>

                <div className="scroll-thin overflow-x-auto">
                  <table className="w-full min-w-[520px] border-separate border-spacing-1.5">
                    <thead>
                      <tr className="text-[13px] font-medium text-ink-3">
                        <th className="text-left font-medium">Chore</th>
                        {Array.from({ length: chores.weeks }, (_, w) => (
                          <th key={w} className="pb-1 font-medium">Week {w + 1}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {CHORES.map((ch, c) => (
                        <tr key={ch.id}>
                          <td className="pr-3">
                            <span className="flex items-center gap-3 text-sm font-medium text-ink">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-ink-2">
                                <ChoreIcon name={ch.icon} className="h-4 w-4" />
                              </span>
                              <span>
                                {ch.name}
                                <span className="block text-[13px] font-normal text-ink-3">{ch.effort} pt{ch.effort > 1 ? "s" : ""}</span>
                              </span>
                            </span>
                          </td>
                          {Array.from({ length: chores.weeks }, (_, w) => {
                            const who = chores.grid[c][w];
                            const rm = roommates[who];
                            const manual = state.choreOverrides[`${ch.id}:${w}`] !== undefined;
                            return (
                              <td key={w}>
                                <button
                                  type="button"
                                  onClick={() => cycleChore(ch.id, w, who)}
                                  title={`${ch.name}, week ${w + 1}: ${rm.name}${manual ? " (edited)" : ""} — click to reassign`}
                                  className="relative flex w-full items-center justify-center rounded-xl px-2 py-2.5 text-[13px] font-medium transition-all duration-200 hover:brightness-95 active:scale-95"
                                  style={{ backgroundColor: `${rm.color}1c`, color: rm.color }}
                                >
                                  <span className="truncate">{rm.name || "—"}</span>
                                  {manual && <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-current" />}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 gap-6 border-t border-line pt-6 sm:grid-cols-3">
                  {roommates.map((rm, i) => (
                    <div key={rm.id} className="space-y-2.5">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="font-medium text-ink">{rm.name}</span>
                        <span className="num text-ink-3">{chores.load[i]} pts · {fmtINR(model.paid[i])}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <motion.div className="h-full rounded-full" initial={false} animate={{ width: `${(chores.load[i] / maxLoad) * 100}%` }} transition={{ duration: 0.6, ease: EASE }} style={{ backgroundColor: rm.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Swap>
        </Card>
      </Reveal>
    </div>
  );
}
