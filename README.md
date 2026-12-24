# Growth Leak

Build Growth Leak, a Rob Spitz Labs product. Full brief below. IMPORTANT: Build Phase 1 only (section 14), then stop and report what was built, which tests pass, and what I should check. Do not start Phase 2.

Config (fills the brief placeholders): PORTFOLIO_URL https://robspitz.com, WORTH_IT_URL https://worthit.robspitz.com, LAUNCH_COUNTDOWN_URL https://launch.robspitz.com. Keep them together in one config file. This product will live at growthleak.robspitz.com.

Phase 1 non-negotiables:
- Section 4 (the maths) wins over anything else.
- Every figure in the section 4 test case must match exactly, including 12-month values, retention opportunity, traffic equivalent, and section 10 preset figures.
- Also test zero users, 100% step, missing target, missing retention, missing spend, step above target, and a combined funnel+retention scenario recalculated once with no double-counting.
- Never invent targets or benchmarks. No ranking without targets.
- Full precision internally, round only for display, fractional customers allowed, never NaN/Infinity.
- Plain British English, hyphens not em dashes.

--- FULL BRIEF ---
# Growth Leak: build brief for Lovable

**A Rob Spitz Labs product**

## How to use this brief

This is the full specification. Build it in the five phases listed in section 14.

**Build Phase 1 only, then stop and tell me what to check.** Start the next phase when I reply "next phase". If anything here conflicts, section 4 (the maths) wins.

Settings to fill in, kept together in one config file:

| Setting | Value |
|---|---|
| `PORTFOLIO_URL` | [ADD: Rob Spitz Labs page] |
| `WORTH_IT_URL` | [ADD: Worth It? app] |
| `LAUNCH_COUNTDOWN_URL` | [ADD: Launch Countdown app] |

---

## 1. The product

**Promise:** Find the leak. Calculate the opportunity. Fix what matters.

**Tagline:** You're getting traffic. You're getting signups. So where's your growth disappearing?

**For:** marketers, founders and growth teams who understand funnels but aren't data analysts.

A visitor should be able to:

1. Get a first diagnosis in about 30 seconds.
2. See which leak costs the most money, not just which drop is the largest.
3. Know what to fix first, why, and what it could be worth.

No login, backend, database, subscription or analytics connection. Everything runs in the browser.

## 2. The big idea: a living pipe system

The funnel is a working set of pipes, and it is the whole interface. Do not build a conventional dashboard with a funnel chart in it.

- Visitors enter as glowing liquid and flow through one pipe section per stage.
- **Normal drop-off** drains quietly through an overflow outlet. It looks calm and muted.
- **A leak** is a crack in the pipe. It exists only where a step converts below its target. Liquid sprays out with a £ value beside it.
- **Spray size reflects money lost, not users lost.** This is how people learn that the biggest drop isn't always the biggest problem.
- **Patches:** drag a patch along a cracked section to raise its conversion rate. The spray shrinks, the flow downstream swells and revenue updates live.
- **Retention** is a tank at the end of the pipes with its own outflow, because it works on a different timescale.

Pipe width uses a square-root scale so small stages stay visible. Label it: "Pipe width is illustrative. The numbers are exact."

Tapping a section opens its details: users in, users out, conversion, users lost, target, money at stake, likely causes and experiments.

## 3. The user journey

### Screen 1: the leak is already running

Open on the pipes, running with sample data and clearly labelled "Sample company". Show a large live counter: **"Lost to leaks so far this month: £X"**.

The counter is the combined monthly opportunity multiplied by the share of the current calendar month that has elapsed. It ticks up in pence. Label it "estimate".

Two actions: **Find my leak** (primary) and **Play with the sample**.

### Screen 2: quick diagnosis

Ask one question at a time:

1. What kind of business is it?
2. How many visitors do you get a month?
3. How many sign up, or take your first key step?
4. How many become paying customers?
5. What does a customer pay, per month or per order?
6. What's the best conversion rate you've hit, or are aiming for, at each step?

Question 6 can be skipped. If it is, show the funnel and the drop-offs, but say: "Add a target for each step and we'll rank your leaks by value." Never invent a target.

### Screen 3: the workbench

