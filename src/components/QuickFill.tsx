import { useRef, useState } from "react";
import { ScanLine, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { parseQuickAdd, type Draft } from "@shared/smart/quick-add";
import { parseReceipt } from "@shared/smart/receipt";
import { useData } from "@/lib/store";
import { Button, Input } from "./ui";

/** Fills the transaction form from a typed sentence or a receipt photo. Nothing is saved until the person presses Add. */
export function QuickFill({ onFill }: { onFill: (d: Partial<Draft>) => void }) {
  const d = useData();
  const [text, setText] = useState("");
  const [scan, setScan] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const fill = () => {
    if (!text.trim()) return;
    const draft = parseQuickAdd(d, text);
    if (!draft) return void toast.error("Include an amount, like “coffee 4.50”");
    onFill(draft);
    setText("");
  };

  const scanFile = async (f?: File) => {
    if (!f) return;
    setScan(0);
    try {
      const { readImageText } = await import("@/lib/ocr");
      const r = parseReceipt(d, await readImageText(f, setScan));
      if (!r.amount && !r.merchant) toast.error("Couldn't read this receipt. Try a sharper photo, taken straight on.");
      else {
        onFill({ type: "expense", note: r.merchant, ...(r.amount && { amount: r.amount }), ...(r.date && { date: r.date }), ...(r.categoryId && { categoryId: r.categoryId }) });
        toast.info(r.amount ? "Check the details against your receipt" : "Couldn't find the total. Please enter it.");
      }
    } catch {
      toast.error("The receipt reader couldn't load. Check your connection and try again.");
    } finally {
      setScan(null);
    }
  };

  return (
    <div className="rounded-xl bg-purple-500/10 p-3 space-y-2">
      <label htmlFor="quick-fill" className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--c-accent)]"><Sparkles className="h-3.5 w-3.5" /> Quick fill</label>
      <div className="flex gap-2">
        <Input
          id="quick-fill"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            fill();
          }}
          placeholder="coffee 4.50 yesterday"
          maxLength={160}
          autoComplete="off"
        />
        <Button variant="secondary" onClick={fill} disabled={!text.trim()}>Fill</Button>
      </div>
      <input ref={file} type="file" accept="image/*" className="hidden" aria-label="Receipt photo" onChange={(e) => (void scanFile(e.target.files?.[0]), (e.target.value = ""))} />
      <Button size="sm" variant="ghost" icon={ScanLine} disabled={scan !== null} onClick={() => file.current?.click()}>
        {scan === null ? "Scan a receipt" : scan === 0 ? "Getting ready…" : `Reading… ${Math.round(scan * 100)}%`}
      </Button>
    </div>
  );
}
