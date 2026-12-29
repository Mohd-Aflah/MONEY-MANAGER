import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, ArrowLeftRight, Wallet, ChartPie, Receipt, Target, Users, ChartColumn, Settings, Bell, Eye, EyeOff,
  Plus, Menu, X, ChevronsUpDown, Check, Repeat, MessageCircleQuestion, Smartphone, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePrivacy } from "@/lib/PrivacyContext";
import { useStore, switchProfile } from "@/lib/store";
import { computeNotifications } from "@shared/finance";
import { openTransactionForm } from "./TransactionForm";
import { IconButton, Avatar } from "./ui";

type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/ask", label: "Ask your money", icon: MessageCircleQuestion },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/accounts", label: "Accounts", icon: Wallet },
  { href: "/budgets", label: "Budgets", icon: ChartPie },
  { href: "/bills", label: "Bills", icon: Receipt },
  { href: "/recurring", label: "Repeating", icon: Repeat },
  { href: "/goals", label: "Savings goals", icon: Target },
  { href: "/split", label: "Split expenses", icon: Users },
  { href: "/reports", label: "Reports", icon: ChartColumn },
  { href: "/settings", label: "Settings", icon: Settings },
];

const MOBILE_TABS: NavItem[] = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/transactions", label: "Activity", icon: ArrowLeftRight },
  { href: "/split", label: "Split", icon: Users },
];

function isActive(location: string, href: string) {
  return href === "/" ? location === "/" : location === href || location.startsWith(href + "/");
}

