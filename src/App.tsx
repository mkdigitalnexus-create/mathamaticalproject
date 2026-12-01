import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import type { StoryDef, TabId, ThemeMode } from "./types";
import {
  INITIAL_LUGGAGE,
  INITIAL_RENT,
  INITIAL_ROUTE,
  INITIAL_STUDY,
  INVENTORY_ITEMS,
  ROOMS,
  STORIES,
} from "./data/mockData";
import { solveRouteModel } from "./lib/route";
import { buildLuggageModel, solveKnapsack } from "./lib/knapsack";
import { solveRent } from "./lib/fairshare";
import { analyzeStudy } from "./lib/burnout";
import { fmtClock } from "./lib/route";
import Header, { TABS } from "./components/Header";
import HeroMetrics, { type HeroMetricSet } from "./components/HeroMetrics";
import { StoryBanner, StoryDock, StoryDrawer } from "./components/StoryMode";
import TheoryFooter from "./components/TheoryFooter";
import ErrandRouteOptimizer from "./components/modules/ErrandRouteOptimizer";
import SmartLuggagePlanner from "./components/modules/SmartLuggagePlanner";
import FairShareSplitter from "./components/modules/FairShareSplitter";
import BurnoutSimulator from "./components/modules/BurnoutSimulator";
import { Swap, fmtINR } from "./components/ui";

const MODULE_INFO: Record<TabId, { title: string; subtitle: string }> = {
  route: { title: "Errand & Route Optimizer", subtitle: "Dijkstra shortest paths plus an exact travelling-salesman solver find the fastest single loop through your errands." },
  luggage: { title: "Smart Luggage & Budget Planner", subtitle: "A 0/1 knapsack dynamic programme packs the most useful bag within your weight and budget limits." },
  rent: { title: "Fair-Share Roommate Splitter", subtitle: "Envy-free rent division from game theory, so no roommate would swap rooms, plus a fair chore rotation." },
  study: { title: "Burnout & Study Load Simulator", subtitle: "Queueing theory and stamina decay show how breaks protect your focus and your syllabus." },
};

const MODE_LABEL = { envyFree: "envy-free solver", equal: "equal split", size: "size-based split" } as const;

