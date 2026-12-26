# Admin: progress

Tick items as they are finished and tested. Add a dated line to the log at the end of each phase. Anyone opening this file should know where things stand within a minute.

**Now:** the app is built and tested: 266 unit tests and 57 end-to-end tests. Both dev servers start in Solo. Neesh is working through [`SETUP.md`](SETUP.md).

## Phases

### 0. Set up
- [x] `pnpm install` at the root, and web still builds
- [x] Web still starts with `pnpm --filter shravansamsi dev`. Started from Solo, and the home page answers
- [x] Next.js app in `apps/admin`, name `admin`, port 3001, TypeScript strict, Tailwind 4
- [x] shadcn/ui's building blocks (Radix, cva, react-day-picker) with our own styles
- [x] ESLint, Prettier and Vitest
- [x] Playwright
- [x] Fonts and icons moved from `docs/admin/assets` into the app
- [x] Colours and type from `DESIGN.md` as tokens
- [x] `.env.example`
- [x] Environment check when the server starts
- [x] Admin process in `solo.yml` starts. Neesh trusted it and tried the app

### 1. Rules
- [x] Everything in `src/domain`, tests first

### 2. Invoice layout and PDF
- [x] Trial of the PDF library, result written below
- [x] `layoutInvoice()` for one page, matching the design within 0.5 pt
- [x] Page breaks
- [x] SVG preview, dark and light
- [x] PDF, dark and light, with links
- [x] PDF compared with the Figma picture and with the SVG, by hand
- [x] The same comparison as an automated test, with invented details

### 3. Data and sign-in
- [x] Schema, migrations, PGlite in development and tests
- [x] Number assignment under concurrent saves
- [x] Better Auth with Google and approved emails
- [x] Test sign-in and its refusal to run in production
- [x] Every action and route checks access

### 4. Shared components
- [x] Button, field, message, dialog, tooltip, top bar, version switch, with all states

### 5. Settings
- [x] Form, errors, live preview, signature, leaving with changes

### 6. Editor
- [x] Fields, suggestions, calendar, currency
- [x] Rows: add, delete, reorder by mouse and keyboard
- [x] Autosave, offline, retry, signed out, two tabs
- [x] Download check and errors
- [x] Long invoices

### 7. Preview and home
- [x] Preview, version switch, download
- [x] Home list, New invoice row, row actions
- [x] Delete the newest
- [x] CSV export

### 8. Sign in, not found, too small, widths
- [x] All states and widths in `DESIGN.md`

### 9. Backups
- [x] Weekly route, clean-up of old copies, restore script

### 10. Finish
- [x] End-to-end tests for every flow and error state
- [x] axe on every page
- [x] Compared every screen with its picture
- [x] CI workflow
- [x] `docs/admin/SETUP.md`
- [x] Everything in "Done means" in `HANDOFF.md`

## Needs Neesh

Things only Neesh can do. [`SETUP.md`](SETUP.md) has the steps for the ones about hosting.

- [x] The GitHub repo is public. `pnpm check:private` passes, and the same check over the git history found nothing
- [x] In Solo, trust the Admin and Web processes and start them once
- [x] Vercel: Root Directory of the existing project set to `apps/web`. `main` is pushed and shravansamsi.com still works
- [x] New Vercel project for `apps/admin`, with its environment variables
- [x] Neon database
- [x] Google sign-in credentials
- [x] Private Vercel Blob store
- [x] The domain `admin.shravansamsi.com`. DNS is at Cloudflare now, and the sign-in page loads on it
- [ ] Run the backup once from Vercel and check that a file appears
- [ ] Shravan's details, typed into Settings once the site is live. The signature file is at `.private/signature.svg`

