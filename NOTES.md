# Notes

Short record of choices and progress. See CLAUDE.md for the brief.

## Progress (Version 1)

- [x] Vite + TypeScript + Vitest set-up.
- [x] `src/game/match.ts`: answer matching, with tests (`tests/match.test.ts`).
- [x] `scripts/fetch-worldbank.mjs` written. **Not run yet**: the proxy refused all `*.worldbank.org`
      hosts (403) on 2026-12-19, although the allow-list has them; a container rebuild should fix it.
- [ ] Run `npm run data:worldbank` → `data/worldbank-countries.json` (commit it).
- [ ] `scripts/build-countries.mjs`: WB list + Taiwan, joined to `world-countries` on ISO3;
      hand-made `data/extra-countries.json` (CHI names; XKX → `UNK`) and `data/aliases.json`
      → `src/data/countries.json`.
- [ ] `scripts/build-map.mjs`: Natural Earth 10m → `data/map-mapping.json` → mapshaper
      `-dissolve` by game code, `-simplify keep-shapes`, TopoJSON → `public/world.topo.json`; run checks.
- [ ] Data checks as tests; `check.html` viewer.
- [ ] Game UI: start screen (EN/NL), map with zoom + circle, input, feedback, round of 10, score.
- [ ] Credits screen (World Bank, world-countries ODbL, Natural Earth).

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
