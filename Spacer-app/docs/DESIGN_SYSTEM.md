# Design system

The tokens every screen uses for text size, weight, corners, colour and depth.
They are defined in `tailwind.config.js` (names) and `src/index.css` (values per
mode). `src/designTokens.test.js` fails `npm test` when a component goes back to
pixel text sizes, bold weights or Tailwind's status/grey colours.

Step 1 of the "look more high end" plan (2026-11-30). Later steps: shared
building blocks and one page header, fewer project tabs, interaction polish.

## Type scale

Font size only: line height still comes from the element (`leading-*`).

| Class | Size | Use |
|---|---|---|
| `text-micro` | 10px | counters, avatar initials, tiny tags |
| `text-caption` | 11px | meta lines, timestamps, column counts |
| `text-small` | 12px | secondary text, chips, toolbar buttons |
| `text-ui` | 13px | default in dense UI: rows, cards, menus |
| `text-body` | 14px | reading text, form fields |
| `text-large` | 16px | emphasised body, small section titles |
| `text-title` | 18px | panel and dialog titles |
| `text-heading` | 20px | section headings |
| `text-display` | 24px | page titles |
| `text-hero` | 30px | big numbers, welcome and sign-in headings |

Tailwind's own `text-xs` … `text-2xl` are still fine (they sit on the same
sizes and add a line height). Icons (`material-symbols-outlined`) keep pixel
sizes: they aren't text.

## Weight

`font-medium` for labels and `font-semibold` for titles and emphasis. No
`font-bold`, `font-extrabold` or `font-black`: when everything is heavy, nothing
stands out.

## Corners

| Class | Radius | Use |
|---|---|---|
| `rounded`, `rounded-sm` | 4px | small tags |
| `rounded-md`, `rounded-lg` | 6px | buttons, inputs, menu items |
| `rounded-xl`, `rounded-custom` | 8px | cards, panels, menus |
| `rounded-2xl` | 12px | dialogs, large panels |
| `rounded-full` | — | pills, avatars, dots |

## Colour

Surfaces and text: `canvas`, `panel`, `raised`, `field`, `surface1`, `surface2`,
`line`, `line-strong`, `white` (the foreground; it flips in light mode), `soft`,
`muted`, `faint`. The dark-mode greys are neutral (they used to be olive).

Status roles, each switching to a deep ink in light mode:

| Role | Use | Examples |
|---|---|---|
| `danger` | overdue, errors, destructive | `text-danger`, `bg-danger/10`, `border-danger/30` |
| `danger-fill` | solid destructive buttons, count badges (white text) | `bg-danger-fill` |
| `warning` | waiting, at risk, high priority | `text-warning`, `bg-warning/15` |
| `success` | done, on track | `text-success`, `bg-success/10` |
| `info` | in progress, neutral notices | `text-info` |

Category colours (purple, pink, orange, teal, violet for tags, people and
charts) stay Tailwind hues; `index.css` gives them deep inks in light mode.

Lime (`accent`) marks the one main action on a screen and the current
selection. Selected navigation, project tabs and Settings sections use a tint
(`bg-accent/10 text-accent-ink`), not a solid fill.

## Depth

Only floating things get a shadow: `shadow-sm`/`shadow-md` for raised items such
as dragged cards, `shadow-lg`/`shadow-xl` for menus and popovers, `shadow-2xl` for
dialogs. Values are per mode (`--shadow-*` in `index.css`), so they show on the
dark canvas and stay soft on light.

Cards (`glass-card`) are a solid panel with a hairline border. Settings >
Appearance > Card style: Solid (default; stored as `glassmorphism: "soft"`),
Frosted (`"intense"`: the background shows through, blurred) or Flat (`"flat"`:
no hover change).

## Building blocks

Step 2 (2026-11-30). Shared components in `src/components/ui/` (import from
`./components/ui`); their classes and keyboard rules live in the pure
`uiClasses.js` (tested in `uiClasses.test.js`).

