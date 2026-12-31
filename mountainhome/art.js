// Pixel art. Rooms are painted here in code as placeholders in the style of Mayday's dwarves:
// chunky shapes, few colours, a dark one-pixel outline. Drop a PNG in art/rooms and list it in
// art/manifest.json to replace any room (see ART.md).
import { ROOMS, STRATA } from './data.js'

export const TILE = 16, LEVEL = 32, FLOOR = 28
const INK = '#241d1c'

export const DWARVES = ['peasant', 'child', 'drunk', 'miner', 'woodworker', 'carpenter', 'mason', 'engraver', 'architect', 'ranger', 'hunter', 'smith', 'smelter', 'weaponsmith', 'jeweler', 'gemsetter', 'craftsman', 'clothier', 'weaver', 'potter', 'fisher', 'farmer', 'bard', 'herbalist', 'miller', 'planter', 'thresher', 'cook', 'keeper', 'brewer', 'mechanic', 'engineer', 'soaper', 'doctor', 'chief', 'surgeon', 'scholar', 'clerk', 'trader', 'merchant', 'liaison', 'mayor', 'monarch', 'noble', 'noblewoman', 'count', 'priest', 'guard', 'champion', 'soldier', 'herald', 'ghost']
const INDEX = Object.fromEntries(DWARVES.map((n, i) => [n, i]))

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const pen = c => { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return g }
const noise = (x, y, s = 0) => { let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 1274126, 1597334677) ^ Math.imul(s + 97, 374761393); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }

// Draw with fn, then add the dark outline that every Mayday sprite has.
const props = new Map()
function prop(name, w, h, fn) {
  let c = props.get(name)
  if (c) return c
  const raw = canvas(w + 2, h + 2), g = pen(raw)
  const R = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x + 1, y + 1, ww, hh) }
  fn(R, g)
  const src = g.getImageData(0, 0, w + 2, h + 2), out = g.createImageData(w + 2, h + 2), at = (x, y) => x < 0 || y < 0 || x > w + 1 || y > h + 1 ? 0 : src.data[(y * (w + 2) + x) * 4 + 3]
  for (let y = 0; y < h + 2; y++) for (let x = 0; x < w + 2; x++) {
    const i = (y * (w + 2) + x) * 4
    if (src.data[i + 3]) out.data.set(src.data.slice(i, i + 4), i)
    else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) out.data.set([36, 29, 28, 255], i)
  }
  g.putImageData(out, 0, 0)
  props.set(name, raw)
  return raw
}

