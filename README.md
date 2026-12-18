# Unicorn Island

A cozy island game for phones and computers. This is toy 3: a workbench, three recipes, and things you can place on your island's tile grid and pick back up.

- One file, no build step: `index.html` (plain JavaScript + Three.js r128 from cdnjs, toon shading). Game rules live in `<script id="logic">` (no DOM, tested in Node); the rest is in `<script id="main">`.
- Controls: floating joystick on the left half of the screen, one action button on the right (axe near a tree, pick near a rock, hammer at the workbench, anchor at the dock end). On a computer: WASD or arrows to walk, Space or E for the action.
- Chop and mine: no timing game. Every hit counts the same. The starting axe fells a tree in 3 hits; the sturdy axe in 2. Each tree drops 3 logs and regrows after 30 seconds. Rocks give one stone per hit.
- Workbench: next to the start tile. Walk up, tap the hammer, and craft from a small sheet (keys 1-3 on a computer, Esc to close).
- Recipes (data table `CATALOG` + `RECIPES` in the logic script):
  - Sturdy axe: 6 wood, 4 stone (2 hits per tree instead of 3, made once)
  - Fence: 2 wood (fills its tile, joins up with fences beside it)
  - Crystal lamp: 2 wood, 2 stone, 1 crystal (glows pink; crystal comes from Pebble Rock)
- Building: once you have something to place, a Build button shows above the action button (B on a computer). Build mode aims at the tile in front of you: mint means you can place, butter means you can pick up what is there, pink means you can't (water, the dock, a taken tile, or it would cut you off from the dock). A light push on the stick turns you without stepping. Pick the item in the tray at the top (keys 1-2). Home island only for now.
- Adding items: add a row to `CATALOG` (and to `RECIPES` to show it at the bench). A look in `LOOKS` and a picture in `ITEM_SVG` are optional; an item without one shows as a plain crate, so new (for example generated) items can be placed before anyone draws them.
- Tile grid: islands are ASCII maps (`MAPS`), 2 units per tile. Trees, rocks, the workbench and lamps block their tile with a margin; fences block the whole tile.
- Pebble Rock: a mining island far out at sea. Sail from the dock; its 9 rocks move every day, 2 of them pink with crystal. Home has 5 rocks that refill each day. Day length is 4 minutes for this toy.
- UI style: neocutealism (plum ink outlines, hard shadows, jelly press, slight wobble, pastels with one pink accent).
- Movement lives on `actor` (position, speed, size, rig); the doll is only its look, so a rideable unicorn can carry the doll later without changing input.

Tests: `npm install && npm test` (grid, mining, crafting and placement rules, plus a full play-through in jsdom with a fake renderer: chop, mine, sail there and back, craft all three recipes, place and pick up fences and a lamp; nothing here checks how it looks).
