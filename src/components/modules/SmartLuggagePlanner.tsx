import { useState, type Dispatch, type SetStateAction } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Eraser, PackageOpen, Plus, RotateCcw, Sparkles, Trash2, TriangleAlert, Wand2 } from "lucide-react";
import { cn } from "../../utils/cn";
import type { LuggageState, PackItem } from "../../types";
import { FRONTIER_MAX_KG, type LuggageModel } from "../../lib/knapsack";
import { INVENTORY_ITEMS } from "../../data/mockData";
import { AnimatedNumber, Button, Card, Disclosure, EASE, Field, NumInput, Pill, ProgressBar, Reveal, SectionTitle, Slider, fmtINR } from "../ui";
import { ItemIcon } from "../icons";

interface Props {
  state: LuggageState;
  setState: Dispatch<SetStateAction<LuggageState>>;
  model: LuggageModel;
}

const MAX_ITEMS = 12;
const ROW = "sm:grid-cols-[28px_minmax(0,1fr)_88px_100px_minmax(104px,132px)]";

function gaugeTone(pct: number) {
  if (pct > 1) return { stroke: "stroke-neg", text: "text-neg", bar: "bg-neg", label: "Overweight", tone: "neg" as const };
  if (pct >= 0.8) return { stroke: "stroke-warn", text: "text-warn", bar: "bg-warn", label: "Near limit", tone: "warn" as const };
  return { stroke: "stroke-pos", text: "text-pos", bar: "bg-pos", label: "Comfortable", tone: "pos" as const };
}

