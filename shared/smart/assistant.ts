import type { Data, Transaction } from "../types";
import { accountBalances, billStatus, budgetProgress, friendBalances, goalMonthlyNeeded, goalSaved, netWorth, personName } from "../finance";
import { addDays, daysUntil, formatDate, monthKey, relativeDayInline, round2, todayISO } from "../format";
import { forecastMonth, unusualExpenses } from "./insights";
import { cut, findNamed, findPeriod, previousPeriod, stem, words, type Period } from "./text";

/**
 * "Ask your money": a question is planned into one call to a fixed set of read-only tools, the app
 * does the maths, and the answer is worded from the result. The planner is a separate step so that
 * a language model can take its place (see src/lib/llm.ts, website only); it only ever picks a tool, never a number.
 */

export const TOOLS = {
  spending: "Total spent in a period, optionally for one category, account or matching text",
  income: "Total received in a period",
  savings: "Income minus spending for a period",
  top_categories: "Spending ranked by category",
  largest: "The biggest single expenses",
  compare: "Spending compared with the previous period, and which categories changed",
  average: "Average spending per month",
  balance: "Balance of an account, or net worth when no account is given",
  budgets: "How much is left in the budgets",
  bills: "Upcoming and overdue bills",
  goals: "Progress of savings goals",
  owed: "Who owes whom in shared expenses",
  forecast: "Expected spending by the end of this month",
  unusual: "Expenses that are much higher than usual",
} as const;
export type Tool = keyof typeof TOOLS;

export type Call = { tool: Tool; period?: string; /** compare only: the period to compare with, instead of the one before. */ against?: string; category?: string; account?: string; person?: string; goal?: string; bill?: string; text?: string };
export type AnswerRow = { label: string; sub?: string; value: string };
export type Answer = { text: string; rows?: AnswerRow[]; /** What was calculated, so the person can check it. */ basis: string; call: Call };

/* ───────── Planning ───────── */

const has = (q: string, re: string) => new RegExp(`\\b(?:${re})\\b`, "i").test(q);

