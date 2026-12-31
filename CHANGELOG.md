# Changelog

Notable changes to Money Manager, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

The website is published from `main` and has no version numbers of its own, so entries are dated by commit. Where a change came with a new version of the mobile app (`version` in `mobile/app.json`), that version is named.

## [Unreleased]

### Fixed

- Amounts grouped by lakhs are read correctly without decimals too. "1,00,000" was read as 100 and "1,23,456" as 123.456.
- CSV import reads amounts written with an abbreviation, such as "Rs.500", "Rs. 1,234.00" and "50.00 DR.". The first was read as 0.5; the other two could not be read, so their rows were skipped.
- If the list of profiles is lost or unreadable, the data saved for each profile is kept. Before, the app treated this as a first launch and wrote sample data over it (or the first version's data, where that was still on the device).
- Upgrading from the first version of the app now keeps each entry on its own account, keeps weekly, quarterly and yearly bills at their interval, and keeps a goal's deadline. Data that has already been migrated is not changed.

### Added

- Tests for saved data and backups (a full profile exactly as the app writes it), split sums, bill dates, budget limits and goal pace.
- `CHANGELOG.md`, `CONTRIBUTING.md` and `SECURITY.md`.

## 2026-12-30

### Added

- Support email in the footer of Settings and in the privacy policy.

### Changed

- Privacy policy: says that a later update check may include a short error message if the update system fails to start.

## 2026-12-29 (mobile 1.2.0)

### Added

- Smart features in both apps, all on the device: "Ask your money", quick fill, category suggestions and dashboard insights.
- Website: receipt scan in the browser, and an optional built-in Chrome model for questions the rules can't place.
- Accuracy tests for the smart features (`shared/smart.eval.ts`).
- Website: a "Get the app" section in Settings with a link to the newest Android APK, and a menu shortcut to it.
- An EAS build profile for a directly installable APK.
- Google Play listing text, icon, feature graphic and phone screenshots.

### Changed

- Privacy policy: says that the update check sends a random ID for each installation.

### Fixed

- Short money amounts on Android.
- Back from Notifications in the mobile app.
- Menu links to a page section were reset to the top of the page.

## 2026-12-25 (mobile 1.1.0)

### Added

- Repeating income, expenses and transfers (web and mobile).
- CSV import with preview, duplicate detection and undo (web and mobile).
- Undo after paying a bill (web).
- Mobile: app lock, bill reminders as phone notifications, theme choice and a privacy policy link.
- CI runs lint.

### Changed

- Expo packages updated to the current SDK 58 patches.

### Fixed

- Undo can no longer overwrite another profile or discard newer entries.
- Unreadable saved data is kept as a copy and reported, not silently replaced.
- Bills due on the 29th to 31st return to that day after a short month.
- Amounts typed as "12,50" or "1.234,50" are read correctly; yen has no decimals.
- Damaged backup records are skipped instead of breaking the app.
- A crash on one screen shows a retry page instead of a blank app.

## 2026-12-22 (mobile 1.0.0)

### Added

- Rebuilt website, with the money logic moved to `shared/` and covered by unit tests.
- Splitwise-style splitting, goals, reports, and bills with undo.
- Mobile app built with Expo SDK 58 in `mobile/`, linked to EAS for builds and over-the-air updates.

### Changed

- Backups are JSON files. Data the first version left in the browser is migrated on first launch.
- CI runs on `main`, `Working-branch` and `Prod-branch`.

### Removed

- Capacitor, unused packages and dead code.
- The first version's XML export and import.

## 2026-08-23

### Added

- First version of Money Manager: a website packaged for phones with Capacitor.