The pipes, the headline numbers and the patch controls. A side panel (a bottom sheet on mobile) holds detailed inputs: every stage, targets, retention, acquisition spend and effort.

### Screen 4: one sprint

The prioritisation game in section 7.

### Screen 5: the diagnosis

The shareable report in section 9.

## 4. The maths

Put all calculations in one pure, framework-free module with unit tests. Keep full precision internally and round only for display. Allow fractional customers in the maths.

### Inputs

- `N0…Nn`: monthly users at each stage, from visitors to paying customers
- `P`: revenue per customer, per month (recurring) or per order (one-off). **Required.**
- `ti`: target conversion for each step. Optional, but needed for ranking.
- `S`: monthly acquisition spend. Optional.
- `s`: monthly customer retention, recurring businesses only. Optional.
- `st`: target monthly retention. Optional.
- `q`: average repeat orders per customer in 12 months, one-off businesses only. Optional.

### Core formulas

| Measure | Formula |
|---|---|
| Step conversion | `ri = Ni ÷ N(i−1)` |
| Customers | `C = N0 × r1 × r2 × … × rn` |
| Monthly new-customer revenue | `C × P` |
| Overall conversion | `C ÷ N0` |
| Cost per customer | `S ÷ C` |
| Scenario customers `C'` | Recalculate the whole chain with the new rates |
| Scenario uplift | `(C' − C) × P` |

### Opportunity for one step

Replace only that step's rate with its target, recalculate the whole chain and take the difference. If the step already meets its target, the opportunity is zero and there is no leak.

### Why targets matter

Stages multiply, so the same *relative* improvement at any step produces the same number of extra customers. Without targets, every step ties. Never rank leaks using a uniform percentage improvement. Explain this in the "How this works" panel.

### No double-counting

When several steps change, always recalculate the full chain once. Never add individual opportunities together. The combined result will usually be larger than the sum of the parts, so show it as its own figure with the note: "Fixes multiply each other, so the combined total isn't a simple sum."

### 12-month value

Label this "12-month value of customers won over the next year". It is not a revenue forecast, and it excludes the existing customer base.

- **Recurring, retention known:** `customers per month × P × K(s)`, where `K(s)` is the sum, for each month m from 1 to 12, of `s^0 + s^1 + … + s^(m−1)`.
- **Recurring, retention unknown:** `customers per month × P × 12`, labelled "first payments only, excludes renewals".
- **One-off purchases:** `customers per month × P × 12 × (1 + q)`. Treat `q` as 0 if blank, and say so.

### Retention opportunity

`C × P × (K(st) − K(s))`. This needs both current and target retention.

Rank by 12-month value when retention is known, so the retention leak and the funnel leaks share the same basis. Otherwise rank by monthly uplift.

### Traffic equivalent

This is a headline feature. For any fix:

- Extra visitors needed for the same result: `N0 × (C' ÷ C − 1)`
- Monthly cost of buying them: `extra visitors × (S ÷ N0)`

Show it as: "Fixing this is like buying 33% more traffic. At your current costs, that's about £26,667 a month." Add: "Assumes extra traffic converts like your current traffic." Hide the cost if spend is blank.

### Funnel health score

`C ÷ customers if every below-target step hit its target × 100`

Describe it as: "You're winning 57% of the customers your own targets say you could." Show no score until every step has a target. Retention is reported separately.

### Test case: these numbers must match

Use this as both the sample data and an automated test.

| Stage | Monthly users | Conversion | Target |
|---|---|---|---|
| Visitors | 40,000 | – | – |
| Signups | 2,000 | 5% | 6% |
| Activated | 600 | 30% | 40% |
| Paying | 120 | 20% | 22% |

£50 per customer per month. £80,000 monthly spend. 90% monthly retention, with a 92% target.

| Expected result | Value |
|---|---|
| Monthly new-customer revenue | £6,000 |
| Cost per customer | £666.67 |
| Health score | 57 |

| Fix | Extra customers a month | Monthly uplift | 12-month value |
|---|---|---|---|
| Activation to 40% | 40 | £2,000 | £110,837 |
| Signup to 6% | 24 | £1,200 | £66,502 |
| Paid to 22% | 12 | £600 | £33,251 |
| Retention to 92% | – | – | £22,100 |
| All three funnel fixes | 91.2 | £4,560 | £252,709 |

