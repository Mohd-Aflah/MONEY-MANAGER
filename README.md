<div align="center">
  <img src="public/Money-Manager-Logo.svg" alt="Money Manager Logo" width="128" height="128">
  
  # Money Manager

  **A fast, offline-first personal finance tracking application.**
</div>

## Features

- **Offline-first & private:** everything is stored on your device. No sign-up, no servers.
- **Accounts:** bank, savings, cash, e-wallets and credit cards (with limits and utilization). Balances are calculated from your transactions, and transfers move money between accounts.
- **Transactions:** income, expenses and transfers with categories, notes, search, filters by month/type/account/category, CSV export, and CSV import from a bank or another app with a preview and duplicate detection.
- **Budgets:** monthly limits per category or overall, with "left per day" guidance and alerts at 80% and 100%.
- **Bills:** recurring (weekly/monthly/quarterly/yearly) or one-time, reminders before the due date, mark-as-paid that records the expense and rolls the due date forward, payment history with undo.
- **Savings goals:** targets, deadlines, the monthly amount needed, deposits and withdrawals.
- **Split expenses (Splitwise-style):** friends and groups, split equally / by exact amounts / by percentage / by shares, per-friend and per-group balances, "simplified payments" (fewest transfers to settle a group), and settle-up records.
- **Reports:** income vs spending, net savings trend, category breakdown with month-over-month change.
- **Repeating:** salary, rent and transfers that record themselves on their date, catching up on any missed while the app was closed.
- **Notifications:** overdue/upcoming bills, budget warnings, money you owe. The mobile app can also send bill reminders as phone notifications.
- **App lock (mobile):** open with fingerprint, face or the phone's PIN.
- **Smart features, all on the device:** see [below](#smart-features).
- **Profiles:** separate data sets (e.g. personal and business), each with its own currency.
- **Backup:** JSON backup/restore, CSV export and a PDF report. Data from older versions of the app is migrated automatically.
- **Polish:** light/dark/auto theme, hide-amounts privacy mode, undo for deletes, mobile bottom navigation, installable PWA.

## Smart features

No server, API key or subscription. The logic is in [`shared/smart/`](shared/smart/) and runs in both apps.

| Feature | How it works |
| --- | --- |
| **Ask your money** | A planner turns a question into one call to 14 read-only tools; the app does the maths and shows what it was based on. Follow-ups such as "and last month?" keep the topic. |
| **Optional language model** (website) | When the rules can't place a question, Chrome's built-in model (Prompt API, desktop Chrome 148+) can pick the tool. It sees category and account names, never amounts, and its reply is limited by a JSON schema and checked. |
| **Category suggestions** | A naive Bayes classifier that learns from your own entries. It suggests nothing when unsure. |
| **Quick fill** | "coffee 4.50 yesterday" or "move 500 from checking to savings" fills in the form. |
| **Receipt scan** (website) | Text is read in the browser with Tesseract; you check the result before saving. |
| **Insights** | Month-end forecast, budget pace, unusual amounts and double entries, using medians rather than a trained model. |

**Measured, not guessed.** [`shared/smart.eval.ts`](shared/smart.eval.ts) holds the questions and notes used to score this, and CI runs them. On wording it had never seen, the planner got 47 of 63 questions right (75%) on its first run. Those misses were then fixed, so they now guard against regressions.

**Left out on purpose:** RAG (the data is structured, so exact queries beat text search), training a deep model (no user data is collected to train on) and letting a model do arithmetic.

## Development

The project is structured as a standard Vite React application.

### Prerequisites

- Node.js (v18 or higher)
- npm

### Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the development server:
   ```bash
   npm run dev
   ```
   The app will be available at `http://localhost:5173`.

3. Run the unit tests (money logic in `shared/`):
   ```bash
   npm test
   ```

4. Build for production:
   ```bash
   npm run build
   ```
   The output will be generated in the `dist` folder.

## Mobile app (iOS & Android)

A native React Native app built with Expo lives in [`mobile/`](mobile/README.md). It shares all money logic with this web app through [`shared/`](shared/), stores data on the device, and supports over-the-air updates with EAS Update. See [mobile/README.md](mobile/README.md) to run it and set up OTA.


## Privacy

Money Manager is designed with privacy in mind. There are no external databases, tracking analytics, or cloud syncs beyond what you manually export. Your data is yours.

---
**Developed by [mohd-aflah](https://aflah.xyz)**
