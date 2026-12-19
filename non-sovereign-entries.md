# Entries in the game that are not counted as countries

The game's country list is the World Bank list of economies (https://data.worldbank.org/country/,
217 entries, checked 19 December 2026) plus Taiwan: 218 entries in total.

- **202 count as countries in the game**: the 193 UN member states, plus these nine, which are
  deliberately treated as countries: Taiwan, Kosovo, Palestine (West Bank and Gaza), Greenland,
  Aruba, Curaçao, Sint Maarten, French Polynesia and Puerto Rico.
- **The 16 below don't count as countries.** They're on the World Bank list because it keeps
  separate statistics for them.

## What to do with this list

- Give every entry in the data a `status` field. The 16 entries below get the status in the table.
  All other 202 get `status: "country"`, including the nine listed above.
- Don't remove the 16 entries, and don't decide yet whether they're asked in the game.
  That will become a setting later (for example "include territories").
- Use the "Map shape" column when joining Natural Earth shapes (`ADM0_A3` codes; all verified to exist).
  Check each one on `check.html`.

## The list

| Code | World Bank name | Name to show (en) | Status | Belongs to / situation | Map shape (Natural Earth) |
| --- | --- | --- | --- | --- | --- |
| HKG | Hong Kong SAR, China | Hong Kong | `special-region` | Special Administrative Region of China | `HKG` |
| MAC | Macao SAR, China | Macao | `special-region` | Special Administrative Region of China | `MAC` |
| CHI | Channel Islands | Channel Islands | `territory` | Not one place: Jersey and Guernsey are two separate British Crown Dependencies, grouped only for statistics | `JEY` + `GGY`, merged |
| IMN | Isle of Man | Isle of Man | `territory` | British Crown Dependency | `IMN` |
| BMU | Bermuda | Bermuda | `territory` | British Overseas Territory | `BMU` |
| VGB | British Virgin Islands | British Virgin Islands | `territory` | British Overseas Territory | `VGB` |
| CYM | Cayman Islands | Cayman Islands | `territory` | British Overseas Territory | `CYM` |
| GIB | Gibraltar | Gibraltar | `territory` | British Overseas Territory | `GIB` |
| TCA | Turks and Caicos Islands | Turks and Caicos Islands | `territory` | British Overseas Territory | `TCA` |
| FRO | Faroe Islands | Faroe Islands | `territory` | Self-governing part of the Kingdom of Denmark | `FRO` |
| MAF | St. Martin (French part) | Saint Martin | `territory` | French overseas collectivity | `MAF` |
| NCL | New Caledonia | New Caledonia | `territory` | French special collectivity | `NCL` |
| VIR | Virgin Islands (U.S.) | US Virgin Islands | `territory` | US territory | `VIR` |
| GUM | Guam | Guam | `territory` | US territory | `GUM` |
| ASM | American Samoa | American Samoa | `territory` | US territory | `ASM` |
| MNP | Northern Mariana Islands | Northern Mariana Islands | `territory` | US commonwealth | `MNP` |

## Notes

- Map shapes for the nine extra countries: Taiwan `TWN`, Kosovo `KOS`, Palestine `PSX`, Greenland `GRL`,
  Aruba `ABW`, Curaçao `CUW`, Sint Maarten `SXM`, French Polynesia `PYF`, Puerto Rico `PRI`.
- Several entries are tiny or share an island with a neighbour (Sint Maarten and Saint Martin share one
  island; Gibraltar borders Spain). Use the small-country circle and the largest-piece zoom for them.
- Overlap check: no shape may be counted twice. In particular, Natural Earth must not also include a
  territory inside the shape of the country it belongs to (e.g. Greenland inside Denmark, Puerto Rico
  inside the United States).
- Answer matching: "Congo" alone is ambiguous (DR Congo or Republic of the Congo), and "Virgin Islands"
  alone is ambiguous (British or US). Don't accept these bare forms for either country.
