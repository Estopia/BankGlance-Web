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

## The shared sums

`shared/` holds copies of `core.js`, `ops.js`, `plans.js`, `lock.js`, `fun.js`, `watch.js`, `more.js`, `extra.js`, `play.js`, `days.js`, `earn.js`, `keep.js`, `work.js`, `why.js`, `shifts.js`, `ahead.js`, `past.js`, `tidy.js`, `story.js`, `plus.js`, `album.js` and `ask.js` from the extension, plus its version number. **Edit them in the BankGlance repo, never here.** `npm run dev` and `npm run build` refresh the copies when that repo is at `../../Apps/BankGlance` (or its `extension` folder is in `BANKGLANCE_EXTENSION`); commit them afterwards. Run `npm run sync` to refresh them while the dev server is running. On Cloudflare the committed copies are used.

The website asks for an extension update when the extension is older than `NEEDS` in `src/lib/links.js`. Raise that only when the site uses something an older extension can't save or send, not for new sums.

## Test

`npm run build && npm test` checks that `shared/` is up to date, then opens the built site with the extension in a throwaway Chrome, using made-up accounts. It needs the BankGlance repo. For screenshots: `node test/all.cjs <folder>`. To run the same checks on the live site: `BANKGLANCE_SITE=https://bankglance.imaoreo.dev node test/all.cjs`.

Themes, spacing, size and corners are variables in `app.css` (`--space`, `--round`, `--size` and the colours). Use those for a new card's gaps and corners, so your own look reaches it. `plus.cjs` checks words can be read in every theme.

The tests run at the same time: `web.cjs` uses every feature, `more.cjs`, `newer.cjs`, `latest.cjs` and `plus.cjs` the later ones, `side.cjs` pages side by side, quick looks, the diary and the side panel, and `sizes.cjs` opens every screen and tour at five sizes with the made-up data in `full.json`. After adding a feature to `web.cjs`, refresh that file with `SAVE=1 node test/web.cjs`.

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
