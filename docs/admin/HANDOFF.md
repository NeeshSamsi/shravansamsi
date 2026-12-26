# Admin: invoice builder handoff

Everything needed to build `admin.shravansamsi.com` without asking about things that are already decided. Written on 26 December 2026.

**Read in this order**

1. [`AGENTS.md`](../../AGENTS.md): the rules for working in this repo.
2. This file: what to build and how.
3. [`DESIGN.md`](DESIGN.md): colours, type, measurements, exact copy and the screen index.
4. [`PROGRESS.md`](PROGRESS.md): the phases. Keep it up to date as you work.

If this file and `DESIGN.md` disagree on how something looks, `DESIGN.md` and the pictures win. If they disagree on how something behaves, this file wins.

---

## 1. What it is

A private website where Shravan Samsi (drummer and percussionist) makes his invoices. He signs in, fills in the invoice directly on a picture of the invoice, and downloads a PDF. Two people have access: Shravan and Neesh.

**The PDF matters most.** It goes to clients, so it has to match the design exactly, in the dark and the light version.

Shravan is not technical and makes a few invoices a month. Anything that needs explaining is a design problem.

### Limits that apply everywhere

- **Everything is free.** Free tiers and open source only. If something needs a paid plan, stop and list it under "Needs Neesh" in `PROGRESS.md`.
- **Desktop only.** Below 1024 px wide, show the "Screen too small" page.
- **The repo is public.** Shravan's bank details, PAN, address, phone number, signature and client names live in the database only. See section 11.
- **`apps/web` stays exactly as it is.**

### Not being built

Mobile layouts, a client list page, GST or tax lines, paise, cents or pence, emailing invoices, payment tracking, fonts for Indian scripts, Excel-specific CSV handling, server-side time zone handling, checking the PAN against the GSTIN.

---

## 2. Stack

| Job | Use | Notes |
| --- | --- | --- |
| Monorepo | Turborepo with pnpm workspaces | Already set up at the root |
| App | Next.js 16, App Router, TypeScript strict | `apps/admin`, dev port 3001 |
| Styling | Tailwind CSS 4 | Tokens in `DESIGN.md` as CSS variables |
| Components | shadcn/ui | Restyle to match. Its Calendar is react-day-picker |
| Drag and drop | dnd-kit | Must work with the keyboard too |
| Amount input | react-number-format | `thousandsGroupStyle="lakh"` for INR, `"thousand"` for USD and GBP |
| Amount in words | to-words | `en-IN` for INR, `en-US` for USD, `en-GB` for GBP |
| Validation | zod | One schema shared by client and server |
| Database | Neon Postgres with Drizzle ORM | PGlite stands in locally and in tests |
| Sign-in | Better Auth, Google only | Approved emails from an env variable |
| PDF | pdfkit | Already built, see section 6 |
| Backups | Vercel Cron and private Vercel Blob | Weekly |
| Icons | lucide-react | The invoice's footer icons are in `src/invoice-layout/icons.ts` |
| Tests | Vitest, Testing Library, Playwright, axe | See section 12 |

Versions checked on 26 December 2026: next 16.5.3, react 19.3.1, pdfkit 0.21.0, better-auth 1.7.32, drizzle-orm 0.45.4, @electric-sql/pglite 0.6.4, to-words 7.7.5, react-number-format 5.4.5, @dnd-kit/core 6.3.1, vitest 5.1.2, @playwright/test 1.66.1, @vercel/blob 3.0.1. All MIT or Apache 2.0. Read the current docs for each before using it, because several have changed a lot recently.

Add nothing beyond this list without a reason written in `PROGRESS.md`. One library per job.

---

## 3. Rules of the product

### Invoice numbers

Format: `SS/007/26-27`. Prefix, three-digit number, financial year.

