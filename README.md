# Satellite

Build a web app for a personal relationship intelligence & index-card system (working title: "Bill Clinton Index Cards") designed to replace a Notion relationship tracker, with a clean data/API layer ready for a future Expo/React Native iOS app.

Domain & workflows from my real usage:

- Person Card entity: name, handle/alias, city/origin, primary lane (cofounder, sales, industry, dating, social, family), current status (prospect, interviewing, active, inner_circle, cooling_off, fired_blocked, closure_pending), rehire/history count, and tags.

- Append-only Interaction Log: dated entries for calls, dates, interviews, or chance encounters; each entry stores raw debrief notes, energy_delta (-2 to +2), self_betrayal_flag (boolean for "agreed when I didn't want to"), and next_action.

- Automatic history & pattern warnings: when opening or creating a card, show prior firings/blocks, re-entry counts, and recurring friction tags (e.g., dishonesty, coldness, poor boundaries).

- Views:

  1. Fast Debrief Composer (keyboard-first quick capture + fuzzy duplicate detection).

  2. Triage & Closure Queue (filterable by status, highlighting "closure_pending" and "fired_blocked" without strikethrough clutter).

  3. Energy / Inner-Circle Audit (recent interactions weighted by energy_delta and lane).

  4. Searchable Index Cards + Markdown export/import.

Technical requirements:

- Use Supabase (Auth, Postgres tables with RLS, Edge/query layer decoupled from DOM components).

- Include a "Private / Redacted View" toggle for demos or screenshots.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3a1d6cea-0718-4f2e-8128-dfab7265c608).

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
