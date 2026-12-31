# Using BankGlance

<!-- Made from src/guide.js by `npm run guide`. Edit that file, not this one. -->

The same guide is on the website: press **?** beside the name for a tour of the screen you're on, or **All help** for everything.

## Getting started

1. The setup guide opens the first time. Run it again from the top of Settings.
2. Log in to a bank in another tab, the way you always do. BankGlance reads what's on the page.
3. New accounts appear at the top of this website to check. If one matches your bank, press Looks right, save it.
4. Open each account once so its payments are read. Scroll further back, or load more, for older ones.
5. Set your payday in Settings.
6. Say yes or no to the suggestions on Plan and Income.
7. Save a locked backup in Settings.

## Keeping it up to date

- BankGlance can't fetch anything by itself. It only sees what you open, so log in to a bank whenever you want it refreshed.
- Last read, at the bottom of the menu, shows how old each bank is. Press one to open its login page.
- Refresh all, under Last read, opens each bank's login page in turn. You log in, it reads the balances, then the next bank opens by itself. It never logs in or out for you.
- A payment read twice is only kept once, so opening the same page again does no harm.
- Settings can remind you about a bank after a number of days you choose.

## How the numbers work

- Safe to spend is your everyday accounts, less bills, standing orders and savers due before payday, less what you always keep back, shared over the days left.
- Money moved between your own accounts is spotted and left out of spending and income.
- Usual amounts come from what you normally pay. For pay that changes, the lowest is used unless one amount is common or you pick the average.
- Anything marked about or likely is an estimate. Your bank has the final say.
- If some days were never read, screens say so instead of guessing.

## Search and questions

- Press Cmd+K (Ctrl+K on Windows) on any screen to find a shop, person, account, payment, screen or help.
- Press a heading in the menu, such as Looking back, to close or open that part. It stays that way next time.
- In a wide window, the button beside Search puts two or three pages next to each other, and saves the sets you like. The menu opens pages in the one you last pressed.
- Rest the mouse on a shop, person or category for a small card about it. Settings can switch that off.
- You can also ask, such as "how much at Greggs in October", "when is payday", "how many times did I go to Tesco this year" or "how much do I have in savings".
- It knows a set list of question types. There is no AI, and nothing leaves your computer.

## Shortcuts

| Key | What it does |
|---|---|
| G then a letter | Open a page, such as G then S for Spend. Wait after G for a list, or change them in Settings |
| Cmd+K | Search or ask |
| H | Hide or show every amount |
| ? | Tour of the screen you are on |
| Cmd+Z | Undo your last change |
| Shift+Cmd+Z | Redo it |
| Esc | Close whatever is open |

## Tours

- Each page shows you around the first time you open it. Press Skip to close one, or Skip the tours on every page to stop them all.
- Press ? to see a page's tour again at any time.
- Reset seen pages, here or in Settings, makes every page show its tour again. This is remembered separately in each browser.

## Fixing mistakes

- Most changes show an Undo button for a moment, and Cmd+Z works after that. The last 30 are kept until Chrome closes. For anything older, Checks then History can put back a single change from the last 60 days.
- To go further back, use Go back a day in Settings. It also has a copy from before you restored a backup.
- Delete everything can't be undone. It deletes those copies as well.
- Wrong category: change it in Transactions. For lots of names at once, add a rule in Categories.
- An odd name from the bank: press it in Transactions and type your own.

## Privacy and backups

- Everything stays in this Chrome. Neither the extension nor this website can send it anywhere.
- BankGlance never types, clicks or reads passwords, and it skips any page showing a password box.
- The saved data is not encrypted unless you set a password, so anyone who can use your computer account could read it. Locked backups are always encrypted.
- A password in Settings encrypts everything saved: accounts, payments, history, daily copies and photos. It needs version 0.50 or newer of the extension. Bank names, the days they were read and a few settings stay readable.
- With a password on, banks you open while it is locked are still read, and added when you unlock. A forgotten password cannot be recovered, so keep a backup.
- A PIN in Settings stops people looking, but does not encrypt anything. Forget it, and it comes off 24 hours after you ask, with your data still there.
- Removing the extension deletes the data. Save a backup first, and never move its folder.
- Disconnect website, on the BankGlance button in the toolbar, stops this website seeing anything until you connect again.

## When something is wrong

- A page isn't read: refresh it, wait for it to finish loading, then look at the BankGlance button in Chrome's toolbar.
- Still nothing, or it's wrong: press Copy page layout in that button on the same page. It blanks out names and numbers, and it's what's needed to teach BankGlance the page.
- This website isn't answering: check BankGlance is switched on in chrome://extensions, then refresh.
- Something is counted as spending when it was a transfer: log in to both banks, as it needs to see both sides.
- No notifications: allow Chrome in your Mac's notification settings.

