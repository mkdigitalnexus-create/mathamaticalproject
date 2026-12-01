import type {
  LuggageState,
  PackItem,
  RentState,
  RoadEdge,
  RoomDef,
  Roommate,
  RouteNode,
  RouteState,
  StoryDef,
  StudyState,
} from "../types";
import type { Chore } from "../lib/fairshare";

/* ------------------------------------------------------------------ */
/*  MODULE 1 – errand nodes (SVG coordinate space 720 × 440)           */
/* ------------------------------------------------------------------ */
export const INITIAL_NODES: RouteNode[] = [
  { id: 1, name: "Home", x: 100, y: 150, dwell: 0, kind: "home", active: true },
  { id: 2, name: "Grocery", x: 250, y: 80, dwell: 8, kind: "grocery", active: true },
  { id: 3, name: "College", x: 600, y: 330, dwell: 10, kind: "college", active: true },
  { id: 4, name: "Gym", x: 620, y: 110, dwell: 14, kind: "gym", active: true },
  { id: 5, name: "Library", x: 300, y: 330, dwell: 8, kind: "library", active: true },
];

/** road network: congestion = sensitivity of the road to the traffic multiplier */
export const INITIAL_EDGES: RoadEdge[] = [
  { a: 1, b: 2, congestion: 0.3 },
  { a: 1, b: 5, congestion: 0.4 },
  { a: 2, b: 5, congestion: 0.5 },
  { a: 2, b: 4, congestion: 0.85 },
  { a: 2, b: 3, congestion: 0.15 },
  { a: 5, b: 3, congestion: 0.6 },
  { a: 3, b: 4, congestion: 0.7 },
  { a: 4, b: 5, congestion: 0.15 },
];

/** the order Aarav wrote his errands down in (a classic "first-come first-served" plan) */
export const INITIAL_ORDER: number[] = [1, 3, 2, 4, 5];

export const INITIAL_ROUTE: RouteState = {
  nodes: INITIAL_NODES,
  edges: INITIAL_EDGES,
  originalOrder: INITIAL_ORDER,
  traffic: 1.5,
  engineOn: true,
  runKey: 0,
  departMin: 9 * 60,
};

/* ------------------------------------------------------------------ */
/*  MODULE 2 – flight luggage inventory                                */
/* ------------------------------------------------------------------ */
export const INVENTORY_ITEMS: PackItem[] = [
  { id: "item-1", name: "MacBook Pro", weight: 2.1, price: 0, utility: 10, icon: "laptop" },
  { id: "item-2", name: "Charger & Adapter", weight: 0.5, price: 350, utility: 8, icon: "charger" },
  { id: "item-3", name: "Clothes (5 days)", weight: 2.6, price: 500, utility: 9, icon: "shirt" },
  { id: "item-4", name: "Running Shoes", weight: 1.0, price: 700, utility: 4, icon: "shoes" },
  { id: "item-5", name: "Headphones", weight: 0.3, price: 300, utility: 7, icon: "headphones" },
  { id: "item-6", name: "DSLR Camera", weight: 1.3, price: 650, utility: 5, icon: "camera" },
  { id: "item-7", name: "Textbooks", weight: 1.7, price: 250, utility: 4, icon: "books" },
];

export const INITIAL_LUGGAGE: LuggageState = {
  items: INVENTORY_ITEMS,
  maxWeight: 7.0,
  maxBudget: 2000,
  autoSolve: true,
  packed: [],
  solveKey: 0,
};

/* ------------------------------------------------------------------ */
/*  MODULE 3 – roommates, rooms and chores                             */
/* ------------------------------------------------------------------ */
export const ROOMMATE_PROFILES: Roommate[] = [
  { id: "rm-1", name: "Kabir", roomPref: "Balcony", valuation: 9, weights: { balcony: 9, quiet: 2, size: 3 }, color: "#06B6D4" },
  { id: "rm-2", name: "Sara", roomPref: "Window / Quiet", valuation: 10, weights: { balcony: 2, quiet: 10, size: 6 }, color: "#10B981" },
  { id: "rm-3", name: "Rohan", roomPref: "Room Size", valuation: 9, weights: { balcony: 7, quiet: 1, size: 9 }, color: "#F59E0B" },
];

