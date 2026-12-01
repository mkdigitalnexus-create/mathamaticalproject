import type { FeatureWeights, PricingMode, RoomDef, Roommate } from "../types";

export interface Chore {
  id: string;
  name: string;
  effort: number;
  icon: string;
}

export interface RentModel {
  /** v[i][j] = what roommate i would be willing to pay for room j (each row sums to the rent) */
  valuations: number[][];
  /** assignment[i] = room index given to roommate i */
  assignment: number[];
  /** roomOwner[j] = roommate index that lives in room j */
  roomOwner: number[];
  /** final (rounded) price for each room */
  prices: number[];
  /** net utility matrix u[i][j] = v[i][j] − price[j] */
  utility: number[][];
  /** envy[i][j] = how much better off i would be in j than in their own room (≥ 0) */
  envy: number[][];
  maxEnvy: number;
  envyFree: boolean;
  /** 0–100 */
  score: number;
  surplus: number;
  welfare: number;
  mode: PricingMode;
  paid: number[];
}

export const PRICE_UNIT = 50;
/** envy below ₹2 is rounding noise */
export const ENVY_TOLERANCE = 2;

export function featureScore(w: FeatureWeights, f: FeatureWeights) {
  return w.balcony * f.balcony + w.quiet * f.quiet + w.size * f.size + 1;
}

/** Normalised valuations: every roommate distributes exactly the total rent over the rooms. */
export function valuationMatrix(roommates: Roommate[], rooms: RoomDef[], rent: number): number[][] {
  return roommates.map((rm) => {
    const scores = rooms.map((room) => featureScore(rm.weights, room.features));
    const sum = scores.reduce((a, b) => a + b, 0);
    return scores.map((s) => (s / sum) * rent);
  });
}

function permutations(n: number): number[][] {
  const out: number[][] = [];
  const rec = (arr: number[], rest: number[]) => {
    if (rest.length === 0) {
      out.push(arr);
      return;
    }
    rest.forEach((x, i) => rec([...arr, x], [...rest.slice(0, i), ...rest.slice(i + 1)]));
  };
  rec([], Array.from({ length: n }, (_, i) => i));
  return out;
}

/** Welfare-maximising room assignment (brute force over n! permutations, n ≤ 4). */
export function bestAssignment(v: number[][]): number[] {
  let best: number[] = v.map((_, i) => i);
  let bestW = -Infinity;
  for (const p of permutations(v.length)) {
    const w = p.reduce((s, room, i) => s + v[i][room], 0);
    if (w > bestW + 1e-9) {
      bestW = w;
      best = p;
    }
  }
  return best;
}

function solveUtilities(v: number[][], assign: number[], rent: number, eps: number) {
  const n = v.length;
  const vii = assign.map((room, i) => v[i][room]);
  const S = vii.reduce((a, b) => a + b, 0) - rent;
  // d[i] = u_i − t, the least non-negative solution of the lower-bound constraints
  const d = new Array(n).fill(0);
  let changed = true;
  let passes = 0;
  while (changed && passes <= n + 2) {
    changed = false;
    passes++;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < n; k++) {
        if (i === k) continue;
        // envy-freeness of i towards k:  u_i ≥ v_ik − p_k = u_k − (v_kk − v_ik)
        const c = vii[k] - v[i][assign[k]] - eps;
        const cand = d[k] - c;
        if (cand > d[i] + 1e-9) {
          d[i] = cand;
          changed = true;
        }
      }
    }
  }
  if (changed) return null;
  const t = (S - d.reduce((a, b) => a + b, 0)) / n;
  if (t < -1e-6) return null;
  const u = d.map((x) => t + x);
  return { u, S };
}

/**
 * Envy-free rent division. For the welfare-maximising assignment σ we solve the difference-constraint
 * system  u_k − u_i ≤ v_kk − v_ik  (no one prefers somebody else's room at the posted prices)
 * and pick the maximin-utility solution. A safety margin ε absorbs rounding to ₹50.
 */
export function envyFreePrices(v: number[][], assign: number[], rent: number) {
  const n = v.length;
  const vii = assign.map((room, i) => v[i][room]);
  const S = vii.reduce((a, b) => a + b, 0) - rent;
  for (const eps of [PRICE_UNIT * 2, PRICE_UNIT, 20, 0]) {
    const sol = solveUtilities(v, assign, rent, eps);
    if (sol) {
      const prices = new Array(n).fill(0);
      assign.forEach((room, i) => {
        prices[room] = vii[i] - sol.u[i];
      });
      return { prices, surplus: S };
    }
  }
  // degenerate fall-back: everyone pays their own valuation scaled to the rent
  const prices = new Array(n).fill(rent / n);
  return { prices, surplus: S };
}

