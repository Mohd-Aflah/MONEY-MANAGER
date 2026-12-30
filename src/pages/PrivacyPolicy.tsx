import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

const SECTIONS: [string, React.ReactNode][] = [
  ["Your data stays on your device", "Money Manager is offline-first. Your accounts, transactions, budgets, bills, savings goals, friends and split expenses are stored only in your browser's (or the app's) local storage. We don't run servers that receive your financial data."],
  ["No accounts, no tracking", "You don't sign up, and the app doesn't use advertising trackers or analytics that collect your financial information."],
  ["Friends and split expenses", "Names and optional contact details you enter for friends are saved locally and used only to label shared expenses. Nothing is sent to them."],
  ["App lock and notifications", "If you turn on app lock, your phone checks your fingerprint, face or PIN itself and only tells the app whether it matched. Bill reminders are scheduled on your phone and don't pass through a server."],
  ["App updates", "The mobile app checks Expo's update service for new versions. That request includes technical details such as the app version, the platform and a random ID for that installation, never anything you entered. If the update system itself fails to start, a later check may also include a short technical error message about that failure."],
  ["Smart features", "Suggested categories, insights, forecasts and Ask your money are worked out on your device. Receipt photos on the website are read in your browser and never uploaded; the reader itself is downloaded from a public file host (jsDelivr) the first time, which sees your IP address like any website does. If you choose to download Chrome's built-in AI model, Chrome gets it from Google and runs it on your computer."],
  ["Files you import", "Bank or CSV files you import are read on your device and aren't uploaded."],
  ["Backups and exports", "When you download a backup, CSV or PDF report, the file is created on your device. Where you keep or share it is up to you — treat it like any other financial document."],
  ["Deleting your data", "Erase a profile's data from Settings → Backup & export, delete a profile, or clear the app's storage in your browser or phone settings. Deleted data can't be recovered unless you kept a backup."],
  ["Changes", "If this policy changes, the updated version will be published on this page with a new date."],
];

export default function PrivacyPolicy() {
  return (
    <div className="min-h-[100dvh] overflow-y-auto" style={{ background: "var(--body-bg)" }}>
      <div className="max-w-2xl mx-auto px-5 py-10 text-[var(--c-text)]">
        <Link href="/settings" className="inline-flex items-center gap-1 text-sm text-[var(--c-muted)] hover:text-[var(--c-text)] mb-6"><ArrowLeft className="h-4 w-4" /> Back to app</Link>
        <h1 className="text-3xl font-bold tracking-tight">Privacy policy</h1>
        <p className="text-sm text-[var(--c-muted)] mt-1 mb-8">Last updated: December 2026</p>
        <div className="space-y-7">
          {SECTIONS.map(([h, p]) => (
            <section key={h}>
              <h2 className="text-lg font-semibold mb-1.5">{h}</h2>
              <p className="text-[15px] leading-relaxed text-[var(--c-muted)]">{p}</p>
            </section>
          ))}
          <section>
            <h2 className="text-lg font-semibold mb-1.5">Contact</h2>
            <p className="text-[15px] leading-relaxed text-[var(--c-muted)]">
              Questions? Write to <a href="mailto:support@aflah.xyz" className="text-[var(--c-accent)] hover:underline">support@aflah.xyz</a> or visit <a href="https://aflah.xyz" className="text-[var(--c-accent)] hover:underline">aflah.xyz</a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
