# Unicorn Island

A cozy island game for phones and computers. This is toy 4: a 5-slot quick bar with stack sizes, Clacker the beach crab, and a shell chest with quick stack. (Toy 3 added the workbench and placing things on the tile grid.)

- One file, no build step: `index.html` (plain JavaScript + Three.js r128 from cdnjs, toon shading). Game rules live in `<script id="logic">` (no DOM, tested in Node); the rest is in `<script id="main">`.
- Controls: floating joystick on the left half of the screen, one action button on the right (axe near a tree, pick near a rock, pow star near a crab, hammer at the workbench, chest at a chest, anchor at the dock end). On a computer: WASD or arrows to walk, Space or E for the action, 1-5 for bar slots.
- Chop and mine: no timing game. Every hit counts the same. The starting axe fells a tree in 3 hits; the sturdy axe in 2. Each tree drops 3 logs and regrows after 30 seconds. Rocks give one stone per hit.
- Quick bar: 5 slots along the bottom, no weight. Stack caps (`TIER` and `ITEMS` in the logic script): sand, wood and stone 50; crystal 20; crab meat, claws and cracked shells 10; cooked food 5 (none yet); whole shells, gear and chests 1. Fences stack to 10 and lamps to 5. Tools (the axes, the pick) stay in your hand and take no slot. Tap a slot to see what it is; tap a fence, lamp or chest to start placing it.
- Full bar: a drop that won't fit stays on the ground (it stops floating to you), the bar shakes and a hint says it's full. Nothing is lost; make room and walk back over it.
- Clacker the beach crab: 3 crabs on the home island's beach (land within 3 tiles of the sea, and not within 4 tiles of the dock, so the start, the workbench and the walk to the dock stay calm). At 3 tiles a crab raises its claws and clacks; within 2 it scuttles over and pinches. A pinch only bumps you back a step: there are no hearts. Bonk it 3 times with your axe and it poofs into 1 crab meat, a shell (whole about 1 in 4, cracked otherwise) and sometimes a claw. It comes back 45 seconds later, away from you.
- Shell chest: craft it at the workbench from 1 whole shell and 4 wood, place it from the bar, walk up and tap to open. Tap a stack to move it between the chest (10 slots) and your bar. Quick stack (Q on a computer) puts away everything the chest already holds some of. A chest has to be empty before you can pick it back up.
- Workbench: next to the start tile. Walk up, tap the hammer, and craft from a small sheet (keys 1-4 on a computer, Esc to close).
- Recipes (data table `CATALOG` + `RECIPES` in the logic script):
  - Sturdy axe: 6 wood, 4 stone (2 hits per tree instead of 3, made once)
  - Fence: 2 wood (fills its tile, joins up with fences beside it)
  - Crystal lamp: 2 wood, 2 stone, 1 crystal (glows pink; crystal comes from Pebble Rock)
  - Shell chest: 1 whole crab shell, 4 wood (10 slots of storage)
- Building: once you have something to place, a Build button shows above the action button (B on a computer), or tap the thing in your bar. Build mode aims at the tile in front of you: mint means you can place, butter means you can pick up what is there, pink means you can't (water, the dock, a taken tile, or it would cut you off from the dock). A light push on the stick turns you without stepping. Pick what to place by tapping its slot in the bar (keys 1-5). Home island only for now.
- Adding items: add a row to `CATALOG` (and to `RECIPES` to show it at the bench). A look in `LOOKS` and a picture in `ITEM_SVG` are optional; an item without one shows as a plain crate, so new (for example generated) items can be placed before anyone draws them.
- Tile grid: islands are ASCII maps (`MAPS`), 2 units per tile. Trees, rocks, the workbench and lamps block their tile with a margin; fences block the whole tile.
- Pebble Rock: a mining island far out at sea. Sail from the dock; its 9 rocks move every day, 2 of them pink with crystal. Home has 5 rocks that refill each day. Day length is 4 minutes for this toy.
- UI style: neocutealism (plum ink outlines, hard shadows, jelly press, slight wobble, pastels with one pink accent).
- Movement lives on `actor` (position, speed, size, rig); the doll is only its look, so a rideable unicorn can carry the doll later without changing input.

Tests: `npm install && npm test` (grid, mining, bar, crab and crafting rules; a full play-through in jsdom with a fake renderer: chop, mine, sail there and back, craft, place and pick up fences and a lamp, get warned, pinched and then bonk a crab, leave a drop on the ground with a full bar, craft, fill, quick stack and empty a shell chest; and a save test that loads a toy 3 save and a toy 4 save. Nothing here checks how it looks).