const P = {
  bed: () => prop('bed', 20, 9, R => { R(0, 0, 2, 9, '#7a4a22'); R(18, 2, 2, 7, '#7a4a22'); R(2, 5, 16, 3, '#9b6230'); R(2, 3, 5, 3, '#f1e6cc'); R(7, 2, 11, 4, '#b5402f'); R(7, 2, 11, 1, '#d5604a') }),
  bunk: () => prop('bunk', 19, 22, R => { R(0, 0, 2, 22, '#7a4a22'); R(17, 0, 2, 22, '#7a4a22'); for (const [y, c, d] of [[2, '#3f7f86', '#58a3a8'], [9, '#a8652b', '#c9833e'], [16, '#5f7a35', '#7d9c47']]) { R(2, y + 3, 15, 2, '#9b6230'); R(2, y + 1, 4, 2, '#f1e6cc'); R(6, y, 11, 3, c); R(6, y, 11, 1, d) } }),
  royalbed: () => prop('royalbed', 28, 21, R => { R(0, 0, 2, 21, '#b98a2a'); R(26, 0, 2, 21, '#b98a2a'); R(0, 0, 28, 3, '#8f2a7e'); R(2, 3, 3, 9, '#a93a96'); R(23, 3, 3, 9, '#a93a96'); R(2, 16, 24, 4, '#b98a2a'); R(3, 11, 7, 5, '#fbf3dc'); R(10, 12, 15, 5, '#b03fa0'); R(10, 12, 15, 1, '#d667c5') }),
  table: () => prop('table', 14, 8, R => { R(0, 0, 14, 2, '#b07a3c'); R(0, 1, 14, 1, '#8a5a2b'); R(2, 2, 2, 6, '#7a4a22'); R(10, 2, 2, 6, '#7a4a22') }),
  stool: () => prop('stool', 5, 5, R => { R(0, 0, 5, 2, '#b07a3c'); R(0, 2, 1, 3, '#7a4a22'); R(4, 2, 1, 3, '#7a4a22') }),
  chest: () => prop('chest', 10, 7, R => { R(0, 0, 10, 7, '#8a5a2b'); R(0, 0, 10, 2, '#a87237'); R(4, 2, 2, 2, '#e8b530') }),
  shelf: () => prop('shelf', 14, 22, R => { R(0, 0, 14, 22, '#6b4220'); for (let y = 2; y < 20; y += 5) { R(1, y, 12, 4, '#3a2414'); for (let x = 1; x < 13; x += 2) R(x, y + (x % 3 ? 0 : 1), 1 + (x % 5 ? 1 : 0), 4 - (x % 3 ? 0 : 1), ['#b5402f', '#3f7f86', '#d9a83a', '#5f7a35', '#8f2a7e', '#dbc9a0'][(x * 7 + y * 3) % 6]) } }),
  barrel: () => prop('barrel', 10, 11, R => { R(1, 0, 8, 11, '#a06a32'); R(0, 2, 10, 7, '#a06a32'); R(2, 0, 2, 11, '#bd8748'); R(0, 2, 10, 1, '#6f7276'); R(0, 8, 10, 1, '#6f7276') }),
  keg: () => prop('keg', 14, 12, R => { R(1, 0, 12, 10, '#a06a32'); R(0, 2, 14, 6, '#a06a32'); R(3, 1, 8, 8, '#bd8748'); R(5, 3, 4, 4, '#8a5a2b'); R(6, 8, 2, 2, '#e8b530'); R(1, 10, 2, 2, '#5d3a1a'); R(11, 10, 2, 2, '#5d3a1a') }),
  counter: () => prop('counter', 26, 10, R => { R(0, 0, 26, 3, '#c08a4a'); R(1, 3, 24, 7, '#8a5a2b'); for (let x = 3; x < 24; x += 6) R(x, 4, 4, 5, '#74481f') }),
  mug: () => prop('mug', 5, 5, R => { R(0, 1, 4, 4, '#d9a83a'); R(0, 0, 4, 2, '#fff6dd'); R(4, 2, 1, 2, '#9a9da1') }),
  oven: () => prop('oven', 16, 20, R => { R(4, 0, 6, 6, '#6d6966'); R(0, 6, 16, 14, '#8d8883'); R(0, 6, 16, 2, '#aaa59f'); R(3, 11, 10, 7, '#1d1514'); R(4, 14, 8, 4, '#e2702a'); R(6, 13, 4, 4, '#f9c544') }),
  pot: () => prop('pot', 10, 8, R => { R(0, 1, 10, 6, '#55585c'); R(1, 0, 8, 2, '#8a5a2b'); R(1, 7, 8, 1, '#3d3f42'); R(2, 0, 2, 1, '#d98a3a') }),
  ham: () => prop('ham', 5, 9, R => { R(2, 0, 1, 3, '#d8cbb0'); R(0, 3, 5, 5, '#a8443a'); R(1, 3, 2, 3, '#cc6a5c') }),
  anvil: () => prop('anvil', 12, 8, R => { R(0, 0, 12, 3, '#7d838a'); R(0, 0, 12, 1, '#a9b0b7'); R(4, 3, 4, 2, '#5d6268'); R(2, 5, 8, 3, '#5d6268') }),
  furnace: () => prop('furnace', 20, 23, R => { R(6, 0, 8, 7, '#575350'); R(0, 7, 20, 16, '#6f6a66'); R(0, 7, 20, 2, '#8f8984'); R(3, 11, 14, 10, '#1b1211'); R(4, 14, 12, 7, '#d6451f'); R(6, 13, 8, 7, '#f58a2a'); R(8, 15, 4, 5, '#ffe27a') }),
  statue: () => prop('statue', 13, 22, R => { R(0, 18, 13, 4, '#8d8883'); R(1, 17, 11, 1, '#aaa59f'); R(3, 1, 7, 7, '#b9b4ae'); R(2, 4, 9, 8, '#aaa59f'); R(3, 8, 7, 9, '#9a958f'); R(4, 3, 2, 1, '#5d5956'); R(7, 3, 2, 1, '#5d5956'); R(10, 5, 2, 9, '#c9c4bd') }),
  fountain: () => prop('fountain', 34, 16, R => { R(0, 9, 34, 7, '#8d8883'); R(0, 9, 34, 2, '#b9b4ae'); R(3, 10, 28, 3, '#4aa3b8'); R(14, 2, 6, 8, '#9a958f'); R(11, 1, 12, 3, '#b9b4ae'); R(13, 0, 8, 2, '#6cc4d4') }),
  loom: () => prop('loom', 20, 20, R => { R(0, 0, 2, 20, '#7a4a22'); R(18, 0, 2, 20, '#7a4a22'); R(0, 1, 20, 2, '#a06a32'); R(2, 3, 16, 9, '#e8dcc0'); for (let x = 2; x < 18; x += 2) R(x, 3, 1, 9, '#c6b78f'); R(2, 10, 16, 3, '#4a68c8'); R(2, 13, 16, 2, '#b5402f'); R(1, 16, 18, 2, '#a06a32') }),
  saw: () => prop('saw', 22, 11, R => { R(0, 4, 22, 2, '#b07a3c'); R(2, 6, 2, 5, '#7a4a22'); R(18, 6, 2, 5, '#7a4a22'); R(1, 1, 9, 3, '#dcc08e'); R(12, 0, 7, 6, '#a9b0b7'); R(14, 2, 3, 3, '#7d838a') }),
  block: () => prop('block', 9, 8, R => { R(0, 0, 9, 8, '#a5a29d'); R(0, 0, 9, 2, '#c4c0ba'); R(6, 4, 3, 1, '#7d7a78'); R(1, 5, 3, 1, '#7d7a78') }),
  bench: () => prop('bench', 18, 9, R => { R(0, 0, 18, 3, '#b07a3c'); R(1, 3, 2, 6, '#7a4a22'); R(15, 3, 2, 6, '#7a4a22'); R(3, 5, 12, 1, '#7a4a22') }),
  gem: h => prop('gem' + h, 7, 6, R => { const [a, b, c] = GEMS[h]; R(1, 0, 5, 1, c); R(0, 1, 7, 2, b); R(1, 3, 5, 1, a); R(2, 4, 3, 1, a); R(3, 5, 1, 1, a); R(1, 1, 2, 1, c) }),
  crystal: h => prop('crystal' + h, 12, 22, R => { const [a, b, c] = GEMS[h]; R(4, 0, 3, 22, b); R(3, 3, 5, 19, b); R(4, 2, 1, 18, c); R(7, 5, 1, 17, a); R(0, 11, 3, 11, a); R(1, 9, 1, 13, b); R(9, 8, 3, 14, a); R(10, 7, 1, 13, b) }),
  shroom: () => prop('shroom', 9, 10, R => { R(3, 5, 3, 5, '#eadfc4'); R(1, 1, 7, 4, '#8f3f9a'); R(0, 3, 9, 2, '#7a2f86'); R(2, 0, 5, 1, '#a957b4'); R(2, 2, 2, 1, '#e8c8ee'); R(6, 3, 1, 1, '#e8c8ee') }),
  glowcap: () => prop('glowcap', 13, 20, R => { R(5, 8, 3, 12, '#cfe8dc'); R(1, 2, 11, 5, '#2fae9a'); R(0, 5, 13, 3, '#24897c'); R(3, 0, 7, 2, '#6fe0c8'); R(3, 4, 2, 2, '#c9fff0'); R(8, 3, 2, 2, '#c9fff0') }),
  wheat: () => prop('wheat', 7, 13, R => { R(1, 4, 1, 9, '#c9c07a'); R(5, 3, 1, 10, '#c9c07a'); R(3, 2, 1, 11, '#b5aa60'); R(0, 1, 2, 4, '#f0e6a4'); R(5, 0, 2, 4, '#f0e6a4'); R(3, 0, 1, 4, '#fff6c0') }),
  soil: w => prop('soil' + w, w, 4, R => { R(0, 1, w, 3, '#4d3423'); R(1, 0, w - 2, 1, '#6a4a30'); for (let x = 2; x < w; x += 5) R(x, 2, 1, 1, '#7d5a3c') }),
  tub: () => prop('tub', 26, 9, R => { R(0, 0, 26, 9, '#8a5a2b'); R(0, 0, 26, 2, '#e9f7f7'); for (let x = 4; x < 26; x += 5) R(x, 2, 1, 7, '#6b4220'); R(0, 6, 26, 1, '#6f7276') }),
  stove: () => prop('stove', 12, 12, R => { R(0, 4, 12, 8, '#55585c'); R(2, 1, 3, 3, '#a5a29d'); R(5, 0, 3, 4, '#8d8883'); R(8, 2, 3, 2, '#b9b4ae'); R(3, 7, 6, 3, '#e2702a') }),
  gear: () => prop('gear', 13, 13, R => { R(2, 2, 9, 9, '#8a7350'); R(5, 0, 3, 13, '#8a7350'); R(0, 5, 13, 3, '#8a7350'); R(3, 3, 7, 7, '#b39a6b'); R(5, 5, 3, 3, '#4b3c28') }),
  stall: c => prop('stall' + c, 22, 22, R => { R(1, 4, 2, 18, '#7a4a22'); R(19, 4, 2, 18, '#7a4a22'); for (let x = 0; x < 22; x += 4) { R(x, 0, 2, 6, c); R(x + 2, 0, 2, 5, '#f1e6cc') } R(0, 14, 22, 3, '#c08a4a'); R(1, 17, 20, 5, '#8a5a2b') }),
  bedwhite: () => prop('bedwhite', 20, 9, R => { R(0, 0, 2, 9, '#8d8883'); R(18, 2, 2, 7, '#8d8883'); R(2, 5, 16, 3, '#aaa59f'); R(2, 3, 5, 3, '#ffffff'); R(7, 3, 11, 3, '#dfeaea'); R(11, 3, 2, 3, '#c8392c') }),
  rack: () => prop('rack', 16, 18, R => { R(0, 14, 16, 4, '#7a4a22'); R(0, 3, 16, 2, '#a06a32'); R(2, 0, 1, 14, '#c9ccd0'); R(1, 0, 3, 4, '#a9b0b7'); R(7, 0, 1, 14, '#8a5a2b'); R(6, 0, 4, 5, '#c9ccd0'); R(13, 1, 1, 13, '#c9ccd0'); R(12, 10, 3, 1, '#e8b530') }),
  shield: () => prop('shield', 9, 10, R => { R(0, 0, 9, 6, '#3f7f86'); R(1, 6, 7, 2, '#3f7f86'); R(3, 8, 3, 2, '#3f7f86'); R(4, 1, 1, 7, '#e8b530'); R(1, 3, 7, 1, '#e8b530') }),
  dummy: () => prop('dummy', 9, 17, R => { R(4, 6, 1, 11, '#7a4a22'); R(2, 0, 5, 5, '#d9c48a'); R(1, 5, 7, 7, '#c9b070'); R(0, 6, 9, 1, '#7a4a22') }),
  heart: () => prop('heart', 9, 8, R => { R(1, 0, 3, 1, '#ff9db0'); R(5, 0, 3, 1, '#f0607c'); R(0, 1, 9, 3, '#f0607c'); R(1, 1, 2, 2, '#ffd0d8'); R(1, 4, 7, 1, '#e0506c'); R(2, 5, 5, 1, '#d04560'); R(3, 6, 3, 1, '#c03a55'); R(4, 7, 1, 1, '#c03a55') }),
  cake: () => prop('cake', 18, 17, R => { R(8, 0, 2, 2, '#f0607c'); R(6, 2, 6, 4, '#fff6e6'); R(6, 5, 6, 1, '#f4a8b8'); R(4, 6, 10, 4, '#fff6e6'); R(4, 9, 10, 1, '#f4a8b8'); R(5, 7, 1, 1, '#f0bd3c'); R(9, 7, 1, 1, '#f0bd3c'); R(12, 7, 1, 1, '#f0bd3c'); R(0, 10, 18, 2, '#f1e6cc'); R(0, 12, 18, 2, '#e0d2b4'); R(1, 14, 2, 3, '#7a4a22'); R(15, 14, 2, 3, '#7a4a22') }),
  arch: () => prop('arch', 48, 27, R => {   // a bower of leaves and blossom
    for (const x of [1, 44]) R(x, 5, 3, 22, '#8a5a2b')
    R(4, 2, 40, 3, '#8a5a2b'); R(2, 4, 4, 2, '#8a5a2b'); R(42, 4, 4, 2, '#8a5a2b')
    const leaf = ['#4a8230', '#6ca444', '#5f9a3a'], bloom = ['#fff3f5', '#f4a8b8', '#f0607c', '#ffe27a']
    for (let i = 0; i < 22; i++) R(3 + i * 2, 1 + (noise(i, 3) * 4 | 0), 3, 2, leaf[i % 3])
    for (let i = 0; i < 9; i++) for (const x of [0, 43]) R(x + (noise(i, x) * 3 | 0), 4 + i * 2.5 | 0, 3, 2, leaf[(i + x) % 3])
    for (let i = 0; i < 11; i++) R(3 + i * 4, 1 + (noise(i, 5) * 3 | 0), 2, 2, bloom[i % 4])
    for (let i = 0; i < 5; i++) for (const x of [0, 43]) R(x + (noise(i, x + 1) * 3 | 0), 6 + i * 4, 2, 2, bloom[(i + (x ? 2 : 0)) % 4])
  }),
  broom: () => prop('broom', 6, 19, R => { R(2, 0, 1, 13, '#b07a3c'); R(0, 13, 6, 6, '#d9b45a'); R(1, 14, 1, 5, '#b08f3c'); R(4, 14, 1, 5, '#b08f3c') }),
  bucket: () => prop('bucket', 7, 6, R => { R(0, 1, 7, 5, '#8a5a2b'); R(0, 0, 7, 2, '#8fd3e0'); R(0, 4, 7, 1, '#6f7276') }),
  cart: () => prop('cart', 22, 12, R => { R(0, 0, 22, 8, '#6b6f75'); R(0, 0, 22, 2, '#9298a0'); R(3, 3, 1, 4, '#4d5055'); R(18, 3, 1, 4, '#4d5055'); R(3, 8, 4, 4, '#3d3f42'); R(15, 8, 4, 4, '#3d3f42') }),
  throne: () => prop('throne', 20, 34, R => { R(3, 0, 14, 28, '#b98a2a'); R(5, 3, 10, 18, '#8f2a7e'); R(5, 3, 10, 2, '#c25bb1'); R(0, 18, 4, 12, '#d9a83a'); R(16, 18, 4, 12, '#d9a83a'); R(3, 22, 14, 5, '#a93a96'); R(0, 28, 20, 6, '#b98a2a'); R(8, 0, 4, 2, '#ffe27a'); R(9, 5, 2, 2, '#6fe0f0') }),
  pillar: h => prop('pillar' + h, 8, h, R => { R(1, 0, 6, h, '#8d8883'); R(2, 0, 2, h, '#b9b4ae'); R(0, 0, 8, 3, '#aaa59f'); R(0, h - 3, 8, 3, '#aaa59f') }),
  banner: c => prop('banner' + c, 8, 14, R => { R(0, 0, 8, 11, c); R(0, 11, 3, 3, c); R(5, 11, 3, 3, c); R(0, 0, 8, 1, '#e8b530'); R(3, 4, 2, 4, '#f0dc9a'); R(2, 5, 4, 2, '#f0dc9a') }),
  curtain: h => prop('curtain' + h, 12, h, R => { for (let x = 0; x < 12; x += 3) { R(x, 0, 2, h, '#a82f2f'); R(x + 2, 0, 1, h, '#7d1f22') } R(0, h - 2, 12, 1, '#e8b530') }),
  bones: () => prop('bones', 74, 20, R => { R(0, 14, 66, 2, '#d8cdb2'); for (let x = 12; x < 60; x += 7) { const h = 12 - Math.abs(x - 34) / 5; R(x, 14 - h, 2, h, '#eadfc4'); R(x + 1, 14 - h, 3, 1, '#eadfc4') } R(60, 7, 14, 9, '#eadfc4'); R(70, 14, 4, 5, '#d8cdb2'); R(64, 9, 3, 3, INK); R(66, 16, 1, 2, '#fff'); R(62, 4, 2, 4, '#d8cdb2') }),
  lantern: () => prop('lantern', 5, 7, R => { R(1, 0, 3, 1, '#6f7276'); R(0, 1, 5, 5, '#f9c544'); R(1, 2, 3, 3, '#fff3b8'); R(1, 6, 3, 1, '#6f7276') }),
  rug: (w, c) => prop('rug' + w + c, w, 2, R => { R(0, 0, w, 2, c); R(0, 0, 2, 2, '#e8b530'); R(w - 2, 0, 2, 2, '#e8b530') }),
}
export const GEMS = [['#8c1f3c', '#d2405f', '#ffb0be'], ['#1f5f9c', '#3f9be0', '#c0e8ff'], ['#2a7a3a', '#4cc060', '#c8ffc8'], ['#8a6a14', '#f0c030', '#fff4b0'], ['#5a2a8c', '#9a58d8', '#e4c8ff']]

