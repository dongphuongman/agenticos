# Notice

Nexa Standup is based on Agent Standup (https://github.com/Atoll92/agent-standup),
© its authors, MIT licence — see LICENSE.

Vendored from upstream commit `7fd27065eb805d1343f2d5d8930131e08ea70126`:
`public/index.html`, `public/locales/en.json`, `public/locales/vi.json` and
`LICENSE` (unchanged).

## What was changed

- Renamed "Agent Standup" to "Nexa Standup" in visible text; own `favicon.svg`.
- The only server routes are `GET /standup-api/board`, `/standup-api/current`
  (with the page's `?id=` run UUID) and `/standup-api/session`, behind the
  console's proxy (`const API` in the page). Live polling is every 2 s, the
  board every 10 s.
- Settings default inline (no `/api/prefs.js`); the language comes from
  `?lang=` (`vi` by default, `en` otherwise). Only English and Vietnamese
  ship; the locales load from `locales/` beside the page. Settings are kept in
  `localStorage` under `nexa-standup.prefs`.
- Every other upstream server call is refused in the page before it is sent
  (`const OFF` and the `fetch` wrapper).
- A few Vietnamese strings were corrected.

## What was removed or disabled

- Voices: server TTS, Kokoro/Supertonic install and voice lists (agents
  babble locally instead), translation and quips through Claude Code or
  Anthropic, translation warm-up.
- FIP web radio, the audio-ownership handshake between windows.
- Character packs, the shop, purchases, picture uploads, the two-ink cast
  (`riso.js`) and the pack images.
- Buy Me a Coffee, rating and GitHub star asks, the usage count, the update and
  changelog checks, problem reports and the error log.
- Replying into tmux, plan limits, health, missing-session, answer, done,
  reveal, media, task output and artifact requests; replay of past sessions
  and the project picker.