## Day to day

### Home

The cards you pick, in the order you like. Good for a quick look each day.

- **Change cards:** Press this to add, remove, widen or move cards. You can drag a card by its title bar, or use its buttons.
- **Waiting for you:** Anything that needs a decision, from every screen. Press one to go straight to it.
- **Money to move:** Transfers to make so no account runs short before payday. Tick one once you've done it.
- **Coming up:** Bills, standing orders and pay-ins due before payday.
- **Latest payments:** The newest payments from all your banks together.

### Home: Notes

Notes you can stick to a page, an account, a shop or a person. They show up there each time, and can come back on a day you pick.

- **New note:** Pick what it is about, write it, and add a day if you want reminding. The note button near the top of the menu does the same for the page you are on.
- **For today:** Notes whose day has come. Got it clears the day and keeps the note.
- **Your notes:** All the others. Press where one is stuck to go there.

### Spend

How much you can spend each day until payday, once everything due has been taken off.

- **Safe to spend:** Your everyday accounts, less what's due before payday and what you always keep back, shared over the days left. Savings aren't touched.
- **Going out before payday:** Everything that's been taken off. If a bill is missing here, the number at the top is too high.
- **Looks like a regular payment:** Payments that seem to repeat each month. Press Add to bills if one should be counted.
- **Spent this month:** Each category against its budget. Set budgets in Categories, where you can also let them roll over.
- **Spending so far:** This month against last month, day by day. Move along the graph to see any day.
- **Can I afford it?:** Type a price and it checks your next three months, including what's still to come in and go out.

### Spend: Cut back

Try spending less and see what it adds up to, without changing anything.

- **What you would keep:** For a month, a year and five years. Make these my budgets saves the ones you changed, and Undo takes them all back.
- **Each category:** Slide down from your usual month. Bills and subscriptions are left out of these.
- **Subscriptions:** Untick one to see what it saves. That does not cancel it.

### Spend: Shopping list

A shopping list that adds itself up, against what is left of your food budget.

- **The list:** Type each thing with its price. The price is remembered for next time, because your bank only ever shows the total.
- **New list:** Start empty, or from an old list with everything unticked.
- **The real payment:** After you finish, link the payment to see how close the list was.

### Plan

What has to happen between now and payday, and which account it comes from.

- **What's left:** What's left on payday after everything below. Food and day-to-day spending isn't taken off, so expect less than this.
- **Payday checklist:** What to do with your last pay. Most lines tick themselves when the payment is read. Add your own at the bottom.
- **Money to move:** Transfers that stop an account running short. You make them in your bank, then log in there again so they're read.
- **Enough in each account?:** The lowest each account gets before payday, and on which day.
- **What happens when:** Everything known to be coming in or going out, in date order.
- **Are these standing orders?:** Worked out from your payments. Say yes to the real ones. A no is remembered.
- **Standing orders:** Ones your bank listed or you said yes to. Open a bank's standing orders page to read its full list.

### Plan: Calendar

Pay, bills and other dates on a calendar, for the next six months.

- **The month:** Use the arrows to change month. The totals only count what is still to come, and leave out food and other day-to-day spending.
- **Each day:** Press a day to see everything on it. Days that have passed show what you spent.
- **The day you pressed:** What is due and why. Pay goes on the latest day it usually lands.
- **Save for your phone:** Makes a file you can open on your phone to add the dates to its calendar. Pick which kinds of date go in it. Amounts are left out unless you tick the box.

### Plan: Meters

Your gas and electricity readings, what they cost, and whether your Direct Debit keeps up.

- **Your meter:** Add the meter, then type the number on it each month. Tick New meter if it was swapped.
- **Prices:** Copy both prices from your bill, in pence. Each one counts from its date, so older days keep the old price.
- **What it comes to:** Use a day, and a guess at a month after 28 days. It stays rough until a full year has been read.

### Income

Who pays you, how often and how much to expect.

- **What to expect:** About what comes in during an average month, and who pays you next.
- **Is this income?:** Regular payments to you that look like pay. Say no to friends paying you back.
- **Something missing?:** Type a name or amount to find a payment, then press Why? to see whether it counts as income and what to change if not.
- **Add one yourself:** For pay that hasn't been read yet. After two or three payments the real dates and amounts take over.
- **Your income:** For pay that changes, choose whether to plan on the usual or lowest amount, or the average. You can also leave one out. If it has the wrong timing, such as monthly for something paid every 4 weeks, pick how often it comes.
- **Month by month:** What came in each month. This month is only part done.

