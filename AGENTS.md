<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Growth Leak project rules

- All calculations live in `src/engine/` as pure, framework-free TypeScript (no React, no DOM), covered by `src/test/engine.test.ts`. Why: the maths is the product and must be testable on its own.
- Engine code keeps full precision and returns `null` for anything undefined; rounding happens only in `src/engine/format.ts`. Why: display rounding must never leak into results, and the UI must never show NaN or Infinity.
- Several changes at once go through a single `runScenario` call; never add individual opportunities together. Why: stages multiply, so sums double-count.
- Site-wide URLs live together in `src/config.ts`; editable content (sample data, later experiments and copy tables) lives in `src/data/`, separate from interface code.
- No backend: everything runs in the browser and entered figures are never sent anywhere.
- Journey logic that is not maths (quick-diagnosis answers, local-storage saving) lives in `src/journey/` as pure helpers; shared screen state lives in `src/hooks/use-workspace.ts`. Why: screens stay thin and the rules stay testable.
- The app is one route with a screen state, not separate pages. The only thing that ever goes in the URL is a share link built by `src/journey/share.ts`, which puts rates, stage names, step types and the currency symbol after the `#` - never counts, revenue or spend. Why: figures must never leave the browser.
