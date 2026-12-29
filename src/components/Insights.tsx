import { Link } from "wouter";
import { ChevronRight, CircleAlert, Lightbulb } from "lucide-react";
import { computeInsights } from "@shared/smart/insights";
import { useData } from "@/lib/store";
import { Card, SectionTitle, useMoney } from "./ui";

export function Insights() {
  const d = useData();
  const fmt = useMoney();
  const list = computeInsights(d, fmt);
  if (!list.length) return null;
  return (
    <Card className="mb-4">
      <SectionTitle action={<Link href="/ask" className="text-[13px] font-semibold text-[var(--c-accent)]">Ask a question</Link>}>Insights</SectionTitle>
      <div className="grid sm:grid-cols-2 gap-x-6">
        {list.map((x) => (
          <Link key={x.id} href={x.href} className="flex items-center gap-3 py-2 group">
            {x.tone === "warning" ? <CircleAlert className="h-5 w-5 text-amber-500 flex-shrink-0" /> : <Lightbulb className="h-5 w-5 text-[var(--c-accent)] flex-shrink-0" />}
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-[var(--c-text)]">{x.title}</span>
              <span className="block text-[13px] text-[var(--c-muted)]">{x.message}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--c-dim)] flex-shrink-0" />
          </Link>
        ))}
      </div>
    </Card>
  );
}