### Income: Payslip

Works out what a payday should come to, with overtime or a bonus too, next to what arrived.

- **From your payslip:** Yearly pay, tax code, pension and student loan. The code is on your payslip.
- **Where it goes:** Tax, National Insurance, pension and loans, and what is left.
- **A payday that differs:** Type the pay before tax for a payday with overtime, a bonus or less pay, and see how much of it you keep.
- **What arrived:** Your last six paydays, each next to its own sum. If one is out, it says what pay before tax would explain it.

### Income: Shifts

Your shifts, what they should pay and when, and the holiday they build up.

- **Next pay:** What your shifts come to for the next payday, before tax, and after it if Payslip is filled in for this job.
- **Add a shift:** Add your job once, then each shift. For one that ends after midnight, type the finish time as normal.
- **A week at a time:** Same as the week before copies your shifts, so you only change what is different.
- **Paydays:** Each pay period next to what arrived, if you have picked who pays you.
- **Holiday:** What you have built up, taken and have left. An estimate from the legal minimum, so your contract can give more.
- **Your job:** Add a pay rise with the day it started, and older shifts keep the old rate. Night, Sunday and overtime rates go here too.

### Income: Tracker

Ticks off a payment you should get every week or month, and shows any that never came.

- **So far:** Everything that has arrived, how much was late, and what is left until the last day.
- **Week by week:** A square each time it is due. Press one to see when it came, or to say nothing was due that week.
- **Weeks off:** Add holidays so those weeks are not shown as missing.
- **How it works:** A question mark means your bank has not been read since then, not that it is missing.

### Income: Compare jobs

Two jobs side by side, after tax, travel and unpaid time.

- **The first job:** Pay by the hour or year, the hours, and what getting there costs in money and time.
- **The second:** The same for the other one. They are kept as you type.
- **What you keep:** The last line is what an hour of your time is worth, counting breaks and travel. The job with the higher rate does not always win.

### Invoices

What you've billed, who still has to pay and how late they are.

- **Add an invoice:** Who it is for, the amount and when it is due. Use the name your bank shows, or your own name for them.
- **Still to come:** Ticked off by themselves when a payment of the right amount arrives. If one looks close, it asks you first.
- **How it works:** Invoices that are on time count as money coming in on Plan and Forecast. Late ones wait until they are paid.
- **Paid:** Where they go once paid, with how many days it took. Press Not paid if the wrong one was ticked.

### Invoices: Make one

Write an invoice, see the page as you type, and save it as a PDF.

- **Your details:** Typed once and used on every invoice. Bank details are optional.
- **What you did:** One line for each thing. Hours work too, such as 1.5 at your hourly rate.
- **Save as PDF:** It lists anything still missing, opens the print window, and adds the invoice to your Invoices page. It does not do VAT.
- **The page:** Exactly what your customer gets.

### Invoices: Travel

Miles for work, and what they are worth.

- **Add a trip:** Type the miles one way. Your own work and an employer are kept apart.
- **Same again:** Trips you have made before. Press one to add it for today.
- **What counts:** Going to your usual workplace does not. Trips for your own work go into your costs on Tax.

### Invoices: Tax

Roughly how much tax to put aside if you do your own work, as well as or instead of a job.

- **What to put aside:** Tax and National Insurance on your profit since 6 April. It is an estimate, not a tax return.
- **Who pays you for work:** Tick anyone who pays you as self-employed. Paid invoices count by themselves, and wages should stay unticked.
- **About you:** Scotland has its own rates. Add your yearly pay before tax too, because a job uses up your tax-free amount.
- **How it adds up:** Uses your costs or the trading allowance, whichever leaves less to pay.
- **Costs:** Mark these in Transactions: press Edit on a payment, then Work cost. You can also mark a shop as always for work.
- **Dates to know:** When to register with HMRC, send your return and pay.
- **Records to keep:** One zip with the year's income, costs, interest, invoices and receipt photos. It lists costs with no receipt first, so you can add them.
- **What this leaves out:** Student loans and a few other things aren't worked out, so check those yourself.

### Forecast

Your everyday balance over the months ahead, day by day.

- **The lowest point:** The least your everyday accounts should have together, and the day it happens.
- **Day by day:** Pick one, three or six months. Move along the line to see any day. It gets rougher the further it goes.
- **What if?:** Try out a purchase or a new monthly cost and watch the line move. Nothing is saved, and it's gone when you leave.
- **Money coming in:** Untick someone to see life without that pay. A last date here is saved, which is handy when work stops at the end of term.
- **Day-to-day spending:** Taken off every day for food, fun and the rest. It uses your usual unless you type your own.
- **Month by month:** The same forecast as a table, with the lowest point in each month.

