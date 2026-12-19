# Notes

Short record of choices and progress. See CLAUDE.md for the brief.

## Progress (Version 1)

- [x] Vite + TypeScript + Vitest set-up; answer matching (`src/game/match.ts`) with tests.
- [ ] **World Bank snapshot still missing.** The proxy refuses `*.worldbank.org` (403, still on 2026-12-19
      ~12:05) although the allow-list has it, probably because the proxy container wasn't restarted after the
      edit. Once it works: `npm run data:worldbank && npm run data`, run the tests, review `check.html`, commit.
- [x] `scripts/build-countries.mjs` → `src/data/countries.json`. **Currently built from a provisional list**
      (UN members + known WB territories, not committed; `worldBankDownloaded` is `n/a`). The scripts accept
      `WB_SNAPSHOT=path` for that.
- [x] `scripts/build-map.mjs` → `public/world.topo.json` (597 KiB, 225 KiB gzipped), with checks.
- [x] Data checks in tests (`tests/data.test.ts`), round/mode tests, `check.html` viewer.
- [x] Game UI: start screen (EN/NL), map with zoom + circle, input, feedback, round of 10, score, credits.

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