The activation fix equals 13,333 extra visitors, or £26,667 of traffic a month.

The sample proves the point of the product: visitor-to-signup loses the most users (38,000), but activation is the most valuable leak.

Also test: zero users at a stage, a step at 100%, a missing target, missing retention, missing spend, and a step already above its target.

## 5. Inputs and validation

### Default funnels

| Model | Stages up to the customer | After the customer |
|---|---|---|
| SaaS | Visitors, Signups, Activated, Paying | Monthly retention |
| E-commerce | Visitors, Product views, Add to cart, Checkout, Purchase | Repeat orders |
| Mobile app | Store visits, Installs, Activated, Paying | Monthly retention |
| Web3 | Visitors, Wallet connections, Registrations, First transaction | Monthly retention |
| Subscription | Visitors, Plan views, Checkout, Subscribed | Monthly retention |
| Lead generation | Visitors, Leads, Qualified leads, Customers | Repeat orders |
| Other | Visitors, Interested, Customers | User chooses |

Users can rename, reorder, add and remove stages, with 3 to 8 in total. Each step has a type (interest, activation or purchase), pre-filled and editable. It determines the causes and experiments shown.

For Web3, let users define `P` as revenue per transacting user, such as fees. Make clear that transaction volume is not revenue.

Users can enter either a count or a conversion rate. The other is calculated.

### Rules

- Counts can't be negative. Visitors must be above zero.
- A stage can't be larger than the one before it. Say why, and suggest the likely cause: "Signups can't exceed visitors. Are both figures for the same month?"
- Rates and targets must be between 0% and 100%.
- Keep the last valid result on screen while an input is invalid. Never show NaN or Infinity.
- Offer £, $ and € as display symbols, with no conversion.

Mark every figure as **yours** (entered) or **estimate** (calculated), using a consistent visual style and a text label.

### Benchmarks

Do not include industry benchmarks in this release, and do not generate any. State: "Based on your own numbers and targets, not industry averages."

## 6. Leak details

For each leak, in order of value, show:

- Where it is, current rate and target
- Users lost in total, and how many of those are due to the gap
- Monthly uplift, 12-month value and traffic equivalent
- Possible causes, worded as possibilities
- What to check first
- Three or four experiments

### Causes and checks

| Step type | Possible causes | Check first |
|---|---|---|
| Interest | Wrong audience, unclear offer, too much friction | Conversion by traffic source and by device |
| Activation | Slow first win, confusing setup, wrong expectations | Where new users stop in their first session |
| Purchase | Unclear value, price concerns, checkout friction | Behaviour of buyers compared with non-buyers |
| Retention | Weak habit, poor fit, failed payments | Cancellations by reason and by customer age |

## 7. Prioritisation: "You've got one sprint"

Users have **5 effort points** to spend on patches. Each patch costs 1 to 5 points, set by the user, with a default of 3. As they place patches, the pipes and the combined result update live.

Offer **Show me the best sprint**, which tries every affordable combination and picks the highest combined value. Break ties by lower total effort.

Test it with the sample, using signup 2, activation 3 and paid 2. The best sprint is signup plus activation: 72 extra customers and £3,600 a month. Exclude retention from this specific test.

### Priority score

Each factor scores 1 to 5, multiplied by its weight, then converted to a score out of 100.

| Factor | Weight | How it's scored |
|---|---|---|
| Financial impact | 40% | `1 + 4 × (value ÷ largest leak's value)` |
| Confidence in the cause | 20% | User picks: guess (1), some evidence (3), proven (5) |
| Ease | 20% | `6 − effort points` |
| Speed | 10% | Under 2 weeks (5), 2–6 weeks (3), longer (1) |
| Data quality | 10% | See below |

**Data quality:** 5 if the step has at least 1,000 users entering and 100 converting. 3 if it has at least 100 entering and 10 converting. Otherwise 1. Describe these as rules of thumb.

Show the breakdown in plain English: "Ranked first because it's worth the most and your data is solid."

Assign the first category that applies:

1. **Investigate first:** confidence or data quality is 1
2. **Quick win:** effort is 1–2 and speed is under 2 weeks
3. **High impact:** worth at least half as much as the largest leak
4. **Longer-term:** everything else

## 8. Experiments