### Forecast: What-ifs

Big changes you are thinking about, tried out over a year next to how things are.

- **Start a plan:** Moving out, a car or losing a job come with the usual things to think about, and no made-up prices.
- **The chart:** Your everyday money as things are, and with up to three plans.
- **Side by side:** How low each one takes you, and when. Press Change to fill in prices, and the chart moves as you type.

### Transactions

Every payment that has been read, from all your banks in one list.

- **Search and filters:** Search by shop, amount or note, or narrow it by account, category, tag or dates. The totals in and out show underneath. Then tag or export just those.
- **A payment:** Press the name to type your own name for it, used everywhere from then on.
- **Keep this search:** Keeps the words and filters, with a total that stays up to date. Put it on Home to see it each day.
- **Edit:** Say who owes you part of it, split it between categories, or add a note, tag or receipt. Sent back watches for a refund, and Why? shows how it was read and what it counts towards.
- **Change several:** Tick lots of payments, or everything you searched for, then set a category, tag or note once. One Undo takes it all back.
- **Category:** Change it once and every payment with that name follows, old and new.
- **Delete:** Removes a payment that was read by mistake. If you slip, press Undo or Cmd+Z.

### Transactions: Tidy up

Checks the categories BankGlance had to guess, one place at a time.

- **The question:** Enter says yes, 1 to 9 picks a category, S skips and Z goes back. One answer covers every payment from that place, unless you tick Just this one.
- **The payments:** What it was asked about, with the wording your bank used.
- **Up next:** Places that could not be guessed come first, then the ones you spend most at. Anything you or a rule chose is never asked about.

### Cash

What's in your wallet, and where the cash goes after the cash machine.

- **Your pot:** Start by counting what's in your wallet. Cash machine withdrawals from that day on are added by themselves.
- **What you spent it on:** Log what you buy with cash and pick a category. It moves out of Cash and into that category.
- **What went in:** Every withdrawal, and cash people gave you, which you add here.
- **How it counts:** The oldest money is used first and nothing is counted twice. You can change what you started with here.

### Cash: Gift cards

Gift cards and points, what is left, and when they run out.

- **Yours:** Log what you use and it works out what is left. The next to run out is first.
- **Add one:** Give it a nickname. Never type the number or PIN.
- **How it counts:** Buying a gift card was already spending, so using it is not counted twice.

## Your money

### Everything

Every account you have and what it all adds up to.

- **The total:** All your accounts together, and how much of it is everyday money, savings or investments.
- **Over time:** Worked backwards from your payments, as far as they have been read, or pick a shorter time. The dashed part is an estimate, for before every account had been read.
- **Accounts:** Grouped by type. Press a balance to correct it, which is how you update accounts you've added by hand.

### Everything: Time machine

Your money as it was on any day that has been read.

- **Pick a day:** What you had in total, and how it has changed since.
- **Each account:** Worked back from your balances and payments. Anything marked as a guess is from before that account was read.
- **The 30 days before:** What you were spending on at the time.
- **What was due next:** Regular payments that really went out after that day.
- **The months around it:** Your total for three months either side.

### Savings

Your savings accounts, regular savers, goals and pots.

- **Next pay-ins:** When each regular saver takes its next payment, and how much.
- **When your savers finish:** End dates, and about how much comes back. A regular saver is taken as 12 months from its first payment unless your bank or you say otherwise.
- **Goals:** Something to save for by a date. It works out what to put away each month.
- **Pots:** Split one account into named pots. They only exist here, so the money stays where it is at the bank.
- **Safety net:** How many months you could last on what you have. Choose which accounts count.
- **Round-ups:** The spare change from what you buy, added up each week. You move the money yourself, then press Moved it.
- **Other savings:** Add an interest rate or end date to any account that is missing one.

### Savings: Planner

All your regular savers side by side, month by month, and whether you could keep up another.

- **Month by month:** What each saver takes, and what comes back when it ends. The dates and interest are the same ones Savings shows.
- **When each one ends:** Say where the money goes next. Until you do, the plan does not count on it.
- **Try another saver:** Type the rate and limits from a bank to see if it fits. It is only for trying, and counts nowhere else.

### Savings: Cushion

How long your money would last with nothing coming in.

- **Month by month:** What would be left, and the day it runs out. Switch between spending as normal and only paying the bills. Yearly bills and big costs come off on their day.
- **What would still come in:** Tick any income that would not stop. It is added back each month.
- **What it uses:** The accounts it counts and what you are aiming for, shared with Safety net.

### Savings: Challenges

