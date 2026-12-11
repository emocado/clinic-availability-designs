# Clinic availability calendar designs

## Combined design (the default page)

Three roles, switched at the top right:

- **Doctor**: enters available times, not-available times, or both, per date. A date with nothing entered
  shows as "Input needed".
- **Patient**: picks a reason for the visit and a time window. The reason decides which doctors are needed;
  the app says whether they are all free, names any clash, and suggests the nearest time that works.
- **Admin**: edits the rules mapping each visit reason to the doctors it needs.

Doctor rows stay pinned on a 24-hour timeline (day or week view) while patient visits scroll underneath.
Times can be typed to the minute or set by dragging the bar on the timeline. Code: `src/planner/`.

## Earlier designs

Four working React designs for the same app: clinic staff set when they are in, and patients check
before they visit. Desktop first. Sample data only; the clinic and people are made up.

| # | Design | Leads with | Staff edit by |
|---|--------|------------|---------------|
| 1 | Ledger | One person, one month, hours in every cell | Side panel beside the month |
| 2 | Roster | Whole team, one week, hours as bars | Popover on their own row |
| 3 | Day board | Whole team, one day, shared time axis (dark) | Side panel for the chosen day |
| 4 | Profile | One person, next 14 days as a list | Two tabs: date exceptions, weekly hours |

Every design has a Patient view and a Staff view (switch at the top right). All four share one data
model (`src/lib/schedule.js`): weekly hours per person plus per-date exceptions
(not in, different hours, appointments only) with an optional note for patients.

## Run

```bash
npm install
npm run dev            # local dev server
npm run build          # static site in dist/
SINGLE=1 npm run build # one self-contained HTML file in dist-single/
```

## Layout

- `src/lib/` scheduling model, sample data, store (saved to localStorage)
- `src/components/shared.*` the date-exception form, weekly-hours editor and other shared controls
- `src/designs/` one `.jsx` and one `.css` per design

## Design skills

`.claude/skills/` holds the two skills used while designing: `impeccable` and `design-taste-frontend`
(tasteskill). The tasteskill `assets/` folder (38 MB of landing-page kit) is not committed; reinstall
it from https://github.com/Leonxlnx/taste-skill if you need it.
