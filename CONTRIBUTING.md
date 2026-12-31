# Contributing

Thanks for helping. Money Manager keeps people's own money records on their devices, so one rule comes first: **a change must never lose or misread data that is already saved or backed up.**

## Setup

You need Node.js and npm. CI uses Node 22; the commands below were also run with Node 24.

```bash
npm ci
```

The mobile app has its own packages:

```bash
cd mobile
npm ci
```

To run either app while you work, see [README.md](README.md#quick-start) and [mobile/README.md](mobile/README.md#run-it).

## Checks

CI (`.github/workflows/ci.yml`) runs these. Run them before you open a pull request.

In the repo root:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

In `mobile/`:

```bash
npx tsc --noEmit
npx expo export --platform android --platform ios --output-dir /tmp/expo-export
```

The export only checks that the app bundles. It needs no phone, emulator or Expo account, and any folder outside the repo will do for `--output-dir`.

## Where things are

- `shared/`: all the money logic (balances, budgets, bills, goals, splitting, saving, backup, CSV, smart features), used by both apps. Its tests are `shared/*.test.ts`.
- `src/`: the website.
- `mobile/`: the Expo app.

## Changes

- Money logic goes in `shared/`, with a test. For a bug, write the test first and see it fail.
- A change to how data is saved (`shared/store-core.ts`, `normalize` and `migrateLegacy` in `shared/data.ts`), to the backup file (`shared/backup.ts`) or to a calculation needs a test showing that data saved by the current version still opens and gives the same figures. `shared/invariants.test.ts` holds a full saved profile for this.
- Tests must run offline, with no API keys or network.
- If you change the question planner or the category suggestions, read the note at the top of `shared/smart.eval.ts` first. New wording is scored on its first run, before the rules are tuned for it.
- Write notable changes under "Unreleased" in [CHANGELOG.md](CHANGELOG.md).

## Security

Please don't report a security problem in a public issue. See [SECURITY.md](SECURITY.md).