- The financial year runs from 1st April to 31st March. 31st March 2027 is `26-27`. 1st April 2027 is `27-28`.
- Numbers start at 001 each financial year. The first one ever is `SS/001/26-27`.
- **The number is never typed.** It is worked out from the invoice's date.
- **The invoice date decides the year.** An invoice dated 31st March 2027 but made in April takes the next `26-27` number.
- The number is given when the invoice is first saved. Opening New invoice and leaving without typing creates nothing and uses no number. Until then the editor shows the number it would get.
- Next number = highest number in that financial year + 1.
- Changing a saved invoice's date within the same financial year keeps its number.
- Changing it to another financial year moves it to the next number in that year, and shows the message "Number is now SS/007/26-27". This is allowed only when the invoice has the highest number in its current year, because moving any other one would leave a gap. For the rest, days outside the current financial year are disabled in the calendar.
- Two saves at the same moment must never produce the same number. Use a unique constraint on prefix, year and number, assign inside a transaction and retry on conflict.
- The prefix comes from settings. Changing it affects new invoices only.
- Above 999 the number simply gets longer: `SS/1000/26-27`.

### Dates

- Default to today, taken from the browser.
- Any date can be picked, past or future, apart from the restriction above.
- Printed as `25th December, 2026`. Ordinals: 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, 22nd, 23rd, 31st.
- Stored as a plain date with no time.

### TO

| Field | Required | Limit | Rule |
| --- | --- | --- | --- |
| Client name | Yes | 100 characters | |
| Client address | Yes | 6 lines, 300 characters | Line breaks are kept |
| GSTIN | No | 15 characters | Checked when filled, see below |
| PAN No. | No | 10 characters | `^[A-Z]{5}[0-9]{4}[A-Z]$` when filled |

- All four are always visible in the editor. GSTIN and PAN print only when filled.
- GSTIN and PAN are made uppercase and stripped of spaces as he types.
- Typing in the client name suggests past clients whose name contains what was typed. Picking one fills all four fields. Clients come from past invoices, one entry per name, using the latest details.

### GSTIN check