Squares to tick as you put money away. BankGlance only keeps the ticks: move the money at your bank.

- **Pick one:** A little more each day, a little more each week, or your own total split into squares.
- **Your squares:** Press a square when that much is put away, and again to undo it. Outlined ones are due by now.
- **Catching up:** Behind? Move the whole amount at your bank, then tick them all in one press.

### Savings: Switch offers

Keeps track of bank switch bonuses, so you do everything in time.

- **Your offers:** What's left to do for each one. Payments tick things off, and you can tick anything they miss.
- **Add an offer:** Copy the bonus, last day and rules from the bank's offer page. Pick the new account once it has been read.
- **How it works:** BankGlance can't look up offers, because it never goes online. The bank's own terms decide.

### Savings: First home

What to put aside each month for a first home.

- **The plan:** The deposit you want, when, and which accounts count towards it.
- **What else it costs:** Fees, moving and furniture. Leave empty the ones you do not know yet.
- **Lifetime ISA:** The bonus it adds, whether you can use one, and what taking money out early would cost.

### Interest

What your money has earned so far, and what is still building up.

- **Earned so far:** Interest already paid, plus an estimate of what has built up since. Your bank's own figure is the one that counts.
- **Regular savers:** What each has earned and what it should make by the end. Type the rate if it could not be read.
- **Other accounts:** Savings, and any current account that pays interest.
- **Investments:** Your bank only shows what they are worth. Type what you have put in to see your gain.
- **ISA allowance:** How much of this tax year's allowance you've used. Correct each account's type if it guessed wrong.
- **Paid each month:** Interest by month, and how much of your tax-free allowance it has used.

### Interest: Rates

What each account pays, how that has changed, and where spare money would earn the most.

- **Best place for spare cash:** Type an amount and it fills your own accounts from the best rate down, up to each one's limit. Check you can take money out if you might need it.
- **Your rates:** Every rate it has seen, and what a drop costs you in a year at today's balance.
- **No rate yet:** Type the rate for accounts whose bank doesn't show one.

### Future

What your savings could grow to if you keep going.

- **One, five and ten years:** What you put in and the interest are shown apart. Investments are left out, as nobody can know how they will grow.
- **If you keep going:** The two parts over time. Move along it to see any year.
- **Try it out:** Slide the monthly amount and the rate. Tick the box to allow for rising prices. Back to my numbers undoes it.
- **Savings milestones:** Round numbers you have passed, and about when you will reach the next.

### You owe

Loans and pay-later, and the day you will be clear.

- **Add something you owe:** What is left today, each payment and when the next one is. Use the company name your bank shows.
- **What's left:** Payments come off by themselves as they are read. Add a payment is only for ones your bank will not show, like cash.
- **Coming up:** Every payment still to come. A red date has passed without the payment being seen.
- **How it works:** These already count in Spend, Plan and Forecast, so don't add them as bills too.
- **Pay it off faster:** Drag the slider to see what paying extra would do to the day you are clear, and the interest. Check for an early repayment fee first.
- **To pay, month by month:** How much each month takes until you are clear.

### You owe: Student loan

What comes out of your pay for a student loan, how much is left each year, and when the rest is written off.

- **Your loan:** Your plan, what is left and your pay. The balance is on your student loan account at gov.uk.
- **What's left each year:** Drag the slider to see what earning more or less would do.
- **Which plan?:** It goes by where and when you started the course. This page also says where the figures came from.

### Big costs

Christmas, birthdays, trips and yearly bills, and what to put aside for them.

- **Each month:** The smallest monthly amount that covers every cost by its date.
- **Add a big cost:** A rough amount is fine. Tick Every year for the ones that come round again.
- **Where you keep the money:** Pick the account or pot you save in, and what is already there is counted.
- **The next year:** Costs in date order. Covered means you already have enough for it. Yearly bills come from Checks.
- **Month by month:** When in the year the money goes.

### Big costs: Gifts

Who you are buying for, what you will spend, and what is bought.

- **Your lists:** One for each event. If you already have it on Big costs, say so, and it is never counted twice.
- **Add someone:** Give each person a budget. What is left to spend goes into Big costs by itself.
- **Ideas and gifts:** Jot down ideas, then press Bought and pick the payment.

### Big costs: True cost

Everything something you own has cost you, less what you got back.

- **Add something:** Link its contract, or something it needs like insurance, and those payments are added by themselves.
- **Its payments:** Find what you bought for it. Part of it adds only some of a payment. Press Used it to work out what each use costs.
- **Your things:** Press one to see it. The dearest is first, then anything you have sold.

### Big costs: Car or bike

What a car, motorbike or van costs to run, and when its MOT, tax and insurance are due.

