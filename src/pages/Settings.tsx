import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Sun, Moon, Monitor, Download, Upload, FileText, FileSpreadsheet, Trash2, Sparkles, Plus, Pencil, Check, Smartphone, Shield, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import type { Category, CategoryType } from "@shared/types";
import { useStore, commit, replaceData, emptyData, demoData, createProfile, renameProfile, deleteProfile, switchProfile } from "@/lib/store";
import { applyTheme, getStoredTheme, type Theme } from "@/lib/theme";
import { usePrivacy } from "@/lib/PrivacyContext";
import { removeCategory } from "@shared/finance";
import { CURRENCIES, PALETTE, uid } from "@shared/format";
import { downloadFile, transactionsCsv, backupJson, parseBackup, pdfReport } from "@/lib/export";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { ANDROID_APK_URL } from "@/lib/links";
import { Page, PageHeader, Card, Button, IconButton, Modal, Field, Input, Select, Segmented, Toggle, ColorPicker, IconBadge, ICONS, Badge, confirmDialog } from "@/components/ui";
import { cn } from "@/lib/utils";

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="mb-4 scroll-mt-4">
      <h2 className="text-base font-semibold text-[var(--c-text)]">{title}</h2>
      {description && <p className="text-[13px] text-[var(--c-muted)] mt-0.5">{description}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-t border-[var(--c-divider)] first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--c-text)]">{label}</p>
        {hint && <p className="text-[12px] text-[var(--c-muted)]">{hint}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  );
}

const FAQ = [
  ["Where is my data stored?", "Only on this device, in your browser's storage. Nothing is uploaded. Use Backup regularly so you can restore it on another device or after clearing your browser."],
  ["How are account balances calculated?", "Each account starts from the balance you entered, then every income, expense and transfer you record is applied. Editing an account's balance shifts its starting point without changing your transactions."],
  ["How does splitting work?", "Add friends, optionally put them in groups, then add shared expenses and choose how to split them: equally, by exact amounts, by percentage or by shares. Balances update instantly, and 'Simplified payments' shows the fewest transfers that settle a group."],
  ["Do split expenses affect my account balances?", "No — split expenses only track who owes whom. If you want your own share in your spending reports, add it as a normal expense too."],
  ["Can transactions repeat by themselves?", "Yes. Choose a repeat when you add a transaction, or use the Repeating page. Each one is recorded on its date, and any missed while the app was closed are filled in the next time you open it."],
  ["Can I import from my bank?", "Yes. Download a CSV file from your bank, then use Import on the Transactions page. You see a preview first, and anything already recorded is left out."],
  ["What are profiles?", "Separate sets of data — for example Personal and Business — each with its own currency, accounts and settings. Switch between them from the menu."],
  ["What happens when I mark a bill as paid?", "You can record it as an expense on an account; recurring bills then move to their next due date. Undo the last payment from the bill's history."],
];