Store these as editable content, separate from the interface code.

| Type | Experiment | Hypothesis | Difficulty |
|---|---|---|---|
| Interest | Rewrite the headline around the outcome | Visitors will act if they see the benefit straight away | Easy |
| Interest | Cut the form to the essentials | Fewer fields will mean fewer abandoned signups | Easy |
| Interest | Put specific proof beside the main button | Real evidence at the decision point will reduce doubt | Easy |
| Interest | Match landing pages to the top traffic source | A consistent message will convert more of that source | Medium |
| Activation | Remove every step before the first win | Users who see value sooner will be more likely to activate | Medium |
| Activation | Start with a template or sample data | Avoiding a blank screen will help users begin | Medium |
| Activation | Send a nudge based on the step they missed | A relevant reminder will bring back stalled users | Easy |
| Activation | Tailor setup to the user's goal | A relevant path will feel quicker and clearer | Hard |
| Purchase | Ask for the upgrade right after a success | Users will be readier to pay when value is fresh | Medium |
| Purchase | Simplify the plan comparison | An easier choice will reduce hesitation | Easy |
| Purchase | Show total cost and terms earlier | Fewer surprises will mean fewer abandoned checkouts | Easy |
| Purchase | Answer the top objection beside the price | Handling the main worry will help more people commit | Easy |
| Retention | Recover failed payments automatically | Fixing billing errors will save customers who meant to stay | Medium |
| Retention | Contact customers when usage drops | Early help will prevent some cancellations | Medium |
| Retention | Offer pause or downgrade before cancelling | Some customers need less, not nothing | Medium |
| Retention | Show customers the value they've had | A regular reminder will strengthen the reason to stay | Easy |

Each experiment also shows its target metric, plus:

- **Expected impact:** do not predict one. Show what success would be worth: "Closing a quarter of this gap is worth about £500 a month." Recalculate the chain for this figure.
- **Can you test it?** Estimate the users needed per version as `16 × r × (1 − r) ÷ (target − r)²`, for a 50/50 test. Days needed are `2 × that number ÷ monthly users entering the step × 30.4`. Show at least 14 days.
- If a test needs more than 90 days, say: "You don't have enough traffic for a reliable A/B test. Make a bolder change and compare before and after."

Describe this as a rough planning guide at 80% power and 5% significance. It assumes the full gap is closed, so smaller effects need more time. Don't show it for retention.

Check against the sample: signup and activation show 14 days. Paid shows about 649 days, so it triggers the "not enough traffic" message.

### Send to Worth It?

Each experiment has a **Is it worth it?** button. It opens `WORTH_IT_URL` with the experiment name, metric, current rate and target rate in the URL fragment (after the `#`). Leave out revenue figures. Also provide **Copy experiment**, which works even if Worth It? can't read the link yet.

## 9. The diagnosis

One striking screen, in this order:

1. Diagnosis title and one dry line of explanation
2. Funnel health score
3. Biggest leak and what it's worth
4. Traffic equivalent
5. Top three actions
6. First experiment to run
7. Assumptions and limitations

### Titles

Use the first rule that matches:

| Rule | Title | Line |
|---|---|---|
| Any step has no target | **The Unsolved Case** | We can see the drops. Add targets and we'll name the culprit. |
| No leaks at all | **The Watertight** | Everything meets your targets. Suspicious, but congratulations. |
| Health is 90+ and retention isn't the top leak | **The Almost There** | No drama. Just a few drips worth fixing. |
| Three or more leaks each hold at least 20% of total individual value | **The Leaky Bucket** | It's not one hole. It's more of a colander. |
| Top leak is interest | **The Traffic Collector** | Lots of visitors. Not many introductions. |
| Top leak is activation | **The Activation Problem** | They came in, looked around and quietly left. |
| Top leak is purchase | **The Conversion Killer** | They like it. They just don't like it £50 much. (Use the real price.) |
| Top leak is retention | **The Retention Disaster** | You're filling the bath with the plug out. |

The sample must return **The Activation Problem**.

Humour belongs in titles and one-liners only. Numbers and advice stay straight.

### Sharing

