---
name: spacer-verify
description: Check a Spacer change before calling it done or opening a PR. Runs the same checks as CI (unit tests, production build, lint, edge-function type check), dry-runs any new Supabase migration, and updates DEVELOPMENT_LOG.md and the topic doc. Use after changing code in Spacer-app, before a commit or PR, or when asked to "verify", "check" or "is this ready".
---

# Spacer verify

Spacer's checks, in the order CI runs them (`.github/workflows/ci.yml`). All
commands run from `Spacer-app/` unless noted.

## 1. See what changed

```bash
git status --short
git diff --stat
```

Decide which steps below apply: edge-function steps only if
`supabase/functions/` changed, migration steps only if `supabase/migrations/`
changed.

## 2. Unit tests (blocking in CI)

```bash
npm test
```

This is Node's built-in runner (`node --test "src/**/*.test.js"`), not Vitest or
Jest. Tests sit next to the code as `src/**/*.test.js`. To run one file:
`node --test src/taskReminders.test.js`. Report the pass count (for example
147/147). If new logic was added in a plain `.js` helper, it should have a test
beside it.

## 3. Production build (blocking in CI)

```bash
npm run build
```

Stop and fix if it fails.

## 4. Lint (not blocking in CI yet)

```bash
npx eslint <changed files>
npm run lint
```

The changed files should be clean. The project has older lint errors
(`test-subtasks.js` is a known one), so report new problems separately from the
existing baseline instead of fixing unrelated files.

## 5. Edge functions (only if `supabase/functions/` changed)

From `Spacer-app/supabase/functions`:

```bash
deno check --node-modules-dir=none --no-config */index.ts
```

If Deno isn't installed locally, say so; CI will run it.

## 6. Migrations (only if `supabase/migrations/` changed)

- Each new migration needs a matching rollback in `supabase/rollback/`.
- Dry-run only: `npx supabase db push --dry-run` (newer CLIs: add `--remote`).
  It should list exactly the new migrations. If an already-applied one shows as
  pending, or the remote has versions missing locally, stop and tell the user
  rather than repairing history.
- Never run a real `db push` without the user's explicit go-ahead.
- For read-only checks against the live database:
  `npx supabase db query --remote --read-only "<single-line SQL>"`
  (multi-line SQL fails on Windows).

## 7. Quick hygiene scan of the diff

- No secrets or service-role keys in `src/` (the browser only gets the anon key).
- No stray `console.log`; errors use `console.error`, guarded by
  `import.meta.env.DEV` where it's debug output.
- Supabase queries select explicit columns, not `select("*")`, on hot paths.

## 8. Update the docs in the same turn

- Add to `DEVELOPMENT_LOG.md` under today's `## YYYY-MM-DD` heading (create it
  if missing): what changed, then a `Checked:` line with the real results.
- Update the topic doc in `Spacer-app/docs/` when the change touches its area:
  `RBAC.md` for roles and permissions (status table and open items),
  `SECURITY_AND_FIXES_LOG.md` for security work.

## Report

End with a short report, using the same wording as the dev log:

```
Checked: npm test 147/147, vite build succeeds, ESLint clean on changed files
(baseline: 1 error in test-subtasks.js, 9 warnings), migration dry-run lists
only 20261119100000_task_keys. Not checked in a browser.
```

Say plainly what was not checked (for example the browser, or a migration that
hasn't been applied yet). Don't round a partial result up to "all good".