// ---------- rooms ----------
function shell(g, w, h, a, b, style) {
  g.fillStyle = a; g.fillRect(0, 0, w, h)
  g.fillStyle = b
  if (style === 'plank') for (let y = 4; y < h - 4; y += 6) { g.fillRect(0, y, w, 1); for (let x = (y * 7) % 23; x < w; x += 23) g.fillRect(x, y, 1, 6) }
  else if (style === 'tile') { for (let y = 3; y < h - 4; y += 6) g.fillRect(0, y, w, 1); for (let x = 5; x < w; x += 6) g.fillRect(x, 0, 1, h) }
  else if (style === 'rough') for (let i = 0; i < w * h / 26; i++) g.fillRect(Math.floor(noise(i, w) * w), Math.floor(noise(i, w, 5) * (h - 6)), 2 + (i % 3), 1)
  else for (let y = 3, r = 0; y < h - 4; y += 6, r++) { g.fillRect(0, y, w, 1); for (let x = r % 2 ? 4 : 12; x < w; x += 16) g.fillRect(x, y, 1, 6) }
}
function frame(g, w, h, floor = '#8d8883', rim = '#b9b4ae') {
  g.fillStyle = '#0000002e'; g.fillRect(0, 3, w, 3); g.fillRect(0, 3, 3, h - 7); g.fillRect(w - 3, 3, 3, h - 7)
  g.fillStyle = INK; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 4, w, 4)
  g.fillStyle = '#5b5653'; g.fillRect(0, 0, w, 1)
  g.fillStyle = floor; g.fillRect(0, h - 3, w, 3); g.fillStyle = rim; g.fillRect(0, h - 3, w, 1)
  g.fillStyle = INK; g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h)
  for (let x = 8; x < w; x += 16) g.fillRect(x, h - 2, 1, 2)
}

