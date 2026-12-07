# AGENTS.md

Notes for AI agents and contributors working on TTAP-Web: only what the code doesn't already show. Update them when they change.

## Desktop client compatibility

- Students use the TTAP Desktop Client ([wongjiahau/ttap-desktop-client](https://github.com/wongjiahau/ttap-desktop-client), download page https://get-ttap.surge.sh). It loads the live https://ttap.surge.sh, so every merge to `master` reaches existing installs straight away.
- The latest release, **v4**, runs **Electron 11.5, which bundles Chromium 87**. The compiled bundle must keep running there. Don't upgrade Node 14 or the toolchain, raise browser targets, or use newer runtime APIs (`Array.prototype.at`, `Object.hasOwn`, `findLast`, `structuredClone`, …) without checking.
- To check a build, parse every `build/static/js/*.js` with acorn at `ecmaVersion: 2021` and grep for the APIs above. Use the live bundle from ttap.surge.sh as a baseline.
- Raising `CURRENT_SUPPORTED_DESKTOP_CLIENT_VERSION` in `public/index.html` locks out every student on an older client until they reinstall.

## Debugging "student cannot load slots" reports

- **Don't log in with a student's credentials.** Ask for the HTML of every "Course Timetable Preview" page instead: in DevTools on each page, run `copy(document.body.innerHTML)`. If a student did share a password, tell them to change it.
- If unitreg itself shows "not met Academic Advisor" or "not open yet", TTAP has no bug.
- unitreg changes its markup without notice. Subject header rows can contain nested "Additional Information" tables of any length (#208, #209).
- **Redact the student's name and ID** ("Welcome, NAME (ID)") from any `testData/` fixture. The repo is public.

## Local dev gotchas

- Install with `npm ci --legacy-peer-deps`. Plain `npm ci` fails on a peer conflict with `@material-ui/core`.
- Run parser tests with `CI=true npx react-scripts test --env=jsdom --watchAll=false <pattern>`. They need jsdom; the root `jest.config.js` uses the node env.
- `npx tsc --noEmit` reports about 27 errors in old JS files (`scripts/`, `parseFile.js`, `src/registerServiceWorker.js`). They already existed and don't block the build.
- `graft/` and `.ignore` are a local cache from the graft tool. Don't commit them.

## Conventions

- The user-facing changelog is `tutorials/t0.md`, shown in the app, not `README.md`.
- PR screenshots go on the orphan branch `pr-assets` under `pr-<number>/` and are linked through `raw.githubusercontent.com` URLs. Don't delete that branch: past PRs link to it.
