# Memento Mori App Backlog

Generated: 2026-05-11

## Backlog Intent

This backlog keeps the project aligned to the original V1 intent: a fast, private, client-only life-in-weeks visualization that creates a visceral reflection moment, supports intentional planning through category allocation, and produces shareable or printable outputs. The app should stay focused on the finite-grid experience. Do not expand it into medical advice, longevity prediction, social networking, cloud sync, or AI planning.

## Current Baseline

Observed in the repository:

- Stack: React, TypeScript, Vite, Zustand, Canvas, Playwright, Vitest.
- Implemented UI surface: birth date input, life expectancy input, visualization screen, grayscale week grid, current-week highlight, hover/tap tooltip, keyboard grid movement, live countdown, hourglass visualization, localStorage persistence, URL hash sharing, PNG export, and reset.
- Product gaps against the V1 spec: category editing is not active in the UI, past/future allocation is not rendered, insights are minimal, export is grid-only, theme presets are absent, and PDF/SVG export paths are absent.
- Test drift: `tests/e2e/phase1.spec.ts`, `phase2.spec.ts`, and `phase3.spec.ts` still expect category rows, an insights panel, and reflection prompts that are not present in `src/App.tsx`.
- Documentation drift: `README.md` is still the default Vite template, so the project lacks an accurate public-facing setup and product overview.

## Research Notes

- Comparable life-calendar products emphasize persistent reminders, widgets, daily reflection, and milestones, but the strongest shared value is still making time visible at a glance. This supports adding reflection and optional reminders later, while keeping V1 centered on the grid.
- Wait But Why's life calendar poster reinforces that the export should be meaningful as a print or wallpaper artifact, not just a raw screenshot.
- Canvas remains appropriate for the interactive grid because MDN documents Canvas as a standard API for data visualization and animation. However, MDN also notes that Canvas is a bitmap and does not expose drawn objects semantically, so the app needs accessible summaries and keyboard alternatives.
- MDN notes iOS canvas dimensions can be limited to 4096 x 4096. The current "4096 minimum" PNG target should be tested and adapted for mobile export safety.
- PWA research supports a later installable/offline mode through a web app manifest and service worker, but this is not required to finish V1.
- Accessibility references support explicit contrast checks, reduced-motion handling, and non-color encodings for category colors.

Sources:

