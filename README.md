# Unicorn Island

A cozy island game for phones and computers. This is toy 2: a bigger home island on a tile grid, and Pebble Rock, a mining island far out at sea.

- One file, no build step: `index.html` (plain JavaScript + Three.js r128 from cdnjs, toon shading). Game rules live in `<script id="logic">` (no DOM, tested in Node); the rest is in `<script id="main">`.
- Controls: floating joystick on the left half of the screen, one action button on the right (axe near a tree, pick near a rock, anchor at the dock end). On a computer: WASD or arrows to walk, Space or E for the action.
- Tile grid: islands are ASCII maps (`MAPS` in the logic script), 2 units per tile. Trees and rocks each fill one tile and always keep a free tile around them, so a unicorn will fit between them later.
- Chop: 3 hits fell a tree. A pink circle shrinks onto a dot on the tree; tap again as it closes (it flashes gold) for a "Nice!" hit and a bonus log. Stumps regrow after 30 seconds.
- Mine: home has 5 rocks that refill each day. Pebble Rock has 9 rocks in new spots each day (seeded by the day number); 2 of them are pink and hold crystal.
- Day length is 4 minutes for this toy so the refill can be seen; real days can come later.
- Sailing: tap the anchor, the boat sails off screen, a short open-sea shot, then it sails in to the other island. Islands are 700 units apart, so friends' islands can use the same trip later.
- UI style: neocutealism (plum ink outlines, hard shadows, jelly press, slight wobble, pastels with one pink accent).
- Movement lives on `actor` (position, speed, size, rig); the doll is only its look, so a rideable unicorn can carry the doll later without changing input.

Tests: `npm install && npm test` (grid, mining and Pebble Rock layout checks, plus a full play-through in jsdom with a fake renderer: chop, mine, sail there and back, new day; nothing here checks how it looks).