const PAINT = {
  dorm(p, w) { p.shell('#6b5a4a', '#5c4c3e', 'plank'); p.put(P.bunk(), 3); p.put(P.bunk(), 23); p.put(P.bunk(), 43); p.hang(P.lantern(), 0, 3) },
  apt(p) { p.shell('#8a6a52', '#7a5b45', 'brick'); p.put(P.bed(), 3); p.put(P.chest(), 26); p.put(P.table(), 40); p.put(P.mug(), 44, 8); p.hang(P.banner('#3f7f86'), 30, 5); p.rug(22, 24, '#b5402f') },
  inn(p) { p.shell('#7c6e4a', '#6c5f3e', 'plank'); p.put(P.bed(), 3); p.put(P.chest(), 32); p.hang(P.lantern(), 30, 4); p.window(8, 7) },
  noble(p) { p.shell('#6a3a68', '#5a2f58', 'tile'); p.put(P.royalbed(), 4); p.put(P.statue(), 78); p.put(P.chest(), 40); p.hang(P.banner('#8f2a7e'), 42, 4); p.hang(P.banner('#8f2a7e'), 62, 4); p.rug(38, 36, '#8f2a7e'); p.put(P.gem(3), 41, 8) },
  kitchen(p) { p.shell('#8c7a5c', '#7b6a4d', 'tile'); p.put(P.oven(), 3); p.put(P.pot(), 21); p.hang(P.ham(), 24, 3); p.hang(P.ham(), 32, 3); p.put(P.table(), 38); p.put(P.table(), 60); p.put(P.mug(), 42, 8) },
  tavern(p) { p.shell('#6e4a2c', '#5e3d22', 'plank'); p.put(P.keg(), 3, 12); p.put(P.keg(), 3); p.put(P.keg(), 19); p.put(P.counter(), 36); p.put(P.mug(), 40, 10); p.put(P.mug(), 52, 10); p.put(P.table(), 74); p.put(P.mug(), 78, 8); p.hang(P.lantern(), 30, 3); p.hang(P.lantern(), 70, 3) },
  market(p) { p.shell('#7a7266', '#69625a', 'brick'); p.put(P.stall('#b5402f'), 3); p.put(P.stall('#3f7f86'), 29); p.put(P.stall('#d9a83a'), 55); p.put(P.gem(0), 7, 8); p.put(P.gem(1), 35, 8); p.put(P.mug(), 60, 8) },
  brewery(p) { p.shell('#5f5a4a', '#514c3e', 'brick'); p.put(P.keg(), 3); p.put(P.keg(), 3, 12); p.vat(20); p.vat(42); p.put(P.barrel(), 66); p.gear(68, 5) },
  mason(p) { p.shell('#77706a', '#68625d', 'rough'); p.put(P.block(), 3); p.put(P.block(), 6, 8); p.put(P.bench(), 18); p.put(P.block(), 23, 9); p.put(P.statue(), 46) },
  carpenter(p) { p.shell('#80603c', '#6f5231', 'plank'); p.put(P.saw(), 4); p.put(P.barrel(), 32); p.put(P.chest(), 46); p.gear(46, 5); p.sawdust(6, 22) },
  weaver(p) { p.shell('#5a5f78', '#4d5168', 'brick'); p.put(P.loom(), 3); p.put(P.loom(), 27); p.cloth(50) },
  gemsetter(p) { p.shell('#4d4460', '#413952', 'tile'); p.put(P.bench(), 4); p.put(P.gem(0), 7, 9); p.put(P.gem(2), 15, 9); p.put(P.bench(), 28); p.put(P.gem(1), 34, 9); p.put(P.chest(), 50); p.put(P.gem(3), 51, 7); p.gear(24, 4) },
  forge(p) { p.shell('#54403a', '#46342f', 'rough'); p.put(P.furnace(), 3); p.put(P.anvil(), 30); p.put(P.rack(), 48); p.put(P.barrel(), 67) },
  statue(p) { p.shell('#5e6b5a', '#525e4f', 'brick'); p.put(P.statue(), 4); p.put(P.statue(), 46); p.put(P.bench(), 22); p.vines() },
  fountain(p) { p.shell('#5a7078', '#4e626a', 'tile'); p.put(P.fountain(), 6) },
  library(p) { p.shell('#6a4e38', '#5b422e', 'plank'); p.put(P.shelf(), 3); p.put(P.shelf(), 19); p.put(P.table(), 38); p.put(P.shelf(), 62); p.put(P.stool(), 54); p.hang(P.lantern(), 42, 4) },
  sauna(p) { p.shell('#a87844', '#956838', 'plank'); p.put(P.stove(), 4); p.put(P.bench(), 20); p.put(P.bench(), 40); p.put(P.bucket(), 62); p.put(P.bench(), 40, 9) },
  onsen(p, w) { p.shell('#4e5f66', '#435259', 'rough'); p.pool(18, w - 26); p.rocks(8); p.rocks(w - 16); for (const x of [22, 58, 94]) p.hang(P.lantern(), x, 4); p.bamboo(3); p.bamboo(w - 8) },
  theater(p, w, h) { p.shell('#5a2f34', '#4c262b', 'plank'); p.stage(w, h) },
  shroom(p, w) { p.shell('#4a372a', '#3e2d22', 'rough'); for (const [x, ww] of [[4, 40], [52, 40]]) { p.put(P.soil(ww), x); for (let i = 0; i < ww - 8; i += 9) p.put(P.shroom(), x + i, 3) } },
  cereal(p, w) { p.shell('#54422e', '#473725', 'rough'); for (const [x, ww] of [[4, 56], [66, 56]]) { p.put(P.soil(ww), x); for (let i = 0; i < ww - 6; i += 6) p.put(P.wheat(), x + i, 3) } },
  quarry(p) { p.shell('#6d6762', '#5c5753', 'rough'); p.steps(); p.put(P.block(), 48); p.put(P.block(), 58); p.put(P.block(), 53, 8) },
  gemmine(p, w, h, r) { p.shell('#4a4754', '#3d3a46', 'rough'); const c = r?.hue ?? 1; p.put(P.crystal(c), 4); p.put(P.gem(c), 24, 14); p.put(P.gem(c), 36, 6); p.put(P.cart(), 38) },
  adamant(p) { p.shell('#2a3448', '#20293a', 'rough'); p.vein(); p.put(P.cart(), 38) },
  barracks(p) { p.shell('#5e6468', '#51575a', 'brick'); p.put(P.rack(), 3); p.put(P.dummy(), 24); p.put(P.bunk(), 40); p.hang(P.shield(), 64, 6); p.put(P.chest(), 64) },
  cleaner(p) { p.shell('#7f8a86', '#6f7a76', 'tile'); p.put(P.broom(), 4); p.put(P.broom(), 12); p.put(P.bucket(), 22); p.put(P.shelf(), 32) },
  hospital(p) { p.shell('#a9b0a8', '#98a098', 'tile'); p.put(P.bedwhite(), 3); p.put(P.bedwhite(), 27); p.put(P.shelf(), 54); p.put(P.table(), 74); p.cross(38, 6); p.put(P.mug(), 78, 8) },
  hall(p, w) { p.shell('#6b6660', '#5d5853', 'brick'); for (const x of [6, 38, 80, 112]) p.put(P.pillar(24), x); p.hang(P.banner('#1d7f86'), 22, 4); p.hang(P.banner('#b5402f'), 98, 4); p.rug(50, 28, '#8f2a7e'); p.hang(P.lantern(), 61, 3) },
  station(p, w) { p.shell('#5f5b58', '#524e4b', 'brick'); p.rails(w); p.put(P.cart(), 12, 2); p.put(P.cart(), 38, 2); p.put(P.bench(), 90); p.sign(118); p.hang(P.lantern(), 78, 3); p.put(P.pillar(24), 142) },
  throne(p, w, h) { p.shell('#54304f', '#472742', 'tile'); for (const x of [6, 40, 144, 178]) p.put(P.pillar(56), x); p.put(P.throne(), 86); for (const x of [24, 62, 122, 160]) p.hang(P.banner('#8f2a7e'), x, 6); p.rug(60, 72, '#b5402f'); for (const x of [30, 66, 126, 164]) p.put(P.chest(), x) },
  wonder(p, w, h, r) {
    const k = r?.kind ?? 0
    if (k === 0) { p.shell('#2f2a48', '#3c3560', 'rough'); [[4, 4], [18, 1], [33, 4], [50, 1], [64, 0], [80, 4]].forEach(([x, c]) => p.put(P.crystal(c), x)) }
    if (k === 1) { p.shell('#17322f', '#1f423d', 'rough'); for (const x of [3, 18, 34, 49, 65, 80]) p.put(P.glowcap(), x) }
    if (k === 2) { p.shell('#33434a', '#283639', 'rough'); p.rocks(4); p.rocks(80); p.pool(18, 60) }
    if (k === 3) { p.shell('#3d342c', '#322a23', 'rough'); p.put(P.bones(), 10) }
  },
  windmill(p) { p.mill() },
  wheel(p, w) { p.shell('#2c3b42', '#24323a', 'rough'); p.water(w, 20) },
  magma(p, w) { p.shell('#3a221c', '#2e1a16', 'rough'); p.put(P.furnace(), 28); p.gear(6, 6); p.gear(60, 6) },
  corridor(p) { p.shell('#4a423c', '#403934', 'rough') },
}

