import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  X, ChevronLeft, ChevronRight, Briefcase, Laptop, Gift, CirclePlus, Utensils, ShoppingCart, Car, ShoppingBag,
  House, Zap, HeartPulse, Film, Repeat, GraduationCap, Plane, Circle, Wallet, Coffee, Tv, Heart, Dumbbell,
  PawPrint, Baby, Fuel, Smartphone, Wifi, Shirt, Landmark, PiggyBank, CreditCard, Banknote, TrendingUp, Receipt,
  Music, BookOpen, Wrench, Sparkles, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePrivacy } from "@/lib/PrivacyContext";
import { useData } from "@/lib/store";
import { formatMoney, initials, colorFor, monthLabel, shiftMonthKey } from "@shared/format";

/* ───────────────────────── Icons ───────────────────────── */

export const ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase, laptop: Laptop, gift: Gift, "plus-circle": CirclePlus, utensils: Utensils,
  "shopping-cart": ShoppingCart, car: Car, "shopping-bag": ShoppingBag, home: House, zap: Zap,
  "heart-pulse": HeartPulse, film: Film, repeat: Repeat, "graduation-cap": GraduationCap, plane: Plane,
  circle: Circle, wallet: Wallet, coffee: Coffee, tv: Tv, heart: Heart, dumbbell: Dumbbell, paw: PawPrint,
  baby: Baby, fuel: Fuel, phone: Smartphone, wifi: Wifi, shirt: Shirt, landmark: Landmark, "piggy-bank": PiggyBank,
  "credit-card": CreditCard, banknote: Banknote, "trending-up": TrendingUp, receipt: Receipt, music: Music,
  book: BookOpen, wrench: Wrench, sparkles: Sparkles,
};

export function IconBadge({ icon, color, size = 40, className }: { icon: string | LucideIcon; color: string; size?: number; className?: string }) {
  const Icon = typeof icon === "string" ? ICONS[icon] ?? Circle : icon;
  return (
    <div
      className={cn("flex items-center justify-center rounded-xl flex-shrink-0", className)}
      style={{ width: size, height: size, background: `${color}22`, color }}
    >
      <Icon style={{ width: size * 0.48, height: size * 0.48 }} />
    </div>
  );
}

export function Avatar({ id, name, size = 36 }: { id: string; name: string; size?: number }) {
  const c = colorFor(id);
  return (
    <div
      className="flex items-center justify-center rounded-full font-semibold flex-shrink-0 select-none"
      style={{ width: size, height: size, background: `${c}26`, color: c, fontSize: size * 0.38 }}
      aria-hidden
    >
      {initials(name)}
    </div>
  );
}

/* ───────────────────────── Money ───────────────────────── */

export function useMoney() {
  const { isPrivacyMode } = usePrivacy();
  const currency = useData().settings.currency;
  return (n: number, opts: { compact?: boolean; sign?: boolean } = {}) =>
    isPrivacyMode ? "••••" : formatMoney(n, currency, opts);
}

export function Money({ value, sign, compact, className, colored }: { value: number; sign?: boolean; compact?: boolean; className?: string; colored?: boolean }) {
  const fmt = useMoney();
  const color = colored ? (value > 0.004 ? "text-emerald-500" : value < -0.004 ? "text-rose-500" : "") : "";
  return <span className={cn("tabular-nums", color, className)}>{fmt(value, { sign, compact })}</span>;
}

/* ───────────────────────── Layout bits ───────────────────────── */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--c-text)]">{title}</h1>
        {subtitle && <p className="text-sm text-[var(--c-muted)] mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6 pt-5 sm:pt-7 pb-8 animate-fadeIn", className)}>{children}</div>;
}

