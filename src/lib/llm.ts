import type { Data } from "@shared/types";
import { TOOLS, validateCall, type Call } from "@shared/smart/assistant";

/**
 * Optional language model for questions the built-in rules can't place. It is Chrome's own model
 * (Gemini Nano, Prompt API), which runs on the person's computer: free, no key, nothing uploaded.
 * It only chooses which calculation to run. It is given names of categories and accounts, never
 * amounts or transactions, and its reply is checked before use.
 */

type Session = { prompt(text: string, o?: { responseConstraint?: object; signal?: AbortSignal }): Promise<string>; destroy(): void };
type Api = {
  availability(o?: object): Promise<"unavailable" | "downloadable" | "downloading" | "available">;
  create(o?: object): Promise<Session>;
};
const api = () => (globalThis as { LanguageModel?: Api }).LanguageModel;
const LANG = { expectedInputs: [{ type: "text", languages: ["en"] }], expectedOutputs: [{ type: "text", languages: ["en"] }] };

export type LlmState = "none" | "downloadable" | "ready";

export async function llmState(): Promise<LlmState> {
  try {
    const a = await api()?.availability(LANG);
    return a === "available" ? "ready" : a === "downloadable" || a === "downloading" ? "downloadable" : "none";
  } catch {
    return "none";
  }
}

/** Starts Chrome's one-time model download. Must be called from a click. */
export async function downloadLlm(onProgress: (fraction: number) => void): Promise<boolean> {
  try {
    const s = await api()!.create({ ...LANG, monitor: (m: EventTarget) => m.addEventListener("downloadprogress", (e) => onProgress((e as ProgressEvent).loaded)) });
    s.destroy();
    return true;
  } catch {
    return false;
  }
}

const text = { type: "string", maxLength: 60 };
const SCHEMA = {
  type: "object",
  properties: { tool: { type: "string", enum: [...Object.keys(TOOLS), "none"] }, period: text, against: text, category: text, account: text, person: text, goal: text, bill: text, text },
  required: ["tool"],
  additionalProperties: false,
};

export async function planWithLlm(d: Data, question: string): Promise<Call | null> {
  if ((await llmState()) !== "ready") return null;
  const names = (list: { name: string }[]) => list.slice(0, 40).map((x) => x.name).join(", ") || "none";
  const system = [
    "You route questions about someone's personal finances to one tool. Reply with JSON only. Never answer the question yourself.",
    "Tools:", ...Object.entries(TOOLS).map(([k, v]) => `- ${k}: ${v}`), "- none: the question is not about their own recorded money, or asks for advice",
    `Expense categories: ${names(d.categories.filter((c) => c.type === "expense"))}`,
    `Accounts: ${names(d.accounts)}`, `People: ${names(d.people)}`, `Goals: ${names(d.goals)}`, `Bills: ${names(d.bills)}`,
    'Fill in only what the question mentions. "period" is a phrase such as "last month", "this year", "march" or "last 30 days". "text" is a shop or item to search for.',
  ].join("\n");
  const signal = AbortSignal.timeout(20_000);
  let session: Session | undefined;
  try {
    session = await api()!.create({ ...LANG, signal, initialPrompts: [{ role: "system", content: system }] });
    return validateCall(JSON.parse(await session.prompt(question.slice(0, 300), { responseConstraint: SCHEMA, signal })));
  } catch {
    return null;
  } finally {
    session?.destroy();
  }
}