export default function Settings() {
  const { data: d, profiles, activeId } = useStore();
  const s = d.settings;
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const { canInstall, isInstalled, installApp } = usePwaInstall();
  const [theme, setTheme] = useState<Theme>(getStoredTheme());
  const [name, setName] = useState(s.userName);
  const [catType, setCatType] = useState<CategoryType>("expense");
  const [editingCat, setEditingCat] = useState<Category | "new" | null>(null);
  const [profileModal, setProfileModal] = useState<{ id?: string; name: string } | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const activeProfile = profiles.find((p) => p.id === activeId)!;

  useEffect(() => setName(s.userName), [s.userName, activeId]);
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const setSetting = <K extends keyof typeof s>(k: K, v: (typeof s)[K]) => commit((dd) => void (dd.settings[k] = v));

  const onImport = async (file: File) => {
    try {
      const data = parseBackup(await file.text());
      const ok = await confirmDialog({
        title: "Restore this backup?",
        message: `It contains ${data.transactions.length} transactions and ${data.accounts.length} accounts. Everything currently in the “${activeProfile.name}” profile will be replaced.`,
        confirmText: "Restore",
        danger: true,
      });
      if (!ok) return;
      replaceData(data);
      toast.success("Backup restored");
    } catch (e: any) {
      toast.error("Couldn't import that file", { description: e?.message ?? "It doesn't look like a valid backup." });
    }
  };

  const eraseAll = async () => {
    const ok = await confirmDialog({ title: `Erase “${activeProfile.name}”?`, message: "All accounts, transactions, budgets, bills, goals and split data in this profile will be permanently deleted. Download a backup first if you might need it.", confirmText: "Erase everything", danger: true });
    if (ok) {
      replaceData(emptyData({ currency: s.currency, userName: s.userName }));
      toast.success("Profile data erased");
    }
  };

  const loadDemo = async () => {
    const ok = await confirmDialog({ title: "Load sample data?", message: `This replaces everything in “${activeProfile.name}” with demo data so you can explore the app.`, confirmText: "Load demo", danger: true });
    if (ok) {
      replaceData(demoData({ currency: s.currency, userName: s.userName }));
      toast.success("Demo data loaded");
    }
  };

  const removeProfile = async (id: string) => {
    const p = profiles.find((x) => x.id === id);
    const ok = await confirmDialog({ title: `Delete profile “${p?.name}”?`, message: "All of its data will be permanently deleted from this device.", confirmText: "Delete profile", danger: true });
    if (ok) deleteProfile(id);
  };

  const cats = d.categories.filter((c) => c.type === catType);

  return (
    <Page className="max-w-3xl">
      <PageHeader title="Settings" />

      <Section id="profile" title="You" description="Shown on the dashboard and in split expenses.">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Your name">
            <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() !== s.userName && setSetting("userName", name.trim() || "You")} maxLength={40} />
          </Field>
          <Field label="Currency" hint="Changes the symbol only — amounts aren't converted.">
            <Select value={s.currency} onChange={(e) => setSetting("currency", e.target.value)}>
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
            </Select>
          </Field>
        </div>
      </Section>

      <Section id="appearance" title="Appearance & privacy">
        <Row label="Theme">
          <Segmented
            size="sm"
            value={theme}
            onChange={(t) => {
              setTheme(t);
              applyTheme(t);
            }}
            options={[
              { value: "light", label: <span className="inline-flex items-center gap-1"><Sun className="h-3.5 w-3.5" />Light</span> },
              { value: "dark", label: <span className="inline-flex items-center gap-1"><Moon className="h-3.5 w-3.5" />Dark</span> },
              { value: "system", label: <span className="inline-flex items-center gap-1"><Monitor className="h-3.5 w-3.5" />Auto</span> },
            ]}
          />
        </Row>
        <Row label="Hide amounts" hint="Masks every amount — handy in public. Also on the eye icon at the top.">
          <Toggle checked={isPrivacyMode} onChange={togglePrivacyMode} label="Hide amounts" />
        </Row>
      </Section>

      <Section id="notifications" title="Reminders">
        <Row label="In-app notifications" hint="Bill reminders, budget alerts and split balances.">
          <Toggle checked={s.notifications} onChange={(v) => setSetting("notifications", v)} label="Notifications" />
        </Row>
        <Row label="Remind me about bills" hint="Days before the due date.">
          <Select value={s.reminderDays} onChange={(e) => setSetting("reminderDays", Number(e.target.value))} className="w-36 h-9 text-[13px]">
            {[1, 2, 3, 5, 7, 14].map((n) => <option key={n} value={n}>{n} day{n > 1 ? "s" : ""} before</option>)}
          </Select>
        </Row>
      </Section>

      <Section id="profiles" title="Profiles" description="Keep separate finances (e.g. personal and business) apart. Each profile has its own data and currency.">
        <div className="space-y-2">
          {profiles.map((p) => (
            <div key={p.id} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 border", p.id === activeId ? "border-[var(--c-accent)] bg-purple-500/5" : "border-[var(--c-divider)]")}>
              <span className="flex-1 font-medium text-sm text-[var(--c-text)] truncate">{p.name}</span>
              {p.id === activeId ? <Badge tone="accent"><Check className="h-3 w-3" /> Active</Badge> : <Button size="sm" variant="secondary" onClick={() => switchProfile(p.id)}>Switch</Button>}
              <IconButton icon={Pencil} label={`Rename ${p.name}`} onClick={() => setProfileModal({ id: p.id, name: p.name })} />
              {profiles.length > 1 && <IconButton icon={Trash2} label={`Delete ${p.name}`} onClick={() => removeProfile(p.id)} className="hover:!text-rose-500" />}
            </div>
          ))}
        </div>
        <Button variant="secondary" icon={Plus} className="mt-3" onClick={() => setProfileModal({ name: "" })}>New profile</Button>
      </Section>

      <Section id="categories" title="Categories">
        <div className="flex items-center justify-between gap-2 mb-3">
          <Segmented size="sm" value={catType} onChange={setCatType} options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }]} />
          <Button size="sm" icon={Plus} onClick={() => setEditingCat("new")}>Add</Button>
        </div>
        <div className="grid sm:grid-cols-2 gap-2">
          {cats.map((c) => (
            <button key={c.id} onClick={() => setEditingCat(c)} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-[var(--c-surface-2)]/60 text-left transition">
              <IconBadge icon={c.icon} color={c.color} size={32} />
              <span className="flex-1 text-sm text-[var(--c-text)] truncate">{c.name}</span>
              <span className="text-[11px] text-[var(--c-dim)]">{d.transactions.filter((t) => t.categoryId === c.id).length}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section id="data" title="Backup & export" description="Your data never leaves this device unless you export it.">
        <div className="grid sm:grid-cols-2 gap-2">
          <Button variant="secondary" icon={Download} onClick={() => downloadFile(`money-manager-backup-${activeProfile.name.replace(/\W+/g, "-").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`, backupJson(d, activeProfile.name), "application/json")}>Download backup</Button>
          <Button variant="secondary" icon={Upload} onClick={() => fileRef.current?.click()}>Restore from backup</Button>
          <Button variant="secondary" icon={FileSpreadsheet} disabled={!d.transactions.length} onClick={() => downloadFile("transactions.csv", transactionsCsv(d, [...d.transactions].sort((a, b) => b.date.localeCompare(a.date))), "text/csv")}>Export transactions (CSV)</Button>
          <Button variant="secondary" icon={FileText} onClick={() => pdfReport(d, activeProfile.name).catch(() => toast.error("Couldn't create the PDF"))}>Monthly PDF report</Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImport(f);
            e.target.value = "";
          }}
        />
        <div className="mt-4 pt-4 border-t border-[var(--c-divider)] flex flex-wrap gap-2">
          <Button variant="ghost" icon={Sparkles} onClick={loadDemo}>Load demo data</Button>
          <Button variant="danger" icon={Trash2} onClick={eraseAll}>Erase this profile's data</Button>
        </div>
      </Section>

      <Section id="install" title="Get the app">
        {(canInstall || isInstalled) && (
          <Row label={isInstalled ? "Web app installed" : "Install the web app"} hint="Works offline and opens like a native app.">
            {isInstalled ? <Badge tone="success">Installed</Badge> : <Button size="sm" icon={Smartphone} onClick={installApp}>Install</Button>}
          </Row>
        )}
        <Row label="Android app" hint="Android 7 or newer. Your phone may ask you to allow installs from your browser. To bring this data over, download a backup here and restore it in the app.">
          <a href={ANDROID_APK_URL} className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl text-[13px] font-semibold whitespace-nowrap text-white bg-[var(--c-accent)] hover:bg-[var(--c-accent-solid)] transition">
            <Download className="h-4 w-4" /> Download APK
          </a>
        </Row>
      </Section>

      <Section id="faq" title="Help & FAQ">
        <div className="divide-y divide-[var(--c-divider)]">
          {FAQ.map(([q, a], i) => (
            <div key={q}>
              <button className="w-full flex items-center justify-between gap-3 py-3 text-left text-sm font-medium text-[var(--c-text)]" onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>
                {q}
                <ChevronDown className={cn("h-4 w-4 text-[var(--c-muted)] transition-transform", openFaq === i && "rotate-180")} />
              </button>
              {openFaq === i && <p className="pb-3 text-[13px] text-[var(--c-muted)] leading-relaxed">{a}</p>}
            </div>
          ))}
        </div>
      </Section>

      <div className="text-center text-[12px] text-[var(--c-dim)] py-4 space-y-1">
        <Link href="/privacy" className="inline-flex items-center gap-1 hover:text-[var(--c-text)]"><Shield className="h-3.5 w-3.5" /> Privacy policy</Link>
        <p>Money Manager · by <a href="https://aflah.xyz" target="_blank" rel="noreferrer" className="hover:text-[var(--c-text)]">mohd-aflah</a></p>
        <p>Support: <a href="mailto:support@aflah.xyz" className="underline underline-offset-2 hover:text-[var(--c-text)]">support@aflah.xyz</a></p>
      </div>

      {editingCat && <CategoryForm cat={editingCat === "new" ? null : editingCat} type={catType} onClose={() => setEditingCat(null)} />}
      {profileModal && (
        <ProfileForm
          init={profileModal}
          currency={s.currency}
          onClose={() => setProfileModal(null)}
        />
      )}
    </Page>
  );
}

