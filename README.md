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
- **Profiles:** separate data sets (e.g. personal and business), each with its own currency.
- **Backup:** JSON backup/restore, CSV export and a PDF report. Data from older versions of the app is migrated automatically.
- **Polish:** light/dark/auto theme, hide-amounts privacy mode, undo for deletes, mobile bottom navigation, installable PWA.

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