Source: [CBIC leaflet](https://cbic-gst.gov.in/pdf/e-version-gst-fliers/regn-GST-onlineversion-07june2017.pdf). Characters 1 to 2 are the state code, 3 to 12 the PAN, 13 to 14 an entity code, 15 a check digit.

1. Length is 15. If not: "A GSTIN has 15 characters. This has 14."
2. State code is `01` to `38` or `97` ([GST portal list](https://reg.gst.gov.in/master/states)).
3. Characters 3 to 12 have the PAN shape. The leaflet doesn't fix the 14th character, so don't insist on `Z`.
4. The check digit matches. Any failure in 2 to 4: "This GSTIN has a typo. Check it with the client."

```ts
const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"

export function gstinCheckDigit(first14: string) {
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const product = ALPHABET.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2)
    sum += Math.floor(product / 36) + (product % 36)
  }
  return ALPHABET[(36 - (sum % 36)) % 36]
}
```

This was tested against 24 GSTINs from a [government list](https://tutorial.gst.gov.in/downloads/news/ladakh_taxpayer.pdf) and matched all of them. It also caught every single-character typo and every swapped pair tried. For test data, build GSTINs with this function from invented PANs.

### Particulars

- Each row is a description (up to 300 characters, line breaks allowed) and a whole-number amount.
- There is always one empty row at the bottom. When something is typed in it, a new empty row appears under it.
- Empty rows are never saved or printed.
- Hovering a row shows a drag handle on the left and a delete button on the right. Both also appear when something in the row has keyboard focus.
- Reordering works by dragging and by keyboard.
- Deleting a row is immediate. No confirmation.
- Amounts are integers from 1 to 999,999,999.

### Currency

Picked from a small dropdown beside the Amount heading. One currency per invoice. INR is the default for every new invoice.

| | INR | USD | GBP |
| --- | --- | --- | --- |
| Item and total | `₹1,20,000/-` | `$1,750` | `£140` |
| Grouping | Lakh | Thousand | Thousand |
| Words | `Rupees :- One Lakh Twenty Thousand Only` | `US Dollars :- One Thousand Seven Hundred Fifty Only` | `British Pounds :- One Hundred Forty Only` |
| Bank details | No SWIFT row | SWIFT row | SWIFT row |

Changing the currency keeps the numbers and changes how they are shown. When the total is zero, the words are blank and the total shows `₹0/-`, `$0` or `£0`.

### Total

- Always the sum of the rows. Never typed.
- Starts at 32 pt. If the words need more than two lines, the amount shrinks in small steps, down to 20 pt, until they fit on two. The bar keeps its height.

### Saving

- Saves by itself about 800 ms after he stops typing, and right away when he leaves a field, presses Preview, Download or Invoices, or hides the tab.
- The top bar shows `Saving…`, then `All changes saved`.
- Every invoice has a `version` number. A save sends the version it started from. If the stored one is newer, the server answers 409 and the editor shows "Changed in another tab" with one button, Reload.
- **Offline:** "Offline. Changes will save when you reconnect."
- **Saving fails while online:** "Couldn't save. Trying again…", with increasing waits between tries.
- **Signed out (401):** the "You've been signed out" dialog. After signing in he returns to the same invoice with what he typed.
- Unsaved changes are also kept in `localStorage`, per invoice, and cleared once saved. On opening an invoice, unsaved local changes based on the current version are applied and saved.
- Closing the tab with unsaved changes triggers the browser's own warning.

### Downloading

- Downloads whichever version is showing, dark or light. Dark is the default every time an invoice opens.
- **First click with something missing:** show every error, scroll to and focus the first one, show the "Not ready to download" message at the bottom right, and disable the button. It stays disabled until every error is gone. The errors clear as each field is fixed.
- Before the first click, no errors are shown for empty fields. GSTIN and PAN errors show when he leaves the field.
- Preview uses the same check. A failed download in Preview goes back to the editor with the errors showing.
- On the home list, the download button of an unfinished invoice is disabled with the tooltip "Finish this invoice to download it".
- While the PDF is made, the button shows `Making PDF…` and can't be clicked twice.
- File name: `SS-006-26-27 Client Name.pdf`. Slashes become hyphens, and characters that Windows or macOS refuse are dropped. A trailing Private Limited, Pvt Ltd, Limited, Ltd, LLP or Inc is dropped from the client name.
- Success message: "Dark version downloaded" with the file name under it.
- The time of each download is stored. Editing an invoice after it was downloaded shows "Already downloaded once / Send the client the new copy." once per visit.

An invoice is ready when: the client name and address are filled, the GSTIN and PAN are valid or empty, there is at least one item, every item has both a description and an amount, and Shravan's own required details are filled in settings.

### Home

- Grouped by month, newest first. Each month heading shows the month and the series beside it, `SS/26-27`. Rows show only the day (`25th`) and the number (`007`).
- The dashed New invoice row sits at the top of the current month, showing today and the next number. It is there even with no invoices.
- Within a month: newest date first, then highest number first.
- Clicking anywhere on a row opens the preview. The buttons do their own thing and don't trigger the row.
- The second line shows the first item, plus "and 1 more" or "and 2 more" when there are others.
- A saved invoice without a client shows "No client yet" in muted text.
- Export CSV is hidden when there are no invoices.

### Deleting

- Only the newest invoice can be deleted: the highest number in the latest financial year that has invoices. It has a red bin.
- Other rows show a disabled bin on hover, with the tooltip "Only the newest invoice can be deleted".
- The dialog has a checkbox, "I haven't sent this invoice to anyone". The delete button is disabled until it is ticked.
- Afterwards: "SS/006/26-27 deleted / Your next invoice will use this number."
- The server checks again that it is the newest. Never trust the button.

### Settings

One page with everything that is normally the same on every invoice.

| Group | Fields (* = required) |
| --- | --- |
| Your details | Name*, PAN No.*, Address*, Mobile*, Email* |
| Bank details | Bank*, Branch*, Account no.*, IFSC code*, Type of A/C*, SWIFT code |
| Signature | One SVG file |
| Footer links | Website, Instagram, YouTube |
| Invoice number | Prefix* |

- Rules: mobile 10 digits, IFSC `^[A-Z]{4}0[A-Z0-9]{6}$`, account number 9 to 18 digits kept as text (it can start with 0), SWIFT 8 or 11 characters, prefix 1 to 5 letters.
- Saved with a button, unlike invoices. The live invoice on the right shows the changes as he types.
- Leaving with unsaved changes asks first, naming the changed fields.
- **Settings apply to new invoices.** Each invoice keeps a copy of the details it was made with. When settings have changed since, the editor shows "Your settings have changed" with the button Use latest details.
- The signature is an SVG. Keep only its shapes, apply their transforms, and store plain path data and a viewBox. It prints cream on dark and near-black on white. A wrong file shows "That file is a PNG. Choose an SVG instead."
- Footer items that are empty don't print. Website links to the address, Instagram to `instagram.com/<handle>`, YouTube to `youtube.com/@<handle>`.
- Until the required settings are filled, everything works except downloading, which says "Add your details in Settings first."

### CSV export

- One row per item, so an invoice with three items gives three rows with the invoice details repeated.
- Columns: Invoice no., Date (`2026-12-25`), Client name, Client address, Client GSTIN, Client PAN, Item no., Work, Amount, Currency, Invoice total, Amount in words, then all of the sender's details as kept on that invoice.
- UTF-8 with a byte order mark. Quote every field that has a comma, quote or line break.
- File name `Shravan Samsi invoices 2026-12-25.csv`. Message: "6 invoices exported".

### Sign-in

- Google only. The approved emails come from `ALLOWED_EMAILS`.
- Anyone else sees the "doesn't have access" screen with their email address, and no user or session is left behind.
- Cancelling or an error at Google shows "Sign-in didn't finish. Try again."
- Every page and every server action or route checks the session and the approved list on the server. A proxy or layout check alone isn't enough.

---

## 4. Pages

| Route | What |
| --- | --- |
| `/` | Home |
| `/sign-in` | Sign in, with its three states |
| `/invoices/new` | Editor before the first save. Becomes `/invoices/[id]` after it, without a reload or losing focus |
| `/invoices/[id]` | Editor |
| `/invoices/[id]/preview` | Preview |
| `/settings` | Settings |
| `/api/auth/[...all]` | Better Auth |
| `/api/invoices/[id]/pdf?version=dark` | PDF |
| `/api/export` | CSV |
| `/api/cron/backup` | Weekly backup |
| Anything else, or a deleted invoice | Page not found |

"Invoices" in the top bar always goes to `/`.

---

## 5. Data

```
settings            one row
  id = 1, name, pan, address, mobile, email,
  bank, branch, account_no, ifsc, account_type, swift,
  signature jsonb { viewBox, paths[] },
  website, instagram, youtube, prefix, updated_at

invoices
  id uuid, prefix, fy_start int (2026 for 26-27), seq int,
  date date, currency 'INR' | 'USD' | 'GBP',
  client_name, client_address, client_gstin, client_pan,
  items jsonb [{ id, work, amount }],
  sender jsonb          copy of settings when made
  sender_updated_at     settings.updated_at at that moment
  version int, last_downloaded_at, created_at, updated_at
  unique (prefix, fy_start, seq)
  check  (seq > 0)

user, session, account, verification     Better Auth's tables
```

- Items are always read and written together with their invoice, so they stay inside it.
- Totals and words are worked out, never stored.
- Use Drizzle migrations, committed to the repo.

**Without a database set up yet:** when `DATABASE_URL` is missing in development or tests, use PGlite with the same migrations. Development keeps its data in `apps/admin/.data` (ignored by git). In production a missing `DATABASE_URL` must stop the app from starting.

---

## 6. The invoice layout and the PDF

This part is built. The section stays as the reference for how it works.

### One layout, two outputs

```
invoice + sender + version
        │
        ▼
layoutInvoice()          pure function, no React, no DOM
        │                measures text with the real font files
        ▼
pages[] of positioned lines, rectangles, paths and links, in points
        │
        ├── <InvoiceSvg>      preview, settings and home use this
        └── renderPdf()       the download uses this
```

Text is broken into lines and placed by its baseline inside `layoutInvoice()`. Neither output wraps text itself. That is what makes the preview and the PDF match.

The **editor** is normal HTML with inputs, laid out with the same numbers at 1.3 times the size. It can be taller than a page, because it shows empty fields, error messages and the extra row.

### Measuring

Text is measured with `font-metrics.json`, made from the files in `apps/admin/assets/fonts`. Use the same kerning and letter spacing in the measurement and in both outputs. Two things to know about the fonts:

- **Darker Grotesque has no ₹.** In the total, ₹ is Montserrat ExtraBold 24 and the digits are Darker Grotesque Black 32. `$` and `£` do exist in Darker Grotesque.
- Neither font has Hindi, Marathi, Gujarati or emoji. This is accepted. Don't crash: characters without a glyph are dropped from the output.

### The PDF library

**Done, with `pdfkit`.** See the decisions in `PROGRESS.md`. `src/invoice-layout` and `src/pdf` are finished and tested. Use them as they are, and change them only if a test or a picture shows something wrong.

PDF details: A4 portrait at 595 × 842 pt, as in the design. Title `SS/006/26-27`, author Shravan's name from the sender details. Phone links to `tel:+91…`, email to `mailto:…`.

### Page breaks

Items flow down page 1. When they don't fit:

- Page 1 ends with "Continued on page 2" and "Page 1 of 2" above the footer.
- Later pages have a short header with the invoice number, date and page, then the Particulars heading again.
- The total, bank details and signature print once, on the last page.
- **At least one item always sits with the total.** If everything fits except the total, the last item moves to the next page with it.
- An item is never split across pages. One item is at most 300 characters, so it always fits.
- If one item and the total don't fit on page 1 because the client details are long, the item and total go to page 2.
- The SWIFT row makes the bank details 20 pt taller, which leaves less room for items.

The number of pages isn't limited. Test 1, 9, 10, 13, 30 and 80 items.

---

## 7. Structure

```
apps/admin/
  src/
    app/                 routes only, thin
    domain/              pure rules, no React, no database
      invoice-number.ts  dates.ts           file-names.ts
      money.ts           gstin.ts           csv.ts
      readiness.ts       (what is missing before a download)
      schemas.ts         (zod, still to come)
    invoice-layout/      layoutInvoice(), measuring, page breaks, tokens
    pdf/                 renderPdf()
    server/              db, migrations, queries, actions, auth, backup
    features/
      home/  editor/  preview/  settings/  sign-in/
    components/          shared pieces: Button, Message, Dialog, Tooltip, Field
  assets/fonts/
  tests/                 fixtures, e2e
```

- `domain` and `invoice-layout` import nothing from the rest of the app.
- Keep it simple. No state library, no plugin systems, no abstractions with one user. The editor is one reducer and a few hooks.
- Create `packages/*` only when both apps need the same thing. Right now nothing does.

---

## 8. Error states

Every one of these has a screen. The exact words are in `DESIGN.md`.

Editor: name or address missing, GSTIN or PAN wrong length, GSTIN typo, no items, item half filled in, offline, saving fails, signed out, changed in another tab, PDF failed.
Home: export failed, invoice not finished.
Settings: every field's error, signature not an SVG, leaving with unsaved changes.
Sign-in: not approved, not finished.
Everywhere: page not found, screen too small.

---

## 9. Accessibility and keyboard

- Every control can be reached and used with the keyboard. Focus is the 2 px amber outline.
- Errors are linked to their fields with `aria-describedby`, and `aria-invalid` is set. Messages use a polite live region, errors an assertive one.
- Icon-only buttons have labels. Tooltips also show on focus. A disabled button that explains itself stays focusable with `aria-disabled`.
- Dialogs trap focus, close with Escape and give focus back.
- Tab order in the editor: name, address, GSTIN, PAN, date, currency, rows. Enter in an amount goes to the next row's description.
- Respect `prefers-reduced-motion`.

---

## 10. Backups

- `vercel.json` in `apps/admin` runs `/api/cron/backup` **once a week**: `0 21 * * 6`, which is early Sunday morning in India. Vercel's free plan can run it at any point within that hour.
- The route requires `Authorization: Bearer $CRON_SECRET`.
- It writes settings and all invoices as one JSON file to a **private** Blob store: `backups/2026-12-27.json`. Never sessions or accounts.
- It keeps the latest 52 and deletes older ones.
- `pnpm --filter admin restore <file>` loads a backup into an empty database. It refuses if there are invoices already. Test the round trip.

---

## 11. Privacy, because the repo is public

- `.private/` at the root is ignored by git and holds the design pictures, which show Shravan's real details. Never copy anything from it into code, tests, docs, commit messages or logs.
- Test data is invented. Use the sender "Asha Example" and clients like "Blue Lantern Films". Bank account `00000000001234`.
- `pnpm check:private` looks for his real details in every file git would see. Run it before finishing each phase. It must pass.
- Don't log invoice contents or settings on the server.
- Add `noindex` headers and a `robots.txt` that disallows everything.

---

## 12. Tests

Write the test first for everything in `domain` and `invoice-layout`.

**Unit (Vitest)**
- Financial year: 31st March, 1st April, leap day, year ends such as 99-00.
- Numbers: first ever, next, reset, backdating both ways, blocked move, delete then reuse, above 999.
- Dates: all 31 ordinals.
- Money: 0, 1, 999, 1,000, 1,00,000, 1,00,00,000 and 999,999,999 in all three currencies.
- Words: the same values, in all three. No "And", no hyphens, as in the table in section 3.
- GSTIN: valid, wrong length, bad state, bad PAN part, every single-character change on one sample.
- Readiness: every missing thing alone, then together, and which one comes first.
- CSV: commas, quotes, line breaks, ₹.
- Signature: paths, transforms, a PNG, an SVG without shapes.

**Layout (Vitest)**
- The final invoice in `DESIGN.md`: every position within 0.5 pt.
- 1, 9, 10, 13, 30 and 80 items. No overlaps, nothing outside the frame, total printed once, at least one item with it.
- The longest allowed name, address and item. A nine-digit total. USD with the SWIFT row.

**Server (Vitest with PGlite)**
- 20 creates at once give 20 different numbers without gaps.
- Saving with an old version gives 409.
- Deleting anything but the newest is refused.
- Every action and route refuses no session, and a session whose email isn't approved.
- Backup and restore round trip.

**PDF**
- Pages, size, embedded fonts, text and links read back from the file.
- Rendered to an image and compared with the SVG of the same layout. Do this for dark, light, two pages, USD and GBP.

**End to end (Playwright, against a production build with PGlite)**
- First visit: fill settings, make an invoice, download, see it at home.
- Each error state in section 8.
- Autosave, reload, offline and back, two tabs.
- Reorder by drag and by keyboard, delete a row.
- Past client suggestion.
- Date picker, including across 1st April with a fixed clock.
- Delete the newest invoice.
- CSV contents.
- Preview dark and light at 1440 px, compared with the pictures in `.private/design`. Compare by eye and note the differences you fixed.
- axe on every page, with no violations.

**Signing in during tests:** Google can't be used. Add a test sign-in that works only when `AUTH_TEST_MODE=1`, `DATABASE_URL` is not set and the `VERCEL` variable is not set. With any other combination the app must refuse to start. Test that refusal.

CI: a GitHub Actions workflow running lint, types, unit, build and end-to-end tests for `admin` on pull requests.

---

## 13. Environment

| Variable | What | From |
| --- | --- | --- |
| `DATABASE_URL` | Neon connection string | Neesh |
| `BETTER_AUTH_SECRET` | Random secret | Neesh |
| `BETTER_AUTH_URL` | `https://admin.shravansamsi.com` | Neesh |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in | Neesh |
| `ALLOWED_EMAILS` | Approved emails, comma separated | Neesh |
| `BLOB_READ_WRITE_TOKEN` | Backups | Neesh |
| `CRON_SECRET` | Protects the backup route | Neesh |

Keep `apps/admin/.env.example` complete, with names only. Check the variables with zod when the server starts, and name the missing one in the error. Never read, print or create real values.

---

## 14. Done means

1. Every phase in `PROGRESS.md` is ticked, with notes.
2. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm test:e2e` pass from the root for `admin`.
3. `pnpm check:private` passes.
4. `git status` shows nothing changed inside `apps/web` apart from the move and its two lockfiles.
5. The app runs with no environment variables at all, using PGlite and the test sign-in, so Neesh can click through it.
6. `docs/admin/SETUP.md` takes Neesh through Neon, Google, Blob and Vercel, step by step, in the order they have to happen.
7. Nothing has been committed or pushed.
