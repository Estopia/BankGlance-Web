# BankGlance Web

The website for [BankGlance](https://github.com/imaoreo/BankGlance), a Chrome extension that reads your own bank pages. Built with Svelte and Vite.

**To learn how to use it, read [docs/GUIDE.md](docs/GUIDE.md).** This file is about the code.

It's only static files. The extension hands it the saved data inside the browser, so there's no server, login or copy of the data, and the page rules (CSP) in `vite.config.js` stop it sending anything out.

## Pages

| Address | File | What it is |
|---|---|---|
| `/` | `index.html`, `src/landing/` | The landing page: plain HTML and CSS. It never gets anyone's data, as the extension only runs on `/app`. Old links such as `/#spend` go on to `/app#spend`. |
| `/app` | `app.html`, `src/` | The app. Search engines are told to leave it out. |
| `/privacy` | `privacy.html` | The privacy policy the Chrome Web Store links to. Change it whenever what BankGlance reads or keeps changes. |

`src/lib/links.js` holds the store address. While it's empty, the landing page says it's coming instead of showing **Add to Chrome**.

`npm run build && npm run pictures` takes every picture on the landing page and in the store again, from the real app with the invented money in `pictures/demo.cjs`.

## Run it

```bash
npm install && npm run dev
```

It opens on `http://localhost:5187`. Connect once from the BankGlance button in Chrome's toolbar, then open that address yourself, because the button opens the live site.

## Modules

Every screen is a module, listed by category in `src/modules.js`. To add one, write it in `src/screens/` and give it a line there: the menu, its address and its switch in **Settings** come from that list. A module can have `tabs`, more pages along its top with addresses like `#plan/calendar`, for things too small for the menu. Switched-off ones are kept in `off` in the saved data, and nothing else about them changes.

## Help and tours

- `src/guide.js` holds every word of help. The tours, the Help screen, search and [docs/GUIDE.md](docs/GUIDE.md) all come from it. After changing it, run `npm run guide`; `npm test` fails if the document is behind.
- A new screen needs an entry there, or the test fails. Each step's `at` is the start of a card's heading, or a selector. If you rename a heading, change it there too, or that step is left out of the tour.
- Don't put amounts of money in it, because they'd still show after pressing H.
- `src/lib/Tour.svelte` draws the tour. `App.svelte` starts it on the first visit to a screen, once there's an account. Which ones have been seen is kept in `localStorage` as `toured`.

## Setup guide and icons

- `src/screens/Start.svelte` is the setup guide. It shows until `started` is saved, and from **Run setup again** in Settings. Everything picked in it is saved as one change, `setUp`, so one Undo takes it back. What each goal and level switches on is in `src/lib/wants.js`, so add a new screen there too.
- `src/lib/Icon.svelte` draws every icon in whichever style is picked. Emoji are drawn with CSS, so they never end up in copied text or a spreadsheet.

## Invoices as PDFs

`src/screens/Make.svelte` prints with Chrome's own window, so nothing is sent anywhere. Its print styles hide everything but the page, and the page's title is changed while printing because Chrome names the file after it.

## Home and search

- `src/cards.js` lists every card Home can show and the ones it starts with. A card is a `src/lib/` file that works with no props, so the same one can sit on its own screen too.
- Searches and charts you keep are cards too, with ids like `search:abc`. `cardOf(id, state)` finds any card.
- `src/lib/Search.svelte` is the Cmd+K box. It opens a screen with `visit(id, pick)`, and that screen reads the pick once with `arrive(id)`.
- `src/lib/waiting.js` is the one list of things waiting for you, used by Home and This week.

## Looks and hidden amounts

- Colours are in `src/app.css`, chosen by `data-mode` and `data-accent` on the page. `src/lib/look.svelte.js` sets them, and the test checks every accent can be read on every background. Graph colours never change.
- Import `fmt` from `src/lib/format.js`, never from the shared sums, or that amount will still show after pressing H.

## The sums, and saving

Every sum is in `shared/`, as plain files with no page in them, so they can be tested on their own. **`text.js` is the exception: edit it in the BankGlance repo**, as reading dates and money is the extension's job. `npm run dev` and `npm run build` refresh the copy when that repo is at `../../Apps/BankGlance` (or its `extension` folder is in `BANKGLANCE_EXTENSION`). On Cloudflare the committed copy is used.

- `core.js` has categories, duplicates, transfers, safe to spend and CSV. `ops.js` has every change to the saved data.
- `keeper.js` makes the changes: it adds pages the extension has read, keeps undo, history and daily copies, works out reminders for two weeks ahead, and hands the result to the extension to keep. If another tab saved first, it starts again from the newer data.
- `src/lib/store.svelte.js` connects it to the page. **Extensions before 0.50 make the changes themselves**, so it sends them the old way when `keeps` isn't in their message. Keep both working until nobody has the older one.
- **A new feature doesn't need a new extension.** Put its data in the saved data, or in a box of its own called `box:<name>`, and its reminders in `alerts` in `fun.js`. Raise `GUIDE` in `keeper.js` if `guideOf` changes.

The website asks for an extension update when the extension is older than `NEEDS` in `src/lib/links.js`. Raise that only when the site can't work without it.

## Test

`npm run build && npm test` checks that `text.js` is up to date, tests the sums (`test/unit/`), then opens the built site with the extension in a throwaway Chrome, using made-up accounts. It needs the BankGlance repo. To test with an older extension, put its folder in `BANKGLANCE_EXTENSION`. For screenshots: `node test/all.cjs <folder>`. To run the same checks on the live site: `BANKGLANCE_SITE=https://bankglance.imaoreo.dev node test/all.cjs`.

Themes, spacing, size and corners are variables in `app.css` (`--space`, `--round`, `--size` and the colours). Use those for a new card's gaps and corners, so your own look reaches it. `plus.cjs` checks words can be read in every theme.

The tests run four at a time: `web.cjs` uses every feature, `more.cjs`, `newer.cjs`, `latest.cjs` and `plus.cjs` the later ones, `side.cjs` pages side by side, quick looks and the diary, `password.cjs` the password, and `sizes.cjs` opens every screen and tour at five sizes with the made-up data in `full.json`. After adding a feature to `web.cjs`, refresh that file with `SAVE=1 node test/web.cjs`.

## Cloudflare

Live at https://bankglance.imaoreo.dev, as static files (`wrangler.jsonc`). `workers.dev` and preview addresses are off, and the extension only answers that exact address.

**Pushing `main` publishes it.** `.githooks/pre-push` builds the commits being pushed, tests them, deploys, then lets the push through. If anything fails, nothing is pushed or published. Turn it on once per computer:

```bash
git config core.hooksPath .githooks
```

It needs `npx wrangler login` and the BankGlance repo beside this one. `git push --no-verify` pushes without publishing, and `git push --dry-run` still publishes. Changes made on GitHub's website, or pushed by someone else, don't publish.

That's deliberate: don't connect this repo to Cloudflare's Git builds, because then everyone who can push here could publish. **Whoever can publish to that address can read the bank data of any browser connected to it.**

Bank logos aren't in this repo, as they're the banks' trademarks, so each bank shows as its initial. Any `public/banks/<name>.png` you add yourself is used instead (the names are in `src/lib/Badge.svelte`). Git ignores that folder, and the publishing step copies it from your computer.

## Questions, receipts, reports, trips and games (0.26.0)

- Cmd+K answers questions through `ask.js`: set kinds of question, no AI and nothing sent anywhere.
- Receipt photos are shrunk here and kept by the extension on their own, not in the saved data. Locked backups include them.
- The monthly report prints on its own. The print rules are at the end of `app.css`.
- Bingo, the pet, records and the quiz are on Fun, and the pet can go on Home.

## Payday, pots, what you owe and big costs (0.25.0)

The checklist is on Plan, pots are on Savings, and the other two are screens of their own. Pots only exist in BankGlance: nothing moves at the bank.

## Undo

`go()` shows an Undo button when the extension says a change can be taken back, and Cmd+Z works anywhere you aren't typing. The steps live in the extension's memory (`undo.js`), so they're gone when Chrome closes.

## Looking back (0.23.0)

- Money map is `src/screens/Flow.svelte`. Compare two months, Price rises and No-spend streak are cards in `src/lib`.
- `work(pence)` in `store.svelte.js` turns a price into hours. It gives nothing while amounts are hidden, because hours would give them away.
- `LOGIN` now comes from the extension's `core.js`.

## Licence

[MIT](LICENSE). BankGlance is an independent project and isn't connected to any bank. Bank names belong to their owners, and are only used to say which sites it can read.

# How the sums work

## Income and forecast

Income works out who pays you, how often and the usual amount, and only counts what you say yes to. A bigger first payment is left out as a set-up one. Forecast adds up your everyday accounts day by day: income, bills, standing orders and savers, less your usual day-to-day spending (whole weeks, without the dearest one). What-ifs tried on Forecast itself aren't saved, but the ones on its What-ifs tab are. The sums are in `shared/plans.js`.

## Rules, categories and tags

- **Rules** are kept in `rules` and applied by `settle` in `core.js` whenever payments are shown, never to the saved ones. A category picked for one name comes first, then the newest rule that fits. `skip` leaves a payment out of spending, income and budgets.
- **Categories** have a key that never changes, and `cats` holds your own ones, new names and hidden ones. Always store the key and show `catName(key)`.
- **Tags** are in `tags`, and which payments have them in `tagged`. `shared/watch.js` adds them up and writes the spreadsheet export.

## Notes, splits and cash

- `split` holds what part of a payment was for something else, `notes` your own words, and `cash` the pot: what you started with, were given and spent.
- `BG.partsOf(t, learned)` gives a payment's categories and amounts, which always add up to the payment. Use it anywhere spending is added up by category.
- `BG.cashPot(state)` takes the state as saved. Cash you log uses up the oldest money first, so a withdrawal is never counted twice.

## ISAs, the future, round-ups and wishes

- `more.js` works these out. `ISA_LIMITS` holds the limits from gov.uk by tax year. **Add each new year's there**, or the screen says it hasn't been added.
- An account's `isaType`, `flex` and `isaExtra` (paid in but not read, for one tax year) are your corrections.
- `roundup.steps` says what to round up to from which Monday, and `roundup.moved` what you've moved for each week. `wishes` is in the order you want them.

## Looking back, streaks and reminders

- `compare`, `prices`, `flows` (the money map) and `streak` are in `more.js`. The map's two sides always add up to the same.
- An account's `txAt` is the last day its payments were read. Seeing only its balance doesn't count as knowing what was bought.
- `stale` holds how many days before each bank's reminder, 0 for never. Pressing one opens the address in `LOGIN` in `text.js`.
- `hourly` is what an hour of work pays, and turns prices into time on the website.

## Undo, invoices and low balances

- `undo.js` works out what each change touched and puts only that back, so bank readings since then stay. The last 30 are kept in the extension's `temp:steps`, until Chrome closes. `FINAL` in `ops.js` lists what can't be undone.
- `invoiceList` in `plans.js` matches invoices to payments. In the forecast, one takes the place of the nearest guess for the same person.
- `lowSoon` in `extra.js` looks at each everyday account on its own.
- `hidden` in the extension's storage is shared by every BankGlance tab.

## Payday, pots, what you owe and big costs

- `payShare` in `extra.js` shares out your last pay. Lines tick themselves off from payments, except ones with no account, which use `ticks`.
- `loanList` in `plans.js` takes payments to a company off what's left, and `billsOf` turns what's still due into bills, so they count everywhere bills do.
- `costsAhead` finds the smallest monthly amount that covers every cost by its date.

## Questions, receipts, reports, trips and games

- `ask.js` answers set kinds of question. Answers are parts (words, `{ money }`, `{ date }`, `{ who }`, `{ cat }`), so the website can hide amounts and use your own names.
- `play.js` has records, bingo, the pet and the quiz. Records use only weeks and months where every day was read.
- Receipt photos are saved by the extension as `photo:<id>`, outside `state`. The website clears any, as it opens, once their receipt is gone and Undo can't bring it back.
- `extra.js` also has `receiptList`, `tripBudget` and `report`.

## Daily copies, missing payments and the calendar

- **Daily copies** are saved as `day:<id>` before the first change of a day, and `days` lists them. 14 are kept, plus three from before going back or restoring. Deleting everything clears them.
- **`missing`** in `days.js` checks that payments between two balances make up the difference. Payments dated within a day or two of a reading may fall on either side, so it can miss one but shouldn't make one up.
- **`calendarOf`** puts `moneyMoves`, big costs, trials, savers ending, receipts and refunds on days. **`ics`** makes the calendar file; its ids must stay the same for the same event, or importing again would add copies.
- An account's `rates` keeps each rate from the day it was first seen.

## Tax, rates, switch offers, rolling budgets and the weekly limit

All in `earn.js`.

- **`taxPot`** uses the figures in `TAX`, one entry for each tax year with the gov.uk pages beside them. A year without an entry shows income and costs but no tax. Add the next one each April.
- **`spare`** only sorts your own accounts by rate, up to each one's limit and ISA allowance. It isn't advice, and the screen says what it can't know.
- **`rateList`** compares a rate with the last one from the same place, so typing one never looks like the bank changing it.
- **`rolled`** works out each month's budget from `rolls`, which keeps every budget from the month it started. Every screen showing a budget uses it or `budgetsFor`, so they agree.
- **`weekLimit`** runs Monday to Sunday.

## Searches and charts

- **`findTx`** in `keep.js` is the one search, used by Transactions and by kept searches. `rangeOf` turns "this month" into dates each time, so they move along.
- **`chartOf`** adds up each week or month. A gap means nothing was read then, which isn't the same as nothing spent. Balances and spending can't share a chart.

## Why a payment counts, and the history of changes

- **`why`** in `why.js` asks the same functions the pages use (`realTx`, `readyIncomes`, `listedIn`, `regulars`), so it can't disagree with them. Don't copy their rules into it.
- **`ahead.js`** has saved what-ifs, First home, contracts and price changes. **`past.js`** has the time machine, races and the year poster. The time machine must give the same total as the all-time chart for every day, and a test checks that it does.
- **`story.js`** has the quick look card and the diary. A diary day that wasn't read says so, and never says nothing was bought. It also has the roasts, higher or lower, the seasons and the monthly quests. Roasts only use places you chose to buy from, and never health, gifts, debt, betting or anyone who could be a person. Quests are kept once picked, and only finish once the bank has been read to the end of the month.
- **`plus.js`** has the saver planner, paying loans off faster, student loans and alerts you make yourself. The planner takes its dates and interest from `saverPlan` and `endings`, and paying faster goes through the same payments as `loanList`, so neither can disagree with Savings or You owe. Student loan interest and write-off dates are in `STUDENT`, from GOV.UK on 29 December 2026; the starting points come from `PAY` in `work.js`. It also has shopping lists (`basket`), trips (`tripPlan`, `tripsDue`), cars and bikes (`vehicle`, `fuelIdeas`) and important dates (`docDates`). A booking's linked payments are tagged as well but only counted once, only what's still to pay reaches the forecast, and a car's costs are notes that never change your spending. Usual renewal costs are in `DOCS`, from GOV.UK on the same day. None of these take a long number.
- **`album.js`** has the trading cards, Money detective, time capsules and where things stand in the town. Cards and cases only use what `fair` in `story.js` allows, so people, health, gifts and betting never appear. A closed capsule only gives out its dates, though its note is in the saved data and in backups. Moving one thing in town writes down where everything is, so nothing else shifts.
- **Alerts you make** ignore whatever they already matched when they were made or changed, and anything over two weeks old.
- **Sticky notes** remember a shop or person by the bank's own words, not by the name shown, so renaming or merging them keeps the note.
- **Pages side by side** on the website are frames of the same site. Only the page around them talks to the extension. The extension's `bridge.js` listens for activity inside them too, or the PIN would lock while you were using one.
- **`tidy.js`** has Tidy up, the Chase list, and the tax pack with the zip it goes in, plus Cushion, Cut back, True cost and gift cards. Tidy up only lists guesses, never a category you or a rule chose. The tax pack takes its figures from `taxPot`, so it always matches the Tax tab. Nothing in it is ever sent, and chase messages never have bank details in them. Gift cards refuse anything with eight or more digits, so a card number can't be saved by mistake.
- **`mergeIdeas`** only ever suggests. Words in `DULL` say nothing about which place it is, and places sharing a first word in `COMMON` are never matched. A no is kept in `mergeNo`.
- **`coverage`** never calls a month missing, as nothing read can just mean a quiet month. `BGDays.missing` is the one that can prove a gap.
- **History** is the extension's `log`, outside `state`, so it isn't in backups and survives going back a day. `BGUndo.putBack` takes back one old change and refuses if anything added since still uses what would go. Every change needs its own wording in `WAS` (a test checks).

## Merging names

The `merge` change gives any set of names one name in `state.names`, so shops, people and payers count as one. `BGFun.mergeable` lists everything that can be picked. `BGPlans.paidBy` matches saved payers to names merged with them, leaving out refunds. Saved keys aren't rewritten, apart from a chart's shops, so taking a merge apart is safe.

## Payslips, travel, meters and invoices

All in `work.js`. **Each April, add the new year** to `PAY` and `MILES` from the gov.uk pages beside them. Until then those screens say there are no figures.

- **`payslip`** works out one usual payday in pence. `payYear` works out every payday of a tax year on HMRC's running total, using the pay in `payslip.paid` for the ones that differ and `payslip.start` for a job begun partway through. `payFor` goes backwards, from what arrived to the pay before tax. The rules come from HMRC's "Specification for PAYE tax table routines" and its employer guide CWG2. `taxCode` reads the code, and answers nothing for one it doesn't know rather than guessing.
- **`travel`** keeps miles in tenths. The first 10,000 are counted for each kind of work and vehicle separately, in date order. `taxPot` adds the trips for your own work to its costs.
- **`meter`** gives each day the price from its own date. Days before a new meter are left out, and it needs 28 days before guessing a year.
- **`saveInvoice`** works out the amount from `lines` when there are any, so the page and the list can't disagree. Your details are in `me`.

## Check-ins, savings challenges, gifts and outfits

All in `keep.js`.

- **`checkIn`** looks back at the month that's just ended. `checkDue` is true from the 1st until `finishCheck` saves it, which also starts the budget or challenge you picked, so one undo takes back both.
- **`saveUp`** works out the squares each time; only the ticked ones are saved, in `saveUps`. `challenges` is the older Fun one. A linked account is only asked about squares ticked since it was linked and before it was last read.
- **`withGifts`** puts gift lists into `costsAhead`. One that belongs to a cost already there lowers it by what's been bought, and never adds to it.
- **`outfits`** says what's earned. `ownOutfits` keeps it for good, so removing a challenge never takes a hat back.

## Groups, uses, the town and bosses

All in `days.js`, with their changes in `ops.js`.

- **`groupSettle`** works out what everyone in a group owes. `fewest` finds the smallest number of payments that settles them, by keeping apart people who cancel out between themselves. Pennies that don't divide go to the first few people, so every cost adds up. You are always the person called `me`.
- **`groupOwe`** puts your part in Who owes who and keeps a link to it, so it counts as paid once `owed` sees the money.
- **`perUse`** divides what something costs by the times you pressed Used it.
- **`findBoss`** picks the month's category from the month before. It's saved in `bosses` as soon as it's seen, so payments read later can't change it. **`fight`** waits for the bank to be read to the end of the month before deciding.
- **`town`** lists what's been earned, and the website saves new buildings in `town`. Nothing removes them.

## Checks

- `watch.js` works out odd payments, refunds, trials, cancelled subscriptions and yearly bills. Nothing it works out is saved: only your answers are, in `fine`, `refunds`, `trials`, `cancelled`, `yearly` and `yearlyNo`.
- `BGPlans.billsOf(state)` adds each yearly bill to the monthly ones, on the day it's next due. Use it anywhere bills go into a sum.
- The kinds of notification are listed once, in `ALERTS` in `core.js`. A new one also needs its screen in `background.js` and its name in the website's `Setup.svelte`.

## Home, This week, habits and the safety net

- `home` holds the cards on Home, in order, as `{ id, wide }`. The website decides what each id is, so an unknown one is ignored.
- `net` holds the safety net's target in months and which accounts count. Without a choice, everyday accounts, savings and Premium Bonds do.
- `week`, `habits` and `safetyNet` are in `watch.js`. The first two leave bills out, using `choice` from `fun.js`.

## Backups, looking back and notifications

- **Backups** are locked with your password (`shared/lock.js`: AES-GCM, PBKDF2-SHA-256 with 600,000 rounds). The password is never saved, so a forgotten one can't be recovered. The saved data in Chrome is only encrypted once a password is set, which the extension does.
- **`shared/fun.js`** holds the sums for Shops, People, the calendar, Wrapped, "Can I afford it?", challenges, the guessing game, Premium Bonds and notifications.
- **People** groups payments by name and leaves out moves between your own accounts, saying how many. Two spellings of a name are only joined when you say so, which gives both the same name through `rename`.
- **Who owes who** is kept in `debts` and added up by `owed` in `fun.js`. Payments are marked as a loan, partly one, a gift or neither; shares of shop payments are added with **Split** in Transactions or on the person's card, and cash by hand. Unmarked payments the other way pay a debt off, but never below nothing. It doesn't change spending totals.
- **Interest** adds what's been paid to what's building up: each day's balance since the last interest payment, at today's rate (`accrued` and `interestReport` in `plans.js`). Investments show a gain once you type what you've put in (`growth`), and later payments to them are added when the bank names them.
- **Suggested budgets** use the middle one of up to six whole months, rounded up. They need two whole months.
- **Saver endings** come from `endings` in `plans.js`, using the same sums as the Savings cards.
- **Premium Bonds** rates are typed into `DRAWS` in `fun.js` from nsandi.com/historical-interest-rates. Add a line there, and update the date in the website's `Fun.svelte`, when NS&I changes them.
- **Notifications** are checked hourly in `background.js` while Chrome is open. Each kind is off until switched on in Settings, and each one shows once.

## Reporting a problem

**Never put your real bank details in an issue.** Copy page layout blanks out names, numbers and amounts, but read it through before you post it.

## Licence

[MIT](LICENSE). BankGlance is an independent project and isn't connected to any bank. Bank names belong to their owners, and are only used to say which sites it can read.