const ROOM_H = { windmill: 64 }
function painter(g, w, h) {
  const p = {
    shell: (a, b, s) => shell(g, w, h, a, b, s),
    put: (c, x, up = 0) => g.drawImage(c, x - 1, h - 4 - up - c.height + 2 - (up ? 1 : 1)),
    hang: (c, x, y) => g.drawImage(c, x || 1, y),
    r: (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(x, y, ww, hh) },
    rug: (x, ww, c) => g.drawImage(P.rug(ww, c), x, h - 6),
    window(x, y) { p.r(x, y, 10, 8, INK); p.r(x + 1, y + 1, 8, 6, '#2f4f78'); p.r(x + 5, y, 1, 8, INK) },
    gear: (x, y) => { p.gears.push([x + 7, y + 7]) }, gears: [],
    vat(x) { p.r(x - 1, h - 21, 20, 17, INK); p.r(x, h - 20, 18, 15, '#b0702f'); p.r(x + 2, h - 20, 3, 15, '#d0904a'); p.r(x, h - 17, 18, 1, '#6f7276'); p.r(x, h - 9, 18, 1, '#6f7276'); p.r(x + 1, h - 20, 16, 2, '#f3e2b0') },
    sawdust(x, ww) { for (let i = 0; i < ww; i += 2) p.r(x + i, h - 5 - (i % 3 ? 0 : 1), 2, 1, '#e8cc94') },
    cloth(x) { p.r(x - 1, 4, 12, 18, INK); p.r(x, 5, 10, 16, '#b03f8f'); p.r(x, 9, 10, 2, '#e8b530'); p.r(x, 15, 10, 2, '#3f9b9f') },
    vines() { for (let x = 3; x < w; x += 5) { const l = 3 + noise(x, 3) * 9 | 0; p.r(x, 3, 1, l, '#5f8a3a'); p.r(x - 1, 2 + l, 2, 2, '#79a84a') } },
    pool(x, ww) { p.r(x - 2, h - 13, ww + 4, 10, INK); p.r(x - 1, h - 12, ww + 2, 9, '#8d8883'); p.r(x + 1, h - 12, ww - 2, 8, '#3f93a6'); p.r(x + 1, h - 12, ww - 2, 1, '#a8e4ea') },
    rocks(x) { p.r(x - 1, h - 15, 14, 12, INK); p.r(x, h - 14, 12, 10, '#77726d'); p.r(x + 1, h - 14, 8, 2, '#a09a94'); p.r(x + 6, h - 8, 5, 1, '#5b5653') },
    bamboo(x) { for (const i of [0, 3]) { p.r(x + i, 4, 2, h - 8, '#7fa044'); for (let y = 8; y < h - 6; y += 6) p.r(x + i, y, 2, 1, '#526b29') } },
    stage(ww, hh) {
      p.r(20, hh - 22, ww - 40, 18, INK); p.r(21, hh - 21, ww - 42, 16, '#8a5a2b'); p.r(21, hh - 21, ww - 42, 2, '#c08a4a')
      p.r(21, 8, ww - 42, hh - 30, '#2d2440'); for (let i = 0; i < 22; i++) p.r(24 + noise(i, 1) * (ww - 50) | 0, 10 + noise(i, 2) * 22 | 0, 1, 1, '#f3e9c0')
      p.r(48, 26, 32, 16, '#4d4568'); p.r(56, 18, 16, 8, '#4d4568'); p.r(60, 12, 8, 6, '#e8e4f0')
      for (const x of [8, ww - 21]) p.hang(P.curtain(hh - 12), x, 5); p.r(4, 3, ww - 8, 6, '#a82f2f'); p.r(4, 8, ww - 8, 1, '#e8b530')
    },
    steps() { for (let i = 0; i < 4; i++) { p.r(2 + i * 11, h - 4 - (4 - i) * 5, 12, (4 - i) * 5, INK); p.r(2 + i * 11, h - 3 - (4 - i) * 5, 11, (4 - i) * 5 - 1, ['#9a948e', '#8c8680', '#a5a098', '#938d87'][i]); p.r(2 + i * 11, h - 3 - (4 - i) * 5, 11, 1, '#c4c0ba') } },
    vein() { for (let i = 0; i < 34; i++) { const x = i * 1.8 | 0, y = 14 + Math.sin(i * .5) * 5 | 0; p.r(x + 1, y, 2, 4, '#38c8f0'); p.r(x + 1, y + 1, 1, 1, '#d8fbff') } },
    cross(x, y) { p.r(x - 1, y - 1, 11, 11, INK); p.r(x, y, 9, 9, '#f6f2e8'); p.r(x + 3, y + 1, 3, 7, '#c8392c'); p.r(x + 1, y + 3, 7, 3, '#c8392c') },
    rails(ww) { p.r(2, h - 6, 78, 2, '#9298a0'); for (let x = 4; x < 80; x += 6) p.r(x, h - 5, 3, 2, '#7a4a22') },
    sign(x) { p.r(x + 8, 14, 2, h - 18, '#7a4a22'); p.r(x - 1, 6, 22, 10, INK); p.r(x, 7, 20, 8, '#c08a4a'); p.r(x + 3, 9, 10, 1, INK); p.r(x + 3, 12, 14, 1, INK) },
    water(ww, y) { p.r(1, y, ww - 2, h - y - 1, '#2f7f9c'); p.r(1, y, ww - 2, 1, '#9fe0ea') },
    mill() { p.r(15, 22, 18, h - 26, INK); p.r(16, 23, 16, h - 27, '#c4b79a'); for (let y = 28; y < h - 6; y += 6) p.r(16, y, 16, 1, '#a89b7e'); p.r(16, 23, 3, h - 27, '#dccfb2'); p.r(12, 14, 24, 9, INK); p.r(13, 16, 22, 6, '#a8443a'); p.r(16, 13, 16, 4, '#a8443a'); p.r(17, 13, 14, 1, '#d06a5a'); p.r(21, h - 14, 6, 10, '#5d3a1a'); p.r(21, 34, 6, 6, '#3a2a30'); p.r(22, 35, 4, 4, '#f9c544') },
  }
  return p
}