- **Log something:** Add fill-ups and other costs. MPG needs two full tanks with the mileage at each.
- **Everything logged:** Tick I missed logging one if you forgot a fill-up, so the MPG does not come out too good.
- **Due dates:** An MOT can be done up to a month early, less a day, and keep the same date.

### Wish list

Things you want, and when you could buy each one.

- **Add something:** A name and a price. A link is optional.
- **What you want:** Each one says now, a date, or not in the next three months. Use the arrows to put what you want most first.
- **How the dates work:** It buys the list in order, so each one takes the ones above into account.
- **Bought:** Press Bought it, pick the payment, and see whether you paid more or less than planned.

## Looking back

### This week

One week at a time, Monday to Sunday, against your usual.

- **The week:** What you spent with bills left out, and how that compares. Use the buttons to look at other weeks.
- **Weekly limit:** One amount for the week, for the categories you pick. It shows what is left and how much that is a day.
- **Day by day:** Which days the money went.
- **Biggest payments:** What made the most difference.
- **In the next 7 days:** What is known to be coming in or going out.
- **Price changes:** Regular payments that went up or down.

### This week: Race

This month against an earlier you. The lowest spend wins.

- **Who is ahead:** Both months up to the same day. Pick who to race, and whether bills count.
- **The track:** Spending added up day by day. Staying under the dashed line means you are winning.
- **Past races:** Every whole month against the one before. Press one to see how it went.

### This week: Diary

A line for each day, written from what you spent, with room for a note of your own.

- **Each day:** What you bought, the bills that went out and what came in. A day your bank has not been read for says so. Press Add a note to write your own.
- **Finding a day:** Search every day at once, or jump to a month. Print puts what is on show onto paper.

### Months

Any month in full: in, out, kept, and where it went.

- **Pick a month:** Choose a month here. Report to print puts it on one page, to print or save as a PDF.
- **Where it went:** Each category, and how it compares with the month before. An unfinished month is compared up to the same day.
- **Subscriptions and monthly payments:** Found from payments that repeat. Say whether a new price is right, or press Cancelled so you're told if it charges you again.
- **Price rises:** What each rise has cost you so far. A new price counts once it has been charged twice, or you say it is right.
- **Compare two months:** Which categories and shops made the difference, biggest first.
- **In, out and kept:** Every month in one table.
- **Was it worth it?:** Press Used it when you use a subscription or something big you bought, and see what each use has cost. Ones left for a month stand out.

### Months: Check-in

Six short steps once a month, looking back at the month that has just ended.

- **The steps:** Banks, last month, odd payments, budgets, subscriptions, then one thing to change. Jump to any of them.
- **One at a time:** The last step starts a real budget or challenge when you finish. One undo takes back both.
- **Before:** The months you have finished, and what you picked.

### Months: Your charts

Charts you make yourself, from categories, shops, tags or account balances.

- **Make a chart:** Pick up to six things, how far back to go, and bars or lines. Balances and spending each need their own chart.
- **How it looks:** Changes as you pick. Point at it for the figures, or open the table underneath.
- **Kept charts:** The ones you saved. Tick On Home to see one each day.

### Money map

One picture of where your money came from and where it went.

- **Month or year:** Pick what to show. The big number is what was left over.
- **The map:** Money in on the left, money out on the right. Both sides always add up to the same. Press any part.
- **Its payments:** The payments behind the part you pressed.

### Year

A whole year, with a calendar, your habits and interest for tax.

- **The year:** Pick a year. Wrapped plays it back as a slideshow.
- **Day by day:** The stronger the colour, the more you spent. Press a day to see what you bought.
- **Where you spent most:** The places that got the most from you.
- **Your spending habits:** Your dearest day, what happens after payday, and what small buys add up to. Needs eight whole weeks.
- **Interest for tax:** Interest by tax year against your allowance. A guide only: use your banks' own figures for tax.
- **Year poster:** Your year as a picture to save or print. Amounts and people are left off unless you tick them.

### Shops

What each place has cost you altogether.

- **Search and order:** Find a place, pick how far back to go, and order by most spent, most often or dearest each time.
- **Are these the same?:** Names that look alike. Nothing is merged until you say yes, and No means it never asks again.
- **Places:** Press one to see more about it.
- **One place:** What it has cost each month, and the latest visits. Use Merge with another name when one place shows up twice.

### Shops: Price changes

Whether you spend more because you go more often, or because you pay more each time.

- **The change:** These months against the ones before, split into the two reasons. They always add up to the change.
- **Each place:** Only places you paid at least 4 times in both stretches. Press a name to see its payments.
- **How it works:** Your bank does not show what you bought, so paying more each time can also mean buying more.

