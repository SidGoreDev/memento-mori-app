# Memento Mori App

A private, client-only life-in-weeks planner built with React, TypeScript, Vite, Zustand, Canvas, Vitest, and Playwright.

Memento Mori turns a birth date and life expectancy into a finite week grid. It helps users see lived and remaining time, assign weeks to meaningful categories, inspect individual weeks, keep local notes, and export a poster-style snapshot without creating an account or sending data to a server.

## What It Does

- Builds a 52-column life calendar from birth date and life expectancy.
- Tracks editable categories such as Work, Family, Rest, Growth, and Play.
- Supports separate past and future allocation percentages, each validated to total 100%.
- Renders a deterministic canvas grid with category colors, optional pattern overlays, milestones, notes, and current-week highlighting.
- Provides summary metrics for weeks lived, weeks remaining, percent lived, current week, estimated end date, category breakdowns, and planning deltas.
- Persists state locally in `localStorage`.
- Shares state through a schema-versioned URL hash while omitting private reflection notes.
- Exports PNG, SVG, PDF, and JSON files.
- Includes desktop and mobile layouts, keyboard week navigation, screen-reader summaries, installable PWA metadata, and opt-in local browser reminders.

## V1 Scope

V1 is focused on a complete local-first planning loop:

- Enter a birth date and life expectancy.
- Customize categories, colors, and past/future percentages.
- Render the life-in-weeks visualization.
- Explore week-level details with hover, touch, and keyboard navigation.
- Add local milestones and private selected-week notes.
- Compare a temporary "what if" scenario before applying it.
- Import and export user data as JSON.
- Generate share links and visual exports for personal reflection.

The V1 intentionally avoids accounts, cloud sync, analytics, social features, and medical or longevity advice.

## Privacy Model

The app runs entirely in the browser. It does not create accounts, sync to a server, send analytics, or call third-party APIs. Saved state stays in the browser's `localStorage`. Share links encode the current plan in the URL hash and remove private reflection note text before encoding.

## Getting Started

Requirements:

- Node.js 20 or newer
- npm

Install dependencies and start the Vite development server:

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173`.

## Usage

1. Enter a birth date and choose a life expectancy horizon.
2. Review or edit the category names, colors, and allocation percentages.
3. Make sure both past and future totals equal 100%.
4. Select **Begin** to render the grid.
5. Hover, tap, click, or use arrow keys on the grid to inspect individual weeks.
6. Use the sidebar to add milestones, write private notes, compare scenarios, enable a local reminder, or review reflection prompts.
7. Use the top actions to share, export, import, edit, or reset state.

## Scripts

```bash
npm run dev        # start the local dev server
npm run build      # type-check and create a production build
npm run lint       # run ESLint
npm run test:unit  # run Vitest unit tests
npm run test:e2e   # run Playwright browser tests
npm run preview    # preview the production build
```

Playwright may need browser binaries installed the first time:

```bash
npx playwright install
```

## Browser Notes

Canvas export uses a dedicated offscreen render path and clamps poster dimensions to a 4096px maximum edge for broad browser compatibility, including mobile browsers with lower canvas limits. PDF export depends on browser support for in-memory canvas image generation and may fail gracefully in restricted environments. Browser reminders depend on notification permission and only run while the app is open.

## Future Work

- Add recurring local review schedules beyond the current one-shot reminder.
- Improve PWA assets with purpose-built icons and offline status messaging.
- Add richer milestone and note filtering.
- Support more export templates and print layouts.
- Add optional encrypted backup and restore workflows.
- Add accessibility refinements for large grids and high-contrast themes.
- Add richer scenario comparison summaries before applying changes.

## Project References

- [Product spec](memento-mori-spec.md)
- [Implementation plan](implementation-plan.md)
- [Backlog](backlog.md)

## Non-Goals

This app is not medical advice, longevity prediction, social networking, cloud sync, or AI planning. It is intentionally focused on making finite time visible and locally editable.
