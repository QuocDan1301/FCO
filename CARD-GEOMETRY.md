# Player card geometry

The previous canvas contract is preserved: a card is 230 CSS pixels wide by
default; face artwork uses approximately 259:282. Most legacy face images have
large transparent side gutters. Their standard structural panel is 175 × 258
inside that reference canvas. `card-geometry.ts` records the reference and each
season's structural landmarks. A card's public width still means the layout
canvas width, so page sizing APIs remain compatible.

`CardGeometry` owns the stable layout canvas. The original rendering tree is
placed in one absolutely positioned native-aspect artwork plane. Static face,
animated frame, portrait overlay, masks, particles, OVR, name, enhancement badge
and serial number travel together; images are never stretched or trimmed.
Geometry is synchronous and does not depend on alpha scanning or image load.

The structural panel is the central backbone, not the bounding box of its outer
silhouette. Crowns, wings, Dragon Ball decorations, flames, pointed ornament
and bevels can extend beyond it. The registry includes a visual overflow gutter;
it is for spacing/debugging and is not a clipping boundary. The renderer never
clips to that rectangle. Actual animated particles may exceed it.

Information already baked into the source image (position, salary, flag, club,
portrait) has a native-artwork exception. Moving it independently would require
editing the original art or rebuilding every season. Existing per-player HTML
OVR/name/level anchors are retained for the same reason: they match the blank
areas in their source images. Reference information anchors in the debug view
are labeled reference markers, not a claim that baked text is independently
repositioned. Future layered art should use CARD_ANCHORS directly.

All full interactive cards use PlayerCard, including the formation pitch,
inventory, market previews, details, pack reveal, enhancement and event drafts.
Portrait/avatar crops in tables are a different display type and retain their
existing portrait framing.

Development comparison: run Vite and visit `/?card-calibration=1`. The route is
guarded by `import.meta.env.DEV`. It displays all 56 seasons at 80, 160 or 259px,
with toggleable animation and debug bounds. Blue = layout canvas, green =
structural panel, pink = visual overflow, yellow = reference information anchors.
It neither signs in nor writes player progress.

Legacy alpha measurement helpers remain exported from card-body.ts for backward
compatibility but are no longer used by the rendering/upgrade path. Stage video
tracking retains its existing reference height and uses the shared geometry.

## Height-driven slots regression

Never force the public card canvas to `height:auto!important` globally. Upgrade
material slots use `height:100%; width:auto`: the explicit height transfers
through aspect-ratio to produce their width. Removing that height collapses
the absolutely positioned, size-contained canvas and artwork to 0 × 0. Only
width-driven viewport adapters set height:auto.

With Vite running locally, `node scripts/check-card-visibility.mjs` checks real
legacy slot classes, including upgrade materials, primary target, upgrade
confirmation, pack reveal, home hero and market cards, in an isolated Chrome
profile. Set CARD_TEST_URL for another dev URL and CHROME_PATH for another
Chromium binary. It neither signs in nor modifies game progress.
