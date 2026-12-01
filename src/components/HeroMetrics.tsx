import { motion } from "motion/react";
import type { TabId } from "../types";
import { AnimatedNumber, EASE, Pill, Stat, StatStrip, Unit } from "./ui";

export interface HeroMetric {
  value: number;
  sub: string;
  /** kept for API compatibility; the strip shows captions instead of bars */
  pct: number;
}

export interface HeroMetricSet {
  timeSaved: HeroMetric;
  budget: HeroMetric;
  fairness: HeroMetric;
  fatigue: HeroMetric;
}

const CELLS: { key: keyof HeroMetricSet; tab: TabId; label: string; unit: string; dot: string }[] = [
  { key: "timeSaved", tab: "route", label: "Time saved", unit: "min", dot: "bg-accent" },
  { key: "budget", tab: "luggage", label: "Budget efficiency", unit: "/ 100", dot: "bg-pos" },
  { key: "fairness", tab: "rent", label: "Envy-free fairness", unit: "%", dot: "bg-info" },
  { key: "fatigue", tab: "study", label: "Fatigue reduction", unit: "%", dot: "bg-warn" },
];

export default function HeroMetrics({ metrics, setTab }: { metrics: HeroMetricSet; setTab: (t: TabId) => void }) {
  return (
    <section id="top" className="scroll-mt-24">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EASE }}
        className="max-w-3xl"
      >
        <Pill tone="neutral" className="gap-2 border border-line bg-surface pr-3.5">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pos opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-pos" />
          </span>
          MathCraft OptiLife · interactive demo
        </Pill>
        <h1 className="mt-6 text-[2.5rem] leading-[1.05] font-semibold tracking-tight text-ink sm:text-6xl">
          Everyday decisions,
          <br />
          <span className="text-ink-3">solved with mathematics.</span>
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-2 sm:text-lg">
          A recreational modeling and daily-life optimization suite. Plan routes, pack smarter, split rent fairly and study without burning out — every
          answer is computed live in your browser.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EASE, delay: 0.12 }}
        className="mt-10 sm:mt-12"
      >
        <StatStrip>
          {CELLS.map((c) => {
            const m = metrics[c.key];
            return (
              <Stat
                key={c.key}
                label={c.label}
                dot={c.dot}
                onClick={() => setTab(c.tab)}
                value={
                  <>
                    <AnimatedNumber value={m.value} />
                    <Unit>{c.unit}</Unit>
                  </>
                }
                caption={m.sub}
              />
            );
          })}
        </StatStrip>
      </motion.div>
    </section>
  );
}
