import { useEffect, useRef, useState } from "react";
import { ArrowUp, Download } from "lucide-react";
import { exampleQuestions, HELP, planQuestion, runCall, type Call } from "@shared/smart/assistant";
import { useData } from "@/lib/store";
import { downloadLlm, llmState, planWithLlm, type LlmState } from "@/lib/llm";
import { Button, Card, Input, Page, PageHeader, useMoney } from "@/components/ui";

type Turn = { id: number; question: string; call: Call | null; byModel?: boolean };

export default function Ask() {
  const d = useData();
  const fmt = useMoney();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [llm, setLlm] = useState<LlmState>("none");
  const [progress, setProgress] = useState<number | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => void llmState().then(setLlm), []);
  useEffect(() => {
    if (turns.length) void end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, busy]);

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;
    setText("");
    let call = planQuestion(d, question, [...turns].reverse().find((t) => t.call)?.call ?? undefined);
    let byModel = false;
    if (!call && llm === "ready") {
      setBusy(true);
      call = await planWithLlm(d, question);
      byModel = !!call;
      setBusy(false);
    }
    setTurns((t) => [...t, { id: Date.now(), question, call, byModel }]);
  };

  const download = async () => {
    setProgress(0);
    const ok = await downloadLlm(setProgress);
    setProgress(null);
    setLlm(ok ? "ready" : "none");
  };

  return (
    <Page className="max-w-3xl">
      <PageHeader title="Ask your money" subtitle="Answers are worked out on this device from what you've recorded. Nothing is sent anywhere." />
      <div className="space-y-4" aria-live="polite">
        {turns.map((t) => <TurnView key={t.id} turn={t} answer={t.call ? runCall(d, t.call, fmt) : null} />)}
        {busy && <p className="text-sm text-[var(--c-muted)]">Thinking…</p>}
      </div>
      {!turns.length && (
        <div className="flex flex-wrap gap-2">
          {exampleQuestions(d).map((q) => (
            <Button key={q} size="sm" variant="secondary" onClick={() => void ask(q)}>{q}</Button>
          ))}
        </div>
      )}
      <form
        className="sticky bottom-0 flex gap-2 py-4 mt-4 bg-[var(--body-bg)]"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(text);
        }}
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="How much did I spend on groceries last month?" aria-label="Your question" maxLength={200} autoComplete="off" />
        <Button type="submit" icon={ArrowUp} disabled={!text.trim() || busy}>Ask</Button>
      </form>
      {llm === "downloadable" && (
        <Card className="flex flex-wrap items-center gap-3">
          <p className="text-[13px] text-[var(--c-muted)] flex-1 min-w-[220px]">Chrome can add a free AI model that runs on this computer, so more ways of asking are understood. It's a large one-time download.</p>
          <Button size="sm" variant="secondary" icon={Download} disabled={progress !== null} onClick={() => void download()}>
            {progress === null ? "Download model" : `Downloading ${Math.round(progress * 100)}%`}
          </Button>
        </Card>
      )}
      <div ref={end} />
    </Page>
  );
}

function TurnView({ turn, answer }: { turn: Turn; answer: ReturnType<typeof runCall> | null }) {
  return (
    <div className="space-y-2">
      <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[var(--c-accent)] px-4 py-2 text-sm text-white break-words">{turn.question}</p>
      <Card className="!p-4 sm:max-w-[85%]">
        <p className="text-[15px] font-medium text-[var(--c-text)]">{answer?.text ?? HELP}</p>
        {answer?.rows && (
          <dl className="mt-3 divide-y divide-[var(--c-divider)]">
            {answer.rows.map((r, i) => (
              <div key={i} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                <dt className="min-w-0 text-[var(--c-text)]">{r.label}{r.sub && <span className="ml-2 text-[12px] text-[var(--c-muted)]">{r.sub}</span>}</dt>
                <dd className="font-semibold tabular-nums text-[var(--c-text)] whitespace-nowrap">{r.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {answer && <p className="mt-2 text-[12px] text-[var(--c-muted)]">{answer.basis}{turn.byModel ? ". The AI model on your computer picked this calculation." : ""}</p>}
      </Card>
    </div>
  );
}
