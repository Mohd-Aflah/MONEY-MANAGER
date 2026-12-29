import type { Data, ID } from "../types";
import { stem, tokens } from "./text";

/**
 * Suggests a category from a note with a naive Bayes classifier. It learns from the person's own
 * past entries, on the device, and starts from a small word list so it is useful on day one.
 */

const SEEDS: Record<ID, string> = {
  cat_salary: "salary payroll wages wage paycheck payslip employer bonus overtime",
  cat_freelance: "freelance invoice client project consulting contract gig upwork fiverr",
  cat_gifts_in: "gift birthday present eidi",
  cat_other_in: "refund cashback interest dividend reimbursement sold",
  cat_food: "restaurant lunch dinner breakfast coffee cafe starbucks mcdonalds kfc burger pizza sushi shawarma biryani snack takeaway takeout brunch bakery talabat deliveroo doordash zomato swiggy ubereats eats tea juice bar meal food subway dominos",
  cat_groceries: "grocery supermarket carrefour lulu walmart tesco aldi lidl costco spinneys vegetable fruit milk egg bread meat hypermarket safeway kroger",
  cat_transport: "uber taxi careem lyft ola bus metro train tram fuel petrol gas parking toll salik car ride cab diesel mechanic tyre transit",
  cat_shopping: "amazon noon clothes shoe shirt ikea headphone electronics mall zara nike jacket dress ebay furniture flipkart laptop watch jeans",
  cat_rent: "rent mortgage landlord maintenance housing apartment lease deposit",
  cat_utilities: "electricity water internet wifi phone mobile dewa etisalat du broadband heating sewage electric recharge utility",
  cat_health: "pharmacy doctor hospital clinic dentist medicine gym optician vitamin physio therapy dental fitness",
  cat_entertainment: "cinema movie concert game steam bowling theatre museum playstation xbox event festival party",
  cat_subscriptions: "netflix spotify youtube premium icloud subscription disney hulu chatgpt patreon membership adobe",
  cat_education: "course book tuition school university udemy exam class college coursera stationery textbook",
  cat_travel: "flight hotel airbnb visa airline booking trip luggage hostel airport emirates vacation holiday resort",
};

export type Suggestion = { categoryId: ID; confidence: number };
type Model = { docs: Map<ID, number>; counts: Map<ID, Map<string, number>>; totals: Map<ID, number>; vocab: Set<string>; exact: Map<string, Map<ID, number>> };

/** A person's own entry counts for more than a word from the list. */
const OWN_WEIGHT = 3;
/** Small, because with 15 or so categories a larger value drowns out a word that only one of them has. */
const SMOOTH = 0.02;
const cache = new WeakMap<Data, Partial<Record<"income" | "expense", Model>>>();
const noteKey = (s: string) => s.trim().toLowerCase();

function train(d: Data, type: "income" | "expense"): Model {
  const m: Model = { docs: new Map(), counts: new Map(), totals: new Map(), vocab: new Set(), exact: new Map() };
  const learn = (id: ID, list: string[], weight: number) => {
    const c = m.counts.get(id) ?? new Map<string, number>();
    for (const w of list) {
      c.set(w, (c.get(w) ?? 0) + weight);
      m.totals.set(id, (m.totals.get(id) ?? 0) + weight);
      m.vocab.add(w);
    }
    m.counts.set(id, c);
  };
  const cats = d.categories.filter((c) => c.type === type);
  for (const c of cats) {
    m.docs.set(c.id, 1);
    learn(c.id, [...tokens(c.name), ...(SEEDS[c.id]?.split(" ").map(stem) ?? [])], 1);
  }
  for (const t of d.transactions.slice(-3000)) {
    if (t.type !== type || !t.categoryId || !m.docs.has(t.categoryId) || !t.note) continue;
    m.docs.set(t.categoryId, m.docs.get(t.categoryId)! + 1);
    learn(t.categoryId, tokens(t.note), OWN_WEIGHT);
    const k = noteKey(t.note);
    const e = m.exact.get(k) ?? new Map<ID, number>();
    e.set(t.categoryId, (e.get(t.categoryId) ?? 0) + 1);
    m.exact.set(k, e);
  }
  return m;
}

export function suggestCategory(d: Data, note: string, type: "income" | "expense"): Suggestion | null {
  const byType = cache.get(d) ?? {};
  const m = (byType[type] ??= train(d, type));
  cache.set(d, byType);

  // The same note as before: go with what was picked then.
  const same = m.exact.get(noteKey(note));
  if (same) {
    const total = [...same.values()].reduce((s, v) => s + v, 0);
    const [id, n] = [...same].sort((a, b) => b[1] - a[1])[0];
    if (n / total > 0.5) return { categoryId: id, confidence: Math.max(0.9, n / total) };
  }
  const known = tokens(note).filter((w) => m.vocab.has(w));
  if (!known.length) return null;
  const docs = [...m.docs.values()].reduce((s, v) => s + v, 0);
  const scores = [...m.docs].map(([id, n]) => {
    const c = m.counts.get(id);
    let s = 0.3 * Math.log(n / docs);
    for (const w of known) s += Math.log(((c?.get(w) ?? 0) + SMOOTH) / ((m.totals.get(id) ?? 0) + SMOOTH * m.vocab.size));
    return [id, s] as const;
  }).sort((a, b) => b[1] - a[1]);
  if (!scores.length) return null;
  const top = scores[0][1];
  const confidence = 1 / scores.reduce((s, [, v]) => s + Math.exp(v - top), 0);
  // Better to suggest nothing than to be wrong half the time.
  return confidence >= 0.5 ? { categoryId: scores[0][0], confidence } : null;
}
