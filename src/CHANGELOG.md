# Changelog

Significant PowerScorePWA changes are recorded here.

This is a curated product/development changelog, not a replacement for Git history.

## [Unreleased]

### Added

- Platform Results Manager offers read-only grid previews for available and processed result files, including results, statuses, and registered lifter names.

- NMAA division teams support multiple point deductions with reasons in Registration. Team Standings and Summary show earned points, deductions, and final points, including negative totals and existing NMAA tie-breakers. Deductions persist in meet files; NMAA results exports include adjusted team totals.

- Importing a meet with an existing name creates a separate numbered copy (copy 1, copy 2, etc.) without replacing the existing meet.

- Registration Meets header now includes Import before Add, using the existing meet backup/export import workflow.
- Each meet row includes a Backup / Export icon between MeetID and Edit to save a complete portable backup of that meet.

- Click an All Attempts Competition round heading to activate it, highlight the round, and sort lifters by attempt weight and submission/entry time. Click again to restore normal sorting. The selection is saved per division; unknown legacy ties retain their existing order.

- Registration Divisions header exports the selected division as a website-importable `.psm` attachment for the regional director. Export blocks incomplete or non-five-pound results and checks THSPA/THSWPA name-based gender detection.

- Competition Report wall chart with current places, partial lift totals, and BO/SC/DQ lifters at the bottom, printed by weight class.
- Independent Top Places / All Places toggles for Individual Standings, Best Lifters, Best Lifts, and Summary, including print and copy output.

- Competition displays one working Send to LiveMeets button per THSPA/THSWPA division to the right of the weight-class tabs; NMAA buttons are hidden. Each upload sends only that division's current lifters and teams, including legacy scoring statistics, to its association website. Uploads require an explicit server success response and never retry automatically.
- Add Lifter now works with All Teams selected. New lifter rows include a team-name autocomplete selector limited to teams in the current division, with distinct B Team labels.
- Association-specific team-name autocomplete in Registration and Meet Wizard. Team lists refresh once per app load and persist locally for offline reuse.
- Double-click a Registration sidebar splitter to expand the panel above it to fit its rows, while preserving minimum space for the other panels.
- Meet backup/export/import workflow for complete portable meet files.
- Automatic browser persistence for normal user meets.
- Guided Meet Setup Wizard for first-time users.
- Normal Setup option that creates a meet and immediately places the new meet row into edit mode.
- New-record visibility behavior so newly-added Meet, Division, Team, and Lifter rows are brought into view.

### Changed

- Platform result previews default to ascending lifter number and support ascending/descending sorting from the Lifter # and Registered Lifter headings.

- Platform result previews omit the Round column and label best-lift weights Best Lift; all-attempt files retain the Attempt heading.

- Platform result previews use narrower, centered columns except for the left-aligned lifter name, and label the status column Lifter Status.

- Platform result previews combine weight and result into an Attempt cell with green (good), red (bad), or white (unspecified) backgrounds.

- Registration lists meets alphabetically by name, ignoring capitalization and sorting numbered copies naturally.

- Removed the duplicate Meet Backup / Transfer panel from Tools. Complete-meet backup/export and import are available in Registration.

- Individual Standings includes best squat, bench, and deadlift before Total in screen, print, and copy output.
- Tools section headings retain their expand/collapse interaction without the extra Expand/Collapse labels.

- Unified screen button sizes, section and dialog headers, table header colors, tab states, and focus indicators. MeetID uses the shared dialog and button styling; printed report styles remain independent.
- Restored the active Missing Results review button styling in its weight-class toolbar position.

- Meet add/edit rows now include an optional MeetID field. Saving normalizes letters to uppercase and checks the four-letter/four-digit format and duplicate IDs; blank leaves the ID unset.

- Platform MeetID is visible directly in its edit dialog; removed the separate View button.

- Moved Platform MeetID management from the Lifters header to a key icon before Edit on each meet row. Its dialog supports setting, generating, viewing, and copying the row's ID.

- Removed the three-digit body-weight shortcut and its Shortcut Help entry. Registration readiness badges now explain missing or invalid registration details on hover.

- Division-tab upload buttons now read Send To LiveMeets. Competition progress and missing-results controls sit at the right of the weight-class tabs.
- Registration edit fields still select text on focus, but subsequent clicks place the caret normally for detailed editing.

- Trial Competition layout places Live Meets upload controls inside wider division tabs. Set `LIVE_MEETS_IN_DIVISION_TABS` to false in main.ts to restore the previous placement.

- Registration division and team names now use bold styling to match meet and lifter names.

- Single-lifter and bulk-edit lifter numbers use typed numeric text fields without spinner controls; existing number validation remains in place.

- Registration row edits save automatically on Enter or leaving the row. Escape discards edits without prompting. Help and Registration Shortcut Help describe the behavior; Bulk Edit keeps its existing controls.

- Lifter editing now allows team reassignment using the division's teams, including when viewing a single team. Team-only changes are included in save/discard detection.

- Registration header counts now include meet, division, and team labels with singular/plural wording.

- Collapsed Meets/Divisions headings hide Add Meet, Meet Wizard, and Add Division until expanded.

- Registration's lifter Team Status column displays `BTeam` instead of `B` for extra lifters.

- Lifters header now shows division before team and centers the selection text across the full header width.

- New meet, division, team, and lifter entry rows scroll their list to the bottom when the row is outside the visible area, then focus the entry field.

- Escape cancels an untouched newly added meet, removes its placeholder record, and restores the previous selection. Verified that untouched division, team, and lifter entry rows also cancel on Escape.

- Replaced the setup text button with a chevron between Meets and Divisions. Collapsing hides only their data rows, retains both headings, and changes the chevron to expand. The splitter keeps its normal grip and auto-fit behavior.

