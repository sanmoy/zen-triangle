# Analytics (Google Analytics 4)

Status (2026-12-18): events coded in the new game; GA custom definitions registered; dashboard built. Data arrives only once this game is live on nascentsoftware.com (the old zen-triangle-web/touch pages send only `stage_started` / `stage_completed`, without player IDs).

## Setup
- Property **"Zen Triangle Web Game"** (GA account nascentsoftware 362063361, property **497513431**), measurement ID **G-0FL4KNG3EN**. Own property; never reuse another game's ID.
- `js/analytics.js` loads gtag.js **only on https nascentsoftware.com**. Elsewhere (localhost, LAN, the Chrome extension) `gtag()` only fills `window.dataLayer`. The extension sends nothing (MV3 allows no remote scripts).
- `?analytics=debug` logs every event to the console; on the live site it also sets `debug_mode` (GA Admin → DebugView).
- Code: `js/analytics.js` (loader, player ID) and `js/track.js` (events), called from `js/main.js`.

## Player ID
Random anonymous ID like `Z41NKM7YR` (Z + 8 characters), kept in localStorage `zt-player`, sent as user property `player_id` and as a parameter on every event. It identifies a browser, not a person; no personal data.

## Events (all carry `game_name: "Zen Triangle"` and `player_id`)
| Event | When | Parameters |
|---|---|---|
| `tutorial_started` | tutorial begins | source (`first_game` / `help`), tutorials_started=1 |
| `stage_started` | a stage loads (tutorial steps included) | stage_number, level, tutorial_step*, highest_stage, stages_started=1 |
| `stage_completed` | board filled | stage_number, level, tutorial_step*, moves, hints_used, active_seconds, time_to_complete_seconds, highest_stage, stages_completed=1 |
| `stage_abandoned` | Back during a stage, or page closed/reloaded | stage_number, level, tutorial_step*, how (`back` / `page_closed`), moves, hints_used, active_seconds, abandons=1 |
| `hint_used` | hint button used | stage_number, level, tutorial_step*, hints_left, hints=1 |
| `tutorial_completed` | tutorial step 4 solved | tutorials_completed=1 |

\* only during the tutorial.
- `level`: `tutorial`, `easy` (1–60), `medium` (61–240), `hard` (241–335). Registered as **Difficulty** (GA has a built-in "Level" that reads the same parameter).
- Tutorial steps: 1 drag (stage -1), 2 rotate (stage 0), 3 flip (stage 1), 4 first puzzle (stage 2). Stage 3 onwards is normal play.
- `active_seconds` / `time_to_complete_seconds`: time on the stage while the page was visible (switching tabs/apps pauses it). Before 2026-12-18 `time_to_complete_seconds` was wall-clock.
- `moves`: drags + rotations + flips on the stage. `highest_stage`: highest stage unlocked.

## Registered in GA (Admin → Custom definitions), 2026-12-18
- User dimension: Player ID → `player_id`.
- Event dimensions: Game Name, Stage Number (2025), Difficulty → `level`, Tutorial Step, Abandon How → `how`, Tutorial Source → `source`.
- Metrics: Stages Started, Stages Completed, Abandons, Hints Used → `hints`, Moves, Highest Stage, Tutorials Started, Tutorials Completed, Stage Active Time → `active_seconds` (s), Time to Complete Stage in seconds (2025).
- `hints_used` and `hints_left` are sent but not registered.

## Dashboard
Data Studio **"Zen Triangle - Player Dashboard"** (nascentsoftware Google account): https://datastudio.google.com/reporting/c07ce197-e3b2-44bb-9045-bf1cfb766a98 — copied from the Tic Tac Revenge dashboard, data source GA4 property 497513431. Reports lag GA by a few hours.
- **Overview**: active users, stages started/completed, hints used, avg time per player, users over time, country, game events, new vs returning, totals by difficulty.
- **Players**: one row per `player_id`: Furthest Stage (calculated MAX(Stage Number)), Stages Started, Stages Completed, Stage Active Time, Abandons, Hints Used, User engagement. Click a player to filter the chart and the per-stage table (time, moves, hints per stage) below it.
- **Stages & Tutorial**: per stage: Active users, Stages Started, Stages Completed, Avg Solve Time (s) = time_to_complete / completions, Abandons, Hints Used, Abandon Rate. High solve time or abandon rate = hard stage. Tutorial funnel: per Tutorial Step, users / started / completed / abandons; a drop between steps shows where new players quit.
- Report filters (Resource → Manage filters): Stage started events, Completions and hints, Game lifecycle events, Tutorial only.