| Block | Use |
|---|---|
| `PageHeader` | The top of every app page: `title` (the page's h1), `meta` beside it, `description`, `actions` on the right, tabs as children. No in-page breadcrumb: the header bar shows where you are. |
| `Button` | `variant` primary (the one main action, lime), secondary, ghost or danger; `size` sm (32px) or md (36px); `icon`, `isLoading`, `to` for links. |
| `IconButton` | Square icon-only button; `label` is its accessible name and tooltip. |
| `Tabs` | The tab row under a page title: lime underline on the selected tab, arrow keys between tabs, `end` slot outside the tab list. `overflow` tabs go under a "More" menu; the one picked from it shows in the row while it's open. |
| `SegmentedControl` | A few exclusive options side by side (radio group). |
| `Chip` | On/off filter chip with an optional count. |
| `Menu` | The ⋯ button with a short list of options (toggles, danger items); `triggerLabel` makes it a text button ("More ▾"). |
| `Dialog` | Centred dialog: Escape/backdrop/close button, focus moves in, stays in, and returns. `footer` for the buttons. |
| `EmptyState` | Nothing to show (or failed to load with `isError`), with an optional action. |

Using them so far: page headers on Tasks, Notifications, Settings, Reports,
Department, the project page and the General Space pages; tabs on Tasks,
Department and the project page; the Reports scope switch; Notifications'
chips, ⋯ menu and empty/error states; the dashboard panel messages; the delete
project confirmation and the General Space dialogs. Other screens move over as
they're touched.

## Project page

Step 3 (2026-11-30).

- Tabs: Summary, Orbit, Departments (projects shared by several departments),
  Timeline, Resolve and Sprint in the row; Public Files, Members and Messages
  under "More". Names unchanged (the user's decision in `PROJECT_WORKFLOW.md`).
  To move a tab, move it between `items` and `overflow` in `project_page.jsx`.
- One filter bar (`tasks/views/TaskViewToolbar.jsx`) on the board, the list
  and the timeline, with the same state: search, assignee, status, priority,
  quick filters and the department filter on shared projects. The timeline
  leaves out Board/List, grouping, sorting and saved views (`isTimeline`; a
  saved view also sets those). Its rows show only the tasks the filters let
  through; the tiles, key dates and insights stay project-wide. With nothing
  let through it says so and offers Clear filters. F focuses the search on
  both tabs; B and L only on Orbit.

## Loading and motion

Step 4 (2026-11-30).

- Loading: grey outlines in the shape of what's coming (`Skeleton`,
  `SkeletonRows` in `components/ui/Skeleton.jsx`), with one hidden "Loading…"
  status for screen readers. Used on Notifications, the bell panel, Reports'
  workload chart, the department scorecard and Profile. The planet loader stays
  for the whole-app start-up and inside buttons while something saves.
- Motion: `animate-pop-in` (menus, popovers: 120ms), `animate-rise-in`
  (dialogs: 180ms) and `animate-fade-in` (backdrops), always as `motion-safe:`
  so people who ask for less motion don't get them; Settings > Animations >
  None also stops them.
- The floating Messages button is a quiet surface with a lime icon, so solid
  lime stays for the main action on each screen.
- Already in place before this step: editing status, assignee and due date in
  the list view, and Ctrl K actions (create a task, project or meeting; go to
  any page).

## Theme switch

2026-12-01. A sun / moon button in the header bar (`partials/ThemeToggle.jsx`,
between search and the bell) switches between dark and light on every app page.
It saves to the account like Settings > Appearance > Colour Theme, which still
has the choice too; if saving fails, the theme switches back and a notice says
so. Its label says what it will do ("Switch to light mode"); the rule is in the
pure `partials/themeChoice.js` (tested).

## Space background

The space background (stars, moon, planet arc, see-through starry sidebar) shows
behind every page, and board columns and Home's My Orbit panel
(`.orbit-column`) have their moon-and-stars backdrop (restored 2026-12-02 at the
user's request, after a day of showing it on the sign-in pages only).

Home (`/`) and the sign-in / getting-started pages (`/login`, `/signup`,
`/forgot-password`, `/reset-password`, `/accept-invite`, `/welcome`, `/launch`,
`/onboarding`) show it in full in dark mode. Every other page shows only the
big moon: no stars, twinkle, glow, planet, ring or rocks, a plain sidebar and
plain board columns (the user's call, 2026-12-02). Light mode is daytime, so
every page, Home and the sign-in pages included, shows only the moon there.

- `main.jsx` adds `orbit-app` to `<body>` at startup; nothing removes it.
  Every space rule in `index.css` is scoped to `body.orbit-app`.
- `src/spaceBackdrop.js` lists the full-design pages (`showsFullSpace`,
  tested in `spaceBackdrop.test.js`); `SpaceDimSync` in `App.jsx` sets
  `orbit-dim` on `<body>` for every other page.
- The moon's seven layers (craters, highlight, disc) live in one variable,
  `--space-moon`, used in the full design and alone under `body.orbit-dim`.
