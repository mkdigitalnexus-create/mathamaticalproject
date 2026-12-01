import { useEffect, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, X, type LucideIcon } from "lucide-react";
import { cn } from "../utils/cn";

export const fmtINR = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;

export const EASE = [0.22, 1, 0.36, 1] as const;

/* ---------------------------------- Card ---------------------------------- */
export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-2xl border border-line bg-surface shadow-card", className)} {...rest}>
      {children}
    </div>
  );
}

/** Title + helper text row used at the top of every card/section */
export function SectionTitle({ title, description, right, className }: { title: string; description?: string; right?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-x-6 gap-y-3", className)}>
      <div className="min-w-0">
        <h3 className="text-base font-semibold tracking-tight text-ink">{title}</h3>
        {description && <p className="mt-1 text-sm leading-relaxed text-ink-2">{description}</p>}
      </div>
      {right}
    </div>
  );
}

/* --------------------------------- Reveal --------------------------------- */
/** fades + lifts its children into place the first time they scroll into view */
export function Reveal({ children, delay = 0, y = 18, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -48px 0px" }}
      transition={{ duration: 0.6, ease: EASE, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** cross-fades between keyed views (tab panels) */
export function Swap({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.22, ease: EASE }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/* ---------------------------------- Tabs ---------------------------------- */
/** segmented control with a spring-animated sliding pill */
export function Tabs<T extends string>({
  id,
  value,
  onChange,
  items,
  className,
  stretch,
  size = "md",
}: {
  id: string;
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: ReactNode; icon?: LucideIcon }[];
  className?: string;
  stretch?: boolean;
  size?: "sm" | "md";
}) {
  return (
    <div role="tablist" className={cn("inline-flex items-center gap-0.5 rounded-full bg-muted p-1", stretch && "flex w-full", className)}>
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn(
              "relative z-0 flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-ink/10 focus-visible:outline-none",
              size === "sm" ? "px-3.5 py-1.5 text-[13px]" : "px-4 py-2 text-sm",
              stretch && "flex-1",
              active ? "text-ink" : "text-ink-2 hover:text-ink",
            )}
          >
            {active && (
              <motion.span
                layoutId={`tabs-${id}`}
                className="absolute inset-0 -z-10 rounded-full bg-surface shadow-sm ring-1 ring-line"
                transition={{ type: "spring", stiffness: 520, damping: 40 }}
              />
            )}
            {it.icon && <it.icon className="h-4 w-4" />}
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------------- Button --------------------------------- */
export function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost"; size?: "sm" | "md"; icon?: LucideIcon }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-all duration-200 focus-visible:ring-4 focus-visible:ring-ink/10 focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40",
        size === "sm" ? "px-3.5 py-1.5 text-[13px]" : "px-5 py-2.5 text-sm",
        variant === "primary" && "bg-ink text-canvas hover:opacity-85",
        variant === "secondary" && "border border-line-strong bg-surface text-ink hover:bg-muted",
        variant === "ghost" && "text-ink-2 hover:bg-muted hover:text-ink",
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0" />}
      {children}
    </button>
  );
}

/* ---------------------------------- Pill ---------------------------------- */
export type Tone = "neutral" | "accent" | "pos" | "warn" | "neg" | "info";
export const TONE_BG: Record<Tone, string> = {
  neutral: "bg-muted text-ink-2",
  accent: "bg-accent/10 text-accent",
  pos: "bg-pos/10 text-pos",
  warn: "bg-warn/10 text-warn",
  neg: "bg-neg/10 text-neg",
  info: "bg-info/10 text-info",
};
export function Pill({ children, tone = "neutral", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap", TONE_BG[tone], className)}>
      {children}
    </span>
  );
}

/* --------------------------------- Switch --------------------------------- */
export function Switch({
  checked,
  onChange,
  label,
  description,
  className,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn("flex w-full items-center justify-between gap-5 rounded-xl text-left focus-visible:ring-4 focus-visible:ring-ink/10 focus-visible:outline-none", className)}
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-[13px] leading-snug text-ink-3">{description}</span>}
      </span>
      <span className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors duration-300", checked ? "bg-ink" : "bg-line-strong")}>
        <motion.span
          initial={false}
          animate={{ x: checked ? 16 : 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 32 }}
          className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-canvas shadow"
        />
      </span>
    </button>
  );
}

/* --------------------------------- Slider --------------------------------- */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
  color,
  inline,
  disabled,
  className,
}: {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: ReactNode;
  color?: string;
  inline?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100;
  const input = (
    <input
      type="range"
      className="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      aria-label={label ?? "value"}
      style={{ ["--pct" as string]: `${pct}%`, ...(color ? { ["--range-color" as string]: color } : {}) }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
  if (inline) {
    return (
      <div className={cn("flex items-center gap-3", disabled && "opacity-50", className)}>
        {input}
        <span className="num w-7 shrink-0 text-right text-sm font-medium text-ink">{format ? format(value) : value}</span>
      </div>
    );
  }
  return (
    <div className={cn("space-y-3", disabled && "opacity-50", className)}>
      {(label || format) && (
        <div className="flex items-baseline justify-between gap-3">
          {label && <span className="text-sm font-medium text-ink">{label}</span>}
          <span className="num text-sm font-semibold text-ink">{format ? format(value) : value}</span>
        </div>
      )}
      {input}
      {hint && <div className="text-[13px] leading-snug text-ink-3">{hint}</div>}
    </div>
  );
}

/* ------------------------------- Disclosure ------------------------------- */
export function Disclosure({
  title,
  hint,
  children,
  defaultOpen = false,
  className,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn("border-t border-line", className)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="group flex w-full items-center justify-between gap-4 py-4 text-left">
        <span>
          <span className="block text-sm font-medium text-ink">{title}</span>
          {hint && <span className="block text-[13px] text-ink-3">{hint}</span>}
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.3, ease: EASE }} className="text-ink-3 transition-colors group-hover:text-ink">
          <ChevronDown className="h-4 w-4" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="pb-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------------------------- Modal ---------------------------------- */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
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
        <div key="modal" className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div
            className="absolute inset-0 bg-ink/40 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className={cn("relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-line bg-surface p-6 shadow-float sm:rounded-3xl sm:p-8", maxWidth)}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-ink">{title}</h2>
                {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -mr-2 rounded-full p-2 text-ink-3 transition hover:bg-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------ Animated numbers ------------------------------ */
export function useAnimatedNumber(target: number, duration = 700) {
  const safe = Number.isFinite(target) ? target : 0;
  const [val, setVal] = useState(safe);
  const ref = useRef(safe);
  useEffect(() => {
    const from = ref.current;
    if (from === safe) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = from + (safe - from) * eased;
      ref.current = v;
      setVal(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [safe, duration]);
  return val;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
  grouping = false,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  grouping?: boolean;
}) {
  const v = useAnimatedNumber(value);
  const text = grouping ? v.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : v.toFixed(decimals);
  return (
    <span className={cn("num", className)}>
      {prefix}
      {text}
      {suffix}
    </span>
  );
}

/* ------------------------------- Progress bar ------------------------------- */
export function ProgressBar({ pct, className, barClassName }: { pct: number; className?: string; barClassName?: string }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <motion.div
        className={cn("h-full rounded-full", barClassName ?? "bg-ink")}
        initial={false}
        animate={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        transition={{ duration: 0.7, ease: EASE }}
      />
    </div>
  );
}

/* ------------------------------- Stat strip ------------------------------- */
/** a row of headline numbers separated by hairlines — the main way we show KPIs */
export function StatStrip({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card lg:grid-cols-4", className)}>{children}</div>;
}

export function Stat({
  label,
  value,
  caption,
  dot,
  onClick,
}: {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  dot?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-sm text-ink-2">
        {dot && <i className={cn("h-1.5 w-1.5 rounded-full", dot)} />}
        {label}
      </div>
      <div className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-[2.5rem] sm:leading-tight">{value}</div>
      {caption && <div className="mt-1.5 text-[13px] leading-snug text-ink-3">{caption}</div>}
    </>
  );
  const cls = "bg-surface p-5 text-left sm:p-6";
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(cls, "transition-colors duration-200 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none")}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function Unit({ children }: { children: ReactNode }) {
  return <span className="ml-1 text-base font-normal text-ink-2">{children}</span>;
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-2", className)}>
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
    </label>
  );
}

/* ------------------------------ Number input ------------------------------ */
/** number input that keeps its own text while focused so "0." and "" can be typed freely */
export function NumInput({
  value,
  onCommit,
  min,
  max,
  step = 1,
  className,
  ariaLabel,
}: {
  value: number;
  onCommit: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  className?: string;
  ariaLabel?: string;
}) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);
  return (
    <input
      type="number"
      inputMode="decimal"
      className={cn("field num", className)}
      min={min}
      max={max}
      step={step}
      value={text}
      aria-label={ariaLabel}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        setText(e.target.value);
        const n = parseFloat(e.target.value);
        if (Number.isFinite(n)) onCommit(Math.max(min, Math.min(max, n)));
      }}
    />
  );
}
