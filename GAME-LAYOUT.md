# FCO-style layout geometry

`src/fco-layout.css` is imported after the existing theme, device styles and card
geometry. It owns shell dimensions, page alignment, menu spacing and roster
density. Original artwork, account effects, player data and game rules remain
in their existing modules.

Reference viewport: 1920 × 1005.

| Measurement | Previous | Updated |
| --- | --- | --- |
| Main squad panel width | 1161px | 1344px |
| Main squad panel height | 821px | 757px |
| Left / right panel ratio | 46 / 54 | 46.3 / 53.7 |
| Main squad rows | approximately 71px | 86px |
| Owned player rows | 44px | 56px |
| Header, page and dock alignment | separate avatar offsets | shared shell gutter |

The shell grows to 70vw on large displays, capped at 1760px. On laptops it uses
available width with a 16px gutter. Dimensions based on viewport height have
legible minimums; short windows use compact headers and independently scrolling
lists. Narrow landscape windows retain the two-column management view. Portrait
desktop windows can stack the panels.

Existing mobile behavior is retained: touch devices in landscape fit the PC
canvas using index.html's screen-fit script and fullscreen frame; portrait phones
show the existing rotation guidance. Safe-area compensation stays in place.
The new stylesheet does not add another zoom/transform layer or alter card
sizing. Fullscreen events retain their existing layouts.

## Local verification

`/?game-layout-preview=1` is a development-only entry rendering the real App
with an isolated in-memory save and online=false. Add `&empty=1` to test an empty
squad. No live account or inventory is changed by the preview.

Run Vite locally, then `node scripts/check-game-layout.mjs`. The browser check
uses a fresh isolated Chrome profile and the real game components at 1920×1005,
2560×1440, 1600×900, 1366×768, 1280×720, 1024×768, 844×390, and touch landscape.
It checks shell alignment, navigation overlap, scrollable rosters, visible
prices, readable menu labels, empty state, rotation guidance and navigation to
formation, market, inventory and enhancement, including a visible material card.

Set CHROME_PATH for another Chromium binary and FCO_LAYOUT_URL for another dev
preview URL. Screenshots and reports are saved in a temporary directory printed
by the check. The preview entries are excluded from production by the DEV guard.
