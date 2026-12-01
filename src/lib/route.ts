import type { RoadEdge, RouteNode } from "../types";

/** 1 SVG px ≈ 0.03 km */
export const KM_PER_PX = 0.018;
/** free-flow urban speed of 30 km/h => 2 min per km */
export const BASE_MIN_PER_KM = 2;
/** ₹105 / litre petrol at 15 km/l */
export const RUPEE_PER_KM = 7;
/** stop-and-go idling cost in ₹ per minute of driving */
export const RUPEE_PER_IDLE_MIN = 0.6;

export function pxDistance(a: RouteNode, b: RouteNode) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function edgeKm(a: RouteNode, b: RouteNode) {
  return pxDistance(a, b) * KM_PER_PX;
}

export function edgeMultiplier(congestion: number, traffic: number) {
  return 1 + (traffic - 1) * congestion;
}

export function edgeMinutes(km: number, congestion: number, traffic: number) {
  return km * BASE_MIN_PER_KM * edgeMultiplier(congestion, traffic);
}

interface Adj {
  to: number;
  km: number;
  min: number;
}

function buildAdjacency(nodes: RouteNode[], edges: RoadEdge[], traffic: number) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map<number, Adj[]>();
  nodes.forEach((n) => adj.set(n.id, []));
  edges.forEach((e) => {
    const a = byId.get(e.a);
    const b = byId.get(e.b);
    if (!a || !b) return;
    const km = edgeKm(a, b);
    const min = edgeMinutes(km, e.congestion, traffic);
    adj.get(a.id)!.push({ to: b.id, km, min });
    adj.get(b.id)!.push({ to: a.id, km, min });
  });
  return adj;
}

export interface DijkstraResult {
  time: Map<number, number>;
  km: Map<number, number>;
  prev: Map<number, number | null>;
}

export type PathMode = "time" | "distance";

/**
 * Classic Dijkstra on the road graph. "time" minimises travel minutes under the traffic multiplier (what the
 * optimiser does); "distance" minimises kilometres only (what a naive navigator does).
 * Both accumulate time *and* distance along the chosen path so they can be compared fairly.
 */
export function dijkstra(source: number, nodes: RouteNode[], adj: Map<number, Adj[]>, mode: PathMode = "time"): DijkstraResult {
  const cost = new Map<number, number>();
  const time = new Map<number, number>();
  const km = new Map<number, number>();
  const prev = new Map<number, number | null>();
  nodes.forEach((n) => {
    cost.set(n.id, Infinity);
    time.set(n.id, Infinity);
    km.set(n.id, Infinity);
    prev.set(n.id, null);
  });
  cost.set(source, 0);
  time.set(source, 0);
  km.set(source, 0);
  const visited = new Set<number>();
  for (let i = 0; i < nodes.length; i++) {
    let u = -1;
    let best = Infinity;
    cost.forEach((c, id) => {
      if (!visited.has(id) && c < best) {
        best = c;
        u = id;
      }
    });
    if (u === -1) break;
    visited.add(u);
    for (const e of adj.get(u) ?? []) {
      const alt = best + (mode === "time" ? e.min : e.km);
      if (alt < (cost.get(e.to) ?? Infinity)) {
        cost.set(e.to, alt);
        time.set(e.to, (time.get(u) ?? 0) + e.min);
        km.set(e.to, (km.get(u) ?? 0) + e.km);
        prev.set(e.to, u);
      }
    }
  }
  return { time, km, prev };
}

function pathFromPrev(prev: Map<number, number | null>, source: number, target: number): number[] {
  const path: number[] = [];
  let cur: number | null = target;
  let guard = 0;
  while (cur !== null && guard++ < 100) {
    path.push(cur);
    if (cur === source) break;
    cur = prev.get(cur) ?? null;
  }
  return path.reverse();
}

/** Held–Karp dynamic programme for the travelling salesman tour (node 0 is the start). */
export function heldKarp(cost: number[][]): { order: number[]; total: number; states: number } {
  const n = cost.length;
  if (n <= 1) return { order: [0], total: 0, states: 0 };
  const m = n - 1;
  const full = 1 << m;
  const dp = new Float64Array(full * m).fill(Infinity);
  const parent = new Int8Array(full * m).fill(-1);
  let states = 0;
  for (let j = 0; j < m; j++) dp[(1 << j) * m + j] = cost[0][j + 1];
  for (let mask = 1; mask < full; mask++) {
    for (let j = 0; j < m; j++) {
      if (!(mask & (1 << j))) continue;
      const cur = dp[mask * m + j];
      if (!Number.isFinite(cur)) continue;
      for (let k = 0; k < m; k++) {
        if (mask & (1 << k)) continue;
        const nm = mask | (1 << k);
        const val = cur + cost[j + 1][k + 1];
        states++;
        if (val < dp[nm * m + k]) {
          dp[nm * m + k] = val;
          parent[nm * m + k] = j;
        }
      }
    }
  }
  let best = Infinity;
  let last = 0;
  for (let j = 0; j < m; j++) {
    const val = dp[(full - 1) * m + j] + cost[j + 1][0];
    if (val < best) {
      best = val;
      last = j;
    }
  }
  const order: number[] = [];
  let mask = full - 1;
  let j = last;
  while (j !== -1) {
    order.push(j + 1);
    const p = parent[mask * m + j];
    mask &= ~(1 << j);
    j = p;
  }
  order.push(0);
  order.reverse();
  return { order, total: best, states };
}

