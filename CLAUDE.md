# CountryGuesser

A geography game: a country is highlighted on a world map, and the player types its name.
Later it gets more modes (capitals, flags, outlines), works well on a phone, and can be shared
with friends and family as a link.

## Who it's for

Family and friends, playing casually, mostly on phones. Simple and friendly beats feature-rich.

## Tech stack

- **TypeScript + Vite**, no UI framework unless it clearly earns its place. Keep dependencies few.
- **Map:** `d3-geo` + `topojson-client`, drawing SVG from a TopoJSON file this project builds
  itself (see "Map borders").
- **Tests:** Vitest, at least for answer matching, question generation and the country/map data checks.

## Which countries are in the game

- **Source of truth: the World Bank list of countries and economies,
  https://data.worldbank.org/country/** — about 216 economies, including territories such as
  Hong Kong SAR, Kosovo, Channel Islands, West Bank and Gaza, Greenland and Puerto Rico.
  Use only the individual economies, never the aggregates (regions, income groups, "World", "Euro area").
- **Plus Taiwan**, which the World Bank does not list. Add it by hand, code `TWN`.
- Get the list from the World Bank API (`https://api.worldbank.org/v2/country?format=json&per_page=400`;
  aggregates have region id `NA`). Save it once as a committed JSON snapshot with the download date,
  plus a script to refresh it. The game never calls the API while playing.
- **The World Bank decides which countries exist, not what they're called.** Its names are formal
  ("Egypt, Arab Rep.", "Korea, Rep.", "Gambia, The", "Naoero"). Take English and Dutch names, aliases and
  capitals from the `world-countries` package, joined on the ISO 3-letter code. Where there's no match
  (Kosovo is `XKX` at the World Bank, `UNK` in world-countries; Channel Islands `CHI` and Taiwan need
  their own entries), write the names in a small hand-made file.
- `world-countries` is under the ODbL licence: credit it, the World Bank and Natural Earth on an
  About/credits screen.

## Map borders

The highlighted shape must be exactly that country: no overlaps with neighbours, no gaps,
nothing misplaced.

- **Source:** Natural Earth 1:10m admin-0 countries (public domain), from the GitHub repository
  `nvkelso/natural-earth-vector` (`geojson/ne_10m_admin_0_countries.geojson`). The coarser
  `world-atlas` files lack many small territories on the World Bank list, so don't use them.
- **Join** Natural Earth shapes to the country list by `ISO_A3_EH`, then `ADM0_A3`
  (`ISO_A3` is `-99` for some countries, such as France and Norway). Keep every special case in one
  hand-checked mapping file, for example:
  - Kosovo: World Bank `XKX` = Natural Earth `KOS`.
  - Channel Islands (`CHI`) = Jersey + Guernsey merged into one shape.
  - Somaliland merged into Somalia, Northern Cyprus into Cyprus, Baikonur into Kazakhstan.
  - Taiwan (`TWN`) is its own shape.
  - Shapes with no country in the game (e.g. Western Sahara, Antarctica, the Cyprus buffer zone)
    are drawn in a neutral colour and never asked.
- **Build step:** a script downloads the source, applies the mapping, merges shapes, then simplifies
  with `mapshaper` **topology-aware** (`-simplify keep-shapes`, output TopoJSON) so neighbouring
  countries keep one shared border line. Never simplify countries one by one: that creates gaps and
  overlaps. Commit the finished, compact TopoJSON file; the game loads only that.
- **Checks** (run in the tests and after every rebuild of the map):
  - every World Bank economy plus Taiwan has exactly one shape, and no shape belongs to two countries;
  - a small country's shape is never dropped by simplification;
  - a `check.html` page that shows every country highlighted one by one, so I can review them by eye.
- **Highlighting:** draw the whole country, including overseas parts (France includes French Guiana),
  but zoom to its largest piece of land. Draw the highlighted outline on top of its neighbours.
- **No backend.** Everything runs in the browser. Scores and settings go in `localStorage`.

## Version 1 (build this first)

1. A world map, with one country highlighted. Zoom to the country's region, and draw a circle
   around small countries so they're visible. Every country on the World Bank list, plus Taiwan,
   can come up.
2. The player types the name. **No autocomplete.**
3. Answer checking is forgiving (see below). Show "Correct!" or the right answer, then the next country.
4. Rounds of 10 countries, no repeats in a round. Score at the end, with a "play again" button.
5. **English and Dutch**, switchable from the start screen. The choice changes the interface text
   and which country names are accepted. Remember it in `localStorage`.
6. Works well on a phone: large text field, the keyboard doesn't hide the map, no hover-only interactions.

## Answer matching

Accept an answer when, after normalising both sides, it is close enough to an accepted name:

- **Normalise:** lower case, strip accents (é → e), remove punctuation and extra spaces,
  treat "&" as "and"/"en", and ignore a leading "the"/"de"/"het".
- **Accepted names** for the current language: the common name, the official name, and known short
  forms and aliases from the data (e.g. "USA", "UK", "Holland" for the Netherlands). Keep a small,
  hand-made alias list in one file for anything the data is missing.
- **Typos:** allow a Levenshtein distance of 1 for names of 4–7 characters and 2 for 8 or more.
  No tolerance for 3 characters or fewer.
- Never accept an answer that is a closer match to a *different* country (e.g. "Niger" must not pass
  as "Nigeria", "Austria" not as "Australia").
- Put all of this in one well-tested module, with test cases in both languages.

## Built for more modes later

Don't build these yet, but don't block them either:

- Capital cities, flags (likely the `flag-icons` package), country outlines.
- Structure: one shared list of countries, and one small "question maker" per mode that turns a
  country into a question and a set of accepted answers. Adding a mode should mean adding a file,
  not rewriting the game.
- Later still: an installable web app (PWA) for phones, free hosting (GitHub Pages or similar),
  and a daily challenge with a shareable emoji result. No accounts or leaderboards for now.

## Ways of working

- Commit to git after each working step, with a clear message.
- Run the tests and `npm run build` before calling something done.
- Explain choices briefly in commit messages or a short `NOTES.md`, not in long comments.
- When something is ambiguous, choose the simple option and note it in `NOTES.md`.

## About this environment

- You're in a sandboxed dev container. `/workspace` is this project. You have `sudo`.
- Internet access goes through an allow-list proxy: npm, GitHub (including raw.githubusercontent.com),
  the World Bank, PyPI, Ubuntu packages, jsDelivr/unpkg and Anthropic work; other sites are refused (403). If you need another site,
  stop and ask me to add it. Don't try to work around the proxy./
- `/workspace/.devcontainer` is read-only. Don't try to change it.
- Run the dev server with `npm run dev` on port 5173. It's forwarded to my browser at
  http://localhost:5173.