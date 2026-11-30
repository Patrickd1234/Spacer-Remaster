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

## Not decided yet

- The space background (stars, moon and planet arc behind every page, and in
  each board column) is still marked as a trial in `index.css`.