export interface Leg {
  from: number;
  to: number;
  /** full road path including intermediate junction nodes */
  path: number[];
  km: number;
  min: number;
  departAt: number;
  arriveAt: number;
  dwell: number;
  leaveAt: number;
  via: number[];
}

export interface RouteResult {
  order: number[];
  legs: Leg[];
  totalKm: number;
  travelMin: number;
  dwellMin: number;
  totalMin: number;
  endAt: number;
  fuel: number;
}

export interface RouteModel {
  optimized: RouteResult;
  original: RouteResult;
  matrixIds: number[];
  timeMatrix: number[][];
  kmMatrix: number[][];
  states: number;
  savedMin: number;
  savedKm: number;
  savedFuel: number;
  activeCount: number;
  log: string[];
}

export function buildRouteResult(
  order: number[],
  nodes: RouteNode[],
  dj: Map<number, DijkstraResult>,
  departMin: number,
): RouteResult {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const legs: Leg[] = [];
  let clock = departMin;
  let totalKm = 0;
  let travelMin = 0;
  let dwellMin = 0;
  if (order.length > 1) {
    for (let i = 0; i < order.length; i++) {
      const from = order[i];
      const to = order[(i + 1) % order.length];
      const res = dj.get(from)!;
      const path = pathFromPrev(res.prev, from, to);
      const km = res.km.get(to) ?? 0;
      const min = res.time.get(to) ?? 0;
      const isLast = i === order.length - 1;
      const dwell = isLast ? 0 : (byId.get(to)?.dwell ?? 0);
      const departAt = clock;
      const arriveAt = departAt + min;
      const leaveAt = arriveAt + dwell;
      legs.push({
        from,
        to,
        path,
        km,
        min,
        departAt,
        arriveAt,
        dwell,
        leaveAt,
        via: path.slice(1, -1),
      });
      totalKm += km;
      travelMin += min;
      dwellMin += dwell;
      clock = leaveAt;
    }
  }
  return {
    order,
    legs,
    totalKm,
    travelMin,
    dwellMin,
    totalMin: travelMin + dwellMin,
    endAt: clock,
    fuel: totalKm * RUPEE_PER_KM + travelMin * RUPEE_PER_IDLE_MIN,
  };
}

export function solveRouteModel(
  nodes: RouteNode[],
  edges: RoadEdge[],
  originalOrder: number[],
  traffic: number,
  departMin: number,
): RouteModel {
  const adj = buildAdjacency(nodes, edges, traffic);
  const dj = new Map<number, DijkstraResult>();
  const djDist = new Map<number, DijkstraResult>();
  nodes.forEach((n) => {
    dj.set(n.id, dijkstra(n.id, nodes, adj, "time"));
    djDist.set(n.id, dijkstra(n.id, nodes, adj, "distance"));
  });

  const active = nodes.filter((n) => n.active);
  const home = nodes[0];
  const ids = [home.id, ...active.filter((n) => n.id !== home.id).map((n) => n.id)];
  const finite = (x: number | undefined) => (x !== undefined && Number.isFinite(x) ? x : 9999);
  const timeMatrix = ids.map((a) => ids.map((b) => finite(dj.get(a)!.time.get(b))));
  const kmMatrix = ids.map((a) => ids.map((b) => finite(dj.get(a)!.km.get(b))));

  const hk = heldKarp(timeMatrix);
  let optOrder = hk.order.map((i) => ids[i]);
  // symmetric costs => the reversed loop is equally good; pick a canonical direction so the UI does not flicker
  if (optOrder.length > 2 && optOrder[1] > optOrder[optOrder.length - 1]) {
    optOrder = [optOrder[0], ...optOrder.slice(1).reverse()];
  }
  const origOrder = [home.id, ...originalOrder.filter((id) => id !== home.id && ids.includes(id))];

  const optimized = buildRouteResult(optOrder, nodes, dj, departMin);
  const original = buildRouteResult(origOrder, nodes, djDist, departMin);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const log = [
    `Dijkstra → shortest travel-time tree from each of ${nodes.length} junctions (traffic ×${traffic.toFixed(1)})`,
    `Metric closure built: ${ids.length}×${ids.length} time matrix over ${ids.length} active stops`,
    `Held–Karp TSP DP → ${hk.states.toLocaleString()} sub-tours relaxed over 2^${Math.max(ids.length - 1, 0)} subsets`,
    `Baseline = errands in written order on shortest-distance roads (${origOrder.length} stops)`,
    `Best circuit: ${optOrder.map((id) => byId.get(id)?.name).join(" → ")} → ${home.name}`,
    `Travel time ${original.travelMin.toFixed(0)} → ${optimized.travelMin.toFixed(0)} min · distance ${original.totalKm.toFixed(1)} → ${optimized.totalKm.toFixed(1)} km`,
  ];

  return {
    optimized,
    original,
    matrixIds: ids,
    timeMatrix,
    kmMatrix,
    states: hk.states,
    savedMin: Math.max(0, original.totalMin - optimized.totalMin),
    savedKm: Math.max(0, original.totalKm - optimized.totalKm),
    savedFuel: Math.max(0, original.fuel - optimized.fuel),
    activeCount: ids.length,
    log,
  };
}

export function fmtClock(min: number) {
  const total = Math.round(min);
  const h24 = Math.floor(total / 60) % 24;
  const m = ((total % 60) + 60) % 60;
  const ap = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${m.toString().padStart(2, "0")} ${ap}`;
}

export function fmtDuration(min: number) {
  const r = Math.round(min);
  if (r < 60) return `${r} min`;
  const h = Math.floor(r / 60);
  const m = r % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
