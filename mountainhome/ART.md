# Making art for Mountainhome

Every room is drawn in code as a placeholder (`art.js`). Any of them can be replaced by a PNG.

**The easy way:** open `artbench.html` next to the game (live at `/web-apps/mountainhome/artbench.html`). It gives you a template and a
prompt for each room, converts what ChatGPT returns into real pixels, previews it with dwarves standing in it, and can switch it on in
the game for your browser only.

**To ship a room:** save the PNG as `art/rooms/<id>.png` and list it in `art/manifest.json`, then raise the version in `sw.js`:

```json
{ "rooms": { "tavern": "rooms/tavern.png" } }
```

## Sizes

A tile is 16 px and a level is 32 px, so a room is `w × 16` by `h × 32` (see `ROOMS` in `data.js`). The tavern is 96 × 32. Twice that size
also works if you want finer detail, but true size sits best beside the 16 px dwarves. The windmill is 48 × 64 with a clear background.

- The floor's top edge is 3 px up from the bottom. Dwarves stand on it and are 16 px tall.
- Leave out moving parts: windmill sails and the water wheel are drawn by the game. Replaced rooms lose the placeholder's own small
  animations (steam, sparks, gears), because those are placed to fit the placeholder.
- `wonder` replaces all four wonders at once. Use `wonder0` (crystal), `wonder1` (glowcap), `wonder2` (falls) or `wonder3` (bones) for one.

## Getting good results from image generation

- Attach **both** the room template and the dwarf style sheet every time. Style drifts quickly without them.
- Do the **tavern first** until you love it, then attach that finished tavern as a third reference for every other room.
- Generate one room per picture. Sheets of many rooms come back with uneven grids.
- If it comes out painterly, reply: "Same image, but flat colours only, hard square pixels, and a dark outline round every object."
- If furniture sits too high, reply: "Everything must rest on the floor line in the template."
- In Codex, point it at this file and ask it to save results into `art/rooms/` and update the manifest.

Good order: tavern, dorm, apartment, food hall, mushroom farm, brewery, then the rest. Those six fill most of the screen early on.
