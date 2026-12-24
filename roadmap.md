# Growth Leak roadmap

Build one phase at a time. Start the next only when Rob replies "next phase".

- [x] Phase 1: the engine - calculation module, validation, sample data, unit tests, plain input form
- [x] Phase 2: the pipes - visual identity, living pipes, patches, stage details, mobile layout
- [x] Phase 3: the journey - opening screen, quick diagnosis, detailed inputs, presets, scenario comparison
- [x] Phase 4: what to fix - leak details, priority scores, sprint game, experiments, Worth It? link
- [x] Phase 5: the finish - diagnosis screen, share card, share link, PDF, accessibility, performance, final copy

## External review fix batch
- [x] Add step traffic and monthly customer price to Worth It? handoff
- [x] Add and test acquisition cost versus lifetime revenue warning
- [ ] Check phone header and 44px Details controls
- [x] Update footer line and hide published badge
- [ ] Run all tests and verify the sample in the browser

Remaining verification: browser check of phone header, Details controls and sample warning. Worth It must update its fragment importer to consume monthlyVisitors and revenuePerCustomer; its current importer ignores both.
