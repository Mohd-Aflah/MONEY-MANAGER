import { Link } from "wouter";
import { Bell, X, CheckCheck, AlertTriangle, AlertCircle, Info, PartyPopper, RotateCcw } from "lucide-react";
import { useData, commit } from "@/lib/store";
import { computeNotifications, type AppNotification } from "@shared/finance";
import { Page, PageHeader, Card, Button, IconButton, EmptyState } from "@/components/ui";

const STYLE: Record<AppNotification["severity"], { icon: any; color: string }> = {
  danger: { icon: AlertCircle, color: "#ef4444" },
  warning: { icon: AlertTriangle, color: "#f59e0b" },
  info: { icon: Info, color: "#6366f1" },
  success: { icon: PartyPopper, color: "#10b981" },
};

export default function Notifications() {
  const d = useData();
  const list = computeNotifications(d);
  const all = computeNotifications(d, true);
  const dismissedCount = all.length - list.length;

  const dismiss = (ids: string[]) =>
    commit((dd) => {
      dd.settings.dismissedNotifications = [...new Set([...dd.settings.dismissedNotifications, ...ids])];
    });
  const restore = () =>
    commit((dd) => {
      dd.settings.dismissedNotifications = [];
    });

  return (
    <Page className="max-w-3xl">
      <PageHeader
        title="Notifications"
        subtitle="Bill reminders, budget alerts and split balances"
        actions={
          <>
            {dismissedCount > 0 && <Button variant="ghost" size="sm" icon={RotateCcw} onClick={restore}>Show dismissed ({dismissedCount})</Button>}
            {list.length > 0 && <Button variant="secondary" size="sm" icon={CheckCheck} onClick={() => dismiss(list.map((n) => n.id))}>Dismiss all</Button>}
          </>
        }
      />
      <Card className="!py-2">
        {!d.settings.notifications ? (
          <EmptyState icon={Bell} title="Notifications are off" message="Turn them on in Settings to get bill and budget alerts." action={<Link href="/settings"><Button variant="secondary" size="sm">Open settings</Button></Link>} />
        ) : list.length === 0 ? (
          <EmptyState icon={Bell} title="You're all caught up" message="We'll let you know when bills are due or a budget is running low." />
        ) : (
          <div className="divide-y divide-[var(--c-divider)]">
            {list.map((n) => {
              const s = STYLE[n.severity];
              return (
                <div key={n.id} className="flex items-start gap-3 py-3">
                  <div className="h-9 w-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${s.color}1f`, color: s.color }}>
                    <s.icon className="h-[18px] w-[18px]" />
                  </div>
                  <Link href={n.href} className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--c-text)]">{n.title}</p>
                    <p className="text-[13px] text-[var(--c-muted)]">{n.message}</p>
                  </Link>
                  <IconButton icon={X} label="Dismiss" onClick={() => dismiss([n.id])} />
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </Page>
  );
}