const cache = new Map()
export const gearSpots = {}
const pictures = {}   // replacement art, by room id
// The still picture for a room. Extra details (gem colour, wonder kind) pick a variant.
export function roomArt(id, extra = {}) {
  const key = id + (id === 'wonder' ? extra.kind || 0 : '') + (id === 'gemmine' ? extra.hue ?? '' : '')
  if (!extra.plain && (pictures[key] || pictures[id])) return pictures[key] || pictures[id]
  let c = cache.get(key)
  if (c) return c
  const r = ROOMS[id] || { w: 4, h: 1 }
  const w = r.w * TILE, h = ROOM_H[id] || r.h * LEVEL
  c = canvas(w, h)
  const g = pen(c), p = painter(g, w, h)
  PAINT[id]?.(p, w, h, extra)
  if (id !== 'windmill') frame(g, w, h, ['shroom', 'cereal'].includes(id) ? '#6a4a30' : ['throne', 'noble'].includes(id) ? '#b98a2a' : undefined, ['shroom', 'cereal'].includes(id) ? '#85603f' : ['throne', 'noble'].includes(id) ? '#ffe27a' : undefined)
  gearSpots[id] = p.gears
  cache.set(key, c)
  return c
}
export const isPicture = id => !!pictures[id]
// Finished art is listed in art/manifest.json. Art still being tried out on the art bench lives in this browser only.
export async function loadPictures(done) {
  const load = list => Promise.all(Object.entries(list).map(([id, src]) => new Promise(ok => { const i = new Image(); i.onload = () => { pictures[id] = i; ok() }; i.onerror = ok; i.src = src })))
  try {
    const m = await (await fetch('art/manifest.json')).json()
    await load(Object.fromEntries(Object.entries(m.rooms || {}).map(([id, f]) => [id, 'art/' + f])))
  } catch { /* the painted placeholders are always there */ }
  try { await load(JSON.parse(localStorage.getItem('mountainhome-art') || '{}')) } catch { /* nothing on trial */ }
  if (Object.keys(pictures).length) done?.()
}
export const gearArt = () => P.gear()
export const lanternArt = () => P.lantern()
export const propArt = (n, ...a) => P[n](...a)