export function Card({ children, className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("bubble p-4 sm:p-5", className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3 gap-2">
      <h2 className="text-[15px] font-semibold text-[var(--c-text)]">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, message, action }: { icon: LucideIcon; title: string; message?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center py-10 px-4">
      <div className="h-14 w-14 rounded-2xl flex items-center justify-center mb-3 bg-[var(--c-surface-2)] text-[var(--c-muted)]">
        <Icon className="h-7 w-7" />
      </div>
      <p className="font-semibold text-[var(--c-text)]">{title}</p>
      {message && <p className="text-sm text-[var(--c-muted)] mt-1 max-w-sm">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Progress({ value, color, className }: { value: number; color?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  const c = color ?? (value >= 100 ? "#ef4444" : value >= 80 ? "#f59e0b" : "var(--c-accent)");
  return (
    <div className={cn("h-2 w-full rounded-full overflow-hidden bg-[var(--c-surface-2)]", className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: c }} />
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "danger" | "warning" | "success" | "accent" }) {
  const tones = {
    neutral: "bg-[var(--c-surface-2)] text-[var(--c-muted)]",
    danger: "bg-rose-500/15 text-rose-500",
    warning: "bg-amber-500/15 text-amber-500",
    success: "bg-emerald-500/15 text-emerald-500",
    accent: "bg-purple-500/15 text-purple-400",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap", tones[tone])}>{children}</span>;
}

/* ───────────────────────── Controls ───────────────────────── */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  icon?: LucideIcon;
};

export function Button({ variant = "primary", size = "md", icon: Icon, className, children, type = "button", ...rest }: ButtonProps) {
  const v = {
    primary: "bg-[var(--c-accent)] hover:bg-[var(--c-accent-solid)] text-white shadow-sm shadow-purple-500/20",
    secondary: "bg-[var(--c-surface-2)] hover:brightness-110 text-[var(--c-text)]",
    ghost: "hover:bg-[var(--c-surface-2)] text-[var(--c-muted)] hover:text-[var(--c-text)]",
    danger: "bg-rose-500/15 hover:bg-rose-500/25 text-rose-500",
  }[variant];
  const s = size === "sm" ? "h-9 px-3 text-[13px] gap-1.5" : "h-11 px-4 text-sm gap-2";
  return (
    <button
      type={type}
      className={cn("inline-flex items-center justify-center rounded-xl font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap", v, s, className)}
      {...rest}
    >
      {Icon && <Icon className={size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]"} />}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("h-9 w-9 inline-flex items-center justify-center rounded-xl text-[var(--c-muted)] hover:text-[var(--c-text)] hover:bg-[var(--c-surface-2)] transition", className)}
      {...rest}
    >
      <Icon className="h-[18px] w-[18px]" />
    </button>
  );
}

export function Field({ label, error, hint, children, className }: { label: string; error?: string | null; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="block text-[12px] font-semibold text-[var(--c-muted)] mb-1.5">{label}</span>
      {children}
      {error ? <span className="block text-[12px] text-rose-500 mt-1">{error}</span> : hint ? <span className="block text-[12px] text-[var(--c-dim)] mt-1">{hint}</span> : null}
    </label>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn("glass-input h-11 py-0", className)} {...rest} />;
});

export function Textarea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("glass-input min-h-[80px] resize-y", className)} {...rest} />;
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn("glass-input h-11 py-0 pr-9 appearance-none bg-no-repeat select-chevron", className)} {...rest}>
      {children}
    </select>
  );
}

export function AmountInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <Input type="text" inputMode="decimal" autoComplete="off" placeholder="0.00" {...props} />;
}