/** Picks the tool for a question with rules. Null when it isn't something the tools can answer. */
export function planQuestion(d: Data, question: string, previous?: Call, today = todayISO()): Call | null {
  const q = question.toLowerCase().replace(/[?!.]+\s*$/, "").replace(/[’']s\b/g, "s").trim();
  if (!q || /^should i\b/.test(q)) return null; // Advice is not something the tools can work out.
  const p = findPeriod(q, today);
  const period = p ? q.slice(p.span.start, p.span.end).trim() : undefined;
  const rest = p ? cut(q, p.span) : q;
  const category = findNamed(d.categories.filter((c) => c.type === "expense"), rest)?.item.name;
  const account = findNamed(d.accounts.filter((a) => !a.archived), rest)?.item.name;
  const person = findNamed(d.people, rest)?.item.name;
  const goal = findNamed(d.goals, rest)?.item.name;
  const bill = findNamed(d.bills.filter((b) => b.active), rest)?.item.name;
  const call = (tool: Tool, extra: Partial<Call> = {}): Call => JSON.parse(JSON.stringify({ tool, ...extra }));

  // "and last month?", "what about groceries": the previous question with one part changed.
  if (previous && (/^(and|what about|how about|same for|for|in)\b/.test(q) || (period && !rest)) && !has(q, "spen[dt]|spending|earn(?:ed)?|income|owe[sd]?|bills?|budgets?|goals?|balance|saved?|forecast")) {
    const swap: Partial<Call> = { ...(period && { period }), ...(category && { category, text: undefined }), ...(account && { account }), ...(person && { person }) };
    if (Object.keys(swap).length) return call(previous.tool, { ...previous, ...swap });
  }

  if (has(q, "owe|owes|owed|settled?|split") || (person && !has(q, "spen[dt]|spending|paid|cost"))) return call("owed", { person });
  if (has(q, "forecast|predict(?:ion)?|will (?:this|the) month|projected|projection|on track|end of (?:the |this )?month|month end|will i (?:spend|have spent)|going to spend")) return call("forecast", { category });
  if (has(q, "unusual|strange|weird|odd|suspicious|anomal(?:y|ies)|out of the ordinary|higher than (?:usual|normal)")) return call("unusual");
  if (has(q, "budgets?|over ?budget|(?:over|under|within) my \\w+ limit|limits?|left to spend|left (?:for|in|on)|can i (?:still )?spend|overspen(?:t|ding)")) return call("budgets", { category });
  if (has(q, "bills?|due|overdue|upcoming payments?|(?:need|have) to pay|payments? soon") || (bill && has(q, "when|next"))) return call("bills", { bill });
  if (has(q, "goals?|saving for|saved (?:for|towards?)") || (goal && !category && !has(q, "spen[dt]|spending"))) return call("goals", { goal });
  if (has(q, "average|avg|on average|typically|usually|per month|a month|each month|every month") && !has(q, "income|earn|salary")) return call("average", { category, period });
  if (has(q, "compare[d]?|comparison|versus|vs|more than|less than|difference|chang(?:e|ed)|increase[d]?|decrease[d]?|higher|lower|went up|gone up|go up|why") && !has(q, "income|earn(?:ed)?|salary")) {
    // "more than last month" names what to compare with, not the month being asked about.
    const isBase = p && /\b(?:than|to|with|vs|versus|against|from)\s*(?:in\s+)?$/.test(q.slice(0, p.span.start) + (/^(?:to|vs|with|than)\s/.exec(period!)?.[0] ?? ""));
    return call("compare", isBase ? { against: period, category } : { period, category });
  }
  if (has(q, "biggest|largest|highest|most expensive|priciest|top \\d+ (?:expenses?|purchases?|transactions?)")) {
    if (has(q, "categor(?:y|ies)")) return call("top_categories", { period });
    return call("largest", { period, category });
  }
  if (has(q, "where (?:did|does|do|is|has) (?:all )?my money|categor(?:y|ies)|breakdown|what (?:did|do|am) i spen(?:d|ding) (?:the )?most|spen[dt] (?:the )?most|top spending")) return call("top_categories", { period });
  if (has(q, "net worth|worth|balances?|how much (?:money )?(?:do i have|have i got|is in|is there)|(?:is|do i owe) on my .*card|money do i have|what do i have in|rich|in my (?:account|bank)|total money")) return call("balance", { account });
  if (has(q, "sav(?:e|ed|ing|ings)|net|left over|surplus|in the (?:green|red|black)|savings rate") && !has(q, "spen[dt]|spending")) return account && !period && has(q, "in|my savings") && !has(q, "did|save|saved") ? call("balance", { account }) : call("savings", { period });
  if (has(q, "income|came in|earn(?:ed|ings?)?|make|made|received?|salary|paid me|(?:was|were|been|am) i paid|i been paid|get paid|got paid")) return call("income", { period });
  if (has(q, "spen[dt]|spending|expenses?|cost|costs|paid?|pay|bought|buy|purchases?|how much|total") || (category && (period || words(q).length <= 3))) {
    // What is left after the usual words is what to look for: "how much on netflix".
    const filler = new Set("how much many money did do does i we my me you spend spent spending expense total cost paid pay buy bought purchase purchases on for at in from to of the a an is was have has been all what show tell give and with using by so far it this that card account amount went go put will need money much one payment single".split(" ").map(stem));
    const text = category ? undefined : words(account ? cut(rest, findNamed(d.accounts, rest)!.span) : rest).filter((w) => !filler.has(stem(w)) && !/^\d+$/.test(w)).join(" ") || undefined;
    // Words found in the notes are what is being asked about; the others are just phrasing.
    const noted = new Set(d.transactions.flatMap((t) => words(t.note).map(stem)));
    const known = text?.split(" ").filter((w) => noted.has(stem(w))).join(" ");
    return call("spending", { period, category, account, text: known || text });
  }
  return null;
}

/** Checks a call that came from a language model: only known tools and plain text arguments get through. */
export function validateCall(x: unknown): Call | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (typeof o.tool !== "string" || !Object.prototype.hasOwnProperty.call(TOOLS, o.tool)) return null;
  const out: Call = { tool: o.tool as Tool };
  for (const k of ["period", "against", "category", "account", "person", "goal", "bill", "text"] as const) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, 60);
  }
  return out;
}