- Restored the Registration splitter grip and double-click auto-fit. A separate Hide setup / Show setup control in the Teams header collapses and restores Meets and Divisions.

- Meet properties now share a single row in display and edit mode. Region uses a 1–6 dropdown with an unset option. Double-click the Registration divider (or press Enter/Space while focused) to collapse or restore Meets and Divisions.

- Registration now places Meets and Divisions above Teams and Lifters, with a shared resizable divider and a stacked layout on narrow screens. Meet rows use multiple lines and labeled edit fields; existing buttons are unchanged.
- Added optional host meet region to Registration, Meet Wizard, and Copy Meet. It is retained in saved/exported meets and sent to LiveMeets; older meets without a region continue to load.

- Removed spinner controls from body-weight entry fields in Registration, Bulk Edit, and Platform Issues.
- Team directories now load from `PowerScore.asmx/GetTeams` on all three association websites.
- Team-name autocomplete matches typed text anywhere in a name, case-insensitively.
- Meet Wizard defaults the date to today and starts with empty division/team lists. Matching Add buttons open focused entry rows; Enter continues filled-row entry, Enter on an empty row is ignored, Escape removes an empty row, and Enter outside a row advances to the next step. Step navigation discards blank rows.
- Meet Wizard step 4 now offers only Enter Lifters Manually and Set Up Meet Only; removed the PlatformManager Workflow lifter-entry option.
- Registration's Add Meet button now creates a meet directly in edit mode; an adjacent Meet Wizard button opens Guided Setup without a chooser screen.
- Tools page reorganized into collapsed/expandable tool panels.
- Runner Sheets and Expeditor Cards now contain their own Division selectors inside each tool.
- Tool headers simplified by removing summary/count text from collapsed headers.
- Meet Backup / Transfer help rewritten around user intent and step-by-step tasks.

### Fixed

- Parse `GetTeams` records as `TeamName,Region,Division,UILClass` separated by semicolons, using only team names for autocomplete. Versioned the directory cache to discard previously misparsed lists.
- Expeditor Card association logos now wait for image loading/decoding before print, eliminating intermittent missing logos in print preview/output.

## [2026-09-21] - Main UI stabilization

### Added

- Runner Sheet tool.
- Weight-class selection for Runner Sheets.
- Runner Sheet printing by selected weight class.
- BO/SC/DQ display behavior in Runner Sheets.
- Meet backup/recovery and transfer concepts integrated into the Tools workflow.

### Changed

- Registration left-side Meet/Division/Team layout refined and compacted.
- Registration sizing increased for readability at normal browser zoom.
- Meet and Division default panel heights adjusted to show the intended initial number of rows.
- Division and Team rows display lifter counts with improved spacing.
- Registration row typography normalized.
- Lifter header controls reorganized.
- Tools layout prepared for future utilities.

### Fixed

- Expeditor print timing issue that could intermittently omit the association logo.

## [2026-09-20] - Reports and Expeditor Cards

### Added

- Expeditor Cards tool.
- Association-specific logo support:
  - THSPA
  - THSWPA
  - NMAA
- Card selection by Weight Class, Team, and Lifter.
- Select All / Unselect All controls.
- Blank/test card printing.
- Optional declared first-attempt weights.
- Optional blank BWT, Lifter Number, and Weight Class.
- Optional association-logo omission.
- Optional dividing/cut line.
- Editable card title.
- Summary and Detail reporting refinements.
- Central non-Registration lifter-name suffix formatting.

### Changed

- Expeditor Card physical layout tuned for two cards on US Letter landscape.
- Registration information typography and alignment on cards refined.
- BWT alignment adjusted.
- Report copy/print behavior standardized.

## [2026-09-19] - Competition status behavior

### Changed

- BO, SC, and DQ keyboard-toggle behavior refined.
- Returning from SC/DQ now respects existing three-attempt failure state.
- Cycling a BO lifter's result to a successful result can return the lifter to Active when rule conditions permit.
- Three failed attempts continue to force BO.

### Fixed

- Competition hover guidance no longer suggests result editing when SC/DQ prevents editing.

## [2026-09-18] - Registration and competition workflow

### Added

- Consolidated Registration workflow centered on Meet -> Division -> Team -> Lifter.
- Inline row entry with Tab/Enter behavior.
- Automatic first Meet/Division/Team selection on load.
- Team-required lifter entry.
- Lifter inheritance of selected Division and Team.

### Changed

- Selected Meet information moved into the Meet section.
- Separate Meet Information area removed.
- Competition-class override behavior made persistent after manual selection.

## [2026-09-17] - PowerScorePWA direction

### Added

- Expanded unit coverage around scoring, rules, standings, weight classes, lifter registration, lifter editing, and status management.
- PlatformManager workflow integration and training support continued.

### Changed

- Project direction standardized around one PowerScorePWA codebase supporting Texas and New Mexico rather than separate application versions.

## Project background

PowerScorePWA is the web/PWA modernization of the original PowerScore Windows application first released in 1996.

The modernization goals are:

- preserve proven meet workflows;
- remove Windows-only deployment constraints;
- support offline meet operation;
- integrate with PlatformManager;
- keep results transfer compatible with association operations;
- improve maintainability through TypeScript and automated tests.

## Changelog guidance for Codex

When making a user-visible or architectural change, update the `Unreleased` section.

Add entries under the most appropriate heading:

```text
Added
Changed
Fixed
Removed
```

Do not add changelog entries for trivial formatting-only edits unless they materially affect the UI or behavior.

When a formal release is created, move the relevant `Unreleased` entries into a dated/versioned section rather than deleting them.