export const ROOMS: RoomDef[] = [
  { id: "A", label: "Room A", tag: "Balcony", sqft: 180, features: { balcony: 8, quiet: 4, size: 7 } },
  { id: "B", label: "Room B", tag: "Small", sqft: 105, features: { balcony: 1, quiet: 8, size: 2 } },
  { id: "C", label: "Room C", tag: "Street view", sqft: 160, features: { balcony: 5, quiet: 3, size: 7 } },
];

export const CHORES: Chore[] = [
  { id: "dishes", name: "Dishes & kitchen", effort: 2, icon: "utensils" },
  { id: "trash", name: "Trash & recycling", effort: 1, icon: "trash" },
  { id: "bath", name: "Bathroom scrub", effort: 3, icon: "bath" },
  { id: "floors", name: "Sweep & mop", effort: 2, icon: "sparkles" },
  { id: "grocery", name: "Groceries run", effort: 2, icon: "cart" },
];

export const INITIAL_RENT: RentState = {
  totalRent: 30000,
  roommates: ROOMMATE_PROFILES,
  mode: "envyFree",
  revealKey: 0,
  rentWeightedChores: false,
  choreOverrides: {},
};

/* ------------------------------------------------------------------ */
/*  MODULE 4 – study load                                              */
/* ------------------------------------------------------------------ */
export const INITIAL_STUDY: StudyState = {
  units: 6,
  days: 3,
  hours: 6,
  hoursPerUnit: 1.5,
  startHour: 9,
  optimalBreaks: true,
  runKey: 0,
};

/* ------------------------------------------------------------------ */
/*  Story presets                                                      */
/* ------------------------------------------------------------------ */
export const STORIES: StoryDef[] = [
  {
    id: 1,
    tab: "route",
    title: "Aarav's 5-Stop Traffic Run",
    short: "Traffic Run",
    persona: "Aarav · Engineering student",
    blurb:
      "Home → College → Grocery → Library → Gym and back, in peak-hour traffic. Aarav's to-do-list order criss-crosses the city twice.",
    setup: ["Traffic penalty set to 2.6× (heavy)", "All 5 errands active", "Dijkstra + Held–Karp TSP engine re-runs with animation"],
    outcome: "A single optimal circuit that avoids congested arterials and slashes wasted driving time.",
  },
  {
    id: 2,
    tab: "luggage",
    title: "Priya's 7 kg Flight Luggage",
    short: "7 kg Luggage",
    persona: "Priya · Exchange student",
    blurb: "Priya packed 9.5 kg but her airline cabin limit is 7 kg and she only has ₹2,000 for last-minute extras.",
    setup: ["All 7 items thrown in the bag (9.5 kg, overweight alert)", "Weight cap 7.0 kg · budget ₹2,000", "Knapsack DP then re-packs to the optimum"],
    outcome: "The utility-maximising subset that fits under the cap — about 6.8 kg.",
  },
  {
    id: 3,
    tab: "rent",
    title: "Roommate Rent War",
    short: "Rent War",
    persona: "Kabir, Sara & Rohan · 3 BHK flat",
    blurb: "Three friends, three very different rooms, ₹30,000 rent. An equal split starts a fight — can maths end it?",
    setup: ["Rent ₹30,000 · private valuations loaded", "Starts with a naive equal split (envy everywhere)", "Switches to the envy-free solver"],
    outcome: "Prices of roughly ₹12,500 / ₹8,000 / ₹9,500 where nobody envies another room.",
  },
  {
    id: 4,
    tab: "study",
    title: "Rohan's Exam Cramming",
    short: "Exam Cramming",
    persona: "Rohan · Final-year student",
    blurb: "6 syllabus units, 3 days, 6 focused hours per day. Marathon studying crashes stamina; Pomodoro queueing keeps it up.",
    setup: ["6 units · 3 days · 6 h/day", "Starts as a no-break marathon", "Flips to 45-min focus + 10-min recovery blocks"],
    outcome: "A stable study queue, low burnout risk and a 9 AM – 1 PM peak performance window.",
  },
];
