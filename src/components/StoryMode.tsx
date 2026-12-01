import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, RotateCcw, Sparkles, X } from "lucide-react";
import { cn } from "../utils/cn";
import type { StoryDef } from "../types";
import { STORIES } from "../data/mockData";
import { STORY_ICONS, TABS } from "./Header";
import { Button, EASE, Pill } from "./ui";

/* ------------------------------ floating dock ------------------------------ */
export function StoryDock({
  active,
  onStory,
  openDrawer,
}: {
  active: StoryDef["id"] | null;
  onStory: (id: StoryDef["id"]) => void;
  openDrawer: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-3">
      <motion.div
        initial={{ y: 90, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 26, delay: 0.5 }}
        className="pointer-events-auto flex max-w-full items-stretch gap-1 rounded-[1.75rem] border border-line bg-surface/90 p-1.5 shadow-float backdrop-blur-xl"
      >
        <button
          type="button"
          onClick={openDrawer}
          aria-label="Open story scenarios"
          className="hidden shrink-0 items-center gap-2 rounded-[1.25rem] px-4 text-sm font-medium text-ink-2 transition-colors hover:bg-muted hover:text-ink md:flex"
        >
          <Sparkles className="h-4 w-4" />
          Stories
        </button>
        <div className="no-scrollbar flex min-w-0 items-stretch gap-1 overflow-x-auto">
          {STORIES.map((s) => {
            const Icon = STORY_ICONS[s.id];
            const on = active === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onStory(s.id)}
                aria-pressed={on}
                className={cn(
                  "relative flex shrink-0 items-center gap-3 rounded-[1.25rem] px-3 py-2 text-left transition-colors duration-200",
                  on ? "text-canvas" : "text-ink hover:bg-muted",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="dock-active"
                    className="absolute inset-0 -z-0 rounded-[1.25rem] bg-ink"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
                <span className={cn("relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors", on ? "bg-canvas/15" : "bg-muted")}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="relative leading-tight">
                  <span className={cn("block text-xs", on ? "text-canvas/65" : "text-ink-3")}>Story {s.id}</span>
                  <span className="block text-[13px] font-medium whitespace-nowrap lg:hidden">{s.short}</span>
                  <span className="hidden text-[13px] font-medium whitespace-nowrap lg:block">{s.title}</span>
                </span>
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}

/* ------------------------------ active banner ------------------------------ */
export function StoryBanner({
  story,
  insight,
  onReplay,
  onDismiss,
}: {
  story: StoryDef;
  insight: string;
  onReplay: () => void;
  onDismiss: () => void;
}) {
  const Icon = STORY_ICONS[story.id];
  return (
    <motion.div
      initial={{ opacity: 0, height: 0, y: -8 }}
      animate={{ opacity: 1, height: "auto", y: 0 }}
      exit={{ opacity: 0, height: 0, y: -8 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="overflow-hidden"
    >
      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-line bg-surface p-5 shadow-card">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink text-canvas">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-[15px] font-semibold text-ink">
              Story {story.id}: {story.title}
            </span>
            <span className="text-[13px] text-ink-3">{story.persona}</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">{insight}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onReplay}>
            Replay
          </Button>
          <button type="button" onClick={onDismiss} aria-label="Dismiss story" className="rounded-full p-2 text-ink-3 transition-colors hover:bg-muted hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/* --------------------------------- drawer --------------------------------- */
export function StoryDrawer({
  open,
  onClose,
  onStory,
  active,
}: {
  open: boolean;
  onClose: () => void;
  onStory: (id: StoryDef["id"]) => void;
  active: StoryDef["id"] | null;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div key="drawer" className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Story scenarios">
          <motion.div
            className="absolute inset-0 bg-ink/40 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 36 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-surface shadow-float"
          >
            <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-5 sm:px-8 sm:pt-8">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-ink">Story scenarios</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-2">One click loads real inputs into a module and runs the solver.</p>
              </div>
              <button type="button" onClick={onClose} aria-label="Close drawer" className="-mt-1 -mr-2 rounded-full p-2 text-ink-3 transition-colors hover:bg-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="scroll-thin flex-1 space-y-4 overflow-y-auto px-6 pb-8 sm:px-8">
              {STORIES.map((s, i) => {
                const Icon = STORY_ICONS[s.id];
                const tab = TABS.find((t) => t.id === s.tab)!;
                const on = active === s.id;
                return (
                  <motion.article
                    key={s.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12 + i * 0.07, duration: 0.45, ease: EASE }}
                    className={cn("rounded-2xl border p-5 transition-colors", on ? "border-ink bg-muted/50" : "border-line hover:border-line-strong")}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-ink">
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-semibold text-ink">{s.title}</h3>
                        <p className="text-[13px] text-ink-3">{s.persona}</p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-ink-2">{s.blurb}</p>
                    <ul className="mt-4 space-y-2">
                      {s.setup.map((line) => (
                        <li key={line} className="flex items-start gap-2.5 text-[13px] leading-snug text-ink-2">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pos" strokeWidth={3} />
                          {line}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <Pill tone="neutral">{tab.label}</Pill>
                      <Button variant="primary" size="sm" onClick={() => onStory(s.id)}>
                        {on ? "Replay" : "Launch"} <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
