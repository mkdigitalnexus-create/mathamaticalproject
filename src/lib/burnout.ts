import type { StudyState } from "../types";

export const FOCUS_MIN = 45;
export const BREAK_MIN = 10;
export const LONG_BREAK_MIN = 30;

export const RECOVERY_TIPS = [
  "Stretch + hydrate",
  "Walk to a window · 20 deep breaths",
  "20-20-20 eye reset",
  "Shoulder rolls + posture check",
  "Quick walk around the room",
  "Box breathing 4-4-4-4",
  "Light mobility flow",
  "Step outside for fresh air",
];

export type BlockKind = "focus" | "break" | "long" | "marathon";

export interface Block {
  kind: BlockKind;
  start: number;
  end: number;
  focusIndex: number;
  unit: number | null;
  tip: string;
}

export interface SimPoint {
  t: number;
  s: number;
  r: number;
}

export interface SimResult {
  points: SimPoint[];
  avgStamina: number;
  minStamina: number;
  endStamina: number;
  focusMin: number;
  totalMin: number;
  effectiveHours: number;
  avgFatigue: number;
}

export interface RiskInfo {
  score: number;
  level: "Low" | "Moderate" | "High";
}

export interface QueueInfo {
  lambda: number;
  mu: number;
  rho: number;
  stable: boolean;
  backlog: number;
  turnaroundDays: number;
  demandHours: number;
  capacityHours: number;
  coverage: number;
  neededPerDay: number;
}

export interface StudyModel {
  withBreaks: SimResult;
  without: SimResult;
  active: SimResult;
  queueWith: QueueInfo;
  queueWithout: QueueInfo;
  queueActive: QueueInfo;
  riskWith: RiskInfo;
  riskWithout: RiskInfo;
  riskActive: RiskInfo;
  fatigueReduction: number;
  peak: { start: number; end: number };
  blocksPerDay: number;
}

/** units (1-based) assigned to a given day, spread as evenly as possible */
export function unitsForDay(units: number, days: number, day: number): number[] {
  const per = units / days;
  const from = Math.round(day * per);
  const to = Math.round((day + 1) * per);
  const out: number[] = [];
  for (let u = from; u < to; u++) out.push(u + 1);
  return out;
}

export function buildBlocks(hours: number, optimal: boolean, dayUnits: number[]): Block[] {
  const focusTotal = Math.round(hours * 60);
  const blocks: Block[] = [];
  const pickUnit = (k: number, count: number) =>
    dayUnits.length === 0 ? null : dayUnits[Math.min(dayUnits.length - 1, Math.floor((k * dayUnits.length) / Math.max(count, 1)))];

  if (!optimal) {
    blocks.push({ kind: "marathon", start: 0, end: focusTotal, focusIndex: 0, unit: dayUnits[0] ?? null, tip: "No scheduled recovery" });
    return blocks;
  }

  const lens: number[] = [];
  let remaining = focusTotal;
  while (remaining >= 10) {
    const len = Math.min(FOCUS_MIN, remaining);
    lens.push(len);
    remaining -= len;
  }
  let clock = 0;
  lens.forEach((len, k) => {
    blocks.push({ kind: "focus", start: clock, end: clock + len, focusIndex: k, unit: pickUnit(k, lens.length), tip: "Deep focus" });
    clock += len;
    if (k < lens.length - 1) {
      const isLong = (k + 1) % 4 === 0;
      const dur = isLong ? LONG_BREAK_MIN : BREAK_MIN;
      blocks.push({
        kind: isLong ? "long" : "break",
        start: clock,
        end: clock + dur,
        focusIndex: k,
        unit: null,
        tip: isLong ? "Meal · walk · no screens" : RECOVERY_TIPS[k % RECOVERY_TIPS.length],
      });
      clock += dur;
    }
  });
  return blocks;
}

const TAU_RECOVER = 25;