// ---------- dwarves ----------
export const sheets = {}
export function loadDwarves() {
  return new Promise((ok, no) => {
    const i = new Image()
    i.onload = () => {
      const make = (flip, tint) => {
        const c = canvas(i.width, i.height), g = pen(c)
        for (let n = 0; n < DWARVES.length; n++) {
          const x = n % 16 * 16, y = (n >> 4) * 16
          g.save(); g.translate(x + (flip ? 16 : 0), y); if (flip) g.scale(-1, 1)
          g.drawImage(i, x, y, 16, 16, 0, 0, 16, 16); g.restore()
        }
        if (tint) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height) }
        return c
      }
      for (const [k, t] of [['', null], ['pink', '#ff8a7a66'], ['red', '#ff2a1f99']]) sheets[k] = [make(false, t), make(true, t)]
      ok()
    }
    i.onerror = no
    i.src = 'art/dwarves.png'
  })
}
export function drawDwarf(g, name, x, y, left, tint = '', h = 16) {
  const n = INDEX[name] ?? 0, s = sheets[tint]
  if (s) g.drawImage(s[left ? 1 : 0], n % 16 * 16, (n >> 4) * 16, 16, h, x, y, 16, h)
}
// A dwarf as a data URL sized for the DOM.
const faces = {}
export function face(name) {
  if (faces[name]) return faces[name]
  const c = canvas(16, 16); drawDwarf(pen(c), name, 0, 0)
  return faces[name] = c.toDataURL()
}
const thumbs = {}
export function thumb(id) {
  if (thumbs[id]) return thumbs[id]
  if (['stairs', 'lift', 'deep', 'crank'].includes(id)) {
    const c = canvas(48, 48), g = pen(c)
    g.fillStyle = '#4a423c'; g.fillRect(0, 0, 48, 48)
    const k = { stairs: 32, lift: 32, deep: 48, crank: 16 }[id]
    for (let y = 0; y < 2; y++) drawShaftCell(g, id, (48 - k) / 2, y * 32 - 8, y)
    if (id === 'stairs') { drawFlight(g, 8, -40, 1); drawFlight(g, 8, -8, 0) }
    if (id === 'lift' || id === 'deep') drawCar(g, id, (48 - k) / 2, 12)
    return thumbs[id] = c.toDataURL()
  }
  const a = roomArt(id)
  const c = canvas(a.width, a.height), g = pen(c); g.drawImage(a, 0, 0)
  for (const [x, y] of gearSpots[id] || []) g.drawImage(P.gear(), x - 7, y - 7)
  if (id === 'wheel') drawWheel(g, 32, 16, .3)
  if (id === 'windmill') drawSails(g, 24, 20, .4)
  return thumbs[id] = c.toDataURL()
}
export function forgetThumbs() { for (const k in thumbs) delete thumbs[k] }