- **Share card:** a downloadable image at 1200 × 630 and 1080 × 1350. It shows the title, a pipe illustration, health score and biggest leak. **Percentages only by default.** Revenue appears only if the user turns it on.
- **Copy summary:** a short text version, also without revenue by default.
- **Share link:** put rates only in the URL fragment. No user counts, revenue or spend. Show the recipient a percentages-only view.
- **PDF:** use a proper print stylesheet and the browser's print dialog. The PDF is the user's own report, so it includes all figures. Say so on the button.

## 10. Scenarios

The pipe patches are the simulator. Don't build a separate one.

- Presets close part of the gap to target: **Careful** 25%, **Solid** 50%, **Full fix** 100%. Never move a rate beyond its target.
- Every slider also has an editable number.
- Save up to three scenarios and compare them with today: customers, monthly revenue, 12-month value, overall conversion and cost per customer.
- A before/after toggle animates the pipes between states.

Check funnel-only presets against the sample: Careful gives about £996 a month, Solid £2,085 and Full fix £4,560.

## 11. Visual direction

**Feel:** a beautifully lit plumbing diagram. Part engineering drawing, part arcade game. Precise, tactile and slightly funny.

| Role | Colour |
|---|---|
| Background | Deep petrol `#0B1B1E` |
| Raised surfaces | `#12282C` |
| Pipes and fittings | Brass `#C89B5A` |
| Liquid | Mint `#7FE7D6` |
| Leaks only | Hot coral `#FF6B4A` |
| Text | Warm white `#F1EDE2` |

- **Type:** Bricolage Grotesque for headlines and big numbers, Instrument Sans for everything else. Use tabular figures so live numbers don't jump.
- **Coral means a leak and nothing else.** Always pair it with an icon or label.
- **Motion explains something:** flow, spray, patch, swell. Nothing moves for decoration.
- **A patch landing is the best moment in the app.** Give it a satisfying clunk of movement. Sound is optional and off by default.

**Avoid:** purple or blue gradients, glass panels, grids of identical metric cards, icons in rounded squares, glowing blobs, emoji and stock chart components.

**Mobile:** pipes run vertically and fill the screen. Drag controls have large touch targets, and vertical scrolling must still work. Details open as a bottom sheet. **Desktop:** pipes run horizontally.

## 12. Quality and privacy

- Use SVG for pipes and canvas for liquid particles. Aim for a smooth 60fps on a mid-range phone, and reduce particles if it drops.
- Respect reduced-motion settings with a clear static version.
- Every drag has a keyboard and number-input alternative. Meet WCAG AA contrast. Provide the funnel as an accessible table too.
- Save work in local storage and keep working if it's unavailable. **Reset** asks for confirmation.
- Never send entered figures anywhere, including in analytics events. Show: "Your numbers stay in this browser."
- Use plain British English throughout.

## 13. Rob Spitz Labs

- Position it as: "A practical tool for finding and fixing the things stopping your business from growing."
- Footer: "Built by Rob Spitz | Rob Spitz Labs", linking to `PORTFOLIO_URL`.
- Include small links to Launch Countdown and Worth It?. Hide any link whose URL isn't set.
- The three products share the footer and tone of voice. Growth Leak keeps its own look.

## 14. Build phases

**Stop after each phase.** Report what was built, which tests pass and what I should check.

### Phase 1: the engine
Calculation module, validation, sample data and unit tests, with a plain input form to try it. No visual polish yet.
**Done when** every figure in section 4 matches.

### Phase 2: the pipes
Visual identity, living pipes, patches, stage details and the mobile layout.
**Done when** dragging a patch updates everything instantly, and it works well on a phone.

### Phase 3: the journey
Opening screen, quick diagnosis, detailed inputs, presets and scenario comparison.
**Done when** a new user can reach a result in about 30 seconds.

### Phase 4: what to fix
Leak details, priority scores, sprint game, experiments and the Worth It? link.
**Done when** the sample's best sprint is signup plus activation.

### Phase 5: the finish
Diagnosis screen, share card, share link, PDF, accessibility, performance and final copy.
**Done when** a shared card or link reveals no revenue unless the user chose to include it.

**If time runs short, protect accurate maths, the pipes and the diagnosis, in that order.**

---

**Start now with Phase 1 only.**

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://conversion-opportunity-map.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/266a0a02-6b85-40b9-ab20-b74481d0b1dd).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
