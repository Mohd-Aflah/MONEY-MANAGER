import { addDays, addMonths, monthKey, parseDate, toISODate } from "../format";

/* Small text helpers the smart features share. English only; no network, no model download. */

/** Letters, for use inside [ ] with lowercase text or the i flag. Spelled out because not every phone's JS engine knows \p{L}. */
export const LETTER = "a-z\\u00c0-\\u024f\\u0370-\\u1fff\\u3040-\\ud7ff";
const WORD = new RegExp(`[${LETTER}0-9]+`, "g");

const STOP = new Set("a an the of for on in at to my me i is was were did do does and or from with by via this that it paid pay spent spend bought buy".split(" "));

export const words = (s: string): string[] => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").match(WORD) ?? [];
/** Light stemming, so "groceries" and "grocery" or "bills" and "bill" count as the same word. */
export const stem = (w: string) => (w.length > 4 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
export const tokens = (s: string): string[] => words(s).filter((w) => !STOP.has(w) && !/^\d+$/.test(w)).map(stem);

export type Span = { start: number; end: number };
export const cut = (s: string, span: Span) => (s.slice(0, span.start) + " " + s.slice(span.end)).replace(/\s+/g, " ").trim();

/** Finds the item whose name is mentioned: the full name first, then a word that only one item has. */
export function findNamed<T extends { name: string }>(list: T[], text: string): { item: T; span: Span } | null {
  const lower = text.toLowerCase();
  let best: { item: T; span: Span } | null = null;
  for (const item of list) {
    const name = item.name.toLowerCase().trim();
    if (!name) continue;
    const m = new RegExp(`(?<![${LETTER}0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![${LETTER}0-9])`).exec(lower);
    if (m && (!best || name.length > best.span.end - best.span.start)) best = { item, span: { start: m.index, end: m.index + name.length } };
  }
  if (best) return best;
  const owners = new Map<string, T[]>();
  for (const item of list) for (const w of new Set(tokens(item.name))) owners.set(w, [...(owners.get(w) ?? []), item]);
  for (const m of lower.matchAll(WORD)) {
    const own = owners.get(stem(m[0]));
    if (own?.length === 1 && m[0].length > 2 && !STOP.has(m[0])) return { item: own[0], span: { start: m.index, end: m.index + m[0].length } };
  }
  return null;
}

/* ───────── Periods ───────── */

export type Period = { from: string; to: string; label: string; unit: "day" | "week" | "month" | "year" | "range" };

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH_RE = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const DAY_RE = "sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs|rsday)?|fri(?:day)?|sat(?:urday)?";
const monthIndex = (s: string) => MONTHS.findIndex((m) => m.startsWith(s.slice(0, 3)));
const dayIndex = (s: string) => DAYS.findIndex((x) => x.startsWith(s.slice(0, 3)));
const NUMBER: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, twelve: 12, thirty: 30 };
const count = (s: string) => NUMBER[s] ?? Number(s);
const COUNT_RE = `\\d{1,3}|${Object.keys(NUMBER).join("|")}`;

export function monthPeriod(key: string): Period {
  const from = `${key}-01`;
  const [y, m] = key.split("-").map(Number);
  return { from, to: addDays(addMonths(from, 1), -1), label: `${MONTHS[m - 1][0].toUpperCase()}${MONTHS[m - 1].slice(1)} ${y}`, unit: "month" };
}
const weekStart = (iso: string) => addDays(iso, -((parseDate(iso).getDay() + 6) % 7));

/** Reads "last month", "March", "past 30 days", "yesterday", "in 2026"… and where it stands in the text. */
export function findPeriod(text: string, today: string): { period: Period; span: Span } | null {
  const s = text.toLowerCase();
  const hit = (re: RegExp, make: (m: RegExpExecArray) => Period | null) => {
    const m = re.exec(s);
    const period = m && make(m);
    return period ? { period, span: { start: m.index, end: m.index + m[0].length } } : null;
  };
  const day = (iso: string, label: string): Period => ({ from: iso, to: iso, label, unit: "day" });
  const year = Number(today.slice(0, 4));
  return (
    hit(/\b(today|yesterday)\b/, (m) => (m[1] === "today" ? day(today, "today") : day(addDays(today, -1), "yesterday"))) ??
    hit(new RegExp(`\\b(?:last|past|previous)\\s+(${COUNT_RE})\\s+(day|week|month|year)s?\\b`), (m) => {
      const n = count(m[1]);
      if (!(n > 0)) return null;
      const from = m[2] === "day" ? addDays(today, 1 - n) : m[2] === "week" ? addDays(today, 1 - 7 * n) : addDays(addMonths(today, -n * (m[2] === "year" ? 12 : 1)), 1);
      return { from, to: today, label: `the last ${n} ${m[2]}${n === 1 ? "" : "s"}`, unit: "range" };
    }) ??
    hit(/\b(this|current|last|previous)\s+(week|month|year)\b/, (m) => {
      const back = m[1] === "last" || m[1] === "previous" ? 1 : 0;
      const label = `${back ? "last" : "this"} ${m[2]}`;
      if (m[2] === "week") {
        const from = addDays(weekStart(today), -7 * back);
        return { from, to: addDays(from, 6), label, unit: "week" };
      }
      if (m[2] === "month") return { ...monthPeriod(monthKey(addMonths(`${monthKey(today)}-01`, -back))), label };
      return { from: `${year - back}-01-01`, to: `${year - back}-12-31`, label, unit: "year" };
    }) ??
    // "may" is also a verb, so on its own it only counts as a month after "in", "for", "during"…
    hit(new RegExp(`(?:\\b(?:in|for|during|since|of|to|and|vs|with|than)\\s+)?\\b(${MONTH_RE})\\b(?:\\s+(\\d{4}))?`), (m) => {
      if (m[1] === "may" && !m[2] && /^may/.test(m[0])) return null;
      const mi = monthIndex(m[1]);
      // Without a year, the most recent one that has started.
      const y = m[2] ? Number(m[2]) : `${year}-${String(mi + 1).padStart(2, "0")}` > monthKey(today) ? year - 1 : year;
      return monthPeriod(`${y}-${String(mi + 1).padStart(2, "0")}`);
    }) ??
    hit(/\b(?:in\s+)?(20\d{2})\b/, (m) => ({ from: `${m[1]}-01-01`, to: `${m[1]}-12-31`, label: m[1], unit: "year" })) ??
    hit(/\b(?:all[\s-]time|ever|in total|overall|so far)\b/, () => ({ from: "0000-01-01", to: "9999-12-31", label: "all time", unit: "range" })) ??
    null
  );
}