// ---------- shafts ----------
const shaftCells = {}
export function drawShaftCell(g, kind, x, y, level) {
  const k = kind + (level % 2)
  let c = shaftCells[k]
  if (!c) {
    const w = { stairs: 32, lift: 32, deep: 48, crank: 16 }[kind]
    c = shaftCells[k] = canvas(w, 32)
    const q = pen(c), r = (a, b, ww, hh, col) => { q.fillStyle = col; q.fillRect(a, b, ww, hh) }
    if (kind === 'crank') {
      r(0, 0, 16, 32, '#3b3430'); r(1, 0, 1, 32, '#2c2623'); r(14, 0, 1, 32, '#2c2623')
      r(5, 0, 6, 32, INK); r(6, 0, 4, 32, '#8a5a2b'); r(7, 0, 1, 32, '#b07a3c')
      r(3, 26, 10, 4, INK); r(4, 27, 8, 2, '#8d8883')
    } else if (kind === 'stairs') {
      r(0, 0, 32, 32, '#4d4540'); for (let i = 0; i < 12; i++) r(noise(i, 9) * 30 | 0, noise(i, 8) * 28 | 0, 2, 1, '#433c37')
      r(0, 28, 32, 4, INK); r(0, 29, 32, 3, '#8d8883'); r(0, 29, 32, 1, '#b9b4ae')
    } else {
      r(0, 0, w, 32, '#241f1e'); r(3, 0, w - 6, 32, '#191514')
      for (let i = 0; i < 32; i += 8) { r(0, i, 3, 6, '#6b4220'); r(w - 3, i, 3, 6, '#6b4220'); r(0, i, 3, 1, '#8a5a2b'); r(w - 3, i, 3, 1, '#8a5a2b') }
      r(0, 28, 4, 3, '#b9b4ae'); r(w - 4, 28, 4, 3, '#b9b4ae')
    }
  }
  g.drawImage(c, x, y)
}
let flight
export function drawFlight(g, x, y, odd) {   // steps from level y down to y+1
  flight ||= [0, 1].map(o => { const c = canvas(32, 32), q = pen(c); for (let i = 0; i < 8; i++) { const a = o ? 28 - i * 4 : i * 4; q.fillStyle = INK; q.fillRect(a, i * 4 - 1, 4, 6); q.fillStyle = '#a06a32'; q.fillRect(a, i * 4, 4, 3); q.fillStyle = '#c98f4c'; q.fillRect(a, i * 4, 4, 1) } return c })
  g.drawImage(flight[odd ? 1 : 0], x, y + 28)
}
const cars = {}
export function drawCar(g, kind, x, y, front) {
  const k = kind + (front ? 'f' : 'b')
  let c = cars[k]
  if (!c) {
    const w = kind === 'deep' ? 48 : 32
    c = cars[k] = canvas(w, 28)
    const q = pen(c), r = (a, b, ww, hh, col) => { q.fillStyle = col; q.fillRect(a, b, ww, hh) }
    const m = kind === 'deep' ? ['#b98a2a', '#e8c050'] : ['#7a5a34', '#a57c48']
    if (front) { r(3, 25, w - 6, 3, INK); r(4, 25, w - 8, 2, m[1]); r(3, 18, w - 6, 1, m[0]); for (let a = 4; a < w - 4; a += 6) r(a, 18, 1, 7, m[0]) }
    else { r(3, 1, w - 6, 26, INK); r(5, 4, w - 10, 21, kind === 'deep' ? '#5a4a3a' : '#4a3a2c'); r(4, 2, w - 8, 2, m[1]); r(4, 2, 2, 24, m[0]); r(w - 6, 2, 2, 24, m[0]); r(w / 2 - 2, 0, 4, 2, '#8d8883') }
  }
  g.drawImage(c, x, y)
}
export function drawWheel(g, cx, cy, a) {
  g.save(); g.translate(cx, cy)
  for (let i = 0; i < 8; i++) { const t = a + i * Math.PI / 4, x = Math.cos(t), y = Math.sin(t); for (let r = 2; r < 13; r++) { g.fillStyle = r > 10 ? '#c98f4c' : '#8a5a2b'; g.fillRect(Math.round(x * r) - 1, Math.round(y * r) - 1, r > 10 ? 4 : 2, r > 10 ? 4 : 2) } }
  for (let i = 0; i < 28; i++) { const t = i / 28 * Math.PI * 2; g.fillStyle = '#6b4220'; g.fillRect(Math.round(Math.cos(t) * 10) - 1, Math.round(Math.sin(t) * 10) - 1, 2, 2) }
  g.fillStyle = '#9298a0'; g.fillRect(-2, -2, 4, 4); g.restore()
}
export function drawSails(g, cx, cy, a) {
  for (let i = 0; i < 4; i++) { const t = a + i * Math.PI / 2, x = Math.cos(t), y = Math.sin(t); for (let r = 2; r < 22; r++) { g.fillStyle = '#5d3a1a'; g.fillRect(Math.round(cx + x * r), Math.round(cy + y * r), 1, 1); if (r > 5) { g.fillStyle = r % 4 ? '#f1e6cc' : '#cdbd98'; for (let s = 1; s < 5; s++) g.fillRect(Math.round(cx + x * r - y * s), Math.round(cy + y * r + x * s), 1, 1) } } }
  g.fillStyle = INK; g.fillRect(cx - 2, cy - 2, 4, 4); g.fillStyle = '#e8b530'; g.fillRect(cx - 1, cy - 1, 2, 2)
}

// ---------- rock ----------
const ROCK = {
  soil: ['#5d402b', '#513724', '#6b4b33', '#432c1d'], sand: ['#7d6646', '#74603f', '#88704e', '#6b5638'], granite: ['#615d5d', '#565252', '#706b6b', '#474343'],
  cavern: ['#4b5a48', '#3f4d3e', '#5f7258', '#313d31'], gabbro: ['#4c4f57', '#40434a', '#5c606a', '#32343a'], basalt: ['#41373a', '#362d30', '#524549', '#281f22'], slade: ['#2c2636', '#241f2d', '#3b3349', '#181420'],
}
const rocks = {}
export function rockCell(id, v) {
  const k = id + v
  if (rocks[k]) return rocks[k]
  const c = rocks[k] = canvas(16, 32), g = pen(c), [a, b, l, d] = ROCK[id], s = STRATA.findIndex(o => o.id === id) * 31 + v * 7
  g.fillStyle = a; g.fillRect(0, 0, 16, 32)
  const n = (i, j) => noise(i, j, s)
  if (id === 'soil') { for (let i = 0; i < 14; i++) { g.fillStyle = [b, l, d][i % 3]; g.fillRect(n(i, 1) * 15 | 0, n(i, 2) * 31 | 0, 1 + (i % 3 === 0), 1) } if (v % 3 === 0) { g.fillStyle = '#9a8a78'; const x = 3 + n(1, 9) * 8 | 0, y = 4 + n(2, 9) * 20 | 0; g.fillRect(x, y, 4, 3); g.fillStyle = '#7d6e5e'; g.fillRect(x, y + 2, 4, 1) } }
  else if (id === 'sand') { for (let y = 3; y < 32; y += 5 + v % 2) { g.fillStyle = y % 2 ? b : l; g.fillRect(0, y, 16, 1); g.fillStyle = d; g.fillRect(n(y, 1) * 12 | 0, y, 4, 1) } }
  else {
    for (let i = 0; i < 4; i++) { const x = n(i, 1) * 10 | 0, y = i * 8 + n(i, 2) * 3 | 0; g.fillStyle = b; g.fillRect(x, y, 6, 5); g.fillStyle = l; g.fillRect(x, y, 5, 1); g.fillStyle = d; g.fillRect(x + 5, y + 1, 1, 4) }
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? l : d; g.fillRect(n(i, 5) * 15 | 0, n(i, 6) * 31 | 0, 1, 1) }
    if (id === 'cavern') for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#7fa05a' : '#5fc0a0'; g.fillRect(n(i, 7) * 14 | 0, n(i, 8) * 30 | 0, 2, 1) }
    if (id === 'basalt') for (let i = 0; i < 2; i++) { g.fillStyle = '#7a3020'; g.fillRect(n(i, 7) * 12 | 0, n(i, 8) * 30 | 0, 4, 1) }
    if (id === 'slade') for (let i = 0; i < 2; i++) { g.fillStyle = '#6a5a90'; g.fillRect(n(i, 7) * 14 | 0, n(i, 8) * 30 | 0, 1, 2) }
  }
  return c
}
export function tunnelCell(id, v) {
  const k = 't' + id + v
  if (rocks[k]) return rocks[k]
  const c = rocks[k] = canvas(16, 32), g = pen(c)
  g.drawImage(rockCell(id, v), 0, 0); g.fillStyle = '#120d0da0'; g.fillRect(0, 0, 16, 32)
  g.fillStyle = '#0000004d'; g.fillRect(0, 0, 16, 5)
  g.fillStyle = INK; g.fillRect(0, 28, 16, 1); g.fillStyle = ROCK[id][2]; g.fillRect(0, 29, 16, 3); g.fillStyle = '#ffffff30'; g.fillRect(0, 29, 16, 1); g.fillStyle = '#00000030'; g.fillRect(v * 3 % 14, 30, 2, 1)
  return c
}
