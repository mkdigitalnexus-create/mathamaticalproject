export type TabId = "route" | "luggage" | "rent" | "study";
export type ThemeMode = "dark" | "light";

/* ------------------------------ Module 1 ------------------------------ */
export type NodeKind = "home" | "grocery" | "college" | "gym" | "library" | "custom";

export interface RouteNode {
  id: number;
  name: string;
  x: number;
  y: number;
  /** minutes spent at the stop */
  dwell: number;
  kind: NodeKind;
  active: boolean;
}

export interface RoadEdge {
  a: number;
  b: number;
  /** 0..1 – how strongly the road reacts to the traffic multiplier */
  congestion: number;
}

export interface RouteState {
  nodes: RouteNode[];
  edges: RoadEdge[];
  /** the order in which the errands were originally written on the to-do list */
  originalOrder: number[];
  traffic: number;
  engineOn: boolean;
  runKey: number;
  /** departure time in minutes after midnight */
  departMin: number;
}

/* ------------------------------ Module 2 ------------------------------ */
export interface PackItem {
  id: string;
  name: string;
  weight: number;
  price: number;
  utility: number;
  icon: string;
  custom?: boolean;
}

export interface LuggageState {
  items: PackItem[];
  maxWeight: number;
  maxBudget: number;
  /** when true the pack always mirrors the DP optimum */
  autoSolve: boolean;
  packed: string[];
  solveKey: number;
}

/* ------------------------------ Module 3 ------------------------------ */
export interface FeatureWeights {
  balcony: number;
  quiet: number;
  size: number;
}

export interface Roommate {
  id: string;
  name: string;
  roomPref: string;
  valuation: number;
  weights: FeatureWeights;
  color: string;
}

export interface RoomDef {
  id: string;
  label: string;
  tag: string;
  sqft: number;
  features: FeatureWeights;
}

export type PricingMode = "envyFree" | "equal" | "size";

export interface RentState {
  totalRent: number;
  roommates: Roommate[];
  mode: PricingMode;
  revealKey: number;
  rentWeightedChores: boolean;
  choreOverrides: Record<string, number>;
}

/* ------------------------------ Module 4 ------------------------------ */
export interface StudyState {
  units: number;
  days: number;
  hours: number;
  hoursPerUnit: number;
  startHour: number;
  optimalBreaks: boolean;
  runKey: number;
}

/* ------------------------------ Stories ------------------------------- */
export interface StoryDef {
  id: 1 | 2 | 3 | 4;
  tab: TabId;
  title: string;
  short: string;
  persona: string;
  blurb: string;
  setup: string[];
  outcome: string;
}
