# Unicorn Island

A cozy island game for phones and computers. This is the first playable toy: one home island, a boat, and a second island (Blossom island) with trees to chop.

- One file, no build step: `index.html` (plain JavaScript + Three.js r128 from cdnjs, toon shading).
- Controls: floating joystick on the left half of the screen, one action button on the right (axe near a tree, anchor near the boat). On a computer: WASD or arrows to walk, Space or E for the action.
- Chop: 3 hits fell a tree. Tap again right as the axe lands (the gold ring closes on the button) for a "Nice!" hit and a bonus log. Stumps regrow after 30 seconds.
- Movement lives on `actor` (position, speed, rig); the doll is only its look, so a rideable unicorn can carry the doll later without changing input.

Tests: `npm install && npm test` (rule checks plus a full play-through in jsdom with a fake renderer; nothing here checks how it looks).