/* ───────── Running ───────── */

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const sum = (list: Transaction[]) => round2(list.reduce((s, t) => s + t.amount, 0));
/** Labels like "this month" read as they are; "March 2026" needs "in". */
const during = (p: Period) => (/^[A-Z0-9]/.test(p.label) ? `in ${p.label}` : p.label === "all time" ? "in total" : /^the last/.test(p.label) ? `in ${p.label}` : p.label);
const inPeriod = (d: Data, p: Period) => d.transactions.filter((t) => t.date >= p.from && t.date <= p.to);

export function runCall(d: Data, call: Call, fmt: (n: number) => string, today = todayISO()): Answer {
  const asked = call.period ? findPeriod(call.period, today)?.period : undefined;
  const period = asked ?? findPeriod("this month", today)!.period;
  const cat = call.category ? findNamed(d.categories.filter((c) => c.type === "expense"), call.category)?.item : undefined;
  const acc = call.account ? findNamed(d.accounts, call.account)?.item : undefined;
  const on = cat ? ` on ${cat.name}` : "";
  const answer = (text: string, basis: string, rows?: AnswerRow[]): Answer => ({ text, basis, rows: rows?.length ? rows : undefined, call });
  const txRow = (t: Transaction): AnswerRow => ({ label: t.note || d.categories.find((c) => c.id === t.categoryId)?.name || "Expense", sub: formatDate(t.date), value: fmt(t.amount) });
  const expenses = (p: Period) => inPeriod(d, p).filter((t) => t.type === "expense" && (!cat || t.categoryId === cat.id) && (!acc || t.accountId === acc.id));
  const byCategory = (list: Transaction[]) => {
    const m = new Map<string, number>();
    for (const t of list) {
      const name = d.categories.find((c) => c.id === t.categoryId)?.name ?? "Uncategorized";
      m.set(name, round2((m.get(name) ?? 0) + t.amount));
    }
    return m;
  };

  switch (call.tool) {
    case "spending": {
      let list = expenses(period);
      let about = on;
      if (call.text && !cat) {
        const wanted = words(call.text).map(stem);
        list = list.filter((t) => {
          const w = words(t.note).map(stem);
          return wanted.every((x) => w.some((y) => y.startsWith(x)));
        });
        about = ` on “${call.text}”`;
      }
      const from = acc ? ` from ${acc.name}` : "";
      if (!list.length) return answer(`I found no spending${about}${from} ${during(period)}.`, "No matching expenses");
      const top = [...list].sort((a, b) => b.amount - a.amount).slice(0, 3);
      return answer(`You spent ${fmt(sum(list))}${about}${from} ${during(period)}.`, `Added up ${plural(list.length, "expense")}`, list.length > 1 ? top.map(txRow) : undefined);
    }
    case "income": {
      const list = inPeriod(d, period).filter((t) => t.type === "income");
      if (!list.length) return answer(`No income is recorded ${during(period)}.`, "No matching income");
      return answer(`You received ${fmt(sum(list))} ${during(period)}.`, `Added up ${plural(list.length, "income entry", "income entries")}`, [...list].sort((a, b) => b.amount - a.amount).slice(0, 3).map(txRow));
    }
    case "savings": {
      const list = inPeriod(d, period);
      const income = sum(list.filter((t) => t.type === "income"));
      const spent = sum(list.filter((t) => t.type === "expense"));
      const net = round2(income - spent);
      const rate = income > 0 && net > 0 ? `, ${Math.round((net / income) * 100)}% of your income` : "";
      return answer(net >= 0 ? `You kept ${fmt(net)} ${during(period)}${rate}.` : `You spent ${fmt(-net)} more than you earned ${during(period)}.`, "Income minus spending, transfers left out", [{ label: "Income", value: fmt(income) }, { label: "Spending", value: fmt(spent) }]);
    }
    case "top_categories": {
      const list = expenses(period);
      if (!list.length) return answer(`No spending is recorded ${during(period)}.`, "No matching expenses");
      const total = sum(list);
      const ranked = [...byCategory(list)].sort((a, b) => b[1] - a[1]);
      const share = (v: number) => `${Math.round((v / total) * 100)}%`;
      return answer(`Most went to ${ranked[0][0]}: ${fmt(ranked[0][1])}, or ${share(ranked[0][1])} of your spending ${during(period)}.`, `Grouped ${plural(list.length, "expense")} by category`, ranked.slice(0, 5).map(([label, v]) => ({ label, sub: share(v), value: fmt(v) })));
    }
    case "largest": {
      const list = expenses(period).sort((a, b) => b.amount - a.amount);
      if (!list.length) return answer(`No spending${on} is recorded ${during(period)}.`, "No matching expenses");
      return answer(`Your biggest expense${on} ${during(period)} was ${txRow(list[0]).label}, at ${fmt(list[0].amount)}.`, `Sorted ${plural(list.length, "expense")}`, list.slice(0, 5).map(txRow));
    }
    case "compare": {
      const usual = previousPeriod(period, today);
      const { current, partial } = usual;
      let previous = usual.previous;
      const base = call.against ? findPeriod(call.against, today)?.period : undefined;
      if (base && base.from !== current.from) {
        // An unfinished month is matched with the same days of the other one.
        const to = partial && base.unit === "month" && period.unit === "month" ? addDays(base.from, daysUntil(current.to) - daysUntil(current.from)) : base.to;
        previous = { ...base, to: to < base.to ? to : base.to };
      }
      const a = expenses(current);
      const b = expenses(previous);
      const now = sum(a);
      const then = sum(b);
      const basis = `${formatDate(current.from)} – ${formatDate(current.to)} against ${formatDate(previous.from)} – ${formatDate(previous.to)}`;
      if (!b.length) return answer(`You spent ${fmt(now)}${on} ${during(period)}, but there is nothing earlier to compare it with.`, basis);
      const diff = round2(now - then);
      const pct = then > 0 ? ` (${Math.abs(Math.round((diff / then) * 100))}%)` : "";
      const same = partial ? " at the same point" : "";
      const lead = Math.abs(diff) < 0.005 ? `You spent the same${on} ${during(period)} as ${/^[A-Z]/.test(previous.label) ? "in " : ""}${previous.label}: ${fmt(now)}.` : `You spent ${fmt(Math.abs(diff))}${pct} ${diff > 0 ? "more" : "less"}${on} ${during(period)} than ${/^[A-Z]/.test(previous.label) ? "in " : ""}${previous.label}${same}.`;
      const before = byCategory(b);
      const after = byCategory(a);
      const changes = [...new Set([...before.keys(), ...after.keys()])].map((label) => ({ label, change: round2((after.get(label) ?? 0) - (before.get(label) ?? 0)) })).filter((x) => Math.abs(x.change) >= 0.01).sort((x, y) => (diff >= 0 ? y.change - x.change : x.change - y.change));
      const main = !cat && changes[0] && Math.sign(changes[0].change) === Math.sign(diff) ? ` The biggest change was ${changes[0].label}.` : "";
      return answer(lead + main, basis, cat ? [{ label: "Then", value: fmt(then) }, { label: "Now", value: fmt(now) }] : changes.slice(0, 4).map((c) => ({ label: c.label, value: `${c.change > 0 ? "+" : "−"}${fmt(Math.abs(c.change))}` })));
    }
    case "average": {
      // Whole months only: the current one would drag the average down.
      const months = new Map<string, number>();
      const first = d.transactions.reduce((m, t) => (t.date < m ? t.date : m), today);
      const start = asked && asked.from > first ? asked.from : first;
      for (let k = `${monthKey(start)}-01`; monthKey(k) < monthKey(today) && months.size < 24; k = addDays(k, 32).slice(0, 8) + "01") months.set(monthKey(k), 0);
      for (const t of d.transactions) if (t.type === "expense" && months.has(monthKey(t.date)) && (!cat || t.categoryId === cat.id)) months.set(monthKey(t.date), months.get(monthKey(t.date))! + t.amount);
      if (!months.size) return answer("There isn't a full month of entries to average yet.", "Whole months only");
      const avg = round2([...months.values()].reduce((s, v) => s + v, 0) / months.size);
      return answer(`You spend about ${fmt(avg)} a month${on}.`, `Average of ${plural(months.size, "month")} before this one`);
    }
    case "balance": {
      const bal = accountBalances(d);
      if (acc) {
        const b = bal[acc.id] ?? 0;
        return answer(b < 0 ? `You owe ${fmt(-b)} on ${acc.name}.` : `${acc.name} has ${fmt(b)}.`, "Opening balance plus every entry");
      }
      const w = netWorth(d, bal);
      return answer(`You have ${fmt(w.net)} in total${w.liabilities > 0 ? `, after ${fmt(w.liabilities)} of debt` : ""}.`, "All active accounts", d.accounts.filter((a) => !a.archived).map((a) => ({ label: a.name, value: fmt(bal[a.id] ?? 0) })));
    }
    case "budgets": {
      const all = budgetProgress(d, monthKey(today));
      const list = cat ? all.filter((b) => b.categoryId === cat.id) : all;
      if (!list.length) return answer(cat ? `You haven't set a budget for ${cat.name}.` : "You haven't set any budgets yet.", "This month's budgets");
      const say = (b: (typeof list)[number]) => (b.remaining < 0 ? `${fmt(-b.remaining)} over` : `${fmt(b.remaining)} left`);
      const over = list.filter((b) => b.status === "over");
      const text = list.length === 1 ? `${list[0].name}: ${say(list[0])} of ${fmt(list[0].amount)} this month.` : over.length ? `${plural(over.length, "budget")} over the limit: ${over.map((b) => b.name).join(", ")}.` : "All your budgets are within their limits.";
      return answer(text, "This month's spending against each limit", list.length > 1 ? [...list].sort((a, b) => b.pct - a.pct).map((b) => ({ label: b.name, sub: `${Math.round(b.pct)}% used`, value: say(b) })) : undefined);
    }
    case "bills": {
      const one = call.bill ? findNamed(d.bills.filter((b) => b.active), call.bill)?.item : undefined;
      const list = d.bills.filter((b) => b.active && (!one || b.id === one.id)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      if (!list.length) return answer("You have no bills coming up.", "Active bills");
      if (one) return answer(`${one.name} (${fmt(one.amount)}) ${daysUntil(one.dueDate) < 0 ? "was" : "is"} due ${relativeDayInline(one.dueDate)}.`, "Active bills");
      const soon = list.filter((b) => daysUntil(b.dueDate) <= 30);
      const late = list.filter((b) => billStatus(b, 0) === "overdue").length;
      return answer(soon.length ? `${plural(soon.length, "bill")} due in the next 30 days, ${fmt(round2(soon.reduce((s, b) => s + b.amount, 0)))} in total${late ? `, including ${late} overdue` : ""}.` : `Nothing is due in the next 30 days. Next is ${list[0].name}, ${formatDate(list[0].dueDate)}.`, "Active bills", (soon.length ? soon : list.slice(0, 1)).map((b) => ({ label: b.name, sub: relativeDayInline(b.dueDate), value: fmt(b.amount) })));
    }
    case "goals": {
      const one = call.goal ? findNamed(d.goals, call.goal)?.item : undefined;
      const list = one ? [one] : d.goals;
      if (!list.length) return answer("You haven't set any savings goals yet.", "Savings goals");
      const pct = (g: (typeof list)[number]) => (g.target > 0 ? Math.min(100, Math.floor((goalSaved(g) / g.target) * 100)) : 0);
      if (list.length === 1) {
        const g = list[0];
        const need = goalMonthlyNeeded(g);
        return answer(`${g.name} is at ${pct(g)}%: ${fmt(goalSaved(g))} of ${fmt(g.target)}.${need ? ` Save ${fmt(need)} a month to reach it by ${formatDate(g.targetDate!)}.` : ""}`, "Deposits minus withdrawals");
      }
      return answer(`You've saved ${fmt(round2(list.reduce((s, g) => s + goalSaved(g), 0)))} across ${plural(list.length, "goal")}.`, "Deposits minus withdrawals", list.map((g) => ({ label: g.name, sub: `${pct(g)}%`, value: `${fmt(goalSaved(g))} of ${fmt(g.target)}` })));
    }
    case "owed": {
      const bal = friendBalances(d);
      const one = call.person ? findNamed(d.people, call.person)?.item : undefined;
      if (one) {
        const v = bal[one.id] ?? 0;
        return answer(Math.abs(v) < 0.005 ? `You and ${one.name} are settled up.` : v > 0 ? `${one.name} owes you ${fmt(v)}.` : `You owe ${one.name} ${fmt(-v)}.`, "Shared expenses minus settlements");
      }
      const list = Object.entries(bal).filter(([, v]) => Math.abs(v) >= 0.005).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
      if (!list.length) return answer("Everyone is settled up.", "Shared expenses minus settlements");
      const owed = round2(list.reduce((s, [, v]) => s + Math.max(0, v), 0));
      const owe = round2(list.reduce((s, [, v]) => s + Math.max(0, -v), 0));
      return answer([owed > 0 && `You are owed ${fmt(owed)}`, owe > 0 && `${owed > 0 ? "you" : "You"} owe ${fmt(owe)}`].filter(Boolean).join(" and ") + ".", "Shared expenses minus settlements", list.map(([id, v]) => ({ label: personName(d, id), sub: v > 0 ? "owes you" : "you owe", value: fmt(Math.abs(v)) })));
    }
    case "forecast": {
      const f = forecastMonth(d, today, cat?.id);
      if (!f) return answer("I need at least one earlier month of entries before I can forecast.", "No earlier month recorded");
      return answer(`You'll have spent about ${fmt(f.total)}${on} by the end of this month.`, `Spent so far, plus the usual rest of the month over ${plural(f.months, "earlier month")}. An estimate, not a promise.`, [{ label: "Spent so far", value: fmt(f.spent) }, { label: "Usual rest of the month", value: fmt(f.expected) }]);
    }
    case "unusual": {
      const list = unusualExpenses(d, today);
      if (!list.length) return answer("Nothing stands out in the last 30 days.", "Compared each expense with its category's usual amount");
      return answer(`${plural(list.length, "expense")} in the last 30 days ${list.length === 1 ? "was" : "were"} much higher than usual.`, "Compared each expense with its category's usual amount", list.slice(0, 5).map(({ tx, usual }) => ({ ...txRow(tx), sub: `${formatDate(tx.date)} · usually ${fmt(usual)}` })));
    }
  }
}

export const HELP = "I can answer questions about your spending, income, balances, budgets, bills, goals and shared expenses. Try one of the examples.";

/** Example questions that make sense for what is recorded. */
export function exampleQuestions(d: Data): string[] {
  return [
    "Why did I spend more this month?",
    "Where did my money go last month?",
    d.budgets.length ? "How are my budgets?" : null,
    "What will I spend by the end of the month?",
    d.bills.some((b) => b.active) ? "Which bills are due?" : null,
    d.people.length ? "Who owes me money?" : null,
    "Biggest expense in the last 3 months",
  ].filter((x): x is string => !!x);
}