- [Wait But Why Life Calendar](https://store.waitbutwhy.com/products/life-calendar)
- [memento mori - Life Calendar on the App Store](https://apps.apple.com/us/app/memento-mori-life-calendar/id6761737420)
- [mori life calendar](https://mori.akineticzen.com/)
- [MDN Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
- [MDN canvas element accessibility and size notes](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas)
- [MDN color contrast](https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Understanding_WCAG/Perceivable/Color_contrast)
- [MDN prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)
- [web.dev web app manifest](https://web.dev/learn/pwa/web-app-manifest)
- [MDN PWA offline operation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation)

## Priority Guide

- P0: Required to make the V1 implementation coherent and demonstrable.
- P1: Important V1 polish that improves usefulness and finish.
- P2: Strong v1.x extensions that preserve the core intent.
- P3: Later ideas. Useful only after the core product is stable.

## P0 - V1 Coherence

### 1. Restore category allocation as a first-class feature

Why: The original product value includes showing how lived and remaining weeks are allocated. The code still has deprecated category types and allocation helpers, but the active UI and renderer no longer use them.

Acceptance criteria:

- Users can view and edit default categories: Work, Family, Rest, Growth, Play.
- Each category has name, color, past percent, and future percent.
- Past and future percentages each validate to 100 before rendering.
- Grid pixels use deterministic category colors for past weeks and visually distinct planned weeks.
- URL hash and localStorage include categories with schema versioning.

### 2. Rebuild the insights panel around the grid

Why: The spec targets immediate comprehension: weeks lived, weeks remaining, percent lived, and category breakdowns. The current sidebar is visually strong but under-explains the life grid.

Acceptance criteria:

- Visualization includes weeks lived, weeks remaining, percent lived, current week, and estimated end date.
- Past and future category breakdowns are visible with percentages and week counts.
- A concise "planning delta" shows how future allocation differs from past allocation.
- The panel works on desktop and mobile without hiding the grid's main interaction.

### 3. Fix E2E and unit test drift

Why: Current E2E files assert UI elements that do not exist, so test results are not a reliable signal.

Acceptance criteria:

- Update or remove stale category, insights, and reflection prompt expectations.
- Add E2E coverage for onboarding to grid, category editing, share round trip, persistence restore, reset, keyboard navigation, and PNG export.
- Add unit coverage for state schema migrations and invalid payload handling.
- `npm run test:unit` and `npm run test:e2e` pass locally.

### 4. Make export match the product promise

Why: Export is a core V1 use case for wallpaper, print, and portfolio demonstration. The current PNG exports only the grid.

Acceptance criteria:

- PNG export includes title, generated date, legend, life expectancy, weeks lived, weeks remaining, and percent lived.
- Export uses a dedicated offscreen render path independent of viewport layout.
- Export clamps dimensions safely for mobile browsers while preserving crisp output.
- Add export tests that verify download creation and canvas dimensions.

### 5. Update project documentation

Why: The README currently describes the Vite template rather than this app.

Acceptance criteria:

- README describes the product, local setup, scripts, testing commands, privacy stance, and current feature set.
- README links to `memento-mori-spec.md`, `implementation-plan.md`, and this backlog.
- Document any known browser limitations for export.

## P1 - V1 Finish And Usability

### 6. Improve mobile and touch ergonomics

Why: Similar products often live as daily-glance mobile experiences. V1 should at least be comfortable on phones.

Acceptance criteria:

- Mobile layout has no horizontal overflow at 360px, 390px, and 430px widths.
- Tap selects a week and keeps the tooltip readable within viewport bounds.
- Insights are reachable as a bottom sheet or compact stacked section.
- Top actions remain accessible without covering the grid.

### 7. Add theme presets and design tokens

Why: The spec calls for Obsidian, Paper, and Midnight. Current styling is mostly grayscale and custom CSS.

Acceptance criteria:

- Add theme tokens for background, surface, text, muted text, accent, empty grid, and planned-week opacity.
- Users can switch between at least three presets.
- Theme selection persists and round-trips through share links.
- Decide whether Tailwind is part of the styling strategy. Either configure and use it intentionally, or remove unused Tailwind dependencies.

### 8. Add color-blind-safe rendering options

Why: Category meaning should not depend on color alone.

Acceptance criteria:

- Add a setting for pattern overlays or shape/texture differences on category cells.
- Export preserves the secondary encoding.
- Category legend shows both color and pattern.
- Contrast and graphical object checks meet WCAG-oriented thresholds.

### 9. Harden state recovery and schema migration

Why: URL sharing and localStorage are core no-backend features, so invalid state must fail softly.

Acceptance criteria:

- Unknown schema versions are ignored with a non-blocking notice.
- Corrupted JSON/hash payloads do not crash the app.
- URL hash state takes precedence over localStorage.
- Reset clears in-memory state, localStorage, and hash state.

### 10. Add accessible Canvas alternatives

Why: Canvas does not expose internal drawn weeks to assistive tech by default.

Acceptance criteria:

- Canvas has meaningful fallback text and an accurate `aria-label`.
- A screen-reader-accessible summary mirrors selected week, date range, status, and category.
- Keyboard movement announces selected week changes.
- Reduced motion disables blinking, pulsing, and nonessential animation.

### 11. Add PDF and SVG exports

Why: The spec calls for printable and vector outputs. This also strengthens portfolio value.

Acceptance criteria:

- PDF export uses poster-style layout with grid, legend, and summary stats.
- SVG export includes vector grid, legend, and metadata text.
- Both formats preserve category colors, patterns, and theme.
- Unsupported paths fail with a clear non-blocking notice.

## P2 - v1.x Product Extensions

### 12. Add life phase and milestone overlays

Why: Comparable apps commonly add milestones or journey mapping. This fits the finite-grid concept if kept local and optional.

Acceptance criteria:

- Users can add local-only milestones with date, label, and type.
- Grid can show milestone markers without overwhelming week cells.
- Milestones persist locally and are optionally included in share/export payloads.
- Milestone data can be cleared independently from core inputs.

### 13. Add "what if" scenario mode

Why: The spec mentions the emotional delta of changing future allocation. Scenario mode makes planning tangible without becoming advice.

Acceptance criteria:

- Users can duplicate the current plan into a temporary scenario.
- Users can adjust future allocation or life expectancy and compare deltas.
- Scenario state is not persisted unless explicitly applied.
- Export can include current plan only; scenario export is optional.

### 14. Add optional reflection notes

Why: The physical life-calendar pattern supports writing into weeks. A local-only note layer can capture that without requiring accounts.

Acceptance criteria:

- Users can attach a short note to a selected week.
- Notes are stored locally only and are excluded from share links by default.
- Notes are searchable or filterable in a lightweight list.
- Export can include note markers, not full private note text, unless the user opts in.

### 15. Add PWA install and offline support

Why: A reflective tool benefits from being available without network after first load, and comparable mobile products lean on persistent glanceability.

Acceptance criteria:

- Add a web app manifest with app name, short name, icons, theme color, and start URL.
- Add a service worker cache strategy for the app shell.
- App loads core UI offline after first successful visit.
- Add Lighthouse checks for installability and offline behavior.

### 16. Add lightweight reminders

Why: Research shows reminders are common in similar tools, but they should remain opt-in and secondary.

Acceptance criteria:

- Users can enable a local browser reminder for weekly reflection where supported.
- Reminder UI clearly explains browser permission requirements.
- App remains fully useful without notifications.
- No analytics or third-party tracking are added.

## P3 - Later Ideas

- Comparison view for two life plans side by side.
- Import/export local data as JSON.
- Internationalization for dates and UI strings.
- Visual regression snapshots for grid orientation, legend layout, and export composition.
- CI workflow for unit tests, E2E tests, build, lint, and bundle-size reporting.

## Technical Debt Backlog

### A. Split `src/App.tsx` into focused components

Acceptance criteria:

- Extract onboarding form, grid canvas, sidebar/insights, export actions, notices, and hourglass into separate modules.
- Keep derived calculations in `src/lib`.
- Preserve behavior and tests during extraction.

### B. Normalize domain types

Acceptance criteria:

- Remove deprecated type comments once category UI is restored.
- Define a single persisted-state type with schema version.
- Keep share-state, persistence, and store types aligned.

### C. Separate renderers from UI event handling

Acceptance criteria:

- Interactive canvas renderer accepts a serializable render model.
- Export renderer uses the same render model at arbitrary scale.
- Hit testing remains O(1) by coordinate math.

### D. Add performance budgets

Acceptance criteria:

- Track bundle size from production build.
- Add a simple Playwright performance smoke for grid render and hover latency.
- Keep render responsive at max life expectancy and mobile viewport sizes.

## Explicit Non-Goals

- No accounts or cloud sync for V1.
- No health, actuarial, or longevity recommendations.
- No social feed.
- No AI-generated life planning.
- No third-party analytics by default.
