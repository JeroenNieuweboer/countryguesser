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
- Hong Kong and Macao (China's two SARs) are left out (`leaveOut` in `data/extra-countries.json`) and
  drawn as part of China (`data/map-mapping.json`). Taiwan stays.

## Practice by continent

- Start screen choice: whole world, Europe, Africa, Asia & Oceania, Americas (North + South).
  Continents come from world-countries' `region`; the Channel Islands' is set by hand. Turkey, Cyprus's
  neighbours in the Caucasus and Kazakhstan follow world-countries (Asia); Russia is Europe.
- It's a filter on the questions, not a separate mode, so it will work for capitals/flags too.
  Answers are still checked against all countries. Best scores are kept per area.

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