function ProfileSwitcher() {
  const { data, profiles, activeId } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const active = profiles.find((p) => p.id === activeId);
  useEffect(() => {
    if (!open) return;
    const on = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", on);
    return () => document.removeEventListener("mousedown", on);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-[var(--c-surface-2)] transition text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <Avatar id={activeId} name={data.settings.userName || active?.name || "You"} size={34} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate text-[var(--c-text)]">{data.settings.userName || "You"}</p>
          <p className="text-[11px] truncate text-[var(--c-muted)]">{active?.name} · {data.settings.currency}</p>
        </div>
        <ChevronsUpDown className="h-4 w-4 text-[var(--c-dim)]" />
      </button>
      {open && (
        <div className="absolute bottom-full mb-2 left-0 right-0 bubble-modal p-1.5 z-50 animate-fadeIn" role="listbox">
          <p className="px-2.5 pt-1.5 pb-1 section-label">Profiles</p>
          {profiles.map((p) => (
            <button
              key={p.id}
              role="option"
              aria-selected={p.id === activeId}
              onClick={() => {
                switchProfile(p.id);
                setOpen(false);
              }}
              className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-[var(--c-surface-2)] text-[var(--c-text)]"
            >
              <span className="flex-1 text-left truncate">{p.name}</span>
              {p.id === activeId && <Check className="h-4 w-4 text-[var(--c-accent)]" />}
            </button>
          ))}
          <Link href="/settings#profiles" onClick={() => setOpen(false)} className="block rounded-lg px-2.5 py-2 text-sm text-[var(--c-accent)] hover:bg-[var(--c-surface-2)]">
            Manage profiles…
          </Link>
        </div>
      )}
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const [location] = useLocation();
  return (
    <div className="flex flex-col h-full">
      <Link href="/" onClick={onNavigate} className="flex items-center gap-3 px-4 pt-5 pb-4">
        <img src="/Money-Manager-Logo.svg" alt="" className="h-9 w-9 drop-shadow-[0_4px_14px_rgba(168,85,247,0.45)]" />
        <span className="text-lg font-bold tracking-tight text-[var(--c-text)]">Money Manager</span>
      </Link>
      <div className="px-3 pb-3">
        <button
          onClick={() => {
            onNavigate?.();
            openTransactionForm();
          }}
          className="w-full h-10 rounded-xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-solid)] text-white text-sm font-semibold flex items-center justify-center gap-2 transition"
        >
          <Plus className="h-4 w-4" /> Add transaction
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto scroll-ios px-3 space-y-0.5" aria-label="Main">
        {NAV.map((n) => {
          const active = isActive(location, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition",
                active ? "bg-purple-500/12 text-[var(--nav-active-color)] font-semibold" : "text-[var(--nav-color)] hover:bg-[var(--nav-hover-bg)] hover:text-[var(--c-text)]",
              )}
            >
              <n.icon className="h-[18px] w-[18px]" />
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="p-3 border-t border-[var(--c-divider)]">
        <Link
          href="/settings#install"
          onClick={() => {
            onNavigate?.();
            document.getElementById("install")?.scrollIntoView({ behavior: "smooth" });
          }}
          className="flex items-center gap-3 rounded-xl px-3 py-2 mb-1 text-[13px] text-[var(--nav-color)] hover:bg-[var(--nav-hover-bg)] hover:text-[var(--c-text)] transition"
        >
          <Smartphone className="h-4 w-4" /> Get the Android app
        </Link>
        <ProfileSwitcher />
      </div>
    </div>
  );
}

function TopActions() {
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const { data } = useStore();
  const count = computeNotifications(data).length;
  return (
    <div className="flex items-center gap-1">
      <IconButton icon={isPrivacyMode ? EyeOff : Eye} label={isPrivacyMode ? "Show amounts" : "Hide amounts"} onClick={togglePrivacyMode} />
      <Link href="/notifications" className="relative h-9 w-9 inline-flex items-center justify-center rounded-xl text-[var(--c-muted)] hover:text-[var(--c-text)] hover:bg-[var(--c-surface-2)]" aria-label={`Notifications${count ? ` (${count})` : ""}`} title="Notifications">
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </Link>
    </div>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [drawer, setDrawer] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const { data } = useStore();

  useEffect(() => {
    // With a #section in the address, the page scrolls to it itself; going to the top here would cancel that.
    if (!window.location.hash) mainRef.current?.scrollTo({ top: 0 });
    setDrawer(false);
  }, [location]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  const current = NAV.find((n) => isActive(location, n.href));
  const moreActive = !MOBILE_TABS.some((t) => isActive(location, t.href));

  return (
    <div className="fixed inset-0 flex overflow-hidden" style={{ background: "var(--body-bg)" }}>
      <aside className="hidden lg:flex w-60 flex-shrink-0 flex-col sidebar-glass">
        <SidebarContent />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-[200] lg:hidden">
          <div className="absolute inset-0 bg-black/60 animate-fadeIn" onClick={() => setDrawer(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] sidebar-glass shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] animate-fadeIn">
            <IconButton icon={X} label="Close menu" className="absolute right-3 top-[calc(16px+env(safe-area-inset-top))]" onClick={() => setDrawer(false)} />
            <SidebarContent onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center gap-2 px-3 sm:px-5 lg:px-6 h-14 pt-[env(safe-area-inset-top)] box-content flex-shrink-0 border-b border-[var(--c-sidebar-border)] bg-[var(--c-sidebar)]/90 backdrop-blur-xl z-[100]">
          <IconButton icon={Menu} label="Open menu" className="lg:hidden" onClick={() => setDrawer(true)} />
          <span className="font-semibold text-[var(--c-text)] truncate flex-1">{current?.label ?? "Money Manager"}</span>
          {data.settings.isDemo && (
            <Link href="/settings#data" className="hidden sm:inline-flex text-[11px] font-semibold rounded-full px-2.5 py-1 bg-amber-500/15 text-amber-500 mr-1">
              Demo data
            </Link>
          )}
          <TopActions />
        </header>

        <main ref={mainRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scroll-ios pb-[calc(84px+env(safe-area-inset-bottom))] lg:pb-0">
          {children}
        </main>

        {/* Mobile bottom bar */}
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-[150] grid grid-cols-5 items-end border-t border-[var(--c-sidebar-border)] bg-[var(--c-sidebar)]/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
          aria-label="Quick navigation"
        >
          {MOBILE_TABS.slice(0, 2).map((t) => (
            <TabLink key={t.href} item={t} active={isActive(location, t.href)} />
          ))}
          <div className="flex justify-center">
            <button
              onClick={() => openTransactionForm()}
              aria-label="Add transaction"
              className="-mt-5 h-14 w-14 rounded-2xl bg-[var(--c-accent)] text-white shadow-lg shadow-purple-500/30 flex items-center justify-center active:scale-95 transition"
            >
              <Plus className="h-7 w-7" />
            </button>
          </div>
          <TabLink item={MOBILE_TABS[2]} active={isActive(location, MOBILE_TABS[2].href)} />
          <button onClick={() => setDrawer(true)} className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", moreActive ? "text-[var(--nav-active-color)]" : "text-[var(--nav-color)]")}>
            <Menu className="h-5 w-5" />
            More
          </button>
        </nav>
      </div>
    </div>
  );
}

function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link href={item.href} className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", active ? "text-[var(--nav-active-color)]" : "text-[var(--nav-color)]")} aria-current={active ? "page" : undefined}>
      <item.icon className="h-5 w-5" />
      {item.label}
    </Link>
  );
}
