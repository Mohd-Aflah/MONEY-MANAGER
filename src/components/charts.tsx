import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from "recharts";
import { monthLabel } from "@shared/format";
import { useMoney } from "./ui";

const AXIS = { fontSize: 11, fill: "#8b8b94" };

function TooltipBox({ active, payload, label, fmt, labelFmt }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bubble-modal px-3 py-2 text-[12px] !rounded-xl">
      {label != null && <p className="font-semibold text-[var(--c-text)] mb-1">{labelFmt ? labelFmt(label) : label}</p>}
      {payload.map((p: any) => (
        <p key={p.dataKey ?? p.name} className="flex items-center gap-2 text-[var(--c-muted)]">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.payload?.color }} />
          <span className="capitalize">{p.name}</span>
          <span className="ml-auto font-semibold text-[var(--c-text)] tabular-nums">{fmt(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

export function CashFlowChart({ data, height = 240 }: { data: { key: string; income: number; expense: number }[]; height?: number }) {
  const fmt = useMoney();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barGap={4} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#8b8b9422" />
        <XAxis dataKey="key" tickFormatter={(k) => monthLabel(k, "short").split(" ")[0]} tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={(v) => fmt(v, { compact: true })} tick={AXIS} axisLine={false} tickLine={false} width={56} />
        <Tooltip cursor={{ fill: "#8b8b9414" }} content={<TooltipBox fmt={fmt} labelFmt={(k: string) => monthLabel(k)} />} />
        <Bar dataKey="income" name="income" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} />
        <Bar dataKey="expense" name="spending" fill="#a855f7" radius={[6, 6, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function NetLineChart({ data, height = 200 }: { data: { key: string; net: number }[]; height?: number }) {
  const fmt = useMoney();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#8b8b9422" />
        <XAxis dataKey="key" tickFormatter={(k) => monthLabel(k, "short").split(" ")[0]} tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={(v) => fmt(v, { compact: true })} tick={AXIS} axisLine={false} tickLine={false} width={56} />
        <Tooltip content={<TooltipBox fmt={fmt} labelFmt={(k: string) => monthLabel(k)} />} />
        <Line type="monotone" dataKey="net" name="saved" stroke="#06b6d4" strokeWidth={2.5} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, height = 200, center }: { data: { id: string; name: string; amount: number; color: string }[]; height?: number; center?: React.ReactNode }) {
  const fmt = useMoney();
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="amount" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none" isAnimationActive={false}>
            {data.map((c) => (
              <Cell key={c.id} fill={c.color} />
            ))}
          </Pie>
          <Tooltip content={<TooltipBox fmt={fmt} />} />
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">{center}</div>}
    </div>
  );
}
