# AGENTS.md

Notes for AI agents and contributors working on TTAP-Web. Facts here were learnt while fixing real bugs. Update them when they change.

## What runs where

- **TTAP-Web** (this repo) is a React + TypeScript app, built with `react-scripts` and deployed to https://ttap.surge.sh by CI, from `master` only.
- **TTAP Desktop Client** ([wongjiahau/ttap-desktop-client](https://github.com/wongjiahau/ttap-desktop-client), download page https://get-ttap.surge.sh) is an Electron wrapper that loads `https://ttap.surge.sh?desktop-client-version=<N>`. Students must use it: the web app redirects plain browsers to the download page (`componentDidMount` in `src/ts/react/login.tsx`).
- The latest desktop release is **v4**, on **Electron 11.5, which bundles Chromium 87**. Every web deploy reaches existing desktop installs straight away, so:
  - The compiled bundle must run on **Chromium 87**. Don't raise browser targets, upgrade the toolchain, or use newer runtime APIs (`Array.prototype.at`, `Object.hasOwn`, `findLast`, `structuredClone`, …) without checking.
  - The minimum desktop version is `CURRENT_SUPPORTED_DESKTOP_CLIENT_VERSION` in `public/index.html`. Raising it blocks every student on an older client until they reinstall.
  - To check a build, parse every `build/static/js/*.js` with acorn at `ecmaVersion: 2021` and grep for the APIs above. Compare with the live bundle from ttap.surge.sh as a baseline.

## How slots are loaded

1. `src/ts/react/login.tsx` embeds UTAR's unitreg login page in an iframe. After login it goes to `masterSchedule.jsp` (the page is now served as `masterScheduleSurvey.jsp`, "Course Timetable Preview") and collects each page through the page's own `changePage(n)`.
2. Each page's HTML goes to `ParseStudentHtmlToRawSlot_v2` (`src/ts/parser/parseStudentHtmlToRawSlot_v2.ts`).
3. Any exception shows the "We can't load the data" dialog. There is also a limit of 10 iframe loads (`iframeOnLoadCount > 10`), so a student with many result pages may hit it.

### unitreg table quirks (inside `#overviewSector`)

- **Subject header row**: one `<td colspan=12>` holding `CODE - NAME [CREDIT]`. It can also hold a nested **"Additional Information" table** with any number of lines. Count a row's cells with `row.cells`, never with `getElementsByTagName("td")`, which also counts the nested table's cells (bug fixed in PR #209; #208 was an earlier partial fix).
- **"No record found!!!"** rows are also a single cell, and must be skipped.
- **Sub-rows** (`id` contains `subRow`) continue the previous slot and are offset by 5 columns.
- Columns: No, Type, Group, Mode, Class Size, Day, Time, Hour, Week, Room, Lecturer, Remark. The parser stores the Lecturer column in `Remark`, which is an existing quirk.

## Debugging "student cannot load slots" reports

- **Don't log in with a student's credentials.** Ask for the HTML of every Course Timetable Preview page instead: in DevTools on each page, run `copy(document.body.innerHTML)`. The "Add slots manually" dialog accepts the same HTML. If a student did share a password, tell them to change it.
- Check the page first. If unitreg shows "not met Academic Advisor" or "not open yet", TTAP has no bug.
- Reproduce with a parser test: add a fixture to `testData/` and a case to `src/ts/parser/tests/_parseStudentHtmlToRawSlot_v2.test.ts`.
- **Redact personal data from fixtures** before committing (the page shows "Welcome, NAME (STUDENT ID)"). The repo is public.

## Dev setup and commands

- `npm ci --legacy-peer-deps`. Plain `npm ci` fails on a peer conflict with `@material-ui/core`.
- Tests: `CI=true npx react-scripts test --env=jsdom --watchAll=false [pattern]`. The parser needs jsdom (`DOMParser`), so the root `jest.config.js` (node env) does not apply.
- `npx tsc --noEmit` reports about 27 errors in old JS scripts (`scripts/`, `parseFile.js`, `src/registerServiceWorker.js`). They already existed, are unrelated to `src/ts`, and don't block the build.
- CI runs `prettier --check .` over the **whole repo**, Markdown included, so format docs too: `./node_modules/prettier/bin-prettier.js --write <file>`.
- `graft/` and `.ignore` are a local code-graph cache from the graft tool. Don't commit them, and ignore their prettier warnings.

## CI (`.github/workflows/action.yml`)

- Runs on `macos-latest`, because `scripts/build` uses BSD `sed -i ""`.
- `macos-latest` is arm64, and Node 14 has no darwin-arm64 build, so `setup-node` uses `architecture: x64` (Rosetta). Keep Node 14 unless Chromium 87 compatibility has been checked (see above).
- `npm run test` runs with `CI: false`. `react-scripts` only checks whether `CI` is set, and the string `"false"` counts as set, so tests don't start in watch mode.

## Docs and PR conventions

- The **user-facing changelog** is `tutorials/t0.md`, shown in the app's Notice dialog, not `README.md`. Add a dated entry for user-visible fixes, linking the issue or PR.
- Commit style: Conventional Commits, e.g. `fix(slot-parser): …`, `docs(changelog): …`, `fix(ci): …`.
- PR screenshots go on the orphan branch **`pr-assets`** under `pr-<number>/` and are referenced by `raw.githubusercontent.com` URLs, so `master` stays clean.
