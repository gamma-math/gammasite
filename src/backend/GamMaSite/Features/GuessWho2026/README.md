# Guess Who 2026

Temporary game at `/entertainment/guesswho2026`, hosted by the existing site.
Frontend source: `src/frontend/features/guesswho2026/`. API: `/api/guesswho2026`.
The only handwritten integration changes outside these folders are registration
in `Program.cs` and selection of the game layout in `src/frontend/app/main.jsx`.
The normal Vite build also updates the deployed frontend assets.

## Run

Create the three `gw2026_*` tables and run
`src/database/seeds/mysql/guesswho/00_seed_all.sql`, then build/run the site as
usual. The seed contains eight investigator accounts and an admin account.
The door answer comes from the `door` question, currently `Open` in the seed.
All answer matching ignores case and repeated whitespace.

Game routes: `/door`, `/desk`, `/tickets`, `/questions`, `/admin`, appended to
`/entertainment/guesswho2026`. Direct visits and refreshes are supported.
Use the main game URL to log in. The admin button appears on the desk after
the admin has opened the door.

## State and access

- A separate persistent `GamMa.GuessWho2026` cookie keeps the team logged in
  for up to 14 days. The site's existing Data Protection key storage is used;
  retain that key storage across deployments for cookies to remain valid.
- All protected API calls explicitly use the game's authentication scheme.
  They do not accept the member site's login as a game login.
- A correct stored `door` answer grants access to tickets, final questions and
  (for admins) the admin API. The browser's page guard mirrors these checks.
- Submissions lock the team's database row in a transaction. The server
  checks the request UUID and existing correct answers before inserting.
  No new attempt is stored for an already solved question, including `door`.
- Only the three non-door questions contribute to `finished_at`. Failed
  answers remain visible in the history. Player responses never contain facit.
- Admin reads the current `is_admin` value in the database, can inspect each
  team's attempts and timestamps, and can increment/decrement `help_count`.
  A negative count is rejected. Admin accounts are excluded from the overview.

## Enable and remove

`GuessWho2026:Enabled` defaults to `true` on this branch. Set it to `false`
(environment variable `GuessWho2026__Enabled=false`) to close every game API
endpoint before removing game data. No existing application tables are changed
by game requests.

After the event, export game data and archive these feature folders, the
static asset directory, SQL and integration notes. Disable the game, drop its
tables in dependency order, then republish `master` without merging this branch.

## Flight documents

`FlightArchive.cs` contains one fixed random selection from each research
team. Every team sees the same documents. All journeys are one way from
Copenhagen on 23–26 November 2026. Destinations follow the research-team CSV.
The ticket dialog can be printed or saved to PDF using the browser's print UI.

## Background asset

Saved to `src/backend/GamMaSite/wwwroot/guesswho2026/study-room.png`.
Generated with the built-in `imagegen` tool. Final prompt:

> Use case: historical-scene. Asset type: wide landscape photographic background for a Danish university Christmas murder mystery browser game. Create a cinematic realistic old professor's study at winter night, rich dark forest green paneled walls, old leaded arched window on the LEFT showing gently falling snow, warm antique brass desk lamp in far left foreground, walnut writing desk stretching across the bottom foreground, old leather bound books, modest evergreen sprigs and warm golden Christmas fairy lights in upper corners, evidence corkboard with unlabelled aged map and crimson string on RIGHT wall. CENTER WALL kept dark green and quiet with lots of empty negative space for real website text and login form to be overlaid. Elegant, immersive cozy mysterious academic atmosphere, deep green, aged gold and amber palette, tactile real wood and paper. Camera looks across the desk toward wall, straight architectural perspective. Wide 16:9 composition. NO text, NO letters, NO titles, NO UI, NO forms, NO buttons, NO browser chrome, NO watermark. All visible papers have no readable text. This image is only the photographic environment behind a functioning app, not an app screenshot.

No automated tests were added for this feature.