## Extras

### Checks

Things worth a second look, so nothing slips by.

- **Odd payments:** Paying the same twice, far more than usual, or a large amount somewhere new. Press That's fine to clear one.
- **Refunds:** Things you sent back, until the money arrives. Start one from Edit in Transactions.
- **Free trials:** Add one when you sign up and you're reminded before it ends. BankGlance can't cancel it for you.
- **Cancelled:** Subscriptions you have stopped. If one charges you again, it shows up as odd.
- **Are these yearly?:** Payments that look like they come once a year. Say yes to keep them as yearly bills.
- **Yearly bills:** When each is due and what to put aside each month. They count in Plan and Forecast.

### Checks: Your alerts

Alerts for the things the built-in ones miss, like one shop or one person.

- **Make one:** Pick what to watch and an amount. It shows how often it would have gone off, so you do not make a noisy one.
- **Yours:** See when each one went off, change it, or switch it off for a while.

### Checks: Important dates

When your passport, licence, railcard and bank cards run out.

- **Yours:** Soonest first. Ones inside their reminder also show in Waiting for you.
- **Add one:** Only a name and a date, never the number. The cost of renewing can go into Big costs.

### Checks: Chase list

Money you should have had by now: people, invoices, refunds and pay.

- **Oldest first:** Press one to get a message for it. It goes from the list by itself once the money is read.
- **What to say:** Friendly or firmer, ready to copy. Nothing is ever sent for you. Press the second button to remember the day you chased.
- **Not late yet:** Invoices and refunds that still have time.

### Checks: Contracts

When your phone, broadband, insurance and other contracts end.

- **Yours:** Soonest first, with the day to give notice by. It also says if you are still paying for one that ended.
- **Add one:** Link the payment to be told if it keeps charging you. A yearly bill can be brought over from Checks, and is still only counted once.
- **Good to know:** What companies have to tell you, and where to turn on the reminder.

### Checks: Missing payments

How far back each account's payments go, and whether any are missing.

- **How far back:** A block for each month. Dashed ones had nothing read, which can just mean a quiet month. Log in and scroll back to fill them in. Adds up means its balances and payments agree.
- **Gaps:** Where a balance changed by more than the payments show. Open the bank and scroll back past the first date, and it goes once everything is read.
- **How it works:** Payments close to a reading are allowed for, so this finds most missing ones but not all.

### Checks: History

Everything you have changed, newest first, and a way to put any of it back.

- **Your changes:** Press Put back to undo one change, even an old one. Everything you have done since stays as it is.
- **Search:** Find a change by what it was or who it was about.
- **How it works:** If you have changed the same thing again since, the newer change is kept. What your banks say is not listed, as you did not change it.

### Receipts

Proof you bought it, and how long you have to take it back.

- **Add a receipt:** Find the payment, or leave it empty for cash. Add a photo, the last day to return it and when the warranty ends.
- **Your receipts:** The most urgent first. Press a photo to see it full size.
- **Bought lately, no receipt yet:** Bigger things from the last month that might be worth keeping a receipt for.
- **How it works:** You are told 3 days before the last day to return something, and 2 weeks before a warranty ends, if you switch that on in Settings.

### Tags

What a trip, birthday or event cost altogether, across every bank.

- **New tag:** Just a name will do. Add dates for a trip, and a budget to see what is left for each day.
- **Your tags:** Press one to open it.
- **Bought between:** Payments from those days, ready to tag. Untick anything that was not part of it.
- **The tag:** The total with money back taken off, and the budget if you set one.
- **Payments:** Everything with this tag. You can also tag payments from Transactions.

### Tags: Trips

A trip day by day, with its bookings, what is still to pay and what you can spend.

- **Bookings:** Add each one, then link the payments. A linked payment is tagged for you, so it is only counted once.
- **Day by day:** What is on each day, and what you spent there once it is tagged.
- **Money there:** Type a rate and your card fee to turn prices abroad into pounds. Rates are never looked up.

### People

What you've given each person, what they've given you, and who owes who.

- **Find someone:** Search any name, employers and councils too, pick how far back to go, and choose the order.
- **Are these the same?:** Names that look like one person. Nothing is merged until you say yes.
- **Everyone:** What you gave and got. Press someone to open them, or add a person at the bottom.
- **One person:** Mark a payment as lent, borrowed, part owed or a gift. Money sent back takes a debt down by itself. Use Merge with another name to count any names as one, shops too.

### People: Groups

Splits costs between up to 12 people, and finds the fewest payments that settle everyone up.

