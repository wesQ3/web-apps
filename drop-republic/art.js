// Loads the baked atlases and draws from them. Planets are lit and turned here, from flat textures.
const base = new URL('./art/', import.meta.url)
const imgs = {}, S = {}
let worlds, worldRow
// Still pictures of the busts in heads.js, in the order tools/busts/shoot.js takes them.
export const FACES = ['marshal', 'sergeant', 'anchor', 'boffin', 'ballot', 'carthage', 'quiet', 'vermilion', 'ochre', 'viridian']
const picture = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + n)); i.src = new URL(n + '.png', base) })
export const img = n => imgs[n]
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

export async function load(progress) {
  const meta = await (await fetch(new URL('atlas.json', base))).json(), names = ['title', 'logo', 'neb-sky', 'worlds', 'ui', 'ships', 'troops', 'neb-ember', 'faces']
  let n = 0
  await Promise.all(names.map(async k => { imgs[k] = await picture(k); progress?.(++n / names.length) }))
  for (const k of ['ships', 'troops', 'ui', 'title']) for (const [name, r] of Object.entries(meta[k])) S[name] = { i: imgs[k], r }
  FACES.forEach((k, i) => { S['face.' + k] = { i: imgs.faces, r: [i * 64, 0, 64, 64, 32, 64] } })
  const c = canvas(imgs.worlds.width, imgs.worlds.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(imgs.worlds, 0, 0)
  worlds = x.getImageData(0, 0, c.width, c.height); worldRow = Object.fromEntries(meta.worlds.map((k, i) => [k, i]))
}
export async function land(k) { return imgs['land-' + k] ||= await picture('land-' + k) }
export const has = n => !!S[n]
export function draw(c, name, x, y, flip = false, scale = 1) {
  const s = S[name]; if (!s) return
  const [sx, sy, w, h, ax, ay] = s.r
  if (!flip) c.drawImage(s.i, sx, sy, w, h, Math.round(x - ax * scale), Math.round(y - ay * scale), w * scale, h * scale)
  else { c.save(); c.translate(Math.round(x), 0); c.scale(-1, 1); c.drawImage(s.i, sx, sy, w, h, Math.round(-ax * scale), Math.round(y - ay * scale), w * scale, h * scale); c.restore() }
}
// A sprite as an <img> for the panels, `scale` screen pixels to the texel.
const urls = {}
export function pic(name, scale = 1, cls = '') {
  const s = S[name]; if (!s) return ''
  const [sx, sy, w, h] = s.r
  if (!urls[name]) { const c = canvas(w, h); c.getContext('2d').drawImage(s.i, sx, sy, w, h, 0, 0, w, h); urls[name] = c.toDataURL() }
  return `<img class="px ${cls}" alt="" src="${urls[name]}" width="${w * scale}" height="${h * scale}">`
}

// ---------- planets ----------
export const TURNS = 48
const luts = {}, balls = new Map()
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v / 16 - .47) * 8.2)
function lut(r) {
  if (luts[r]) return luts[r]
  const d = r * 2, out = [], l = [-.52, -.55, .65], n = Math.hypot(...l)
  for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) {
    const x = (i + .5 - r) / r, y = (j + .5 - r) / r, q = x * x + y * y; if (q > 1) continue
    const z = Math.sqrt(1 - q), Y = y * .94 - z * .34, Z = z * .94 + y * .34   // tilted towards us
    const lit = Math.max(0, (x * l[0] + y * l[1] + z * l[2]) / n), rim = (1 - z) ** 3 * Math.max(0, .35 + x * .6)
    out.push(j * d + i, Math.min(95, (Math.acos(-Math.max(-1, Math.min(1, -Y))) / Math.PI * 96) | 0), Math.atan2(x, Z) / 6.28318 * 192, .13 + 1.12 * lit, rim * 70, BAYER[(j & 3) * 4 + (i & 3)])
  }
  return luts[r] = Float32Array.from(out)
}
export function paintBall(data, r, kind, spin) {
  const L = lut(r), W = 192, src = worlds.data, row0 = worldRow[kind] * 96, glow = kind === 'lava'
  for (let k = 0; k < L.length; k += 6) {
    const u = ((L[k + 2] + spin * W) % W + W) % W | 0, s = ((row0 + L[k + 1]) * W + u) * 4, lit = L[k + 3], o = L[k] * 4, b = L[k + 5], hot = glow && src[s] > 150 ? Math.max(lit, .85) : lit
    data[o] = src[s] * hot + b + L[k + 4] * .5 & 0x1f8 ; data[o + 1] = src[s + 1] * hot + b + L[k + 4] * .7 & 0x1f8; data[o + 2] = src[s + 2] * hot + b + L[k + 4] & 0x1f8; data[o + 3] = 255
  }
}
export function ball(kind, r, spin) {
  const f = Math.floor((spin % 1 + 1) % 1 * TURNS), key = `${kind}${r}.${f}`
  let c = balls.get(key); if (c) return c
  if (balls.size > 1600) balls.clear()
  c = canvas(r * 2, r * 2); const x = c.getContext('2d'), d = x.createImageData(r * 2, r * 2); paintBall(d.data, r, kind, f / TURNS); x.putImageData(d, 0, 0); balls.set(key, c); return c
}
