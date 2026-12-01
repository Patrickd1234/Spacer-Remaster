# End-to-end tests (Playwright)

**Started:** 29 November 2026

Playwright drives the real app in Chromium against a **local** Supabase stack in Docker. It never touches the live project: the stack scripts never pass `--remote`, the config refuses a non-local address, and every test browser has requests to `*.supabase.co` blocked.

## 1. Status

| Area | Tests | State |
|---|---|---|
| Setup | test world, one saved sign-in per role | Written, not run yet (needs Docker) |
| Accounts | sign up + email confirmation, unconfirmed sign-in, weak password, sign in, wrong password, sign out, signed-out redirect, forgot/reset password, broken reset link | Written, not run yet |
| Onboarding | launch an organization from Welcome, Welcome/Launch closed to people in an organization | Written, not run yet |
| Roles | Create menu per role, home page per role | Written, not run yet |
| Invites, two-factor and recovery codes, Directory role editor | | Next |
| Departments, projects, tasks, subtasks, board/list, comments, history, sprints, holdups, Resolve, cross-department | | Planned |
| DMs and attachments, notifications, meetings and calendar, away status, General (announcements, directory, company calendar) | | Planned |
| Search, reports, scorecards, settings, profile, GitHub webhook | | Planned |
| CI job | | Planned |

## 2. One-time setup

1. Install and start **Docker Desktop**.
2. `npm run e2e:baseline` from `Spacer-app/`: copies the live schema (no data) into `e2e/stack/supabase/baseline/`. Read-only on live. Redo it after migrations are applied to live, and commit the result.
3. `npm run e2e:up`: starts the test stack (first run downloads the Supabase images, a few GB).

## 3. Running

| Command | Does |
|---|---|
| `npm run e2e` | All tests, headless. Starts the app on http://127.0.0.1:5174 itself |
| `npm run e2e:ui` | Playwright's UI: pick tests, watch them, time-travel through steps |
| `npm run e2e -- e2e/tests/auth` | One folder (or file) |
| `npm run e2e:report` | Opens the last HTML report (traces, screenshots and video of failures) |
| `npm run e2e:reset` | Rebuilds the test database from scratch (wipes test data) |
| `npm run e2e:down` | Stops the stack |

Studio for the test database: http://127.0.0.1:55323. Caught emails (Mailpit): http://127.0.0.1:55324.

## 4. How it fits together

### Why a baseline instead of the migrations

The repo's migrations can't build a database from nothing: the first five (the original MVP schema, `0001`–`0005`) were never committed, and some later ones check live-only data (for example `20261121090000_mfa_exempt_users` expects 16 redtech.inc accounts). So the test database starts from the live schema, then gets only the repo migrations live hasn't applied yet. That also means a new migration is tested before it reaches live.

`e2e/scripts/baseline.mjs` writes three committed files:

| File | Holds |
|---|---|
| `live_schema.sql` | `supabase db dump --remote`: public schema, no data |
| `live_extras.sql` | What that dump leaves out: triggers on `auth.users`, storage buckets and policies, realtime tables, the `rbac_*` role/permission rows |
| `applied_versions.txt` | Migration versions live has applied |

`e2e/scripts/stack.mjs` then builds `e2e/stack/supabase/migrations/` (baseline + pending repo migrations) and copies `supabase/functions/`, both gitignored, and runs the Supabase CLI with `--workdir e2e/stack`.

### How the test stack differs from live

| | Test stack | Why |
|---|---|---|
| CAPTCHA | Off (blank site key) | Turnstile can't be solved by a test |
| Auth emails | Caught by Mailpit | Tests follow the confirmation and reset links |
| App emails (Resend) | Not sent: no `RESEND_API_KEY` | Functions skip sending and carry on |
| Database webhooks | Skipped: no Vault secrets | Emails only; the in-app notification rows are still written |
| Cron jobs | Not scheduled | Tests call the functions they need |
| Rate limits | Raised | Tests sign in far more often than people |
| Ports | 55xxx, app on 5174 | Can run next to `npm run dev` and a normal `supabase start` |

### The test world

`e2e/setup/world.setup.js` runs first. It creates (once per database) organization **E2E Org** with departments **Engineering** and **Design**, launched through `launch_organization()` like the app does, and one account per role, all with the password in `e2e/support/world.js`:

| Key | Role |
|---|---|
| `owner` | Owner |
| `orgAdmin` | Organization Admin |
| `deptAdmin` | Department Admin, Engineering |
| `teamLead` | Team Lead, Engineering |
| `member` | Member, Engineering |
| `viewer` | Viewer, Engineering |
| `designer` | Member, Design |

Then it signs each in through the login page and saves the browser state to `e2e/.auth/<key>.json`.

## 5. Writing a test

- Import `test`, `expect`, `signIn`, `signedInAs` from `e2e/support/test.js`, not from `@playwright/test`, so the hosted-Supabase block applies.
- `signedInAs("member")` inside a `describe` starts its tests signed in.
- Arrange data with the `admin` fixture (service role, bypasses RLS); do the thing under test in the browser. `must(result, "what")` turns a Supabase error into a readable failure.
- Never change the seeded world (rename it, change roles). Create your own: `uniqueEmail("label")`, names with `Date.now()`.
- Find elements by role, label, placeholder or text, the way a person does. Material icon names are part of some buttons' text, so match labels with a regex or `hasText`.
- Emails: `waitForEmail(address, { subject })` and `verifyLink(message)` from `e2e/support/mail.js`.

## 6. Open items

- Not run yet: Docker isn't installed on the dev machine. Expect selector fixes on the first run.
- Seeding sets the Owner by updating the founder's membership to `super_admin` with the service role; if `memberships_guard_org_roles` refuses that, seed the Owner another way.
- CI: add a job that installs the Supabase CLI, runs `e2e:up`, then `e2e` (needs the committed baseline).
