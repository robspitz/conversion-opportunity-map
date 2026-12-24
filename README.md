# Growth Leak - Find the leak. Calculate the opportunity. Fix what matters.

You're getting traffic. You're getting signups. So where's your growth disappearing?

**Live demo:** https://growthleak.robspitz.com

[![Growth Leak screenshot](https://growthleak.robspitz.com/__l5e/og-image/RhystT80vxk2K0fS18-ejp1oZUD5sw0Vm5d6rq0Nv4w/lovp_0ap9d34r4s82htens68snr432j/12576c5e8f82d59e43fc035b23d8f6f9_1798114179961.png)](https://growthleak.robspitz.com)

Growth Leak visualises your funnel as a set of leaking pipes. Normal drop-off drains calmly through an overflow. But where a step converts below your own target, the pipe cracks and sprays money - and the spray is sized by money lost, not users lost. That is the whole point: the biggest drop is often not the biggest problem. In the sample company, visitor-to-signup loses 38,000 people, but activation is the leak worth fixing first.

Drag brass patches over the cracks to see what each fix is worth, play the one-sprint prioritisation game with 5 effort points, and get a diagnosis report with the first experiment to run.

## The judgement in it

- **No industry benchmarks.** Leaks are ranked against your own targets - the best month you have actually had - because the same relative improvement at any step produces the same extra customers. Ranking without targets is meaningless, so the tool refuses to invent them.
- **Ranking sensitivity.** It tells you how solid the ranking is: "Activation stays your top leak unless your signup target goes above 6.7%."
- **No double-counting.** Combined fixes recalculate the whole chain once. Fixes multiply each other, so the total is not a simple sum.
- **Traffic equivalent.** Fixing a leak is expressed as the extra traffic you would otherwise have to buy, priced at your current costs.
- **Honest sharing.** Public share cards show percentages only. Revenue appears only in the send-to-my-team version, or if you turn it on.
- **Maths with tests.** The calculation engine is a pure module with unit tests against worked examples, including retention, presets and test-duration estimates.
- **Private by design.** Your numbers stay in your browser. Nothing is sent anywhere.

Experiments hand off into [Worth It](https://worthit.robspitz.com) - "Is it worth it?" opens the ROI planner with the experiment pre-filled, so diagnosis connects to deciding what to test.

Part of Rob Spitz Labs - more at [robspitz.com](https://robspitz.com). See also [Launch Countdown](https://launch.robspitz.com).

## Stack

- TypeScript and React, SVG pipes and canvas particles
- Built with [Lovable](https://lovable.dev)

## Run it locally

You need Node.js and npm.

```sh
npm i
npm run dev
```

## A note on syncing

This repo syncs two-way with Lovable. Changes made in the Lovable editor are committed here, and pushes to `main` on GitHub sync back into Lovable.
