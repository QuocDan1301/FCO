# Player information sheet

The standard sheet follows the supplied FC Online reference: 1146 × 771, a 467px player profile, a 76px gap and a 431px statistics column. It fits smaller landscape windows uniformly. Portrait desktop windows use a stacked, scrolling sheet. The game's existing touch landscape fit/rotation gate remains in charge on phones.

The illustrated ICON TM, Infinite Prime, Tsubasa, Eternal Legends, Naruto, Mythic, Dragon Ball and Phoenix Rising frames retain their existing artwork. Position tabs, favorites and comparison use the same actual player-detail component. Favorites are saved through the existing account save handler; comparison reads inventory and real lineup bonuses. Changing the preview enhancement/season/training/team color does not modify the owned card.

All 34 attribute fields are listed, with internal scrolling. Existing values remain the game's simulated values, explicitly labeled. Unsupported values display `—`, including in comparison, rather than an invented FCO rating. Height, weight, feet, birthday, skill, reputation, traits and career use existing imported data; no new official-stat import was performed. Unsupported creation/trait slots retain their actual locked state.

The public reference at https://fifaaddict.com/vn/fco-squadmaker/ was searchable but returned HTTP 403 when fetched directly during this change. The supplied screenshot was the visual reference; no authenticated or blocked resource was bypassed.

DEV preview: `?player-detail-preview=1`, optional `tier=eternal`, `player=<game player ID>` or `empty=1`. It has in-memory favorites and comparison cards and never reads or writes account storage. The preview is excluded from production execution through `import.meta.env.DEV`.

Validation: `node scripts/check-player-detail.mjs` against a running dev server (default http://127.0.0.1:5174/FCO/; override `FCO_DETAIL_URL`). The script launches a separate temporary headless Chrome profile and verifies desktop/portrait sizes, scrolling, tabs, favorites, comparison, enhancement, close, season frames, empty inventory and actual App integration with the isolated game-layout preview. Screenshots and reports are written to a temporary directory. `CHROME_PATH` can override the Chrome executable.

Position tabs show the selected role OVR followed by 12 role-specific components, retaining the same attribute values as the common tab. CF order follows the supplied screenshot. Other role lists are configured locally; they are not a verified import of FCO OVR weights.
