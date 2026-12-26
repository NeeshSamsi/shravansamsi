# Admin: design reference

The design is final. Figma: [Invoice Builder page](https://www.figma.com/design/8MkX2oYsmyO9fP9LaTu40J?node-id=3518-189) for the app, [Website page](https://www.figma.com/design/8MkX2oYsmyO9fP9LaTu40J?node-id=3508-189) for the two final invoices.

Pictures of every screen are in `.private/design/screens`, one PNG per screen at 1:1 (1 px in the picture is 1 px in the browser). The two invoices are at 2x. They show real details, so they never leave `.private`.

---

## 1. Colour

| Token | Hex | Used for |
| --- | --- | --- |
| `light` | `#fff8e8` | Text on dark, tooltip background |
| `dark` | `#0d0900` | Page background, text on amber and on white |
| `accent` | `#ffc038` | Frame, total bar, primary button, selected states, focus |
| `accent-hover` | `#ffd06b` | Primary button hover |
| `accent-pressed` | `#db9f1f` | Primary button pressed |
| `canvas` | `#18140e` | Behind the invoice in the editor, preview and settings |
| `raised` | `#281e0c` | Popovers, dialogs, messages, row hover |
| `pressed` | `#342d20` | Pressed state of outlined and plain buttons |
| `line` | `#4a4436` | Resting lines and popover borders |
| `button-border` | `#736b5a` | Outlined buttons |
| `muted` | `#c5bba6` | Secondary text |
| `danger` | `#ff7461` | Errors and delete |
| `line-on-light` | `#c9c4ba` | Resting field lines on the white invoice |
| `accent-on-light` | `#b57a00` | Hover and active lines on the white invoice |
| `danger-on-light` | `#c4321f` | Errors on the white invoice |

White invoice: background `#ffffff`, text `dark`. Frame and total bar stay `accent`.

Placeholders are the text colour at 60% opacity. Overlay behind dialogs is `dark` at 80%.

## 2. Type

- **Darker Grotesque** for headings, buttons and labels: uppercase, letter spacing -2%, trimmed to cap height.
- **Montserrat** for everything else, line height 145%.

| Use | Font |
| --- | --- |
| Name on sign in | Darker Grotesque Black 176 |
| Page title | Darker Grotesque Black 72 |
| Name at the top of home | Darker Grotesque Black 56 |
| Dialog title | Darker Grotesque Black 32 |
| Settings section | Darker Grotesque ExtraBold 26 |
| Invoice number in the bar | Darker Grotesque ExtraBold 22 |
| Month heading, New invoice, calendar month | Darker Grotesque ExtraBold or Bold 20 |
| Buttons, column headings | Darker Grotesque Bold 18 |
| Sign-in text | Montserrat Regular 18 |
| Client and amount in a row, settings value | Montserrat 15 (SemiBold in rows, Regular in settings) |
| Row date and number, dialog text, message title | Montserrat 14 |
| Second line in a row, settings label, save status | Montserrat 13 |
| Errors, help text, tooltips, message detail | Montserrat 12 |

Font files are in `apps/admin/assets/fonts`. Both are under the SIL Open Font License.

## 3. App components

Corners are 2 px everywhere. Buttons are 40 px high.

**Button.** Padding 0 16, gap 8, icon 18. Types: Primary (amber, dark text), Secondary (1 px `button-border`), Ghost (no border), Danger (1 px `danger` border, cream text, **no fill**). States: hover (`raised` fill, Secondary border turns cream), pressed (`pressed` fill), focus (2 px amber outline, 4 px outside), loading (spinner replaces the icon), disabled (`raised` fill, `line` border, muted text at half strength; Ghost has neither fill nor border).

**Top bar.** 64 px high, padding 12 24 12 12, 1 px `line` underneath. Left: Invoices with a back arrow, number, save status (gap 20). Right: version switch, Preview or Edit, Download PDF (gap 16). It stays at the top while scrolling. The settings bar has no title.

**Version switch.** 185 × 38, 1 px `line`, padding 3. Each side has padding 7 12, icon 16, gap 6. Selected: amber with dark text. Other: muted.

**Home row.** 68 px high, padding 12 16, gap 24, 1 px `line` underneath, `raised` on hover. Columns: day 168, number 120, client fills the rest, amount 130 right-aligned, actions 326. Actions, gap 8: Preview (127), Edit (95), download (40 × 40), bin (40 × 40, 1 px `danger`). Disabled icon buttons are at 45%. An empty slot stays where the bin would be, so the columns line up.

**New invoice row.** 56 px high plus 12 above and 4 below, padding 16, dashed 6 6 in `muted`. Plus and label are amber. Hover: `raised` fill, 1.5 px amber dashes, cream text.

**Month heading.** Padding 22 16 16, 1 px `light` underneath, then 12 before the first row. There is 28 more above it (64 when a new financial year starts), except for the first month. Month in a 168 px column, series beside it in the same style. The column headings appear once, above the first month.

**Home header.** The title and its buttons, the column headings and the month stay while the list scrolls. It sticks after 32 px and is 226 high. Each month's heading stays until the next one pushes it away. New invoice scrolls away with the list. On windows less than 640 high, nothing sticks.

**Calendar.** 312 px wide, padding 16. Days are 38 × 36 with gap 2, week starts on Sunday. Selected day amber with dark text. Days of other months at 40%.

**Past clients.** 354 px wide, padding 6. Heading at 12 in `muted`. Each entry padding 8 10, name at 13 SemiBold, address on one line at 12. The highlighted one has the `pressed` fill.

**Settings field.** Label at 13 in `muted`, 6 px, value at 15 with padding 4 0 9, 1 px `line` underneath. Hover: 2 px amber line. Active: a 2 px amber box that sits 8 px outside at the sides and 6 px above. Error: 2 px `danger` line, message at 12, 6 px below. Required labels end in `*`.

**Editor field.** Same idea at 14.3 px, padding-bottom 4, message 4 px below. Active box 8 px outside at the sides, 6 px above.

**Currency.** The code at 12 SemiBold with a 14 px chevron and a line underneath, 14 px left of the Amount heading. Menu 220 px wide, rows with padding 10. The selected currency's symbol is amber.

**Date.** The calendar icon sits at the right end of the Date heading, in the editor only. Clicking the icon or the date opens the calendar.

**Row controls.** Drag handle and bin are 26 × 26 with 16 px icons, sitting on the amber frame at each side of the row. The dragged row lifts with a `raised` fill and a 1.5 px amber border.

**Dialog.** 480 px wide, padding 32, gap 24, `raised`, 1 px `line`. Buttons at the bottom right, gap 12. Checkbox 20 × 20.

**Message.** Always bottom right, 40 px from the edges at home, 48 px in the editor, preview and settings. `raised`, 1 px `line`, padding 14 20 14 16, gap 12, icon 20. Types: success (amber check), error (`danger` triangle), info (cream i). Success and info disappear after 6 seconds, unless they have a button. Errors stay until fixed or dismissed.

**Tooltip.** Cream with dark text at 12 Medium, padding 7 10, 6 to 8 px from its button.

## 4. Page layout

- **Home:** 8 px amber frame, 16 px from the window edges. The name sits at the top left and breaks the frame, in a dark box with 8 px padding to the right and below. Content starts at 72, 108 and is at most 1440 px wide, centred. The page scrolls inside the frame.
- **Sign in, not found, too small:** the same frame with the name at 176, bottom right, breaking the frame. Content at 72, 88.
- **Editor and preview:** the invoice at 1.3 times its size (773.5 × 1094.6), centred, 40 px below the bar. Pages are 32 px apart.
- **Settings:** form at 72, 128, 640 px wide. Two columns of 308 with gap 24. Preview panel on the right, with the invoice 560 px wide and staying in view.

| Width | Change |
| --- | --- |
| 1440 and up | As designed. Content stops at 1440 |
| 1280 to 1439 | Side margins stay at 72. The editor's invoice moves left so messages don't cover it: left = max(40, width - 1107) |
| 1024 to 1279 | Side margins 48. Preview and Edit in the rows become icons with tooltips |
| Below 1024 | Screen too small |

## 5. The invoice, in points

A4, 595 × 842. x and y are from the top left. "Cap" means y is the top of the capital letters. This is the example with three address lines and one two-line item. Everything below the client details moves with their height.

| Element | x | y | w | h | Style |
| --- | --- | --- | --- | --- | --- |
| Frame | 16 | 16 | 563 | 810 | 8 pt `accent`, drawn inside the box |
| Name box | 16 | 16 | 288 | 31 | Background colour, hides the frame. Text plus 8 right and below |
| Name | 16 | 16 | 280 | 23 cap | DG Black 40 |
| Sender address | 48 | 64 | 202 | 16 a line | M Regular 11 |
| Mobile, Email, PAN labels | 348 | 64, 80, 96 | 40 | 16 | M Regular 11 |
| Their values | 400 | 64, 80, 96 | 147 | 16 | M Medium 11 |
| INVOICE | 48 | 136 | | 18 cap | DG Black 32 |
| TO, INVOICE NO., DATE | 48, 282.5, 419 | 178 | 202, 104, 128 | 10 cap | DG ExtraBold 18 |
| Rules under them | same | 200 | same | 0.5 | One per column. The gaps between them are intended |
| Upright dividers | 266, 402.5 | 178 | 0.5 | To the bottom of the details | |
| Client name | 48 | 212.5 | 202 | 16 a line | M Regular 11 |
| Client address | 48 | 6 below the name | 202 | 16 a line | M Regular 11 |
| GSTIN, PAN No. | 48 | 6 below | 202 | 16 | Label M Bold 11, value M Regular 11 |
| Invoice no., date values | 282.5, 419 | 212.5 | | 16 | M Regular 11 |
| PARTICULARS, AMOUNT | 48, right at 547 | 36 below the details | | 10 cap | DG ExtraBold 18 |
| Rule | 48 | 22 below the headings' top | 499 | 0.5 | |
| First item | 48 | 12 below the rule | 379 | 16 a line | M Regular 11 |
| Its amount | right at 547 | same | 104 | 16 | M Medium 11 |
| Next items | | see the long invoice picture | | | |
| Total bar | 48 | 525 | 499 | 52 | `accent`. Bottom always at 577 without a SWIFT row |
| Words | 60 | Last baseline level with the total | 247 | 16 a line | M SemiBold 11, `dark` |
| TOTAL: | Left of the amount, gap 12 | cap bottom 559 | | 10 cap | DG ExtraBold 18, `dark` |
| Amount | right at 535 | 541 | | 18 cap | DG Black 32. ₹ is M ExtraBold 24 with 6% spacing |
| Rule | 48 | 601 | 499 | 0.5 | |
| BANK DETAILS | 48 | 617.5 | | 10 cap | DG ExtraBold 18 |
| Bank rows | 48 and 144 | 639.5, then every 20 | 84, 187 | 16 | Label M Regular 11, value M Medium 11 |
| Signature | 363 | 634.5 | 184 | 68.2 | Fits this width |
| Signatory name | 363 | 715.5 | | 20 | M SemiBold 14 |
| E. & O.E. | right at 547 | 717 | | 17 | M Regular 12 |
| Rule | 48 | 751.5 | 499 | 0.5 | |
| Footer items | 48, 238, 408 | 776 | | 18 | Icon 18, gap 4, text DG Bold 16, cap top 780.5. Spread across the width, the last one ends at 547 |

DG = Darker Grotesque, M = Montserrat. Letter spacing on all DG text is -2%.

With a SWIFT row, the bank details grow by 20 pt. Everything from the total bar to the end of the bank details moves up by 20 and the footer stays where it is. The signature block stays bottom-aligned with the bank details.

When the words take two lines, the bar grows from the top. Its bottom edge stays put.

**Later pages:** INVOICE at y 64, and on the right a block with Invoice no., Date and Page in the same style as the contact block. Particulars heading 24 below it. **Pages that continue:** a rule, "Continued on page 2" on the left and "Page 1 of 2" on the right in M Regular 11, a rule, then the footer.

## 6. Exact copy

Curly apostrophes and real ellipses. No em dashes.

| Where | Text |
| --- | --- |
| Sign in | Invoices / Sign in to create, edit and download your invoices. / Continue with Google |
| Not approved | someone@example.com doesn’t have access. Try a different Google account. / Try another account |
| Sign-in failed | Sign-in didn’t finish. Try again. |
| Not found | Page not found / This page or invoice doesn’t exist. It may have been deleted. / Go to invoices |
| Too small | Screen too small / Open this on a computer, in a window at least 1024 pixels wide. |
| Placeholders | Client name* · Client address* · Enter GSTIN · Enter PAN No. · Describe the work · Enter amount |
| Field errors | Add the client’s name · Add the client’s address · A GSTIN has 15 characters. This has 14. · A PAN has 10 characters. This has 9. · This GSTIN has a typo. Check it with the client. · This PAN has a typo. Check it with the client. · Describe the work · Add an amount |
| Not ready to download | Add the client’s name and address. · Fix or clear the GSTIN and PAN No. · The GSTIN needs fixing. · Add at least one item with an amount. · 2 items need finishing. · 4 fields in TO need fixing. · Add your details in Settings first. |
| Save status | Saving… · All changes saved · Offline. Changes will save when you reconnect. · Couldn’t save. Trying again… |
| Signed out | You’ve been signed out / Your changes are kept on this computer. Sign in again to save them. / Continue with Google |
| Two tabs | Changed in another tab / This invoice was edited in another tab. Reload to see the latest version before you carry on. / Reload |
| PDF | Making PDF… · Dark version downloaded · Light version downloaded · Couldn’t make the PDF / Your invoice is saved. Try again. |
| Number moved | Number is now SS/007/26-27 / 31st March falls in 2026–27. |
| Edited after download | Already downloaded once / Send the client the new copy. |
| Settings changed | Your settings have changed / This invoice has the older details. / Use latest details |
| Home | New invoice · No client yet · Export CSV · Settings · Sign out |
| Tooltips | Only the newest invoice can be deleted · Finish this invoice to download it · Download PDF · Delete invoice |
| Delete | Delete SS/006/26-27? / Only delete this invoice if you haven’t sent it to anyone. Its number will be used again for your next invoice, so a sent copy would leave two invoices with the same number. / I haven’t sent this invoice to anyone / Keep invoice / Delete invoice |
| Deleted | SS/006/26-27 deleted / Your next invoice will use this number. |
| Export | 6 invoices exported / (file name) · Couldn’t export the CSV / Check your connection and try again. |
| Settings | Settings / These details go on every new invoice. Invoices you’ve already made keep the details they had. |
| Settings help | SVG only, in one colour. It turns cream on the dark version and black on the white one. · Printed on dollar and pound invoices only. · Next invoice: SS/007/26-27 |
| Settings errors | Add the address. · A mobile number has 10 digits. This has 9. · Enter the full email address. · An account number has 9 to 18 digits. This has 7. · An IFSC code has 11 characters. This has 10. · A SWIFT code has 8 or 11 characters. This has 9. · That file is a PNG. Choose an SVG instead. |
| Settings bar | Unsaved changes · Fix the highlighted field to save · Fix the highlighted fields to save · Discard changes · Save changes |
| Leaving settings | Leave without saving? / Your changes to Branch and IFSC code won’t be saved. / Keep editing / Discard changes |
| Settings saved | Settings saved / New invoices will use these details. |

## 7. Screens

In `.private/design/screens`:

| Files | What |
| --- | --- |
| 00 | Components board |
| 01, 02 | The final invoices, dark and light |
| 10 to 13 | Sign in, not approved, not finished, page not found |
| 20 to 30 | Home and its states |
| 40 to 54 | Editor: new, suggestions, PAN, date, amount, hover, errors, row hover, dragging, light, offline |
| 60 to 62 | Preview: dark, light, downloaded |
| 65 to 68 | Long invoices |
| 70 to 75 | Settings and its states |
| 80 to 83 | Currency menu, dollars, pounds, very large total |
| 84 to 93 | Half-filled item, GSTIN typo, saving fails, signed out, two tabs, PDF states, backdating, edited after download, settings changed |
| 95 to 99 | 1280, 1024 and 1920 px, editor at 1280, too small |

Dates in the pictures assume today is 25th December 2026.
