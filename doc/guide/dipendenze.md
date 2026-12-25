# Dependencies

The record WORKFLOW.md rule 8 compares against at the start of every session.

**Last audit: 2026-12-25** · npm (`npm ci`, then `npm audit`) · Next.js 16.4.6 · **0 advisories.**

## Open advisories

None.

| Package | Version | Direct or transitive | Dev only | Severity | First fixed version | Decision | Date |
|---|---|---|---|---|---|---|---|
| — | | | | | | | |

## What is installed, and why that version

| Package | Version | Why |
|---|---|---|
| `next` | 16.4.6 | The advisory range ended at 16.4.4 and 16.4.5 was the first fixed release; 16.4.6 is the last patch of that minor, six weeks old on the day. Not the newest minor on purpose: one at a time. |
| `firebase` | 13.5.1 | Two majors up from 11.10.0, to close the advisories in its transitive dependencies. Nothing the app imports from `firebase/auth` or `firebase/firestore` changed. |
| `@firebase/rules-unit-testing` | 6.0.0 | The release that pairs with Firebase 13. Dev only. |
| `@anthropic-ai/sdk` | 0.121.0 | Left where it was: it carries no advisory, and 1.x is a migration of its own. Its types do not know the `schema_enforcement_failed` stop reason, which is why `readPlanReply` takes a plain string. |

`browserslist`, `postcss-selector-parser` and `source-map-js` moved with `npm update`, inside the
ranges the lockfile already allowed.

## History

- **2026-12-25** — 13 advisories at the start of the session (2 critical, 8 high, 3 moderate; the
  critical ones in `next` and in `websocket-driver`, which arrives through Firebase), 0 at the end.
  The owner decided they were to be fixed in that same session rather than in one of their own.

## Things to know before the next upgrade

- **Node.** Firebase 13 declares `node >=24.12.0` on the packages this app imports (`app`, `auth`,
  `firestore`) and on `@firebase/rules-unit-testing`. npm only warns, and whether the app runs on
  Node 20 or 22 has not been tried: SETUP.md and README.md ask for 24.12. Vercel's log of
  2026-12-25 showed `nodejs24.x`; the minor is not visible from the repo. `package.json` has no
  `engines` field.
- **Never `npm audit fix --force`.** Pick the version by hand, prefer a release a few days old,
  install it, then run `npm run build` and `npm test`.
- **The suites do not open a browser and do not write through the store.** After an upgrade of
  `next` or `firebase`, sign in and make a real write against the emulators (AGENTS.md → Tooling
  traps), and compare the screens before and after.
- **`next dev` rewrites two tracked files**: `next-env.d.ts` (to its `dev` type paths — `npm run
  build` puts it back, and only the built form is committed) and the Next.js block at the end of
  AGENTS.md, which changes with the Next version and is committed as generated.
