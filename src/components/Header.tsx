import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Brain, ChevronDown, Handshake, Luggage, Moon, Route as RouteIcon, Sigma, Sparkles, Sun, type LucideIcon } from "lucide-react";
import { cn } from "../utils/cn";
import type { StoryDef, TabId, ThemeMode } from "../types";
import { STORIES } from "../data/mockData";
import { EASE, Tabs } from "./ui";

export const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: "route", label: "Route", icon: RouteIcon },
  { id: "luggage", label: "Luggage", icon: Luggage },
  { id: "rent", label: "Rent split", icon: Handshake },
  { id: "study", label: "Burnout", icon: Brain },
];

export const STORY_ICONS: Record<StoryDef["id"], LucideIcon> = { 1: RouteIcon, 2: Luggage, 3: Handshake, 4: Brain };

interface Props {
  tab: TabId;
  setTab: (t: TabId) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  onStory: (id: StoryDef["id"]) => void;
  openDrawer: () => void;
  activeStory: StoryDef["id"] | null;
}

export default function Header({ tab, setTab, theme, toggleTheme, onStory, openDrawer, activeStory }: Props) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  return (
    <header className="sticky top-0 z-50 border-b border-line/70 bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-3 sm:px-8">
        <a href="#top" className="flex items-center gap-2.5" aria-label="MathCraft OptiLife home">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-canvas">
            <Sigma className="h-[18px] w-[18px]" strokeWidth={2.5} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-ink">
            MathCraft <span className="font-normal text-ink-2">OptiLife</span>
          </span>
        </a>

        <div className="no-scrollbar order-3 -mx-1 w-[calc(100%+0.5rem)] overflow-x-auto px-1 py-0.5 lg:order-none lg:mx-0 lg:w-auto lg:overflow-visible lg:p-0">
          <Tabs id="nav" value={tab} onChange={setTab} items={TABS.map((t) => ({ value: t.id, label: t.label, icon: t.icon }))} className="min-w-max" />
        </div>

        <div className="flex items-center gap-2">
          <div className="relative" ref={ref}>
            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              aria-haspopup="menu"
              aria-expanded={menu}
              aria-label="Load story scenario"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong bg-surface px-3 text-sm font-medium whitespace-nowrap text-ink transition-all duration-200 hover:bg-muted active:scale-[0.97] sm:px-4"
            >
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Load Story Scenario</span>
              <ChevronDown className={cn("h-4 w-4 text-ink-3 transition-transform duration-300", menu && "rotate-180")} />
            </button>
            <AnimatePresence>
              {menu && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: -8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  style={{ transformOrigin: "top right" }}
                  className="absolute right-0 z-50 mt-2 w-[min(90vw,22rem)] overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-float"
                >
                  {STORIES.map((s) => {
                    const Icon = STORY_ICONS[s.id];
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenu(false);
                          onStory(s.id);
                        }}
                        className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted", activeStory === s.id && "bg-muted")}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-ink">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-ink">
                            Story {s.id}: {s.title}
                          </span>
                          <span className="block truncate text-[13px] text-ink-3">{s.persona}</span>
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setMenu(false);
                      openDrawer();
                    }}
                    className="mt-1 w-full rounded-xl border-t border-line px-3 py-3 text-left text-[13px] font-medium text-ink-2 transition-colors hover:bg-muted hover:text-ink"
                  >
                    See all scenarios in detail →
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-line-strong bg-surface text-ink transition-all duration-200 hover:bg-muted active:scale-95"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ rotate: -80, opacity: 0, scale: 0.6 }}
                animate={{ rotate: 0, opacity: 1, scale: 1 }}
                exit={{ rotate: 80, opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.2 }}
              >
                {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>
    </header>
  );
}
