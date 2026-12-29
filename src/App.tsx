import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { Toaster } from "sonner";
import { useState, useEffect, Suspense, lazy } from "react";
import { Loader2 } from "lucide-react";
import { initTheme, getStoredTheme, resolveTheme } from "@/lib/theme";
import Layout from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { SplashScreen } from "@/components/SplashScreen";
import { recordDue } from "@/lib/store";
import { PrivacyProvider } from "@/lib/PrivacyContext";
import { TransactionFormHost } from "@/components/TransactionForm";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ConfirmHost } from "@/components/ui";

const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Transactions = lazy(() => import("@/pages/Transactions"));
const Accounts = lazy(() => import("@/pages/Accounts"));
const Budgets = lazy(() => import("@/pages/Budgets"));
const Bills = lazy(() => import("@/pages/Bills"));
const Recurring = lazy(() => import("@/pages/Recurring"));
const Goals = lazy(() => import("@/pages/Goals"));
const Ask = lazy(() => import("@/pages/Ask"));
const Split = lazy(() => import("@/pages/Split"));
const Reports = lazy(() => import("@/pages/Reports"));
const Notifications = lazy(() => import("@/pages/Notifications"));
const Settings = lazy(() => import("@/pages/Settings"));
const PrivacyPolicy = lazy(() => import("@/pages/PrivacyPolicy"));

const SEO: Record<string, { title: string; description: string }> = {
  "/": { title: "Money Manager | Personal Finance Tracker", description: "Track spending, budgets, bills, savings goals and shared expenses in one fast, private, offline-first app." },
  "/transactions": { title: "Transactions | Money Manager", description: "Search, filter and manage your income, expenses and transfers." },
  "/accounts": { title: "Accounts | Money Manager", description: "Bank accounts, cash, wallets and credit cards with live balances." },
  "/budgets": { title: "Budgets | Money Manager", description: "Monthly spending limits by category." },
  "/bills": { title: "Bills | Money Manager", description: "Recurring bills, reminders and payment history." },
  "/recurring": { title: "Repeating | Money Manager", description: "Salary, rent and transfers that record themselves." },
  "/goals": { title: "Savings goals | Money Manager", description: "Save toward goals and track your progress." },
  "/split": { title: "Split expenses | Money Manager", description: "Split bills with friends and groups and settle up." },
  "/ask": { title: "Ask your money | Money Manager", description: "Ask questions about your spending. Answered on your device." },
  "/reports": { title: "Reports | Money Manager", description: "Cash flow and spending trends." },
  "/notifications": { title: "Notifications | Money Manager", description: "Bill reminders and budget alerts." },
  "/settings": { title: "Settings | Money Manager", description: "Profiles, currency, theme, categories and backups." },
  "/privacy": { title: "Privacy Policy | Money Manager", description: "How Money Manager handles your data: it stays on your device." },
};

function RouteSeo() {
  const [location] = useLocation();
  const base = "/" + (location.split("/")[1] ?? "");
  const meta = SEO[base];
  if (!meta) return null;
  return <Seo title={meta.title} description={meta.description} path={base} noIndex={base !== "/" && base !== "/privacy"} />;
}

const Spinner = () => (
  <div className="flex h-full w-full items-center justify-center py-24">
    <Loader2 className="w-7 h-7 animate-spin text-[var(--c-accent)]" />
  </div>
);

function AppRouter() {
  const [location] = useLocation();
  const [showSplash, setShowSplash] = useState(() => !sessionStorage.getItem("mm_splash_shown"));
  if (showSplash) {
    return (
      <SplashScreen
        onFinish={() => {
          sessionStorage.setItem("mm_splash_shown", "1");
          setShowSplash(false);
        }}
      />
    );
  }
  return (
    <Switch>
      <Route path="/faq"><Redirect to="/settings#faq" /></Route>
      <Route path="/piggy-bank"><Redirect to="/goals" /></Route>
      <Route path="/login"><Redirect to="/" /></Route>
      <Route path="/privacy">
        <Suspense fallback={<Spinner />}><PrivacyPolicy /></Suspense>
      </Route>
      <Route>
        <Layout>
          <ErrorBoundary resetKey={location}>
          <Suspense fallback={<Spinner />}>
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/transactions" component={Transactions} />
              <Route path="/accounts" component={Accounts} />
              <Route path="/budgets" component={Budgets} />
              <Route path="/bills" component={Bills} />
              <Route path="/recurring" component={Recurring} />
              <Route path="/goals" component={Goals} />
              <Route path="/split" nest component={Split} />
              <Route path="/ask" component={Ask} />
              <Route path="/reports" component={Reports} />
              <Route path="/notifications" component={Notifications} />
              <Route path="/settings" component={Settings} />
              <Route>
                <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
                  <p className="text-5xl font-bold text-[var(--c-accent)]">404</p>
                  <p className="text-sm text-[var(--c-muted)]">This page doesn't exist.</p>
                  <a href="/" className="text-sm font-semibold text-[var(--c-accent)]">Go to dashboard</a>
                </div>
              </Route>
            </Switch>
          </Suspense>
          </ErrorBoundary>
        </Layout>
      </Route>
    </Switch>
  );
}

export default function App() {
  const [toastTheme, setToastTheme] = useState<"light" | "dark">(() => resolveTheme(getStoredTheme()));
  useEffect(() => {
    initTheme();
    recordDue();
    const onVisible = () => document.visibilityState === "visible" && recordDue();
    document.addEventListener("visibilitychange", onVisible);
    const obs = new MutationObserver(() => setToastTheme(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark"));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      obs.disconnect();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const base = import.meta.env.BASE_URL === "/" ? undefined : import.meta.env.BASE_URL.replace(/\/$/, "");
  return (
    <PrivacyProvider>
      <WouterRouter base={base}>
        <RouteSeo />
        <AppRouter />
        <TransactionFormHost />
        <ConfirmHost />
      </WouterRouter>
      <Toaster theme={toastTheme} position="top-center" richColors closeButton />
    </PrivacyProvider>
  );
}