export default function App() {
  const [tab, setTab] = useState<TabId>("route");
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem("optilife-theme");
      if (saved === "light" || saved === "dark") return saved;
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [route, setRoute] = useState(INITIAL_ROUTE);
  const [luggage, setLuggage] = useState(INITIAL_LUGGAGE);
  const [rent, setRent] = useState(INITIAL_RENT);
  const [study, setStudy] = useState(INITIAL_STUDY);
  const [story, setStory] = useState<StoryDef["id"] | null>(null);
  const [drawer, setDrawer] = useState(false);

  const timers = useRef<number[]>([]);
  const workspaceRef = useRef<HTMLDivElement>(null);

  /* ------------------------------- theme ------------------------------- */
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem("optilife-theme", theme);
    } catch {
      /* storage may be unavailable */
    }
  }, [theme]);

  /* ----------------------------- solver models ----------------------------- */
  const routeModel = useMemo(
    () => solveRouteModel(route.nodes, route.edges, route.originalOrder, route.traffic, route.departMin),
    [route.nodes, route.edges, route.originalOrder, route.traffic, route.departMin],
  );
  const knap = useMemo(() => solveKnapsack(luggage.items, luggage.maxWeight, luggage.maxBudget), [luggage.items, luggage.maxWeight, luggage.maxBudget]);
  const luggageModel = useMemo(() => buildLuggageModel(luggage, knap), [luggage, knap]);
  const rentModel = useMemo(() => solveRent(rent.roommates, ROOMS, rent.totalRent, rent.mode), [rent.roommates, rent.totalRent, rent.mode]);
  const studyModel = useMemo(() => analyzeStudy(study), [study]);

  /* ------------------------------- hero KPIs ------------------------------- */
  const totalUtility = luggage.items.reduce((s, i) => s + i.utility, 0);
  const metrics: HeroMetricSet = {
    timeSaved: {
      value: route.engineOn ? routeModel.savedMin : 0,
      pct: route.engineOn ? (routeModel.savedMin / Math.max(routeModel.original.totalMin, 1)) * 100 * 2 : 0,
      sub: route.engineOn
        ? `${Math.round(routeModel.original.totalMin)} → ${Math.round(routeModel.optimized.totalMin)} min · ₹${Math.round(routeModel.savedFuel)} petrol`
        : "Engine paused — enable it to optimise",
    },
    budget: {
      value: luggageModel.efficiency,
      pct: luggageModel.efficiency,
      sub: `Utility ${luggageModel.packed.utility}/${totalUtility} · ${luggageModel.packed.weight.toFixed(1)}/${luggage.maxWeight.toFixed(1)} kg`,
    },
    fairness: {
      value: rentModel.score,
      pct: rentModel.score,
      sub: rentModel.envyFree ? `Zero envy · ${MODE_LABEL[rent.mode]}` : `Max envy ${fmtINR(rentModel.maxEnvy)} · ${MODE_LABEL[rent.mode]}`,
    },
    fatigue: {
      value: study.optimalBreaks ? studyModel.fatigueReduction : 0,
      pct: study.optimalBreaks ? studyModel.fatigueReduction : 0,
      sub: study.optimalBreaks
        ? `Effective focus ${studyModel.withBreaks.effectiveHours.toFixed(1)} h vs ${studyModel.without.effectiveHours.toFixed(1)} h`
        : "Breaks off — marathon mode",
    },
  };

  /* ------------------------------ story presets ------------------------------ */
  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const loadStory = useCallback(
    (id: StoryDef["id"]) => {
      clearTimers();
      const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
      setStory(id);
      setDrawer(false);

      if (id === 1) {
        setTab("route");
        setRoute((r) => ({ ...INITIAL_ROUTE, traffic: 2.6, engineOn: false, runKey: r.runKey + 1 }));
        later(() => setRoute((r) => ({ ...r, engineOn: true, runKey: r.runKey + 1 })), 900);
      } else if (id === 2) {
        setTab("luggage");
        setLuggage((l) => ({
          ...INITIAL_LUGGAGE,
          items: INVENTORY_ITEMS,
          autoSolve: false,
          packed: INVENTORY_ITEMS.map((i) => i.id),
          solveKey: l.solveKey + 1,
        }));
        later(() => setLuggage((l) => ({ ...l, autoSolve: true, solveKey: l.solveKey + 1 })), 1900);
      } else if (id === 3) {
        setTab("rent");
        setRent((r) => ({ ...INITIAL_RENT, mode: "equal", revealKey: r.revealKey + 1 }));
        later(() => setRent((r) => ({ ...r, mode: "envyFree", revealKey: r.revealKey + 1 })), 2000);
      } else {
        setTab("study");
        setStudy((s) => ({ ...INITIAL_STUDY, optimalBreaks: false, runKey: s.runKey + 1 }));
        later(() => setStudy((s) => ({ ...s, optimalBreaks: true, runKey: s.runKey + 1 })), 1800);
      }
      requestAnimationFrame(() => workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    },
    [clearTimers],
  );

  const activeStory = story ? STORIES.find((s) => s.id === story)! : null;
  const insight = (() => {
    if (!activeStory) return "";
    switch (activeStory.id) {
      case 1:
        return route.engineOn
          ? `Traffic ×${route.traffic.toFixed(1)}: ${Math.round(routeModel.original.totalMin)} → ${Math.round(routeModel.optimized.totalMin)} min, saving ${Math.round(routeModel.savedMin)} min and ₹${Math.round(routeModel.savedFuel)} of petrol`
          : "Showing Aarav's original plan… engine starting";
      case 2: {
        const p = luggageModel.packed;
        return luggageModel.overWeight
          ? `Bag is ${p.weight.toFixed(1)} kg — ${(p.weight - luggage.maxWeight).toFixed(1)} kg over the ${luggage.maxWeight.toFixed(1)} kg cap… solving`
          : `Re-packed to ${p.weight.toFixed(1)} kg (cap ${luggage.maxWeight.toFixed(1)} kg) · utility ${p.utility}/${totalUtility} · ${fmtINR(p.cost)} spent`;
      }
      case 3:
        return rent.mode === "envyFree"
          ? `${ROOMS.map((r, j) => `${r.label} ${fmtINR(rentModel.prices[j])}`).join(" · ")} · max envy ${fmtINR(rentModel.maxEnvy)}`
          : `Equal split gives fairness score ${rentModel.score}% — max envy ${fmtINR(rentModel.maxEnvy)}… switching to the solver`;
      default:
        return study.optimalBreaks
          ? `Fatigue −${studyModel.fatigueReduction}% · ${studyModel.riskActive.level} risk · peak window ${fmtClock(studyModel.peak.start)} – ${fmtClock(studyModel.peak.end)}`
          : `Marathon mode: ${studyModel.riskWithout.level} burnout risk (${studyModel.riskWithout.score}/100)… applying Pomodoro blocks`;
    }
  })();

  const info = MODULE_INFO[tab];
  const tabIndex = TABS.findIndex((t) => t.id === tab);

  return (
    <div className="min-h-screen font-sans text-ink">
      <Header
        tab={tab}
        setTab={setTab}
        theme={theme}
        toggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onStory={loadStory}
        openDrawer={() => setDrawer(true)}
        activeStory={story}
      />

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="pt-14 sm:pt-20">
          <HeroMetrics metrics={metrics} setTab={setTab} />
        </div>

        <AnimatePresence>
          {activeStory && (
            <StoryBanner key="story-banner" story={activeStory} insight={insight} onReplay={() => loadStory(activeStory.id)} onDismiss={() => setStory(null)} />
          )}
        </AnimatePresence>

        <section ref={workspaceRef} className="mt-20 scroll-mt-24 sm:mt-28" aria-label="Workspace">
          <Swap id={tab}>
            <div className="mb-10 max-w-2xl">
              <p className="text-sm font-medium text-ink-3">Module {tabIndex + 1} of 4</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{info.title}</h2>
              <p className="mt-3 text-base leading-relaxed text-ink-2">{info.subtitle}</p>
            </div>
            {tab === "route" && <ErrandRouteOptimizer state={route} setState={setRoute} model={routeModel} />}
            {tab === "luggage" && <SmartLuggagePlanner state={luggage} setState={setLuggage} model={luggageModel} />}
            {tab === "rent" && <FairShareSplitter state={rent} setState={setRent} model={rentModel} />}
            {tab === "study" && <BurnoutSimulator state={study} setState={setStudy} model={studyModel} />}
          </Swap>
        </section>
      </main>

      <TheoryFooter />
      <StoryDock active={story} onStory={loadStory} openDrawer={() => setDrawer(true)} />
      <StoryDrawer open={drawer} onClose={() => setDrawer(false)} onStory={loadStory} active={story} />
    </div>
  );
}