/** Rounds to a multiple of `unit` while keeping the exact total (largest-remainder method). */
export function roundPrices(prices: number[], total: number, unit = PRICE_UNIT): number[] {
  const floors = prices.map((p) => Math.floor(p / unit + 1e-9) * unit);
  let remainder = Math.round((total - floors.reduce((a, b) => a + b, 0)) / unit);
  const order = prices
    .map((p, i) => ({ i, frac: p / unit - Math.floor(p / unit + 1e-9) }))
    .sort((a, b) => b.frac - a.frac);
  const out = [...floors];
  let idx = 0;
  while (remainder > 0 && order.length) {
    out[order[idx % order.length].i] += unit;
    remainder--;
    idx++;
  }
  while (remainder < 0 && order.length) {
    out[order[order.length - 1 - (idx % order.length)].i] -= unit;
    remainder++;
    idx++;
  }
  // fix residual that is not a multiple of unit
  const resid = total - out.reduce((a, b) => a + b, 0);
  if (Math.abs(resid) > 1e-6) out[0] += resid;
  return out;
}

export function solveRent(roommates: Roommate[], rooms: RoomDef[], rent: number, mode: PricingMode): RentModel {
  const n = roommates.length;
  const valuations = valuationMatrix(roommates, rooms, rent);
  const assignment = bestAssignment(valuations);
  const roomOwner = new Array(n).fill(0);
  assignment.forEach((room, i) => {
    roomOwner[room] = i;
  });
  const welfare = assignment.reduce((s, room, i) => s + valuations[i][room], 0);

  let raw: number[];
  let surplus = welfare - rent;
  if (mode === "envyFree") {
    const sol = envyFreePrices(valuations, assignment, rent);
    raw = sol.prices;
    surplus = sol.surplus;
  } else if (mode === "equal") {
    raw = rooms.map(() => rent / n);
  } else {
    const total = rooms.reduce((s, r) => s + r.sqft, 0);
    raw = rooms.map((r) => (r.sqft / total) * rent);
  }
  const evaluate = (candidate: number[]) => {
    const util = valuations.map((row) => row.map((val, j) => val - candidate[j]));
    const env = util.map((row, i) => row.map((u) => Math.max(0, u - row[assignment[i]])));
    return { util, env, max: Math.max(0, ...env.flat()) };
  };
  // round to ₹50; if rounding itself creates envy, fall back to finer units (₹10, ₹1)
  let prices = roundPrices(raw, rent, PRICE_UNIT);
  let ev = evaluate(prices);
  if (mode === "envyFree") {
    for (const unit of [10, 1]) {
      if (ev.max < ENVY_TOLERANCE) break;
      prices = roundPrices(raw, rent, unit);
      ev = evaluate(prices);
    }
  }
  const utility = ev.util;
  const envy = ev.env;
  const maxEnvy = ev.max;
  const score = Math.round(Math.max(0, Math.min(100, 100 - (maxEnvy / (rent / n)) * 200)));
  return {
    valuations,
    assignment,
    roomOwner,
    prices,
    utility,
    envy,
    maxEnvy,
    envyFree: maxEnvy < ENVY_TOLERANCE,
    score,
    surplus,
    welfare,
    mode,
    paid: assignment.map((room) => prices[room]),
  };
}

export interface ChoreGrid {
  grid: number[][];
  load: number[];
  weeks: number;
}

/**
 * Weekly chore rotation. Plain mode is a round-robin; "rent-weighted" mode uses a greedy balancing rule so
 * roommates in cheaper rooms take slightly more effort points.
 */
export function buildChoreGrid(
  chores: Chore[],
  roommates: Roommate[],
  paid: number[],
  weighted: boolean,
  overrides: Record<string, number>,
  weeks = 4,
): ChoreGrid {
  const n = roommates.length;
  const grid: number[][] = chores.map(() => new Array(weeks).fill(0));
  if (!weighted) {
    chores.forEach((_, c) => {
      for (let w = 0; w < weeks; w++) grid[c][w] = (c + w) % n;
    });
  } else {
    const avg = paid.reduce((a, b) => a + b, 0) / Math.max(n, 1) || 1;
    const cap = paid.map((p) => Math.max(0.4, 1 + ((avg - p) / avg) * 1.5));
    const load = new Array(n).fill(0);
    const order = chores.map((_, i) => i).sort((a, b) => chores[b].effort - chores[a].effort);
    for (let w = 0; w < weeks; w++) {
      const usedThisWeek = new Set<number>();
      order.forEach((c) => {
        let best = 0;
        let bestScore = Infinity;
        for (let i = 0; i < n; i++) {
          const repeat = w > 0 && grid[c][w - 1] === i ? 0.75 : 0;
          const crowd = usedThisWeek.has(i) ? 0.35 : 0;
          const rot = ((i - (c + w)) % n + n) % n * 0.01;
          const score = (load[i] + chores[c].effort) / cap[i] + repeat + crowd + rot;
          if (score < bestScore) {
            bestScore = score;
            best = i;
          }
        }
        grid[c][w] = best;
        load[best] += chores[c].effort;
        usedThisWeek.add(best);
      });
    }
  }
  chores.forEach((ch, c) => {
    for (let w = 0; w < weeks; w++) {
      const o = overrides[`${ch.id}:${w}`];
      if (typeof o === "number" && o >= 0 && o < n) grid[c][w] = o;
    }
  });
  const load = new Array(n).fill(0);
  chores.forEach((ch, c) => {
    for (let w = 0; w < weeks; w++) load[grid[c][w]] += ch.effort;
  });
  return { grid, load, weeks };
}