function ProfileForm({ init, currency: defaultCurrency, onClose }: { init: { id?: string; name: string }; currency: string; onClose: () => void }) {
  const [name, setName] = useState(init.name);
  const [currency, setCurrency] = useState(defaultCurrency);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    if (!name.trim()) return setError("Name the profile");
    if (init.id) renameProfile(init.id, name.trim());
    else {
      createProfile(name.trim(), currency);
      toast.success(`Switched to “${name.trim()}”`);
    }
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={init.id ? "Rename profile" : "New profile"} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>{init.id ? "Save" : "Create"}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Profile name" error={error}><Input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="e.g. Business" maxLength={30} data-autofocus /></Field>
        {!init.id && (
          <Field label="Currency">
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
            </Select>
          </Field>
        )}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function CategoryForm({ cat, type, onClose }: { cat: Category | null; type: CategoryType; onClose: () => void }) {
  const { data: d } = useStore();
  const [name, setName] = useState(cat?.name ?? "");
  const [color, setColor] = useState(cat?.color ?? PALETTE[0]);
  const [icon, setIcon] = useState(cat?.icon ?? "circle");
  const [error, setError] = useState<string | null>(null);
  const t = cat?.type ?? type;
  const save = () => {
    const n = name.trim();
    if (!n) return setError("Name the category");
    if (d.categories.some((c) => c.id !== cat?.id && c.type === t && c.name.toLowerCase() === n.toLowerCase())) return setError("That category already exists");
    commit((dd) => {
      if (cat) {
        const c = dd.categories.find((x) => x.id === cat.id);
        if (c) Object.assign(c, { name: n, color, icon });
      } else dd.categories.push({ id: "cat_" + uid(), name: n, type: t, color, icon });
    });
    onClose();
  };
  const remove = async () => {
    if (!cat) return;
    const used = d.transactions.filter((x) => x.categoryId === cat.id).length;
    const ok = await confirmDialog({ title: `Delete “${cat.name}”?`, message: used ? `${used} transaction${used > 1 ? "s" : ""} will become uncategorized, and any budget for it is removed.` : undefined, confirmText: "Delete", danger: true });
    if (!ok) return;
    commit((dd) => removeCategory(dd, cat.id));
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={cat ? "Edit category" : `New ${t} category`}
      footer={<>{cat && <Button variant="danger" icon={Trash2} onClick={remove} className="mr-auto">Delete</Button>}<Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="flex items-end gap-3">
          <IconBadge icon={icon} color={color} size={44} />
          <Field label="Name" error={error} className="flex-1"><Input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} maxLength={30} data-autofocus /></Field>
        </div>
        <Field label="Color"><ColorPicker value={color} onChange={setColor} colors={PALETTE} /></Field>
        <div>
          <span className="block text-[12px] font-semibold text-[var(--c-muted)] mb-1.5">Icon</span>
          <div className="grid grid-cols-8 gap-1.5">
            {Object.entries(ICONS).map(([k, I]) => (
              <button key={k} type="button" aria-label={k} onClick={() => setIcon(k)} className={cn("h-9 rounded-lg flex items-center justify-center transition", icon === k ? "bg-purple-500/20 text-[var(--c-accent)] ring-1 ring-[var(--c-accent)]" : "bg-[var(--c-surface-2)]/60 text-[var(--c-muted)] hover:text-[var(--c-text)]")}>
                <I className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