export function simulate(blocks: Block[]): SimResult {
  const points: SimPoint[] = [];
  let s = 100;
  let focusAcc = 0;
  let focusMin = 0;
  let cont = 0;
  let sumS = 0;
  let minS = 100;
  let effective = 0;
  const total = blocks.length ? blocks[blocks.length - 1].end : 0;
  points.push({ t: 0, s: 100, r: 100 });
  let r = 100;
  for (const b of blocks) {
    for (let t = b.start; t < b.end; t++) {
      if (b.kind === "focus" || b.kind === "marathon") {
        const rate = (1 / 240) * (1 + cont / 600);
        s *= Math.exp(-rate);
        cont += 1;
        focusAcc += s;
        focusMin += 1;
        effective += s / 100;
        sumS += s;
        r = focusAcc / focusMin;
        if (s < minS) minS = s;
      } else {
        s += (100 - s) * (1 - Math.exp(-1 / TAU_RECOVER));
        cont = Math.max(0, cont - 25);
      }
      points.push({ t: t + 1, s, r });
    }
  }
  const avgStamina = focusMin ? sumS / focusMin : 100;
  return {
    points,
    avgStamina,
    minStamina: minS,
    endStamina: s,
    focusMin,
    totalMin: total,
    effectiveHours: effective / 60,
    avgFatigue: 100 - avgStamina,
  };
}

const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

export function queueStats(sim: SimResult, st: StudyState): QueueInfo {
  const focusHoursPerDay = st.hours;
  const effPerDay = focusHoursPerDay * (sim.avgStamina / 100);
  const lambda = st.units / st.days;
  const mu = effPerDay / st.hoursPerUnit;
  const rho = mu > 0 ? lambda / mu : Infinity;
  const stable = rho < 1;
  const demandHours = st.units * st.hoursPerUnit;
  const capacityHours = effPerDay * st.days;
  return {
    lambda,
    mu,
    rho,
    stable,
    backlog: stable ? rho / (1 - rho) : Infinity,
    turnaroundDays: stable ? 1 / (mu - lambda) : Infinity,
    demandHours,
    capacityHours,
    coverage: demandHours > 0 ? Math.min(100, (capacityHours / demandHours) * 100) : 100,
    neededPerDay: sim.avgStamina > 0 ? demandHours / st.days / (sim.avgStamina / 100) : Infinity,
  };
}

export function riskOf(sim: SimResult, q: QueueInfo, hours: number): RiskInfo {
  const rhoN = clamp((q.rho - 0.5) / 0.6);
  const depthN = clamp((70 - sim.minStamina) / 50);
  const hoursN = clamp((hours - 4) / 6);
  const score = Math.round(100 * (0.45 * rhoN + 0.3 * depthN + 0.25 * hoursN));
  return { score, level: score < 40 ? "Low" : score < 65 ? "Moderate" : "High" };
}

function gauss(h: number, mu: number, sigma: number) {
  return Math.exp(-0.5 * ((h - mu) / sigma) ** 2);
}

/** circadian alertness 0..1 (late-morning peak, smaller evening bump) */
export function circadian(h: number) {
  return 0.35 + 0.65 * Math.min(1, 0.95 * gauss(h, 11, 2.6) + 0.45 * gauss(h, 17.5, 2.2));
}

/** best 4-hour window of the day by mean circadian alertness (in minutes after midnight) */
export function peakWindow(): { start: number; end: number } {
  let best = 9;
  let bestMean = -1;
  for (let s = 5; s <= 18; s++) {
    let sum = 0;
    for (let k = 0; k < 40; k++) sum += circadian(s + (k + 0.5) / 10);
    const mean = sum / 40;
    if (mean > bestMean + 1e-9) {
      bestMean = mean;
      best = s;
    }
  }
  return { start: best * 60, end: (best + 4) * 60 };
}

export function analyzeStudy(st: StudyState): StudyModel {
  const withBlocks = buildBlocks(st.hours, true, []);
  const noBlocks = buildBlocks(st.hours, false, []);
  const withBreaks = simulate(withBlocks);
  const without = simulate(noBlocks);
  const active = st.optimalBreaks ? withBreaks : without;
  const queueWith = queueStats(withBreaks, st);
  const queueWithout = queueStats(without, st);
  const riskWith = riskOf(withBreaks, queueWith, st.hours);
  const riskWithout = riskOf(without, queueWithout, st.hours);
  const fatigueReduction =
    without.avgFatigue > 0 ? Math.max(0, Math.round(((without.avgFatigue - withBreaks.avgFatigue) / without.avgFatigue) * 100)) : 0;
  return {
    withBreaks,
    without,
    active,
    queueWith,
    queueWithout,
    queueActive: st.optimalBreaks ? queueWith : queueWithout,
    riskWith,
    riskWithout,
    riskActive: st.optimalBreaks ? riskWith : riskWithout,
    fatigueReduction,
    peak: peakWindow(),
    blocksPerDay: withBlocks.filter((b) => b.kind === "focus").length,
  };
}
