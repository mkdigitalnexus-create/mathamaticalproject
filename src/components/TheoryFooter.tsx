import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { cn } from "../utils/cn";
import { EASE, Reveal } from "./ui";

interface Topic {
  title: string;
  module: string;
  tagline: string;
  formulas: string[];
  body: string[];
  used: string;
}

const TOPICS: Topic[] = [
  {
    title: "Dijkstra's shortest path & the travelling salesman",
    module: "Route optimizer",
    tagline: "Greedy relaxation finds the fastest roads; dynamic programming orders the stops.",
    formulas: ["d[v] ← min( d[v], d[u] + w(u,v) )", "C(S, j) = min over i ∈ S∖{j} of C(S∖{j}, i) + t(i, j)", "time(e) = km × 2 min × (1 + (traffic − 1) × congestion)"],
    body: [
      "Dijkstra repeatedly settles the closest unvisited junction and relaxes its outgoing roads, giving the fastest path between any two places. Here the edge weight is travel time, so a traffic multiplier makes congested arterials expensive.",
      "Those shortest paths form a complete 'metric closure' between your errands. Held–Karp then solves the Travelling Salesman Problem exactly by remembering the cheapest way to visit every subset of stops — perfectly fine for 8 stops.",
    ],
    used: "The animated loop, the travel-time matrix and the original-vs-optimised comparison all come from this pair of algorithms.",
  },
  {
    title: "Knapsack dynamic programming",
    module: "Luggage planner",
    tagline: "Fill the bag with the most valuable items that respect weight and money.",
    formulas: ["dp[i][w][b] = max( dp[i−1][w][b],  dp[i−1][w−wᵢ][b−cᵢ] + uᵢ )", "answer = dp[n][W][B], then back-track to recover the items", "time O(n · W · B) — pseudo-polynomial"],
    body: [
      "Each item is either packed or left behind (0/1). The table remembers the best utility achievable with the first i items using at most w kg and ₹b — two constraints, so the table is three-dimensional.",
      "A greedy 'best utility per kg' rule can fail; DP considers every sub-problem exactly once and is provably optimal. Reading the table across all weights also gives the frontier chart showing what an extra kilogram would buy.",
    ],
    used: "Weights are tracked in 0.1 kg cells and prices in ₹10 cells; the solver re-runs on every slider move.",
  },
  {
    title: "Nash equilibrium & envy-free fair division",
    module: "Rent splitter",
    tagline: "Prices at which no one wants to swap rooms — a stable outcome.",
    formulas: ["vᵢ(σ(i)) − p_σ(i)  ≥  vᵢ(j) − pⱼ   for all i, j", "Σ pⱼ = R  and  σ = argmax Σ vᵢ(σ(i))", "u_k − uᵢ ≤ v_kk − vᵢₖ  (difference constraints → maximin solve)"],
    body: [
      "Each roommate splits the rent across rooms to reveal what each is worth to them. A welfare-maximising assignment gives rooms to the people who value them most; prices are then chosen so every roommate's own room has the highest net utility (value − price).",
      "That is a Nash-equilibrium-style condition: at the posted prices nobody gains by unilaterally switching rooms. The solver finds the least-unequal envy-free prices with a shortest-path style relaxation, then verifies the zero-envy matrix after rounding.",
    ],
    used: "Try the Equal and By-size modes to watch envy appear and the fairness score drop.",
  },
  {
    title: "M/M/1 queueing & stamina decay",
    module: "Burnout simulator",
    tagline: "Syllabus units are customers; you are the single server with a fatigue-limited speed.",
    formulas: ["ρ = λ / μ     L = ρ / (1 − ρ)     W = 1 / (μ − λ)", "focus:  S ← S · e^−(1 + t/600)/240", "break:  S ← S + (100 − S)(1 − e^−Δt/25)"],
    body: [
      "Units arrive at λ = units ÷ days and are served at μ = effective hours per day ÷ hours per unit. As ρ approaches 1 the backlog L explodes; at ρ ≥ 1 the queue is unstable and the syllabus cannot be finished.",
      "Stamina decays during focus and recovers during breaks. Marathon studying lowers average stamina, so μ falls and ρ rises — the reason 45-minute Pomodoro blocks beat non-stop cramming.",
    ],
    used: "Compare the stable / overloaded status and the burnout score with and without the optimal-breaks switch.",
  },
];

export default function TheoryFooter() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <footer className="mt-24 border-t border-line pb-36">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16 lg:py-24">
        <Reveal>
          <p className="text-sm font-medium text-ink-3">Under the hood</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">The mathematics behind it</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-2">Four classical models, each running live in your browser on embedded mock data.</p>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="divide-y divide-line border-y border-line">
            {TOPICS.map((t, i) => {
              const isOpen = open === i;
              return (
                <div key={t.title}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="group flex w-full items-center justify-between gap-6 py-6 text-left"
                  >
                    <span>
                      <span className="block text-[13px] text-ink-3">{t.module}</span>
                      <span className="mt-1 block text-lg font-medium tracking-tight text-ink">{t.title}</span>
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 135 : 0 }}
                      transition={{ duration: 0.35, ease: EASE }}
                      className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors", isOpen ? "border-ink bg-ink text-canvas" : "border-line-strong text-ink-2 group-hover:border-ink")}
                    >
                      <Plus className="h-4 w-4" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="body"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.4, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <div className="space-y-5 pb-8">
                          <p className="text-[15px] font-medium text-ink">{t.tagline}</p>
                          <div className="space-y-1.5 rounded-xl bg-muted p-4">
                            {t.formulas.map((f) => (
                              <p key={f} className="scroll-thin overflow-x-auto font-mono text-[13px] whitespace-nowrap text-ink">
                                {f}
                              </p>
                            ))}
                          </div>
                          {t.body.map((p) => (
                            <p key={p} className="text-[15px] leading-relaxed text-ink-2">
                              {p}
                            </p>
                          ))}
                          <p className="text-sm text-ink-3">
                            <span className="font-medium text-ink">In this app — </span>
                            {t.used}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
      <p className="px-5 text-center text-[13px] text-ink-3">MathCraft OptiLife · all calculations run locally · built with React, Tailwind CSS &amp; Lucide.</p>
    </footer>
  );
}
