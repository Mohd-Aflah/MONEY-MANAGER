import { createElement } from "react";
import { useTheme, radius } from "@/lib/theme";

export function DateField({ value, onChange, minimumDate }: { value: string; onChange: (iso: string) => void; minimumDate?: string }) {
  const t = useTheme();
  return createElement("input", {
    type: "date",
    value,
    min: minimumDate,
    "aria-label": "Date",
    onChange: (e: any) => e.target.value && onChange(e.target.value),
    style: { height: 48, borderRadius: radius.md, border: "none", background: t.input, color: t.text, fontSize: 16, padding: "0 14px", fontFamily: "inherit", colorScheme: t.bg === "#000000" ? "dark" : "light" },
  });
}