## Decisions made while building

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-26 | pdfkit instead of @react-pdf/renderer | The layout already places every line by its baseline, so only direct drawing is needed. It matched the Figma picture within half a point, text and ₹ can be copied, and a page is about 50 KB |
| 2026-12-26 | Text widths come from `font-metrics.json`, made by `pnpm --filter admin fonts` | The browser and the server measure the same way without loading a font library |
| 2026-12-26 | The page break fits as many rows as it can, so page 1 of the 13-item example has 10 rows. The picture has 9 | The picture followed the taller editor rows |
| 2026-12-26 | `overrides` in `pnpm-workspace.yaml` keeps Slice Machine on zod 3 | Otherwise admin's zod 4 changes what web installs. After adding packages, check that web's entries in `pnpm-lock.yaml` are the same |
| 2026-12-26 | Pages are full page loads, with plain links | Next keeps old copies of pages in the browser, so Back could bring back an invoice from before the last save |
| 2026-12-26 | The editor draws its fixed parts with the PDF's own layout code | The name, bank details and total can't drift from the PDF |
| 2026-12-26 | JSON routes instead of server actions | Saving needs clear answers such as 409 and 401, and has to work while the tab closes |
| 2026-12-26 | The test sign-in goes through Better Auth's real sign-in, with a stand-in for Google at `/test-google` | The approved list and the error screens are tested the way they run |
| 2026-12-26 | `pnpm dev:admin` turns the test sign-in on by itself when there is no database, no Google and no Vercel | It has to run with nothing set up |
| 2026-12-26 | The browser makes the invoice's id. Saving the same content twice counts as saved | A save whose answer got lost can be sent again safely |
| 2026-12-26 | Picking only a date or a currency doesn't create an invoice | Nothing worth keeping has been typed, so no number is used |
| 2026-12-26 | Invoices started before the settings were filled in get the details on the first save of the settings | Otherwise they could never be downloaded |
| 2026-12-26 | The next number counts every prefix in that year | Changing the prefix doesn't restart the numbers |
| 2026-12-26 | Changing only the prefix doesn't show "Your settings have changed" | The prefix isn't one of the details on the invoice |
| 2026-12-26 | Preview, Invoices and Download wait for the save, and stay on the page if it fails | A change can't get lost on the way |
| 2026-12-26 | Preview is off on a new invoice with nothing typed | There is nothing to show yet |
| 2026-12-26 | "You’ve been signed out" and "Changed in another tab" don't close with Escape | Anything typed behind them couldn't be saved |
| 2026-12-26 | Disabled buttons have `muted` text at full strength | `DESIGN.md` says half strength. The pictures show full, and it is easier to read |
| 2026-12-26 | Calendar days of other months are at 55% | 40% is too faint for the accessibility check |
| 2026-12-26 | The client name is a normal text field with a list under it, announced to screen readers | It has to wrap over several lines, and HTML doesn't allow the combobox role there |
| 2026-12-26 | Messages have a small close button on hover and focus | Errors stay until dismissed, and the design has no way to do that |
| 2026-12-26 | Below 1280 px the settings form is 504 px wide | The example beside it stays readable |
| 2026-12-26 | Home leaves extra space between financial years and lists every prefix used in a month | Both were open in the design |
| 2026-12-26 | Extra wording that isn't in `DESIGN.md`: "Couldn’t delete …", "Couldn’t save the settings", "Couldn’t get your details", "Choose SVG", "This IFSC code has a typo." and an error page, "Didn’t load" | Those cases can happen and had no words |
| 2026-12-26 | Extra libraries: @neondatabase/serverless (reaches Neon), @better-auth/drizzle-adapter (sign-in tables), svgpath (signature transforms), radix-ui, class-variance-authority, clsx and tailwind-merge (shadcn/ui's own parts), drizzle-kit (migrations), tsx (restore script), @axe-core/playwright and user-event (tests) | Each does one job the list needed |
| 2026-12-26 | `overrides` also stops web's Next 14 from picking up admin's Playwright | It changed web's part of the lockfile |
| 2026-12-26 | Vercel runs the migrations in its build command, for production only | Tables and code always change together |
| 2026-12-26 | One database address, the direct one | Neon says migrations need it, and two people don't need pooling |
| 2026-12-26 | Backups stay on Vercel Cron | It works on the free plan. Vercel now calls it legacy and will move it to Schedules, with no date yet. Then `crons` in `vercel.json` becomes `schedules` |
| 2026-12-26 | The Google sign-in stays in Testing | Google asks for a homepage and a privacy policy before publishing. Its testing limits don't apply to apps that only ask for name, email and profile |
| 2026-12-26 | `pnpm --filter admin seed 300` fills the local database with invented invoices over three financial years | Neesh wanted to see the home page with a lot in it. It never uses `DATABASE_URL`, so it can't reach a real database |
| 2026-12-26 | The app runs in Singapore, set in `apps/admin/vercel.json` | The database is there. Vercel's default is Washington, so every query crossed the world |
| 2026-12-26 | Lists of invoices leave out the signature | It is about 9 KB and is copied to every invoice, so 300 invoices fetched almost 3 MB on every visit |
| 2026-12-26 | No pagination or infinite scroll on the home page | 300 invoices are a 58 KB download, and Cmd+F can find anything. If it gets slow at about 1,000, show the latest financial year and a button for each older one |
| 2026-12-26 | Home: more space above each month, the series in the month's style, and names and work cut off after two lines | Neesh asked for it after seeing a long list. It replaces the pictures there |
| 2026-12-26 | Home opens where it was left in that tab, and stays dark until the list is in place | The Invoices button always went to the top |
| 2026-12-26 | On Back, home and the preview are updated where they are. The editor and settings still load again | Loading again made the page jump. Those two hold what was typed, so an old copy isn't safe |
| 2026-12-26 | The home header stays, and each month's heading pushes the last one out. New invoice scrolls away | With New invoice in the header, the month had to be written twice, and it looked untidy. Neesh chose this |
| 2026-12-26 | Hovers, fields and the version switch change over 150 ms. Dialogs, menus, tooltips, messages and errors fade in over 150 to 200 ms. Nothing moves when the computer asks for less motion | Neesh asked for small transitions. The times are in one place, `globals.css` |
| 2026-12-26 | The end-to-end tests run with reduced motion, apart from `motion.spec.ts` | A test never reads a colour halfway through a fade |
| 2026-12-26 | The end-to-end tests start one app per test, each with an empty database | They can run at the same time without getting in each other's way |
| 2026-12-26 | A total near the limit, such as ₹98,76,54,321, can still need three lines of words at 20 pt. The bar then grows upwards by a line | 20 pt is the smallest size `HANDOFF.md` allows |
| 2026-12-26 | The PDF is compared with the preview in squares of 5 points | Half a point out of place already fails it |

## Questions

Add questions here with the choice you went with, so work never stops.

- **Is Singapore fine for the database?** `SETUP.md` says so. Neon has no region in India.
- **Should people stay signed in for 30 days?** That is what it does now. Removing an email from `ALLOWED_EMAILS` locks that person out straight away after a redeploy.
- **Tooltip on the bin of older rows:** it sits 8 px under the button, as `DESIGN.md` says. The picture has it under the row.

## Log

- 2026-12-26: Repo turned into a monorepo, web moved to `apps/web`, handoff written.
- 2026-12-26: Admin app started. All rules, the invoice layout, the SVG preview and the PDF are done and tested.
- 2026-12-26: Data, sign-in, settings, editor, preview, home and backups done. Every screen compared with its picture: positions are within 1 to 3 px. The comparison also turned up a rule under Particulars that could disappear, and a hairline of amber around the name. Both are fixed. So is an invoice without items, which could be downloaded with a total of zero.
- 2026-12-26: End-to-end tests for every flow and error state, axe on every page, the restore script run for real, CI and `SETUP.md`. Waiting for Neesh to trust the dev servers in Solo.
- 2026-12-26: Neesh tried the app and is doing the setup. Transitions added to hovers and to things that open.
- 2026-12-26: Pushed to `main`. The website moved without problems. Neesh set up Neon, Google, Vercel and Blob. The domain and the first backup are left.