export function Segmented<T extends string>({ value, onChange, options, className, size = "md" }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; className?: string; size?: "sm" | "md" }) {
  return (
    <div className={cn("inline-flex p-1 rounded-xl bg-[var(--c-surface-2)] gap-1", className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-lg font-semibold transition whitespace-nowrap",
            size === "sm" ? "px-2.5 py-1 text-[12px]" : "px-3 py-1.5 text-[13px]",
            value === o.value ? "bg-[var(--c-surface)] text-[var(--c-text)] shadow-sm" : "text-[var(--c-muted)] hover:text-[var(--c-text)]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative h-7 w-12 rounded-full flex-shrink-0 transition-colors"
      style={{ background: checked ? "var(--c-accent)" : "var(--c-surface-2)" }}
    >
      <span className="absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: checked ? 24 : 4 }} />
    </button>
  );
}

export function MonthSwitcher({ value, onChange, max }: { value: string; onChange: (v: string) => void; max?: string }) {
  const atMax = max ? value >= max : false;
  return (
    <div className="inline-flex items-center gap-1 rounded-xl bg-[var(--c-surface-2)] p-1">
      <IconButton icon={ChevronLeft} label="Previous month" className="h-8 w-8" onClick={() => onChange(shiftMonthKey(value, -1))} />
      <span className="text-[13px] font-semibold min-w-[120px] text-center text-[var(--c-text)]">{monthLabel(value)}</span>
      <IconButton icon={ChevronRight} label="Next month" className="h-8 w-8 disabled:opacity-30" disabled={atMax} onClick={() => onChange(shiftMonthKey(value, 1))} />
    </div>
  );
}

export function ColorPicker({ value, onChange, colors }: { value: string; onChange: (c: string) => void; colors: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Color ${c}`}
          onClick={() => onChange(c)}
          className="h-8 w-8 rounded-full transition"
          style={{ background: c, boxShadow: value === c ? `0 0 0 2px var(--c-surface), 0 0 0 4px ${c}` : undefined }}
        />
      ))}
    </div>
  );
}

/* ───────────────────────── Modal ───────────────────────── */

let openModals = 0;

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    openModals++;
    document.body.style.overflow = "hidden";
    const prevFocus = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => {
      const p = panelRef.current;
      const el = p?.querySelector<HTMLElement>("[data-autofocus]") ?? p?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea");
      (el ?? p)?.focus();
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      openModals--;
      if (openModals === 0) document.body.style.overflow = "";
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] animate-fadeIn" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "relative w-full bubble-modal flex flex-col max-h-[92dvh] outline-none animate-slideInUp rounded-b-none sm:rounded-b-[20px]",
          wide ? "sm:max-w-2xl" : "sm:max-w-md",
        )}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <h2 id={titleId} className="text-lg font-bold text-[var(--c-text)]">{title}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        <div className="px-5 pb-4 overflow-y-auto scroll-ios">{children}</div>
        {footer && <div className="px-5 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))] sm:pb-4 border-t border-[var(--c-divider)] flex gap-2 justify-end">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ───────────────────────── Confirm dialog ───────────────────────── */

type ConfirmReq = { title: string; message?: string; confirmText?: string; danger?: boolean; resolve: (ok: boolean) => void };
let confirmReq: ConfirmReq | null = null;
const confirmListeners = new Set<() => void>();
const setConfirm = (r: ConfirmReq | null) => {
  confirmReq = r;
  confirmListeners.forEach((l) => l());
};

export function confirmDialog(opts: Omit<ConfirmReq, "resolve">): Promise<boolean> {
  return new Promise((resolve) => setConfirm({ ...opts, resolve }));
}

export function ConfirmHost() {
  const req = useSyncExternalStore(
    (l) => {
      confirmListeners.add(l);
      return () => confirmListeners.delete(l);
    },
    () => confirmReq,
  );
  const close = (ok: boolean) => {
    req?.resolve(ok);
    setConfirm(null);
  };
  return (
    <Modal
      open={!!req}
      onClose={() => close(false)}
      title={req?.title ?? ""}
      footer={
        <>
          <Button variant="secondary" onClick={() => close(false)}>Cancel</Button>
          <Button variant={req?.danger ? "danger" : "primary"} onClick={() => close(true)} data-autofocus={req?.danger ? undefined : true}>
            {req?.confirmText ?? "Confirm"}
          </Button>
        </>
      }
    >
      {req?.message && <p className="text-sm text-[var(--c-muted)] leading-relaxed">{req.message}</p>}
    </Modal>
  );
}

/* ───────────────────────── Misc hooks ───────────────────────── */

export function useMediaQuery(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}
