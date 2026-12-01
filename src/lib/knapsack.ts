import type { LuggageState, PackItem } from "../types";

/** weights are tracked in 0.1 kg cells, prices in ₹10 cells */
export const WEIGHT_CELL = 0.1;
export const COST_CELL = 10;
export const FRONTIER_MAX_KG = 15;

export interface KnapsackResult {
  chosen: string[];
  utility: number;
  weight: number;
  cost: number;
  /** best utility for every weight cap 0.0, 0.1 … 15.0 kg at the current budget */
  frontier: number[];
  cells: number;
}

export const toWeightCells = (kg: number) => Math.max(1, Math.round(kg * 10));
export const toCostCells = (price: number) => Math.max(0, Math.ceil(price / COST_CELL - 1e-9));

/**
 * 0/1 knapsack with TWO constraints (weight + budget) solved by dynamic programming.
 * dp[i][w][b] = max utility using the first i items with weight ≤ w and budget ≤ b.
 */
export function solveKnapsack(items: PackItem[], maxWeight: number, maxBudget: number): KnapsackResult {
  const n = items.length;
  const capW = Math.floor(maxWeight * 10 + 1e-6);
  const W = Math.max(Math.round(FRONTIER_MAX_KG * 10), capW);
  const B = Math.floor(maxBudget / COST_CELL + 1e-9);
  const wStride = B + 1;
  const iStride = (W + 1) * wStride;
  const dp = new Uint16Array((n + 1) * iStride);

  for (let i = 1; i <= n; i++) {
    const wi = toWeightCells(items[i - 1].weight);
    const ci = toCostCells(items[i - 1].price);
    const u = items[i - 1].utility;
    const base = i * iStride;
    const prev = (i - 1) * iStride;
    for (let w = 0; w <= W; w++) {
      for (let b = 0; b <= B; b++) {
        let best = dp[prev + w * wStride + b];
        if (w >= wi && b >= ci) {
          const cand = dp[prev + (w - wi) * wStride + (b - ci)] + u;
          if (cand > best) best = cand;
        }
        dp[base + w * wStride + b] = best;
      }
    }
  }

  const chosen: string[] = [];
  let w = capW;
  let b = B;
  for (let i = n; i >= 1; i--) {
    const here = dp[i * iStride + w * wStride + b];
    const without = dp[(i - 1) * iStride + w * wStride + b];
    if (here !== without) {
      chosen.push(items[i - 1].id);
      w -= toWeightCells(items[i - 1].weight);
      b -= toCostCells(items[i - 1].price);
    }
  }
  chosen.reverse();

  const picked = items.filter((it) => chosen.includes(it.id));
  const frontier: number[] = [];
  for (let k = 0; k <= Math.round(FRONTIER_MAX_KG * 10); k++) frontier.push(dp[n * iStride + k * wStride + B]);

  return {
    chosen,
    utility: picked.reduce((s, it) => s + it.utility, 0),
    weight: Math.round(picked.reduce((s, it) => s + it.weight, 0) * 100) / 100,
    cost: picked.reduce((s, it) => s + it.price, 0),
    frontier,
    cells: (n + 1) * (W + 1) * (B + 1),
  };
}

export function summarize(items: PackItem[], ids: string[]) {
  const picked = items.filter((it) => ids.includes(it.id));
  return {
    utility: picked.reduce((s, it) => s + it.utility, 0),
    weight: Math.round(picked.reduce((s, it) => s + it.weight, 0) * 100) / 100,
    cost: picked.reduce((s, it) => s + it.price, 0),
    count: picked.length,
  };
}


export interface LuggageModel {
  knap: KnapsackResult;
  packedIds: string[];
  packed: ReturnType<typeof summarize>;
  overWeight: boolean;
  overBudget: boolean;
  /** 0–100 : how close the current pack is to the DP optimum, minus penalties for breaking constraints */
  efficiency: number;
}

export function buildLuggageModel(state: LuggageState, knap: KnapsackResult): LuggageModel {
  const valid = new Set(state.items.map((i) => i.id));
  const packedIds = state.autoSolve ? knap.chosen : state.packed.filter((id) => valid.has(id));
  const packed = summarize(state.items, packedIds);
  const overW = Math.max(0, packed.weight - state.maxWeight) / Math.max(state.maxWeight, 0.1);
  const overB = Math.max(0, packed.cost - state.maxBudget) / Math.max(state.maxBudget, 1);
  const ratio = knap.utility > 0 ? Math.min(1, packed.utility / knap.utility) : 1;
  const efficiency = Math.round(Math.max(0, Math.min(100, ratio * 100 - (overW + overB) * 100)));
  return { knap, packedIds, packed, overWeight: overW > 0, overBudget: overB > 0, efficiency };
}