/** The period to compare against. One that is still running is matched with the same number of days. */
export function previousPeriod(p: Period, today: string): { current: Period; previous: Period; partial: boolean } {
  const partial = p.from <= today && p.to > today;
  const current = partial ? { ...p, to: today } : p;
  const days = Math.round((parseDate(current.to).getTime() - parseDate(p.from).getTime()) / 86_400_000);
  if (p.unit === "month" || p.unit === "year") {
    const months = p.unit === "month" ? 1 : 12;
    const from = addMonths(p.from, -months);
    const end = addDays(p.from, -1);
    // By date, not by day count, so 31 March is not compared with 3 April.
    const to = partial ? addMonths(today, -months) : end;
    const label = p.unit === "month" ? monthPeriod(monthKey(from)).label : from.slice(0, 4);
    return { current, previous: { from, to: to > end ? end : to, label, unit: p.unit }, partial };
  }
  const to = addDays(p.from, p.unit === "week" && partial ? days - 7 : -1);
  const from = addDays(p.from, p.unit === "week" ? -7 : -days - 1);
  return { current, previous: { from, to, label: p.unit === "day" ? "the day before" : p.unit === "week" ? "the week before" : "the period before", unit: p.unit }, partial };
}

/* ───────── Single dates, for entries ───────── */

function validDate(y: number, m: number, d: number): string | null {
  const dt = new Date(y, m - 1, d);
  return dt.getMonth() === m - 1 && dt.getDate() === d ? toISODate(dt) : null;
}

/** Reads a day such as "yesterday", "last friday", "3 days ago", "12 March" or "2026-03-12". Days without a year are taken as past. */
export function findDate(text: string, today: string): { date: string; span: Span } | null {
  const s = text.toLowerCase();
  const hit = (re: RegExp, make: (m: RegExpExecArray) => string | null) => {
    const m = re.exec(s);
    const date = m && make(m);
    return date ? { date, span: { start: m.index, end: m.index + m[0].length } } : null;
  };
  const past = (mi: number, d: number, y?: string) => {
    if (y) return validDate(Number(y), mi + 1, d);
    const thisYear = validDate(Number(today.slice(0, 4)), mi + 1, d);
    return thisYear && thisYear > today ? validDate(Number(today.slice(0, 4)) - 1, mi + 1, d) : thisYear;
  };
  return (
    hit(/\b(?:on\s+)?(\d{4})-(\d{2})-(\d{2})\b/, (m) => validDate(+m[1], +m[2], +m[3])) ??
    hit(/\bday before yesterday\b/, () => addDays(today, -2)) ??
    hit(/\b(today|yesterday|tomorrow)\b/, (m) => addDays(today, m[1] === "today" ? 0 : m[1] === "tomorrow" ? 1 : -1)) ??
    hit(new RegExp(`\\b(${COUNT_RE})\\s+(day|week|month)s?\\s+ago\\b`), (m) => (m[2] === "month" ? addMonths(today, -count(m[1])) : addDays(today, -count(m[1]) * (m[2] === "week" ? 7 : 1)))) ??
    hit(new RegExp(`\\b(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_RE})\\b(?:,?\\s+(\\d{4}))?`), (m) => past(monthIndex(m[2]), +m[1], m[3])) ??
    hit(new RegExp(`\\b(?:on\\s+)?(${MONTH_RE})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?![.,]?\\d)(?:,?\\s+(\\d{4}))?`), (m) => past(monthIndex(m[1]), +m[2], m[3])) ??
    // Short day names ("sat", "sun") are ordinary words too, so they need "on" or "last" in front.
    hit(new RegExp(`\\b(?:(?:on|last|this)\\s+)(${DAY_RE})\\b|\\b(${DAYS.join("|")})\\b`), (m) => {
      const back = (parseDate(today).getDay() - dayIndex(m[1] ?? m[2]) + 7) % 7;
      return addDays(today, -(back === 0 && /last/.test(m[0]) ? 7 : back));
    }) ??
    null
  );
}
