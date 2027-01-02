// Draws the mountain. World units are art pixels: 16 per tile, 32 per level; the surface is level 0.
import { W, D, GATE, ROOMS, SHAFTS, CRANK_REACH, stratumAt } from './data.js'
import { VOWS } from './sim.js'
import { TILE, LEVEL, FLOOR, GEMS, canvas, roomArt, isPicture, gearSpots, gearArt, propArt, drawDwarf, drawShaftCell, drawFlight, drawCar, drawWheel, drawSails, rockCell, tunnelCell } from './art.js'

const CW = 8, CH = 4   // tiles and levels per cached chunk of rock
const SKY = 300
const hash = (x, y) => { let h = Math.imul(x + 11, 668265263) ^ Math.imul(y + 7, 1597334677); return (h ^ h >>> 15) >>> 0 }
const mix = (a, b, t) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('') }

export class View {
  constructor(el) {
    this.el = el
    this.g = el.getContext('2d', { alpha: false })
    this.zoom = 3; this.x = W * 8; this.y = 60       // centre of the screen, in world units
    this.chunks = new Map(); this.version = -1
    this.fx = []; this.lens = ''; this.ghost = null; this.plan = null; this.focus = null; this.time = 0
    this.pad = { top: 0, bottom: 0 }
    this.resize()
  }
  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3)
    this.w = this.el.width = Math.round(this.el.clientWidth * this.dpr)
    this.h = this.el.height = Math.round(this.el.clientHeight * this.dpr)
    this.min = Math.max(1, Math.ceil(this.w / (W * TILE + 500)))
    this.max = Math.round(6 * this.dpr)
    this.clamp()
  }
  clamp() {
    this.zoom = Math.max(this.min || 1, Math.min(this.max || 8, Math.round(this.zoom)))
    const hw = this.w / 2 / this.zoom, hh = this.h / 2 / this.zoom, side = 40
    this.x = hw * 2 > W * TILE + side * 2 ? W * 8 : Math.max(hw - side, Math.min(W * TILE + side - hw, this.x))
    this.y = Math.max(hh - SKY + 60, Math.min((D + 1) * LEVEL + 60 + this.pad.bottom / this.zoom * this.dpr - hh, this.y))
  }
  // Screen (CSS px) to world and back.
  world(cx, cy) { return { x: (cx * this.dpr - this.w / 2) / this.zoom + this.x, y: (cy * this.dpr - this.h / 2) / this.zoom + this.y } }
  screen(x, y) { return { x: ((x - this.x) * this.zoom + this.w / 2) / this.dpr, y: ((y - this.y) * this.zoom + this.h / 2) / this.dpr } }
  zoomAt(z, cx, cy) {
    const p = this.world(cx, cy)
    this.zoom = z; this.clamp()
    const q = this.world(cx, cy)
    this.x += p.x - q.x; this.y += p.y - q.y; this.clamp()
  }
  glide(x, y) { this.to = { x: x * TILE + 8, y: y * LEVEL + 16 } }

  // ---------- cached rock ----------
  chunk(sim, cx, cy) {
    const k = cx + ',' + cy
    let c = this.chunks.get(k)
    if (c && c.v === sim.version) return c.c
    c ||= { c: canvas(CW * TILE, CH * LEVEL) }
    c.v = sim.version; this.chunks.set(k, c)
    const g = c.c.getContext('2d')
    g.imageSmoothingEnabled = false
    for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
      const x = cx * CW + i, y = cy * CH + j + 1
      if (x < 0 || x >= W || y > D) { g.fillStyle = '#0c090b'; g.fillRect(i * 16, j * 32, 16, 32); continue }
      const s = stratumAt(y).id, at = y * W + x, X = i * 16, Y = j * 32
      if (sim.dug[at]) {
        g.drawImage(tunnelCell(s, hash(x, y) % 5), X, Y)
        g.fillStyle = '#241d1c'
        if (x === 0 || !sim.dug[at - 1]) g.fillRect(X, Y, 2, 32)
        if (x === W - 1 || !sim.dug[at + 1]) g.fillRect(X + 14, Y, 2, 32)
        if (y > 1 && !sim.dug[at - W]) g.fillRect(X, Y, 16, 2)
        continue
      }
      g.drawImage(rockCell(s, hash(x, y) % 6), X, Y)
      const seen = sim.seen[at]
      if (seen) {
        const l = sim.lake[at]
        if (l) {
          g.fillStyle = '#241d1c'; g.fillRect(X, Y, 16, 32)
          g.fillStyle = l === 1 ? '#22303a' : '#33150f'; g.fillRect(X, Y + 2, 16, 30)
          g.fillStyle = l === 1 ? '#2f7f9c' : '#d6451f'; g.fillRect(X, Y + 16, 16, 14)
          g.fillStyle = l === 1 ? '#8fd3e0' : '#ffd257'; g.fillRect(X, Y + 16, 16, 1)
        }
        for (const m of sim.seams) if (m.y === y && x >= m.x && x < m.x + m.w) for (let n = 0; n < 3; n++) g.drawImage(propArt('gem', m.hue), X + hash(x, n) % 8, Y + 2 + n * 10 + hash(n, x) % 3)
        for (const m of sim.adamantine) if (m.y === y && x >= m.x && x < m.x + m.w) { g.fillStyle = '#38c8f0'; for (let n = 0; n < 16; n += 2) g.fillRect(X + n, Y + 14 + Math.round(Math.sin((x * 16 + n) * .12) * 7), 2, 5); g.fillStyle = '#d8fbff'; g.fillRect(X + 6, Y + 12, 1, 1) }
        const w = sim.wonderAt(x, y)
        if (w?.found && !sim.occ[at]) g.drawImage(roomArt('wonder', w), (x - w.x) * 16, 0, 16, 32, X, Y, 16, 32)
        // Lit rim where rock meets open tunnel.
        g.fillStyle = '#ffffff24'
        if (sim.dug[at - W] && y > 1) g.fillRect(X, Y, 16, 1)
      } else { g.fillStyle = '#0a070988'; g.fillRect(X, Y, 16, 32) }
    }
    return c.c
  }

  // ---------- the frame ----------
  draw(sim, dt) {
    const g = this.g, t = this.time += dt
    if (this.to) {
      const k = 1 - Math.pow(.002, dt); this.x += (this.to.x - this.x) * k; this.y += (this.to.y - this.y) * k
      if (Math.abs(this.to.x - this.x) + Math.abs(this.to.y - this.y) < 2) this.to = null
      this.clamp()
    }
    if (sim.version !== this.version) this.version = sim.version
    const z = this.zoom, ox = Math.round(this.w / 2 - this.x * z), oy = Math.round(this.h / 2 - this.y * z)
    const L = -ox / z, T = -oy / z, R = L + this.w / z, B = T + this.h / z
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.imageSmoothingEnabled = false
    g.fillStyle = '#0c090b'; g.fillRect(0, 0, this.w, this.h)
    if (T < LEVEL) this.sky(g, sim, t, ox, oy, z)
    g.setTransform(z, 0, 0, z, ox, oy)
    const x0 = Math.max(0, Math.floor(L / (CW * TILE))), x1 = Math.min(Math.ceil(W / CW) - 1, Math.floor(R / (CW * TILE)))
    const y0 = Math.max(0, Math.floor((T - LEVEL) / (CH * LEVEL))), y1 = Math.min(Math.ceil(D / CH) - 1, Math.floor((B - LEVEL) / (CH * LEVEL)))
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) g.drawImage(this.chunk(sim, cx, cy), cx * CW * TILE, LEVEL + cy * CH * LEVEL)
    // The mountain continues past the map edge, unlit.
    g.fillStyle = '#17110f'; if (B > LEVEL) { g.fillRect(L - 1, LEVEL, -L + 1, B); g.fillRect(W * TILE, LEVEL, R, B) }
    if (T < LEVEL + 4) this.surface(g, sim, t, L, R)
    this.living(g, sim, t, L, T, R, B)
    const see = (x, y, w, h) => x * TILE < R && (x + w) * TILE > L && (y - h + 1) * LEVEL < B && (y + 1) * LEVEL > T
    const night = sim.hour < 5.5 || sim.hour > 22
    const asleep = new Map()
    for (const d of sim.dwarves) if (d.st === 'in' && d.why === 'sleep') asleep.set(d.dest, (asleep.get(d.dest) || 0) + 1)
    for (const r of sim.rooms.values()) if (see(r.x, r.y, r.w, r.type === 'windmill' ? 3 : r.h)) this.room(g, sim, r, t, asleep.get(r.id) || 0, night)
    for (const s of sim.shafts.values()) if (see(s.x, s.y1, s.w, s.y1 - s.y0 + 1)) this.shaft(g, sim, s, t, T, B)
    this.folk(g, sim, t, L, T, R, B)
    this.cats(g, sim, t, see)
    const party = sim.wedding && sim.rooms.get(sim.wedding.room)
    if (party && see(party.x, party.y, party.w, 1)) this.weddingFront(g, sim, party, t)
    if (T < 0) { this.weather(g, sim, t, z); g.setTransform(z, 0, 0, z, ox, oy) }
    for (const s of sim.shafts.values()) if (s.cars.length && see(s.x, s.y1, s.w, s.y1 - s.y0 + 1)) for (const c of s.cars) drawCar(g, s.kind, s.x * TILE, Math.round(c.y * LEVEL * z) / z, true)
    if (this.lens) this.drawLens(g, sim, see)
    this.marks(g, sim, t, see)
    if (this.plan) this.drawPlan(g, sim, t, see)
    if (this.focus) this.drawFocus(g, sim, t)
    if (this.ghost) this.drawGhost(g, sim, t)
    this.effects(g, dt, ox, oy, z)
    this.levels(g, ox, oy, z, T, B)
  }
  sky(g, sim, t, ox, oy, z) {
    const h = sim.hour, day = Math.max(0, Math.min(1, Math.min((h - 5) / 2, (20.5 - h) / 2))), dusk = Math.max(0, 1 - Math.min(Math.abs(h - 6), Math.abs(h - 19.5)) / 1.8)
    const top = mix(mix('#0d1230', '#4a90c8', day), '#5a3a78', dusk * .6), low = mix(mix('#24294f', '#bfe3ea', day), '#f0915a', dusk * .75)
    const ground = oy + 28 * z
    const s = g.createLinearGradient(0, ground - 260 * z, 0, ground); s.addColorStop(0, top); s.addColorStop(1, low)
    g.fillStyle = s; g.fillRect(0, 0, this.w, Math.max(0, ground))
    const px = (x, y, w, hh, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(hh)) }
    if (day < .8) { g.globalAlpha = 1 - day; for (let i = 0; i < 70; i++) px(hash(i, 1) % this.w, ground - 60 * z - hash(i, 2) % Math.max(1, 230 * z), z, z, i % 5 ? '#dfe6ff' : '#fff3c0'); g.globalAlpha = 1 }
    const a = (h - 6) / 14, up = a > 0 && a < 1, b = up ? a : ((h + 4) % 24) / 10
    const sx = this.w * (.1 + .8 * b), sy = ground - (60 + Math.sin(b * Math.PI) * 120) * z
    px(sx, sy, 14 * z, 14 * z, up ? '#ffe9a0' : '#e8ecf6'); px(sx - 2 * z, sy + 3 * z, 18 * z, 8 * z, up ? '#ffe9a0' : '#e8ecf6'); if (!up) px(sx + 8 * z, sy + 2 * z, 4 * z, 4 * z, '#b8c0d8')
    // Snowy peaks behind the gate, in blocky steps, sliding slower than the foreground.
    const winter = sim.day % 12 >= 9
    for (const [depth, tone, height, step] of [[.35, mix('#1c2342', '#8fb0c4', day), 150, 6], [.65, mix('#161c36', '#5f8296', day), 105, 5]]) {
      const shift = (this.w / 2 - ox) * (1 - depth)
      for (let i = -2; i < this.w / (step * z) + 2; i++) {
        const wx = Math.floor((i * step * z - ox - shift * .5) / (step * z))
        const m = Math.abs(((wx * step + (depth > .5 ? 90 : 0)) % 340 + 340) % 340 - 170) / 170
        const hh = (m * height + hash(wx, depth * 10) % 8 + 14) * z, xx = Math.round(i * step * z)
        px(xx, ground - hh, step * z + 1, hh, tone)
        if (hh > height * z * (winter ? .3 : .68)) px(xx, ground - hh, step * z + 1, (hh - height * z * (winter ? .25 : .62)) * .7, mix('#6a7396', '#f4f8fa', day))
      }
    }
    for (let i = 0; i < 5; i++) { const cx = ((hash(i, 5) % 2000) * z / 2 + t * (4 + i) * z * sim.wind) % (this.w + 120 * z) - 60 * z, cy = ground - (110 + hash(i, 6) % 90) * z; g.globalAlpha = .28 + day * .5; px(cx, cy, 44 * z, 8 * z, '#ffffff'); px(cx + 8 * z, cy - 5 * z, 24 * z, 6 * z, '#ffffff'); g.globalAlpha = 1 }
    if (this.sleigh > 0) { this.sleigh -= .016; const f = 1 - this.sleigh / 9; g.setTransform(z, 0, 0, z, 0, 0); const X = f * (this.w / z + 120) - 60, Y = ground / z - 130 - Math.sin(f * 7) * 14; for (let i = 0; i < 3; i++) { g.fillStyle = '#e8e0d0'; g.fillRect(X + 26 + i * 13, Y + 5 + Math.sin(t * 9 + i) * 2, 9, 5); g.fillRect(X + 34 + i * 13, Y + 2 + Math.sin(t * 9 + i) * 2, 4, 4) } g.fillStyle = '#a82f2f'; g.fillRect(X, Y + 6, 20, 7); g.fillStyle = '#e8b530'; g.fillRect(X - 2, Y + 13, 25, 2); drawDwarf(g, 'mason', X + 2, Y - 6, false); g.setTransform(1, 0, 0, 1, 0, 0) }
  }
  surface(g, sim, t, L, R) {
    const season = Math.floor(sim.day % 12 / 3)
    const [grass, tip] = [['#5f9a3a', '#86c054'], ['#4f8a30', '#74ac42'], ['#a8762f', '#d0a03f'], ['#dfe8ec', '#ffffff']][season]
    g.fillStyle = '#4a3120'; g.fillRect(L - 1, 28, R - L + 2, 4)
    g.fillStyle = grass; g.fillRect(L - 1, 27, R - L + 2, 3); g.fillStyle = tip; for (let x = Math.floor(L / 6) * 6; x < R; x += 6) g.fillRect(x + hash(x, 1) % 4, 26, 2, 2)
    for (let i = -6; i < 72; i++) {   // trees keep clear of anything built
      const x = i * 16
      if (hash(i, 3) % 3 || i > GATE - 3 && i < GATE + 8) continue
      if (x > R || x < L - 24 || i >= 0 && i < W && (sim.occ[i] || sim.occ[Math.min(W - 1, i + 1)] || sim.shaftAt[i] || sim.shaftAt[Math.max(0, i - 1)])) continue
      this.tree(g, x, season, hash(i, 4) % 3)
    }
    // The front gate: a carved arch.
    const x = GATE * 16, r = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, b, w, h) }
    r(-4, -34, 104, 62, '#241d1c'); r(-3, -33, 102, 61, '#8d8883'); r(-3, -33, 102, 3, '#c4c0ba')
    for (let y = -26; y < 26; y += 8) { r(-3, y, 102, 1, '#716c68'); for (let a = (y / 8 & 1) * 7; a < 100; a += 15) r(a, y, 1, 8, '#716c68') }
    for (const a of [-6, 88]) { r(a - 1, -46, 16, 74, '#241d1c'); r(a, -45, 14, 73, '#a5a29d'); r(a, -45, 4, 73, '#c4c0ba'); r(a - 2, -49, 18, 5, '#241d1c'); r(a - 1, -48, 16, 3, '#b9b4ae') }
    r(22, -14, 52, 42, '#241d1c'); r(24, -12, 48, 40, '#33261e'); r(26, -10, 44, 38, '#1c1412')
    r(24, -12, 6, 40, '#7a4a22'); r(66, -12, 6, 40, '#7a4a22'); r(29, 0, 1, 3, '#e8b530'); r(66, 0, 1, 3, '#e8b530')
    g.drawImage(propArt('banner', '#1d7f86'), x + 6, -22); g.drawImage(propArt('banner', '#1d7f86'), x + 80, -22)
    r(38, -30, 20, 12, '#241d1c'); r(39, -29, 18, 10, '#b98a2a'); r(43, -27, 10, 2, '#ffe27a'); r(46, -27, 4, 7, '#ffe27a')
    for (const a of [17, 76]) { r(a, -2, 3, 8, '#5d3a1a'); r(a - 1 + (Math.sin(t * 9 + a) > 0 ? 1 : 0), -7, 3, 5, '#f58a2a'); r(a, -5, 2, 3, '#ffe27a') }
    if (sim.day % 3 === 1 && sim.hour > 8 && sim.hour < 17) {   // the caravan calls
      const w = (GATE - 9) * 16, q = (a, b, c, d, e) => { g.fillStyle = e; g.fillRect(w + a, b, c, d) }
      q(0, 4, 40, 18, '#241d1c'); q(1, 5, 38, 11, '#f1e6cc'); q(1, 5, 38, 2, '#ffffff'); q(1, 16, 38, 5, '#8a5a2b'); for (const a of [6, 27]) { q(a, 18, 9, 9, '#241d1c'); q(a + 2, 20, 5, 5, '#b07a3c') }
      q(46, 12, 20, 12, '#241d1c'); q(47, 13, 18, 9, '#7a5638'); q(62, 7, 9, 9, '#241d1c'); q(63, 8, 7, 7, '#8f6846'); q(69, 5, 2, 3, '#f1e6cc'); q(49, 22, 3, 6, '#5d3a1a'); q(60, 22, 3, 6, '#5d3a1a')
      drawDwarf(g, 'merchant', w + 78, 12, true)
    }
  }
  weather(g, sim, t, z) {
    if (!sim.wet) return
    const snow = sim.day % 12 >= 9, ground = Math.round(this.h / 2 - this.y * z) + 27 * z
    if (ground < 0) return
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = '#20283a55'; g.fillRect(0, 0, this.w, ground)
    g.fillStyle = snow ? '#ffffffd0' : '#b8d8f0a0'
    const n = 110, span = Math.max(ground, 1)
    for (let i = 0; i < n; i++) {
      const v = snow ? 26 + hash(i, 1) % 20 : 260 + hash(i, 1) % 80
      const y = (hash(i, 2) % 5000 + t * v * z) % (260 * z), x = (hash(i, 3) % 9000 + (snow ? Math.sin(t + i) * 8 : -y * .15)) % this.w
      if (ground - 260 * z + y < span) g.fillRect(x, ground - 260 * z + y, z, snow ? z : 5 * z)
    }
  }
  cats(g, sim, t, see) {
    const n = Math.min(8, sim.flags.cats || 0), rooms = n ? [...sim.rooms.values()].filter(r => r.y > 0 && r.build <= 0) : []
    for (let i = 0; i < n && rooms.length; i++) {
      const r = rooms[(i * 13 + sim.day * (i + 3)) % rooms.length]
      if (!see(r.x, r.y, r.w, r.h)) continue
      const w = r.w * 16 - 20, p = (t * 7 + i * 31) % (w * 2 + 80), sit = p > w * 2, a = sit ? 0 : p < w ? p : w * 2 - p, back = p >= w
      const X = Math.round(r.x * 16 + 5 + a), Y = r.y * 32 + 21, c = ['#d98a3a', '#3a3436', '#d8d2c8', '#8d8883'][i % 4], q = (x, y, ww, h, k) => { g.fillStyle = k; g.fillRect(X + (back ? 9 - x - ww : x), Y + y, ww, h) }
      if (sit) { q(1, 0, 6, 7, '#241d1c'); q(2, 1, 4, 6, c); q(2, -1, 1, 2, c); q(5, -1, 1, 2, c); q(5, 2, 1, 1, '#c8e86a') }
      else { q(0, 1, 10, 5, '#241d1c'); q(1, 3, 6, 2, c); q(6, 1, 3, 3, c); q(6, 0, 1, 1, c); q(8, 0, 1, 1, c); q(0, 0, 1, 4, c); q(Math.sin(t * 12) > 0 ? 2 : 1, 5, 1, 2, c); q(Math.sin(t * 12) > 0 ? 5 : 6, 5, 1, 2, c); q(8, 2, 1, 1, '#c8e86a') }
    }
  }
  tree(g, x, season, kind) {
    const r = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, b, w, h) }
    if (kind === 0) {   // pine
      const c = season === 3 ? ['#3d6a55', '#e6eef0'] : ['#2f6a45', '#458a58']
      r(6, 20, 4, 8, '#241d1c'); r(7, 20, 2, 8, '#6b4220')
      for (let i = 0; i < 4; i++) { const w = 6 + i * 3; r(8 - w / 2 - 1, -10 + i * 8, w + 2, 9, '#241d1c'); r(8 - w / 2, -9 + i * 8, w, 7, c[0]); r(8 - w / 2, -9 + i * 8, w, 2, c[1]) }
    } else {
      const c = [['#5f9a3a', '#8cc458'], ['#4a8230', '#6ca444'], ['#b5622a', '#e09a3a'], ['#8a7a6c', '#a89888']][season]
      r(6, 12, 5, 16, '#241d1c'); r(7, 12, 3, 16, '#7a4a22')
      if (season === 3) { r(2, 4, 13, 2, '#7a4a22'); r(4, -2, 2, 8, '#7a4a22'); r(11, -4, 2, 10, '#7a4a22'); r(7, -6, 2, 18, '#7a4a22') }
      else { r(-1, -4, 18, 17, '#241d1c'); r(1, -7, 14, 22, '#241d1c'); r(0, -3, 16, 14, c[0]); r(2, -6, 12, 19, c[0]); r(3, -5, 7, 4, c[1]); r(1, 0, 4, 3, c[1]); r(10, 5, 3, 2, c[1]) }
    }
  }
  living(g, sim, t, L, T, R, B) {   // water and lava that move
    const bands = [{ ...sim.river, c: '#6fc0d4', k: 1 }, ...sim.lakes.map(l => ({ ...l, c: '#ffb03a', k: 2 }))]
    for (const b of bands) {
      if (b.y * LEVEL > B || (b.y + 1) * LEVEL < T) continue
      for (let i = 0; i < b.w * 2; i++) {
        const x = b.x + (i / 2 | 0), at = b.y * W + x
        if (!sim.seen[at] || sim.occ[at]) continue
        const f = b.k === 1 ? (t * 9 + i * 13) % 16 : (Math.sin(t * .8 + i * 2.3) + 1) * 5
        g.fillStyle = b.c
        g.fillRect(x * 16 + f * .8 | 0, b.y * 32 + 19 + i * 5 % 10, b.k === 1 ? 5 : 3, 1)
        if (b.k === 2 && (t * .7 + i * .37) % 3 < .25) { g.fillStyle = '#ffe27a'; g.fillRect(x * 16 + 6, b.y * 32 + 13, 2, 2) }
      }
    }
  }
  room(g, sim, r, t, sleepers, night) {
    const X = r.x * TILE, k = ROOMS[r.type]
    if (r.type === 'gemmine' && r.hue === undefined) r.hue = sim.seams.find(s => s.y === r.y && r.x >= s.x && r.x < s.x + s.w)?.hue ?? 1
    const art = roomArt(r.type, r), w = r.w * TILE, h = r.type === 'windmill' ? 64 : r.h * LEVEL, Y = (r.y + 1) * LEVEL - h
    g.drawImage(art, X, r.type === 'windmill' ? Y - 4 : Y, w, h)
    if (r.build > 0) {
      const full = 3 + r.w * .3, f = Math.max(0, r.build / full)
      g.fillStyle = '#140f0ec8'; g.fillRect(X, Y, w, h * f)
      for (let i = 0; i < 2; i++) { const dx = X + 4 + ((i * .5 + .2) * (w - 24)); drawDwarf(g, 'miner', dx, Y + h - 20 - (Math.sin(t * 14 + i * 2) > .3 ? 2 : 0), i === 1) }
      g.fillStyle = '#c4a884'; for (let i = 0; i < 5; i++) g.fillRect(X + hash(i, t * 9 | 0) % w, Y + h - 6 - hash(i, t * 7 | 0) % 12, 1, 1)
      return
    }
    const on = !r.broken && (!k.power || sim.powered(r) > .3), busy = r.inside > 0
    if (r.type === 'windmill') return r.broken ? 0 : drawSails(g, X + 24, Y + 16, t * sim.wind * 1.6)
    if (r.type === 'wheel') drawWheel(g, X + 32, Y + 15, r.broken ? 0 : t * 1.5)
    const spin = on && (busy || !k.jobs) ? t * 2 : 0
    for (const [a, b] of !isPicture(r.type) && gearSpots[r.type] || []) { const c = gearArt(); if (spin % 1 > .5) { g.save(); g.translate(X + a, Y + b); g.rotate(Math.PI / 8); g.drawImage(c, -7, -7); g.restore() } else g.drawImage(c, X + a - 7, Y + b - 7) }
    const px = (a, b, ww, hh, c) => { g.fillStyle = c; g.fillRect(X + (a | 0), Y + (b | 0), ww, hh) }
    if (on && !isPicture(r.type)) switch (r.type) {
      case 'kitchen': if (busy) { px(7 + Math.sin(t * 8) * 1.5, 17, 5, 3, '#ffd257'); this.puff(px, t, 9, 3, '#d8d4cc') } break
      case 'forge': px(9 + Math.sin(t * 9) * 2, 13, 6, 5, '#ffe27a'); if (busy && t * 1.6 % 1 < .2) for (let i = 0; i < 4; i++) px(32 + hash(i, t * 9 | 0) % 14, 12 + hash(i, t * 5 | 0) % 6, 1, 1, '#ffd257'); break
      case 'magma': px(34 + Math.sin(t * 7) * 2, 13, 6, 6, '#ffe27a'); this.puff(px, t, 40, 6, '#ffb03a'); break
      case 'brewery': if (busy) for (const a of [24, 32, 46, 54]) px(a, 13 - (t * 5 + a) % 6, 2, 2, '#fff6dd'); break
      case 'fountain': for (let i = 0; i < 14; i++) { const f = (t * 1.3 + i / 14) % 1, s = i % 2 ? 1 : -1; px(23 + s * f * 14, 10 - Math.sin(f * 2.6) * 8 + f * 10, 1, 2, '#c8f0f6') } break
      case 'sauna': for (let i = 0; i < 4; i++) this.puff(px, t + i * .7, 10 + i * 17, 14, '#fff6ea'); break
      case 'onsen': for (let i = 0; i < 5; i++) this.puff(px, t + i * .6, 24 + i * 18, 18, '#e8f6f8'); for (let i = 0; i < 6; i++) px(22 + (i * 17 + t * 4) % 88, 22 + i % 3 * 2, 5, 1, '#8fd3e0'); break
      case 'wheel': for (let i = 0; i < 6; i++) px(2 + (i * 11 + t * 14) % 56, 22 + i % 3 * 2, 5, 1, '#9fe0ea'); break
      case 'theater': if (busy) { const a = 40 + Math.sin(t * .8) * 18; drawDwarf(g, 'bard', X + a, Y + 26, Math.cos(t * .8) < 0); drawDwarf(g, 'monarch', X + 74, Y + 26, true); g.fillStyle = '#fff3b81c'; g.beginPath(); g.moveTo(X + 64, Y + 8); g.lineTo(X + a - 8, Y + 43); g.lineTo(X + a + 24, Y + 43); g.fill() } break
      case 'wonder': if (r.kind === 2) { for (let i = 0; i < 26; i++) px(34 + hash(i, 2) % 26, (hash(i, 3) + t * 44) % 20 + 2, 1, 5, i % 3 ? '#8fd3e0' : '#dff6fa') } else for (let i = 0; i < 6; i++) if (Math.sin(t * 2 + i * 2.1) > .7) px(8 + hash(i, r.kind) % 80, 5 + hash(i, 8) % 16, 2, 2, '#ffffff'); break
      case 'station': { const f = t % 9; if (f < 5) g.drawImage(propArt('cart'), X + 12 + Math.max(0, 2.2 - f) * 30, Y + 11) } break
      case 'throne': if (sim.rank === 6) drawDwarf(g, 'monarch', X + 88, Y + 35, false); break
      case 'gemmine': case 'quarry': case 'adamant': if (busy && t * 1.4 % 1 < .25) for (let i = 0; i < 4; i++) px(14 + hash(i, t * 6 | 0) % 24, 10 + hash(i, t * 4 | 0) % 12, 1, 1, '#f3e9c0'); break
    }
    if (sim.wedding?.room === r.id) this.weddingBack(g, sim, r, t)
    if (k.beds || k.guests) if (sleepers || night && r.tenants?.length) { g.fillStyle = '#0a0a2080'; g.fillRect(X, Y, w, h - 4) }
    if (sleepers) { g.fillStyle = '#e8ecff'; for (let i = 0; i < Math.min(3, sleepers); i++) { const f = (t * .35 + i * .37 + r.id * .1) % 1; this.zed(g, X + 10 + i * 18 + f * 5, Y + 18 - f * 13, f < .5) } }
    if (r.dirty) for (let i = 0; i < 5; i++) px(5 + i * 8, 25 + i % 2, 3, 1, '#4d4a28')
    if (r.vermin) { const a = Math.abs((t * 14 + r.id * 9) % (w * 2 - 16) - w + 8); px(a, 24, 6, 3, '#241d1c'); px(a + 1, 24, 4, 2, '#7d6e5e') }
    if (r.broken) { g.fillStyle = '#1008069a'; g.fillRect(X, Y, w, h - 4); for (let i = 0; i < 8; i++) px(4 + hash(i, r.id) % (w - 10), h - 7 - i % 3 * 2, 6, 3, i % 2 ? '#5d4a3a' : '#3a302a') }
    if (r.fire > 0) for (let i = 0; i < w / 7; i++) { const f = 8 + (hash(i, t * 8 | 0) % 14); px(i * 7 + 1, h - 4 - f, 6, f, '#d6451f'); px(i * 7 + 2, h - 4 - f * .7, 4, f * .7, '#f58a2a'); px(i * 7 + 3, h - 4 - f * .4, 2, f * .4, '#ffe27a') }
  }
  // ---------- a wedding ----------
  // Bunting, flowers and candles, put up from the middle outwards while the guests arrive.
  weddingBack(g, sim, r, t) {
    const X = r.x * TILE, Y = r.y * LEVEL, w = r.w * TILE, mid = w / 2, o = sim.wedding, up = Math.min(1, (sim.t - o.begun) / 6)
    const px = (a, b, ww, hh, c) => { g.fillStyle = c; g.fillRect(X + Math.round(a), Y + Math.round(b), ww, hh) }
    const shown = a => Math.abs(a - mid) <= up * mid
    g.fillStyle = `rgba(255,190,110,${(.1 + Math.sin(t * 2.3) * .025) * up})`; g.fillRect(X + 2, Y + 2, w - 4, 26)
    // A pale carpet strewn with petals.
    px(mid - (mid - 3) * up, 28, Math.round((w - 6) * up), 3, '#f3dfe2')
    for (let a = 5; a < w - 5; a += 4) if (shown(a)) px(a + hash(a, 3) % 3, 28 + hash(a, 5) % 3, 1, 1, ['#f0607c', '#f4a8b8', '#fff'][hash(a, 7) % 3])
    // Bunting in swags of two tiles.
    const flags = ['#f0607c', '#fff3d2', '#f0bd3c', '#7fc7b0']
    for (let a = 2; a < w - 2; a++) {
      if (!shown(a)) continue
      const f = a % 32 / 32, y = 3 + Math.sin(f * Math.PI) * 5
      px(a, y, 1, 1, '#f1e6cc')
      if (a % 6 === 2) { const s = Math.sin(t * 2 + a * .3) > .5 ? 1 : 0, c = flags[(a / 6 | 0) % 4]; px(a - 1, y + 1, 4, 2, c); px(a + s * .6, y + 3, 2, 1, c); px(a + s, y + 4, 1, 1, c) }
    }
    // Candle stands at both ends.
    if (up > .8) for (const a of [5, w - 8]) { px(a - 1, 14, 5, 14, '#241d1c'); px(a, 15, 3, 13, '#b98a2a'); px(a, 11, 3, 4, '#fff6dd'); px(a + (Math.sin(t * 11 + a) > 0 ? 1 : 0), 7, 2, 4, '#f58a2a'); px(a + 1, 8, 1, 2, '#ffe27a') }
    if (up < .4) return
    g.drawImage(propArt('arch'), X + mid - 25, Y + 1)
    if (o.stage === 'feast') g.drawImage(propArt('cake'), X + mid - 10, Y + 10)
    else {   // the priest stands on a small dais
      px(mid - 10, 22, 20, 7, '#241d1c'); px(mid - 9, 23, 18, 5, '#a5a29d'); px(mid - 9, 23, 18, 1, '#c4c0ba')
      drawDwarf(g, 'priest', X + mid - 8, Y + 7, o.stage === 'vows' && t % 4 < 2)
    }
  }
  weddingFront(g, sim, r, t) {
    const o = sim.wedding, a = sim.person(o.a), b = sim.person(o.b)
    if (o.stage === 'gather' || !a || !b) return
    const z = this.zoom, X = r.x * TILE, Y = r.y * LEVEL, w = r.w * TILE, mid = X + w / 2, feast = o.stage === 'feast', f = Math.min(1, (sim.t - o.t) / VOWS)
    const px = (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(Math.round(x * z) / z, Math.round(y * z) / z, ww, hh) }
    // They step together as the vows end, then dance rings around each other.
    const turn = t * 2.2, gap = feast ? 15 : f < .7 ? 14 : 14 - Math.min(1, (f - .7) / .12) * 7
    const pair = [[a, feast ? Math.cos(turn) : -1, feast ? Math.sin(turn) : 0, 0], [b, feast ? -Math.cos(turn) : 1, feast ? -Math.sin(turn) : .1, 2]].sort((p, q) => p[2] - q[2])
    for (const [d, side, , hue] of pair) {
      const x = Math.round((mid + side * gap - 8) * z) / z, y = Math.round((Y + FLOOR - 16 - (feast ? Math.abs(Math.sin(t * 7)) * 3 : 0)) * z) / z
      drawDwarf(g, d.spr, x, y, side > 0)
      px(x + 3, y, 10, 1, '#241d1c')
      for (let i = 0; i < 4; i++) { px(x + 3 + i * 2.5, y - 2 + (i === 0 || i === 3 ? 1 : 0), 2, 2, ['#fff3f5', '#f4a8b8', '#ffe27a', '#f0607c'][(i + hue) % 4]) }
    }
    if (!feast && f > .82) { const s = Math.min(1, (f - .82) / .08), h = propArt('heart'); g.globalAlpha = s; g.drawImage(h, mid - 5.5, Y - 1 - s * 3 + Math.sin(t * 5)); g.globalAlpha = 1 }
    // Petals drift down, and once they are wed the air fills with hearts and confetti.
    const n = feast ? r.w * 5 : r.w * 2
    for (let i = 0; i < n; i++) {
      const v = 7 + hash(i, 1) % 8, y = (hash(i, 2) % 28 + t * v) % 28, x = (hash(i, 3) % w + Math.sin(t * 1.7 + i) * 3 + w) % w
      px(X + Math.max(2, Math.min(w - 3, x)), Y + y, feast && i % 3 ? 1 : 2, 1, (feast ? ['#f0607c', '#ffe27a', '#7fd8c0', '#fff3f5', '#c9a0ff'] : ['#fff3f5', '#f4a8b8'])[i % (feast ? 5 : 2)])
    }
    if (feast) for (let i = 0; i < 5; i++) { const k = (t * .45 + i / 5) % 1; g.globalAlpha = 1 - k; this.heart(px, X + 14 + hash(i, 11) % (w - 28) + Math.sin(t * 2 + i) * 2, Y + 12 - k * 13, i % 2 ? '#f0607c' : '#ff9db0') }
    g.globalAlpha = 1
  }
  heart(px, x, y, c) { px(x, y, 2, 2, c); px(x + 3, y, 2, 2, c); px(x, y + 1, 5, 1, c); px(x + 1, y + 2, 3, 1, c); px(x + 2, y + 3, 1, 1, c) }
  puff(px, t, x, y, c) { const f = t * .5 % 1; if (f < .85) px(x + Math.sin(t * 2) * 2, y - f * 9, f < .5 ? 3 : 2, 2, c) }
  zed(g, x, y, big) { x |= 0; y |= 0; const s = big ? 4 : 3; g.fillRect(x, y, s, 1); g.fillRect(x + s - 2, y + 1, 1, 1); if (big) g.fillRect(x + 1, y + 2, 1, 1); g.fillRect(x, y + s - 1, s, 1) }
  shaft(g, sim, s, t, T, B) {
    const X = s.x * TILE, a = Math.max(s.y0, Math.floor(T / LEVEL)), b = Math.min(s.y1, Math.floor(B / LEVEL))
    for (let y = a; y <= b; y++) {
      if (y === 0) { if (s.kind === 'crank') { g.fillStyle = '#241d1c'; g.fillRect(X + 4, 12, 8, 20); g.fillStyle = '#8a5a2b'; g.fillRect(X + 5, 13, 6, 19) } else this.headgear(g, s, X) } else drawShaftCell(g, s.kind, X, y * LEVEL, y)
      // A walkway, where there is somewhere to walk to on both sides. Cars pass in front of it.
      const c = y * W + s.x
      if (y && s.kind !== 'stairs' && s.x > 0 && s.x + s.w < W && sim.dug[c - 1] && sim.dug[c + s.w]) {
        const Y = y * LEVEL + FLOOR, w = s.w * TILE
        g.fillStyle = '#241d1c'; g.fillRect(X, Y - 1, w, 5); g.fillStyle = '#8d8883'; g.fillRect(X, Y, w, 1); g.fillStyle = '#6a5138'; g.fillRect(X, Y + 1, w, 2)
        g.fillStyle = '#3a2a1a'; for (let i = 7; i < w; i += 8) g.fillRect(X + i, Y + 1, 1, 2)
      }
    }
    if (s.kind === 'stairs') for (let y = Math.max(s.y0, a - 1); y < Math.min(s.y1, b + 1); y++) drawFlight(g, X, y * LEVEL, y % 2)
    if (s.kind === 'crank') { const live = sim.nets[s.net]?.ratio > 0, f = live ? t * 5 % 4 : 0; for (let y = a; y <= b; y++) for (let i = 0; i < 4; i++) { g.fillStyle = '#5d3a1a'; g.fillRect(X + 6, y * LEVEL + i * 8 + f * 2 | 0, 4, 1) } if (s.y0 >= a) g.drawImage(gearArt(), X, s.y0 * LEVEL + (s.y0 ? 0 : 6)); g.drawImage(gearArt(), X, s.y1 * LEVEL + 16) }
    if (s.cars.length) {
      const top = s.y0 * LEVEL + 2
      for (const c of s.cars) { g.fillStyle = '#8d8883'; g.fillRect(X + s.w * 8 - 1, top, 1, Math.max(0, c.y * LEVEL - top)); drawCar(g, s.kind, X, Math.round(c.y * LEVEL * this.zoom) / this.zoom, false)
        c.pax.slice(0, s.kind === 'deep' ? 5 : 3).forEach((d, i, l) => drawDwarf(g, d.spr, X + s.w * 8 - 8 + (i - (l.length - 1) / 2) * 6, c.y * LEVEL + 9, i % 2 > 0)) }
      for (let y = a; y <= b; y++) if (!s.ports[y]) { g.fillStyle = '#241d1c'; g.fillRect(X + 1, y * LEVEL + 13, s.w * 16 - 2, 3); g.fillStyle = '#b5402f'; g.fillRect(X + 1, y * LEVEL + 14, s.w * 16 - 2, 1) }
    }
  }
  headgear(g, s, X) {
    const w = s.w * 16, r = (a, b, c, d, e) => { g.fillStyle = e; g.fillRect(X + a, b, c, d) }
    r(0, 0, w, 32, '#241d1c'); r(1, 1, w - 2, 30, '#5a4636'); for (let x = 5; x < w; x += 6) r(x, 1, 1, 30, '#4a392b')
    r(-3, -6, w + 6, 8, '#241d1c'); r(-2, -5, w + 4, 5, s.kind === 'deep' ? '#b98a2a' : '#a8443a'); r(-2, -5, w + 4, 1, '#d98a6a'); r(0, 28, w, 4, '#8d8883')
    if (s.kind !== 'stairs') { r(w / 2 - 6, -17, 12, 12, '#241d1c'); r(w / 2 - 5, -16, 10, 10, '#8d8883'); r(w / 2 - 2, -13, 4, 4, '#241d1c') }
  }
  folk(g, sim, t, L, T, R, B) {
    const z = this.zoom
    for (const d of sim.dwarves) {
      if (d.st === 'ride' || d.st === 'in' && d.why === 'sleep') continue
      const X = d.x * TILE - 8, Y = d.fy * LEVEL + FLOOR - 16
      if (X > R || X < L - 16 || Y > B || Y < T - 16) continue
      const room = d.st === 'in' ? sim.rooms.get(d.dest) : null
      let up = 0, spr = d.drunk > sim.t && d.kind === 'res' && !d.child ? 'drunk' : d.spr, left = d.dir < 0, tint = ''
      if (d.st === 'walk' || d.st === 'climb') up = Math.abs(Math.sin(t * 13 + d.id)) * 2
      else if (room) {
        const k = ROOMS[room.type], o = sim.wedding
        if (d.why === 'wedding' && o?.room === room.id) {
          const mid = room.x + room.w / 2, main = d.id === o.a || d.id === o.b
          if (main && o.stage !== 'gather') continue   // drawn with their flowers, in front of everyone
          const dance = o.stage === 'feast'
          left = dance ? (t * 1.6 + d.id * .37) % 2 < 1 : d.x > mid
          up = dance ? Math.abs(Math.sin(t * 6.5 + d.id * 1.3)) * 4 : 0
          drawDwarf(g, spr, Math.round((X + (dance ? Math.sin(t * 3 + d.id) * 1.5 : 0)) * z) / z, Math.round((Y - up) * z) / z, left)
          continue
        }
        left = hash(d.id, t / 3 + d.id * .1 | 0) % 2 > 0
        if (room.type === 'onsen' && d.why !== 'work') { drawDwarf(g, d.plain === 'peasant' ? 'fisher' : d.plain, Math.max(room.x * 16 + 20, Math.min((room.x + room.w) * 16 - 26, X)), Math.round((Y + 5 + Math.sin(t * 2 + d.id) * .7) * z) / z, left, '', 8); continue }
        if (d.why === 'work' && (k.make || k.hot)) up = Math.max(0, Math.sin(t * 7 + d.id)) * 1.5
      }
      if (d.st === 'wait') { const w = sim.t - d.since; tint = w > 25 ? 'red' : w > 11 ? 'pink' : ''; up = w > 25 ? Math.abs(Math.sin(t * 16 + d.id)) * 1.5 : 0 }
      drawDwarf(g, spr, Math.round(X * z) / z, Math.round((Y - up) * z) / z, left, tint)
      if (d.pet) { g.fillStyle = '#ffe27a'; g.fillRect(X + 7, Y - 4, 2, 2); g.fillRect(X + 5, Y - 6, 2, 2); g.fillRect(X + 9, Y - 6, 2, 2) }
      if (d.mate && !d.wed) this.heart((x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h) }, Math.round(X + 5.5), Math.round(Y - 7 + Math.sin(t * 4)), '#ff7d95')
      if (d.kind === 'vip') { g.fillStyle = '#241d1c'; g.fillRect(X + 4, Y - 7, 8, 6); g.fillStyle = '#ffe27a'; g.fillRect(X + 5, Y - 6, 6, 2); g.fillRect(X + 7, Y - 6, 2, 4) }
    }
  }

  // ---------- information over the picture ----------
  drawLens(g, sim, see) {
    g.fillStyle = '#0b0a12a0'; g.fillRect(-60, 0, W * 16 + 120, (D + 2) * LEVEL)
    const tint = (o, c) => { g.fillStyle = c; g.fillRect(o.x * 16, (o.y - o.h + 1) * 32, o.w * 16, o.h * 32); g.strokeStyle = '#00000088'; g.lineWidth = 1; g.strokeRect(o.x * 16 + .5, (o.y - o.h + 1) * 32 + .5, o.w * 16 - 1, o.h * 32 - 1) }
    const heat = v => `hsla(${Math.max(0, Math.min(1, v)) * 125},75%,50%,.72)`
    if (this.lens === 'power') {
      for (const s of sim.shafts.values()) if (s.kind === 'crank') { const n = sim.nets[s.net]; for (let y = Math.max(s.y0, 1); y <= s.y1; y++) { g.fillStyle = n?.ratio >= 1 ? '#ffd2572e' : n?.ratio > 0 ? '#f58a2a2e' : '#ffffff14'; g.fillRect((s.x - CRANK_REACH) * 16, y * 32, (CRANK_REACH * 2 + 1) * 16, 32) } g.fillStyle = '#ffd257'; g.fillRect(s.x * 16 + 5, s.y0 * 32, 6, (s.y1 - s.y0 + 1) * 32) }
      for (const r of sim.rooms.values()) { const k = ROOMS[r.type]; if (k.gen) tint(r, r.net >= 0 ? '#5fd0ffb8' : '#b0503fb8'); else if (k.power) tint(r, heat(sim.powered(r))) }
      for (const s of sim.shafts.values()) if (s.cars.length) { g.fillStyle = heat(sim.powered(s)); g.fillRect(s.x * 16, s.y0 * 32, s.w * 16, (s.y1 - s.y0 + 1) * 32) }
    } else if (this.lens === 'mood') {
      for (const r of sim.rooms.values()) { const k = ROOMS[r.type]; if (k.beds && r.tenants.length) tint(r, heat((r.eval - 25) / 50)); else if (k.cap || k.guests) tint(r, heat((r.last || r.visits) / ((k.cap || 2) * 1.6))) }
    } else if (this.lens === 'noise') {
      for (const r of sim.rooms.values()) { const k = ROOMS[r.type]; if (k.noise) tint(r, '#d667c5b0'); else if (k.beds || k.guests) tint(r, heat(1 - r.loud / 2)) }
    } else if (this.lens === 'lifts') {
      for (const s of sim.shafts.values()) if (s.cars.length) { g.fillStyle = heat(1 - (s.wait - 4) / 16); g.fillRect(s.x * 16, s.y0 * 32, s.w * 16, (s.y1 - s.y0 + 1) * 32) }
      for (const d of sim.dwarves) if (d.st === 'wait') drawDwarf(g, d.spr, d.x * 16 - 8, d.y * 32 + 12, d.dir < 0, sim.t - d.since > 20 ? 'red' : sim.t - d.since > 9 ? 'pink' : '')
    }
  }
  marks(g, sim, t, see) {
    // One small sign over any room that needs attention.
    const blink = t % 1.4 < 1
    if (!blink) return
    for (const r of sim.rooms.values()) {
      if (r.build > 0 || !see(r.x, r.y, r.w, r.h)) continue
      const k = ROOMS[r.type]
      const why = r.broken ? 'hammer' : r.cut ? 'cut' : k.power && sim.powered(r) < .35 || k.gen && r.net < 0 ? 'bolt' : r.idle === 'supplies' ? 'box' : r.idle === 'staff' || k.jobs && !r.staff.length ? 'who' : ''
      if (why) this.sign(g, r.x * 16 + 8, (r.y - r.h + 1) * 32 + 6, why)
    }
  }
  sign(g, x, y, k) {
    const r = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h) }
    r(-7, -6, 14, 14, '#241d1c'); r(-6, -5, 12, 12, k === 'hammer' || k === 'cut' ? '#e8604a' : '#ffd257')
    if (k === 'bolt') { r(0, -4, 3, 4, '#241d1c'); r(-3, -1, 6, 2, '#241d1c'); r(-3, 1, 3, 4, '#241d1c') }
    if (k === 'hammer') { r(-4, -3, 8, 3, '#241d1c'); r(-1, 0, 2, 6, '#241d1c') }
    if (k === 'cut') { for (let i = -3; i < 4; i++) { r(i, i, 2, 2, '#241d1c'); r(i, 1 - i, 2, 2, '#241d1c') } }
    if (k === 'box') { r(-4, -2, 8, 7, '#241d1c'); r(-3, 1, 6, 1, '#ffd257') }
    if (k === 'who') { r(-2, -4, 4, 4, '#241d1c'); r(-3, 1, 6, 5, '#241d1c') }
  }
  drawFocus(g, sim, t) {
    const f = this.focus, d = f.dwarf && sim.dwarves.find(o => o.id === f.dwarf)
    if (f.dwarf) {
      if (!d) { this.focus = null; return }
      if (f.follow) { this.x += (d.x * 16 - this.x) * .1; this.y += (d.fy * 32 + 16 - this.y) * .1; this.clamp() }
      const y = d.fy * 32 + 6 + Math.sin(t * 5) * 1.5; g.fillStyle = '#241d1c'; g.fillRect(d.x * 16 - 4, y - 5, 8, 5); g.fillRect(d.x * 16 - 2, y, 4, 2); g.fillStyle = '#ffe27a'; g.fillRect(d.x * 16 - 3, y - 4, 6, 3); g.fillRect(d.x * 16 - 1, y - 1, 2, 2)
      return
    }
    const r = sim.rooms.get(f.id) || sim.shafts.get(f.id)
    if (!r) { this.focus = null; return }
    const y0 = r.kind && SHAFTS[r.kind] ? r.y0 : r.y - r.h + 1, y1 = r.kind && SHAFTS[r.kind] ? r.y1 : r.y
    this.box(g, r.x * 16, y0 * 32, r.w * 16, (y1 - y0 + 1) * 32, '#ffe27a', t)
  }
  box(g, x, y, w, h, c, t) {
    g.strokeStyle = '#241d1c'; g.lineWidth = 3; g.strokeRect(x - .5, y - .5, w + 1, h + 1)
    g.strokeStyle = c; g.lineWidth = 1; g.setLineDash([4, 3]); g.lineDashOffset = -t * 8; g.strokeRect(x - .5, y - .5, w + 1, h + 1); g.setLineDash([])
  }
  // Where crankshafts could go, what has power, and what the crankshaft in hand would reach.
  drawPlan(g, sim, t, see) {
    const { slots, links, crank, bands, gaps } = this.plan, glow = .5 + .5 * Math.sin(t * 4), linked = new Set(links.map(l => l.o))
    const band = (c, fill) => { g.fillStyle = fill; g.fillRect((c.x - CRANK_REACH) * 16, c.y0 * 32, (CRANK_REACH * 2 + 1) * 16, (c.y1 - c.y0 + 1) * 32) }
    if (bands) { for (const c of sim.cranks) { band(c, '#ffd2571c'); this.box(g, c.x * 16, c.y0 * 32, 16, (c.y1 - c.y0 + 1) * 32, '#ffd257', t) } return }
    if (gaps) {
      for (const o of gaps) if (see(o.x, o.y, o.w, 1)) {
        g.fillStyle = `rgba(140,240,122,${.25 + .2 * glow})`; g.fillRect(o.x * 16, o.y * 32, o.w * 16, 32)
        g.fillStyle = `rgba(190,255,170,${.5 + .4 * glow})`; g.fillRect(o.x * 16 + 2, o.y * 32 + 18, o.w * 16 - 4, 2)
        for (let i = 0; i < 4; i++) { g.fillRect(o.x * 16 + 2 + i, o.y * 32 + 18 - i, 1, 2 + i * 2); g.fillRect((o.x + o.w) * 16 - 3 - i, o.y * 32 + 18 - i, 1, 2 + i * 2) }
      }
      return
    }
    if (crank) {
      band(crank, '#ffd25722')
      for (const x of [crank.x - CRANK_REACH, crank.x + CRANK_REACH + 1]) { g.fillStyle = '#ffd25799'; g.fillRect(x * 16 - 1, crank.y0 * 32, 1, (crank.y1 - crank.y0 + 1) * 32) }
    }
    const done = new Set()
    for (const s of slots) {
      const key = s.y * W + s.x
      if (done.has(key) || !see(s.x, s.y, 1, 1)) continue
      done.add(key)
      g.fillStyle = `rgba(140,240,122,${.2 + .2 * glow})`; g.fillRect(s.x * 16 + 1, s.y * 32 + 1, 14, 30)
      g.fillStyle = `rgba(190,255,170,${.45 + .4 * glow})`; g.fillRect(s.x * 16 + 6, s.y * 32 + 4, 4, 24); g.fillRect(s.x * 16 + 4, s.y * 32 + 13, 8, 6)
    }
    for (const r of sim.rooms.values()) {
      const k = ROOMS[r.type]
      if (!k.gen && !k.power || !see(r.x, r.y, r.w, r.h)) continue
      const X = r.x * 16, Y = (r.y - r.h + 1) * 32, H = r.h * 32
      if (linked.has(r)) { g.fillStyle = `rgba(255,210,87,${.12 + .12 * glow})`; g.fillRect(X, Y, r.w * 16, H); this.box(g, X, Y, r.w * 16, H, '#ffe27a', t) }
      else if (r.net < 0) this.box(g, X, Y, r.w * 16, H, '#ff7a62', t)
    }
    // A drive rod runs along the shared level, with a gear where it meets the other end.
    for (const l of links) {
      const a = crank.x * 16 + 8, b = (crank.x < l.x0 ? l.x0 : l.x1) * 16 + (l.kind === 'crank' ? crank.x < l.x0 ? 8 : -8 : 0), y = l.y * 32 + 16
      const c = l.kind === 'gen' ? '#8cf07a' : l.kind === 'crank' ? '#ffffff' : '#ffd257'
      g.fillStyle = '#241d1c'; g.fillRect(Math.min(a, b), y - 2, Math.abs(b - a), 5)
      g.strokeStyle = c; g.lineWidth = 3; g.setLineDash([6, 3]); g.lineDashOffset = (l.kind === 'gen' ? 1 : -1) * t * 20
      g.beginPath(); g.moveTo(a, y + .5); g.lineTo(b, y + .5); g.stroke(); g.setLineDash([])
      g.fillStyle = '#241d1c'; g.fillRect(b - 9, y - 8, 18, 17); g.fillStyle = c; g.fillRect(b - 8, y - 7, 16, 15); g.drawImage(gearArt(), b - 7, y - 7)
    }
  }
  drawGhost(g, sim, t) {
    const o = this.ghost, c = o.ok ? '#8cf07a' : '#ff7a62'
    if (o.shaft) {
      if (o.link) { g.fillStyle = '#ffe27a40'; g.fillRect(o.link[0] * 16, o.linkY * 32, (o.link[1] - o.link[0]) * 16, 32) }
      g.globalAlpha = .75
      for (let y = o.y0; y <= o.y1; y++) drawShaftCell(g, o.id, o.x * 16, y * 32, y)
      if (o.id === 'stairs') for (let y = o.y0; y < o.y1; y++) drawFlight(g, o.x * 16, y * 32, y % 2)
      if (o.id === 'lift' || o.id === 'deep') drawCar(g, o.id, o.x * 16, o.y0 * 32)
      g.globalAlpha = 1
      this.box(g, o.x * 16, o.y0 * 32, o.w * 16, (o.y1 - o.y0 + 1) * 32, c, t)
      for (const y of [o.y0 * 32 - 9, (o.y1 + 1) * 32 + 1]) { g.fillStyle = '#241d1c'; g.fillRect(o.x * 16 + o.w * 8 - 9, y, 18, 8); g.fillStyle = c; g.fillRect(o.x * 16 + o.w * 8 - 8, y + 1, 16, 6); g.fillStyle = '#241d1c'; g.fillRect(o.x * 16 + o.w * 8 - 4, y + 2, 8, 1); g.fillRect(o.x * 16 + o.w * 8 - 4, y + 5, 8, 1) }
      return
    }
    if (o.corridor) { g.fillStyle = '#ffe27a40'; g.fillRect(o.corridor[0] * 16, o.y * 32, (o.corridor[1] - o.corridor[0]) * 16, 32) }
    const a = roomArt(o.id), h = o.id === 'windmill' ? 64 : o.h * 32
    g.globalAlpha = .75
    if (o.id === 'corridor') for (let i = 0; i < o.w; i++) g.drawImage(a, 16, 0, 16, 32, (o.x + i) * 16, o.y * 32, 16, 32)
    else g.drawImage(a, o.x * 16, (o.y + 1) * 32 - h, o.w * 16, h)
    g.globalAlpha = 1
    if (!o.ok) { g.fillStyle = '#ff3a2a44'; g.fillRect(o.x * 16, (o.y + 1) * 32 - h, o.w * 16, h) }
    this.box(g, o.x * 16, (o.y + 1) * 32 - h, o.w * 16, h, c, t)
  }
  float(text, x, y, color = '#ffe27a') { if (this.fx.length < 60) this.fx.push({ text, x: x * 16, y: y * 32, t: 0, color }) }
  burst(x, y, colors, n = 24, power = 1) { for (let i = 0; i < n; i++) this.fx.push({ x: x * 16, y: y * 32 + 12, vx: (Math.random() - .5) * 90 * power, vy: -Math.random() * 100 * power, t: 0, color: colors[i % colors.length], bit: 1 }) }
  effects(g, dt, ox, oy, z) {
    for (const f of this.fx) { f.t += dt; if (f.bit) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 160 * dt; g.fillStyle = f.color; g.globalAlpha = Math.max(0, 1 - f.t / 1.3); g.fillRect(f.x, f.y, 2, 2) } }
    g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0)
    g.font = `700 ${Math.round(12 * this.dpr)}px system-ui,sans-serif`; g.textAlign = 'center'; g.lineWidth = 3 * this.dpr; g.lineJoin = 'round'
    for (const f of this.fx) if (!f.bit) { g.globalAlpha = Math.min(1, 2.4 - f.t * 2); const x = f.x * z + ox, y = f.y * z + oy - f.t * 26 * this.dpr; g.strokeStyle = '#241d1c'; g.strokeText(f.text, x, y); g.fillStyle = f.color; g.fillText(f.text, x, y) }
    g.globalAlpha = 1
    this.fx = this.fx.filter(f => f.t < (f.bit ? 1.3 : 1.2))
  }
  levels(g, ox, oy, z, T, B) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'left'
    g.font = `700 ${Math.round(10 * this.dpr)}px system-ui,sans-serif`
    const step = z * LEVEL / this.dpr < 26 ? 5 : 1
    for (let y = Math.max(1, Math.floor(T / LEVEL)); y <= Math.min(D, B / LEVEL); y++) {
      if (y % step && y !== 1) continue
      const Y = oy + (y * LEVEL + 18) * z
      g.fillStyle = '#0c090bb0'; g.fillRect(0, Y - 10 * this.dpr, 20 * this.dpr, 14 * this.dpr)
      g.fillStyle = y % 5 ? '#ffffff90' : '#ffe27a'; g.fillText(y, 4 * this.dpr, Y + 1 * this.dpr)
    }
  }
}