export default function SmartLuggagePlanner({ state, setState, model }: Props) {
  const { items, maxWeight, maxBudget, autoSolve } = state;
  const { knap, packedIds, packed } = model;
  const [form, setForm] = useState({ name: "", weight: 1, price: 0, utility: 5 });
  const [formOpen, setFormOpen] = useState(false);

  const wPct = maxWeight > 0 ? packed.weight / maxWeight : 0;
  const bPct = maxBudget > 0 ? packed.cost / maxBudget : packed.cost > 0 ? 2 : 0;
  const wt = gaugeTone(wPct);
  const bt = gaugeTone(bPct);
  const optimalSet = new Set(knap.chosen);
  const packedSet = new Set(packedIds);
  const deltaU = packed.utility - knap.utility;
  const matches = packedIds.length === knap.chosen.length && knap.chosen.every((id) => packedSet.has(id));
  const overKg = Math.max(0, packed.weight - maxWeight);
  const overRs = Math.max(0, packed.cost - maxBudget);

  const toggle = (id: string) =>
    setState((s) => {
      const cur = s.autoSolve ? knap.chosen : s.packed;
      return { ...s, autoSolve: false, packed: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
    });
  const solve = () => setState((s) => ({ ...s, autoSolve: true, solveKey: s.solveKey + 1 }));
  const clear = () => setState((s) => ({ ...s, autoSolve: false, packed: [] }));
  const packAll = () => setState((s) => ({ ...s, autoSolve: false, packed: s.items.map((i) => i.id) }));
  const patchItem = (id: string, patch: Partial<PackItem>) =>
    setState((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  const removeItem = (id: string) =>
    setState((s) => ({ ...s, items: s.items.filter((i) => i.id !== id), packed: s.packed.filter((p) => p !== id) }));
  const addItem = () => {
    const name = form.name.trim();
    if (!name || items.length >= MAX_ITEMS) return;
    const id = `item-${Date.now().toString(36)}`;
    setState((s) => ({
      ...s,
      items: [...s.items, { id, name: name.slice(0, 22), weight: form.weight, price: form.price, utility: form.utility, icon: "bag", custom: true }],
    }));
    setForm({ name: "", weight: 1, price: 0, utility: 5 });
    setFormOpen(false);
  };

  /* frontier chart */
  const CW = 320;
  const CH = 140;
  const padL = 30;
  const padB = 24;
  const padT = 10;
  const xMaxKg = 12;
  const fr = knap.frontier;
  const yMax = Math.max(1, ...fr.slice(0, xMaxKg * 10 + 1), packed.utility);
  const sx = (kg: number) => padL + (kg / xMaxKg) * (CW - padL - 8);
  const sy = (u: number) => CH - padB - (u / yMax) * (CH - padB - padT);
  let stepPath = `M ${sx(0)} ${sy(fr[0])}`;
  for (let k = 1; k <= xMaxKg * 10; k++) stepPath += ` L ${sx(k / 10)} ${sy(fr[k - 1])} L ${sx(k / 10)} ${sy(fr[k])}`;
  const areaPath = `${stepPath} L ${sx(xMaxKg)} ${sy(0)} L ${sx(0)} ${sy(0)} Z`;
  const capIdx = Math.min(fr.length - 1, Math.round(maxWeight * 10));
  const plusOne = fr[Math.min(fr.length - 1, capIdx + 10)] - fr[capIdx];
  const capX = sx(Math.min(maxWeight, xMaxKg));

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        {/* --------------------------- LIMITS --------------------------- */}
        <Reveal>
          <Card className="p-6 sm:p-8">
            <SectionTitle title="Your limits" description="The solver finds the most useful bag that respects both." />
            <div className="mt-7 grid grid-cols-1 gap-8 sm:grid-cols-2">
              <Slider
                label="Max weight"
                value={maxWeight}
                min={1}
                max={15}
                step={0.1}
                color="var(--warn)"
                format={(v) => `${v.toFixed(1)} kg`}
                onChange={(v) => setState((s) => ({ ...s, maxWeight: Math.round(v * 10) / 10 }))}
                hint="Typical cabin-baggage allowance is 7 kg."
              />
              <Slider
                label="Max budget"
                value={maxBudget}
                min={0}
                max={6000}
                step={50}
                color="var(--pos)"
                format={(v) => fmtINR(v)}
                onChange={(v) => setState((s) => ({ ...s, maxBudget: v }))}
                hint="Cost to buy, rent or insure each item."
              />
            </div>
          </Card>
        </Reveal>

        {/* ----------------------------- ALERT ----------------------------- */}
        <AnimatePresence>
          {(model.overWeight || model.overBudget) && (
            <motion.div
              key="alert"
              role="alert"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-neg/30 bg-neg/5 px-5 py-4">
                <TriangleAlert className="h-5 w-5 shrink-0 text-neg" />
                <p className="min-w-0 flex-1 basis-60 text-sm leading-relaxed text-ink">
                  <span className="font-semibold text-neg">{model.overWeight ? "Overweight alert." : "Over budget."}</span>{" "}
                  {model.overWeight && <>Your bag is <b className="num">{overKg.toFixed(1)} kg</b> over the {maxWeight.toFixed(1)} kg cap. </>}
                  {model.overBudget && <>Spending is <b className="num">{fmtINR(overRs)}</b> above budget. </>}
                  Let the DP solver find the best valid pack.
                </p>
                <Button variant="primary" size="sm" icon={Wand2} onClick={solve}>Fix it</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ------------------------------ ITEMS ------------------------------ */}
        <Reveal>
          <Card className="p-5 sm:p-7">
            <SectionTitle
              title="Your items"
              description={`${packed.count} of ${items.length} packed${autoSolve ? " · auto-optimised" : ""}`}
              right={
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button variant="primary" size="sm" icon={Wand2} onClick={solve}>Solve with DP</Button>
                  <Button variant="ghost" size="sm" icon={PackageOpen} onClick={packAll}>Pack all</Button>
                  <Button variant="ghost" size="sm" icon={Eraser} onClick={clear}>Empty</Button>
                </div>
              }
            />

            <div className="mt-6">
              <div className={cn("hidden gap-x-4 px-0 pb-3 text-[13px] text-ink-3 sm:grid", ROW)}>
                <span />
                <span>Item</span>
                <span>Weight</span>
                <span>Cost</span>
                <span>Utility</span>
              </div>
              <ul className="divide-y divide-line border-t border-line">
                {items.map((it, i) => {
                  const inPack = packedSet.has(it.id);
                  const optimal = optimalSet.has(it.id);
                  return (
                    <motion.li
                      key={it.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.04 * i, duration: 0.4, ease: EASE }}
                      className={cn("grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-4 gap-y-4 py-4", ROW)}
                    >
                      <button
                        type="button"
                        onClick={() => toggle(it.id)}
                        aria-pressed={inPack}
                        aria-label={`${inPack ? "Remove" : "Pack"} ${it.name}`}
                        className={cn(
                          "flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-200 active:scale-90",
                          inPack ? "border-ink bg-ink text-canvas" : "border-line-strong text-transparent hover:border-ink",
                        )}
                      >
                        <motion.span initial={false} animate={{ scale: inPack ? 1 : 0.3, opacity: inPack ? 1 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 26 }}>
                          <Check className="h-4 w-4" strokeWidth={3} />
                        </motion.span>
                      </button>

                      <div className="flex min-w-0 items-center gap-3">
                        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors", inPack ? "bg-ink/[0.06] text-ink" : "bg-muted text-ink-3")}>
                          <ItemIcon name={it.icon} className="h-[18px] w-[18px]" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className={cn("truncate text-[15px] font-medium transition-colors", inPack ? "text-ink" : "text-ink-2")}>{it.name}</p>
                          {optimal && (
                            <p className="mt-0.5 flex items-center gap-1 text-[13px] text-pos">
                              <Sparkles className="h-3 w-3" /> Optimal pick
                            </p>
                          )}
                        </div>
                        {it.custom && (
                          <button type="button" onClick={() => removeItem(it.id)} aria-label={`Delete ${it.name}`} className="rounded-full p-2 text-ink-3 transition-colors hover:bg-neg/10 hover:text-neg">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="col-span-2 grid grid-cols-3 items-end gap-3 sm:contents">
                        <label className="block">
                          <span className="mb-1.5 block text-[13px] text-ink-3 sm:hidden">Weight</span>
                          <span className="relative block">
                            <NumInput value={it.weight} min={0.1} max={30} step={0.1} className="py-2 pr-9 text-right" ariaLabel={`${it.name} weight in kg`} onCommit={(v) => patchItem(it.id, { weight: Math.round(v * 10) / 10 })} />
                            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-ink-3">kg</span>
                          </span>
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[13px] text-ink-3 sm:hidden">Cost</span>
                          <span className="relative block">
                            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[13px] text-ink-3">₹</span>
                            <NumInput value={it.price} min={0} max={20000} step={50} className="py-2 pl-7 text-right" ariaLabel={`${it.name} cost in rupees`} onCommit={(v) => patchItem(it.id, { price: Math.round(v) })} />
                          </span>
                        </label>
                        <div>
                          <span className="mb-3.5 block text-[13px] text-ink-3 sm:hidden">Utility</span>
                          <Slider inline value={it.utility} min={1} max={10} onChange={(v) => patchItem(it.id, { utility: v })} />
                        </div>
                      </div>
                    </motion.li>
                  );
                })}
              </ul>
            </div>

            {/* add custom item */}
            <div className="border-t border-line pt-4">
              <AnimatePresence initial={false} mode="wait">
                {!formOpen ? (
                  <motion.div key="btns" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-1.5">
                    <Button variant="ghost" size="sm" icon={Plus} disabled={items.length >= MAX_ITEMS} onClick={() => setFormOpen(true)}>
                      {items.length >= MAX_ITEMS ? "Item limit reached" : "Add custom item"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={RotateCcw}
                      onClick={() => setState((s) => ({ ...s, items: INVENTORY_ITEMS, packed: [], autoSolve: true, solveKey: s.solveKey + 1 }))}
                    >
                      Reset inventory
                    </Button>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25, ease: EASE }}
                    className="grid grid-cols-2 items-end gap-4 py-2 sm:grid-cols-[minmax(0,1fr)_96px_112px_150px_auto]"
                    onSubmit={(e) => {
                      e.preventDefault();
                      addItem();
                    }}
                  >
                    <Field label="Name" className="col-span-2 sm:col-span-1">
                      <input autoFocus type="text" maxLength={22} className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Jacket" />
                    </Field>
                    <Field label="Weight (kg)">
                      <NumInput value={form.weight} min={0.1} max={30} step={0.1} onCommit={(v) => setForm((f) => ({ ...f, weight: Math.round(v * 10) / 10 }))} />
                    </Field>
                    <Field label="Cost (₹)">
                      <NumInput value={form.price} min={0} max={20000} step={50} onCommit={(v) => setForm((f) => ({ ...f, price: Math.round(v) }))} />
                    </Field>
                    <div className="col-span-2 space-y-2 sm:col-span-1">
                      <span className="text-sm font-medium text-ink">Utility</span>
                      <Slider inline value={form.utility} min={1} max={10} onChange={(v) => setForm({ ...form, utility: v })} />
                    </div>
                    <div className="col-span-2 flex gap-2 sm:col-span-1">
                      <Button variant="primary" type="submit" disabled={!form.name.trim()}>Add</Button>
                      <Button variant="ghost" onClick={() => setFormOpen(false)}>Cancel</Button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </Card>
        </Reveal>
      </div>

      {/* ------------------------------ SUMMARY ------------------------------ */}
      <aside className="min-w-0 xl:sticky xl:top-28 xl:self-start">
        <Reveal delay={0.1}>
          <Card className="p-6 sm:p-8">
            <SectionTitle title="Your bag" right={<Pill tone={wt.tone}>{wt.label}</Pill>} />

            <div className="relative mx-auto mt-4 w-full max-w-[280px]">
              <svg viewBox="0 0 200 112" className="w-full" role="img" aria-label={`Weight ${packed.weight} of ${maxWeight} kilograms`}>
                <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" className="stroke-line" strokeWidth="10" strokeLinecap="round" />
                <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" pathLength={100} className="stroke-line-strong" strokeWidth="14" strokeDasharray="0.5 99.5" strokeDashoffset={-80} />
                <path
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  pathLength={100}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={`${Math.max(0.001, Math.min(wPct, 1) * 100)} 100`}
                  className={cn("transition-all duration-700 ease-out", wt.stroke)}
                />
              </svg>
              <div className="absolute inset-x-0 bottom-0 text-center">
                <div className="text-4xl font-semibold tracking-tight text-ink">
                  <AnimatedNumber value={packed.weight} decimals={1} />
                  <span className="ml-1 text-base font-normal text-ink-2">/ {maxWeight.toFixed(1)} kg</span>
                </div>
                <p className={cn("mt-0.5 text-[13px]", overKg > 0 ? "font-medium text-neg" : "text-ink-3")}>
                  {overKg > 0 ? `${overKg.toFixed(1)} kg over the limit` : `${Math.round(wPct * 100)}% of weight cap`}
                </p>
              </div>
            </div>

            <div className="mt-8 space-y-2.5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-ink-2">Budget</span>
                <span className={cn("num font-medium", overRs > 0 ? "text-neg" : "text-ink")}>
                  {fmtINR(packed.cost)} <span className="font-normal text-ink-3">of {fmtINR(maxBudget)}</span>
                </span>
              </div>
              <ProgressBar pct={bPct * 100} barClassName={bt.bar} />
            </div>

            <dl className="mt-8 grid grid-cols-[1fr_auto_auto] gap-x-8 gap-y-3 border-t border-line pt-6 text-sm">
              <dt />
              <dd className="text-right text-[13px] text-ink-3">You</dd>
              <dd className="text-right text-[13px] text-ink-3">Optimum</dd>
              <dt className="text-ink-2">Utility</dt>
              <dd className="num text-right font-semibold text-ink">{packed.utility}</dd>
              <dd className="num text-right font-semibold text-pos">{knap.utility}</dd>
              <dt className="text-ink-2">Weight</dt>
              <dd className={cn("num text-right", overKg > 0 ? "font-semibold text-neg" : "text-ink")}>{packed.weight.toFixed(1)} kg</dd>
              <dd className="num text-right text-ink">{knap.weight.toFixed(1)} kg</dd>
              <dt className="text-ink-2">Cost</dt>
              <dd className={cn("num text-right", overRs > 0 ? "font-semibold text-neg" : "text-ink")}>{fmtINR(packed.cost)}</dd>
              <dd className="num text-right text-ink">{fmtINR(knap.cost)}</dd>
            </dl>

            <div className="mt-6">
              {matches ? (
                <Pill tone="pos" className="gap-1.5 py-1.5">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} /> Matches the DP optimum · {model.efficiency}/100
                </Pill>
              ) : (
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm leading-snug text-ink-2">
                    {overKg > 0 || overRs > 0 ? "This pack breaks a limit." : `${Math.abs(deltaU)} utility below the optimum.`}
                  </p>
                  <Button variant="primary" size="sm" icon={Wand2} onClick={solve}>Solve</Button>
                </div>
              )}
            </div>

            <Disclosure title="How extra allowance helps" hint="Best utility at every weight cap" className="mt-6">
              <svg viewBox={`0 0 ${CW} ${CH}`} className="w-full" role="img" aria-label="Optimal utility by weight cap">
                <defs>
                  <linearGradient id="frontier-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" style={{ stopColor: "var(--accent)", stopOpacity: 0.22 }} />
                    <stop offset="100%" style={{ stopColor: "var(--accent)", stopOpacity: 0 }} />
                  </linearGradient>
                </defs>
                {[0, 0.5, 1].map((t) => (
                  <g key={t}>
                    <line x1={padL} x2={CW - 8} y1={sy(yMax * t)} y2={sy(yMax * t)} className="stroke-line" strokeWidth={1} />
                    <text x={padL - 6} y={sy(yMax * t) + 3.5} textAnchor="end" className="fill-ink-3 text-[10.5px]">{Math.round(yMax * t)}</text>
                  </g>
                ))}
                {[0, 3, 6, 9, 12].map((kg) => (
                  <text key={kg} x={sx(kg)} y={CH - 8} textAnchor="middle" className="fill-ink-3 text-[10.5px]">{kg} kg</text>
                ))}
                <path d={areaPath} fill="url(#frontier-fill)" />
                <path d={stepPath} fill="none" className="stroke-accent" strokeWidth={2} strokeLinejoin="round" />
                <line x1={capX} x2={capX} y1={padT} y2={CH - padB} className="stroke-ink-3" strokeWidth={1} strokeDasharray="3 3" />
                <circle cx={capX} cy={sy(fr[capIdx])} r={4.5} className="fill-pos stroke-surface" strokeWidth={2} />
                <circle cx={sx(Math.min(packed.weight, xMaxKg))} cy={sy(packed.utility)} r={4.5} className={cn("stroke-surface", overKg > 0 ? "fill-neg" : "fill-ink")} strokeWidth={2} />
              </svg>
              <div className="mt-2 flex gap-5 text-[13px] text-ink-2">
                <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-pos" />Optimum at cap</span>
                <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-ink" />Your pack</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink-2">
                {maxWeight + 1 <= FRONTIER_MAX_KG
                  ? plusOne > 0
                    ? <>One more kilogram would raise the best utility by <b className="num text-ink">+{plusOne}</b>.</>
                    : <>One more kilogram would not help — budget or the items themselves are the bottleneck.</>
                  : "Your cap is at the chart limit."}
              </p>
            </Disclosure>
          </Card>
        </Reveal>
      </aside>
    </div>
  );
}