- **Start a group:** Name it and add everyone else. You are always in it.
- **Add a cost:** Say who paid and who shared it, equally or by amount. You can pick one of your own payments to save typing.
- **Settle up:** Who pays who. Copy it as a message to send yourself, or add your part to Who owes who, where it is ticked off when the money arrives.
- **Each person:** What everyone paid, and what their part came to.
- **Costs:** Everything added so far. Change or remove any of them.

### Fun

A town, a pet and small goals, all from your own payments.

- **Money town:** Milestones, finished goals, months inside every budget, quiet weeks, won battles and finished quests each add a building, and they stay once built. Drag them about, give them names, and put down the paths, trees, lamps and flowers your badges and quests earn. The arrow keys move things too.
- **Boss battle:** Each month, whatever last month went furthest over your usual becomes the boss. Finish at least a tenth under your usual to win.
- **Money pet:** Happier when you are in budget and saving. It can sulk, but nothing bad ever happens to it.
- **Outfits:** Hats, glasses and scarves for your pet. Badges, won battles, quests and buildings earn them, and you keep them for good.
- **Quests:** Three goals a month, picked from your own habits. They stay the same once picked, and you can swap one. They count once the month is over and your bank has been read to the end of it.
- **Seasons:** Snow, blossom, sun and leaves over the town, and something for your pet to wear. Add your birthday if you like, or switch it all off.
- **Personal records:** Your best weeks and months. Only ones where every day was read are counted.
- **Challenges:** Set yourself one with dates, such as days with nothing bought, and it keeps count.
- **Badges:** Earned from quiet days, challenges and good guesses.
- **Premium Bonds luck:** Your prizes against what is average for what you hold. Add any that were not paid into your bank.

### Fun: Games

Quick games made from your own payments.

- **Money detective:** Work out which of five places got a payment. The first clue is the vaguest, and each one you ask for costs a point.
- **Roast me:** One line at a time about your spending, gentle or brutal. Is that true? shows the payments behind it. It leaves out health, gifts, debt and people.
- **Higher or lower:** Pick which of two places is higher. The pairs get closer as your run grows, and your best run is kept.
- **Payment quiz:** Five questions about last month. You get a new five each time.
- **Guess your spending:** Guess what a category cost in one week and get a score. Different one gives you another question.
- **Money bingo:** A new card each month. Squares fill in by themselves from your payments.

### Fun: Album

Every place you buy from as a trading card, in sets.

- **Your album:** A set is full once it has a common, uncommon, rare and legendary card. Finished quests let you make a card shiny.
- **A set:** The fewer times you have been somewhere, the rarer its card. Press a name to see its payments.

### Fun: Time capsule

A note and some guesses that stay shut until a day you pick.

- **Make one:** Write something, guess your money, or both. You are only shown it on the day, beside what really happened.
- **Still shut:** You can remove one without reading it. They are for fun, not secrets, as your backups hold them too.

## Setting up

### Categories

How payments are sorted, and a budget for each category.

- **Your categories:** Type a monthly budget beside any of them. Tick Roll over to carry what is left, or overspent, into next month. You can also rename them, hide ones you do not use, and add your own.
- **Your rules:** Sort every payment with certain words in its name. Never counts leaves payments out of spending, income and budgets.
- **Suggested budgets:** Worked out from what you spend in a normal month. Change the amount before you press Use.

### Settings

Your payday, bills, accounts, backups and how everything looks.

- **Payday:** Get this right first, as most numbers count down to it. Always keep back is money you never want to dip into.
- **Bills and planned saving:** Things that go out every month. Standing orders and regular savers are already counted.
- **Accounts:** Correct an account's type here, or add one by hand. The type decides whether it counts as spending money.
- **Backups:** Saves everything in one locked file. The password is never kept, so a forgotten one cannot be recovered.
- **Import or delete:** Fill in older payments from a bank statement file, or wipe everything.
- **Go back a day:** Puts everything back to how it was at the start of a day in the last two weeks. How it is now is saved first.
- **Lock:** A PIN hides everything until you type it. A password also encrypts what is saved, but cannot be recovered if you forget it.
- **Tours:** Each page shows its tour the first time you open it. Reset seen pages makes them all show again.
- **Hours of work:** Type what an hour pays you after tax, and prices also show as working time.
- **Look:** Light, dark or extra black, a colour, and the icons beside categories, shops and payments. You can hide every amount here too.
- **Modules:** Switch off screens and tabs you do not use. Nothing in them is deleted.
- **Your menu:** Drag pages into your own order, or pin your favourites to the top. Back to normal undoes it all.
- **Chrome notifications:** Sorted by what they are about, and each kind is off until you tick it. They only show while Chrome is open.
