# Notes

Short record of choices and progress. See CLAUDE.md for the brief.

## Progress (Version 1) — done, on branch `version-1`

- [x] Answer matching (`src/game/match.ts`) with tests.
- [x] Country list: **`countries.txt`** (World Bank names, one per line; single-letter headings are skipped)
      plus Taiwan. Decided 2026-12-19 instead of the World Bank API, which the proxy kept refusing.
      `scripts/build-countries.mjs` matches each name to world-countries; formal World Bank names
      ("Egypt, Arab Rep.") and Kosovo (`XKX`) get their code from `codeForName` in `data/extra-countries.json`.
      An unknown name stops the build.
- [x] `scripts/build-map.mjs` → `public/world.topo.json` (597 KiB, 225 KiB gzipped), with checks.
- [x] Data checks in tests (`tests/data.test.ts`), round/mode tests, `check.html` viewer.
- [x] Game UI: start screen (EN/NL), map with zoom + circle, input, feedback, round of 10, score, credits.
- To change the list: edit `countries.txt`, run `npm run data`, then `npm test`.
- Every entry has a `status` (`data/extra-countries.json`, from `non-sovereign-entries.md`): 202 are
  `country`, 16 are `territory` or `special-region` (Hong Kong, Macao, Channel Islands, Bermuda, Guam…).
  Only countries are asked. The others stay in the data (a later "include territories" setting), keep
  their own map shape, are drawn in the neutral colour, and still count in answer checking, so
  "Saint Martin" is not accepted for Sint Maarten. Hong Kong and Macao are their own shapes again.

## Practice by continent

- Start screen choice: whole world, Europe, Africa, Asia & Oceania, Americas (North + South).
  Continents come from world-countries' `region`; the Channel Islands' is set by hand. Turkey, Cyprus's
  neighbours in the Caucasus and Kazakhstan follow world-countries (Asia); Russia is Europe.
- It's a filter on the questions, not a separate mode, so it will work for capitals/flags too.
  Answers are still checked against all countries. Best scores are kept per area.

## Round length, "my mistakes" and statistics

- Start screen: 10, 25 or all questions (all = every country in the chosen area once). Best scores are
  kept per area and length; a 10-question round keeps the old key, so earlier bests still show.
- Every answer (skips count as wrong) is stored per country in `localStorage`
  (`countryguesser.stats.country`): right, wrong and the last 3 results. Not per language.
- "My mistakes" mode: a normal round, but each country gets pick weight 1 + 10 × (mistakes in its
  last 3 answers), drawn without replacement, so never twice in a round. Getting a country right
  three times in a row takes it off the list. With no recent mistakes, recent right answers make a
  country a bit rarer: weight 1 / (1 + 0.5 × right answers), so 0.67, 0.5, 0.4; never asked stays 1.
- `check.html` shows only the 202 countries that are asked; the territories are grey there too. No best score in this mode, because it's harder on purpose.
- Statistics screen: one bar per country asked in the area, sorted by share right (hardest or easiest
  first), with "right/asked · %" printed on each row, so it works without hover. A red dot marks a recent
  mistake. Countries never asked are counted below the bars. "Clear statistics" asks first.

## Look

- Menu screens (start, end, statistics, about) are a glass card over a dark sky with a slowly turning
  globe (`src/ui/globe.ts`, canvas, ~30 fps, 4°/s). It uses `public/globe.topo.json`, a 1.5% simplified
  copy (100 KiB) made by `build-map.mjs`, because the full map is too heavy to redraw every frame on a
  phone. It pauses while playing or when the tab is hidden, and stands still with reduced motion.
- No emoji anywhere (decided 2026-12-19): text labels, small SVG icons, an SVG favicon. Warm orange
  gradient buttons, a "3 in a row" streak badge, a shake on a wrong answer, confetti from 70% right. The game screen keeps the light map for readability.

## Map navigation

- Drag to pan, pinch / scroll wheel to zoom, double-tap to zoom in, buttons for +, −, world and
  back to the country. No library: during a gesture the drawing is only transformed; when it ends the
  map is projected again (sharp lines, sideways panning wraps round the globe).
- Taps on the map don't take focus from the text field, so the phone keyboard stays open.
- `vite.config.ts` polls for file changes: change events don't reach the container from this
  mounted folder (WSL2), so the dev server served stale files.

## Map build choices

- Simplification is topology-aware with a **per-country interval** (`sqrt(area)/100`, 20 m – 5 km):
  a fixed percentage shrank island states (Tuvalu, Maldives, Marshall Is.) to ~10% of their area.
  The build fails if a country's area changes by more than 15% (worst now: French Polynesia, 0.96).
- Neutral shapes get id `_<ADM0_A3>`. Every Natural Earth shape must be a country or listed as neutral
  in `data/map-mapping.json`, so new or unexpected shapes stop the build.
- The map is drawn in Mercator, rotated to the country's longitude and fitted to its largest piece
  (at least a 4° radius, 1.5× zoomed out for context), so date-line countries stay whole.
  A country smaller than 14 px gets a circle. A "World" button zooms out.

## Country data choices

- English accepted names: world-countries common + official names, Latin-script `altSpellings`
  (3+ letters), the World Bank name, and `data/aliases.json`. Dutch: the Dutch common + official name
  and Dutch aliases only.
- A name accepted for two countries is dropped (kept only where it's the display name). A test guards this.
- Display names overridden in `data/aliases.json` where world-countries is odd (e.g. COD "DR Congo").

## Natural Earth findings (for the mapping file)

Join on `ISO_A3_EH`, then `ADM0_A3`. That already puts Ashmore & Cartier, Coral Sea Islands and
Indian Ocean Territories into Australia, and Clipperton into France. Shapes that need a mapping
(by `ADM0_A3`):

- `KOS` → Kosovo (`XKX`); `JEY` + `GGY` → Channel Islands (`CHI`)
- `SOL` Somaliland → `SOM`; `CYN` Northern Cyprus → `CYP`; `KAB` Baikonur → `KAZ`
- `ALD` Åland (ISO_A3_EH `ALA`) → `FIN` (the World Bank counts it as part of Finland)
- `BRI` Brazilian Island → `BRA`
- `PSX` Palestine (ISO_A3_EH `PSE`) → whatever code the WB uses for West Bank and Gaza
- Neutral, never asked: Western Sahara, Antarctica, Cyprus buffer zone (`CNM`), Akrotiri/Dhekelia
  (`WSB`/`ESB`), Bir Tawil, Siachen, Spratly, Scarborough, Serranilla, Bajo Nuevo, Guantánamo,
  Southern Patagonian Ice Field, and any dependency the WB doesn't list.

## Answer matching choices

- Typo tolerance is based on the length of the accepted name (spaces not counted).
- An exact match always wins. With typos, the answer is rejected only if another country is
  *strictly* closer; on a tie it's accepted.
- "St"/"St." is read as "Saint" (English) or "Sint" (Dutch).
- Dutch mode accepts only Dutch names and Dutch aliases, as the brief says (English names that
  happen to be within typo range of the Dutch one still pass, e.g. "Trinidad and Tobago").

## Deployment

- GitHub Pages via `.github/workflows/deploy.yml`: every push to `main` runs the tests, builds, and
  publishes `dist`. Node version from `.nvmrc`. Repository Settings → Pages → Source must be
  "GitHub Actions". Live at https://jeroennieuweboer.github.io/countryguesser/
- `base: './'` in `vite.config.ts` and relative map URLs make it work in the `/countryguesser/` subfolder.
