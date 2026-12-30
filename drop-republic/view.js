// The star map. Pictures go on a low-resolution canvas; names go on a sharp one above it.
import { ball, draw, img, TURNS } from './art.js'
import { FACTIONS, climate } from './data.js'
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

export class MapView {
  constructor(low, high, onTap) {
    this.low = low; this.high = high; this.c = low.getContext('2d'); this.h = high.getContext('2d'); this.onTap = onTap
    this.cam = { x: 0, y: 0, z: 16 }; this.pts = new Map(); this.pad = { t: 90, b: 70, l: 0, r: 0 }; this.sel = null; this.aim = null; this.leash = null; this.t = 0; this.slide = 1; this.from = new Map()
    high.addEventListener('pointerdown', e => { high.setPointerCapture?.(e.pointerId); this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); this.glide = null })
    high.addEventListener('pointermove', e => {
      const p = this.pts.get(e.pointerId); if (!p) return
      const old = [...this.pts.values()].map(q => ({ ...q })); p.x = e.clientX; p.y = e.clientY
      if (Math.hypot(p.x - p.x0, p.y - p.y0) > 9) p.moved = true
      if (this.pts.size === 1) { if (p.moved) { this.cam.x -= (p.x - old[0].x) / this.cam.z; this.cam.y -= (p.y - old[0].y) / this.cam.z } } else if (this.pts.size === 2) {
        const [a, b] = old, [u, v] = [...this.pts.values()], mx = (u.x + v.x) / 2, my = (u.y + v.y) / 2, w = this.toWorld((a.x + b.x) / 2, (a.y + b.y) / 2)
        this.cam.z = clamp(this.cam.z * Math.hypot(u.x - v.x, u.y - v.y) / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), 9, 46); u.moved = v.moved = true; this.cam.x = w.x - (mx - this.w / 2) / this.cam.z; this.cam.y = w.y - (my - this.H / 2) / this.cam.z
      }
      this.hold()
    })
    const up = e => { const p = this.pts.get(e.pointerId); this.pts.delete(e.pointerId); if (p && !p.moved && e.type === 'pointerup') this.tap(p.x, p.y) }
    high.addEventListener('pointerup', up); high.addEventListener('pointercancel', up)
    high.addEventListener('wheel', e => { e.preventDefault(); const w = this.toWorld(e.clientX, e.clientY); this.cam.z = clamp(this.cam.z * Math.exp(-e.deltaY * .0015), 9, 46); this.cam.x = w.x - (e.clientX - this.w / 2) / this.cam.z; this.cam.y = w.y - (e.clientY - this.H / 2) / this.cam.z; this.hold() }, { passive: false })
    this.resize()
  }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(3, devicePixelRatio || 1); this.w = w; this.H = h; this.d = d; this.low.width = w; this.low.height = h; this.high.width = w * d; this.high.height = h * d; if (this.S) this.hold() }
  toWorld(x, y) { return { x: this.cam.x + (x - this.w / 2) / this.cam.z, y: this.cam.y + (y - this.H / 2) / this.cam.z } }
  at(p) { return { x: (p.x - this.cam.x) * this.cam.z + this.w / 2, y: (p.y - this.cam.y) * this.cam.z + this.H / 2 } }
  hold() { if (!this.S) return; this.cam.x = clamp(this.cam.x, -2, this.S.W + 2); this.cam.y = clamp(this.cam.y, -2, this.S.H + 2) }
  open(S) { this.S = S; this.from.clear(); const iw = this.w - 50, ih = this.H - this.pad.t - this.pad.b - 60; this.cam.z = clamp(Math.min(iw / S.W, ih / S.H), 13, 30); const h = S.planets.find(p => p.owner === 0) || S.planets[0]; this.cam.x = this.cam.z * S.W <= iw + 8 ? S.W / 2 : h.x; this.cam.y = this.cam.z * S.H <= ih + 8 ? S.H / 2 - (this.pad.t - this.pad.b) / 2 / this.cam.z : h.y; this.hold() }
  // Glides so that a world sits in the free part of the screen, `cover` pixels of which are under a panel.
  look(p, cover = 0, side = 0) { const z = Math.max(this.cam.z, 17); this.glide = { x: p.x + side / 2 / z, y: p.y + (cover - this.pad.t) / 2 / z, z } }
  radius(p) { return Math.round(clamp((6.5 + p.size / 13) * (this.cam.z / 17) ** .6, 6, 30)) }
  tap(x, y) {
    let best = null, top = 34
    for (const p of this.S.planets) { const q = this.at(p), d = Math.hypot(q.x - x, q.y - y) - this.radius(p) * .5; if (d < top) { top = d; best = p } }
    if (!best) for (const f of this.S.fleets) if (f.at == null && (f.owner === 0 || this.S.visible(f))) { const q = this.at(f), d = Math.hypot(q.x - x, q.y - y); if (d < 26 && d < top) { top = d; best = f } }
    this.onTap(best)
  }
  remember() { this.from = new Map(this.S.fleets.filter(f => f.at == null || true).map(f => [f.id, { x: f.x, y: f.y }])); this.slide = 0 }
  draw(dt) {
    const S = this.S; if (!S) return
    this.t += dt; this.slide = Math.min(1, this.slide + dt * 1.7)
    if (this.glide) { const g = this.glide, k = 1 - Math.exp(-dt * 9); this.cam.x += (g.x - this.cam.x) * k; this.cam.y += (g.y - this.cam.y) * k; this.cam.z += (g.z - this.cam.z) * k; if (Math.hypot(g.x - this.cam.x, g.y - this.cam.y) < .03) this.glide = null }
    const c = this.c, h = this.h, w = this.w, H = this.H, z = this.cam.z
    const N = img('neb-sky'), ox = -(((this.cam.x * z * .35) % 512 + 512) % 512 | 0), oy = -(((this.cam.y * z * .35) % 512 + 512) % 512 | 0)
    for (let x = ox; x < w; x += 512) for (let y = oy; y < H; y += 512) c.drawImage(N, x, y)
    h.setTransform(this.d, 0, 0, this.d, 0, 0); h.clearRect(0, 0, w, H); h.textAlign = 'center'; h.lineJoin = 'round'
    const text = (s, x, y, col, size = 15) => { h.font = `${size}px Jersey, sans-serif`; h.lineWidth = 3; h.strokeStyle = '#060a14'; h.strokeText(s, x, y); h.fillStyle = col; h.fillText(s, x, y) }
    const A = this.aim
    // Range of the fleet being ordered about.
    if (A?.range) { h.save(); h.beginPath(); for (const p of S.planets) if (p.owner === 0) { const q = this.at(p); h.moveTo(q.x + A.range * z, q.y); h.arc(q.x, q.y, A.range * z, 0, 7) } h.fillStyle = '#5b9bd61c'; h.fill('nonzero'); h.restore() }
    const dash = (a, b, col, off = 0) => { h.strokeStyle = col; h.lineWidth = 2; h.setLineDash([5, 5]); h.lineDashOffset = -off; h.beginPath(); h.moveTo(a.x, a.y); h.lineTo(b.x, b.y); h.stroke(); h.setLineDash([]) }
    const flying = S.fleets.filter(f => f.at == null && (f.owner === 0 || S.visible(f)))
    const pos = f => { const o = this.from.get(f.id); if (!o || this.slide >= 1) return this.at(f); const k = 1 - (1 - this.slide) ** 2; return this.at({ x: o.x + (f.x - o.x) * k, y: o.y + (f.y - o.y) * k }) }
    for (const f of flying) if (f.owner === 0) dash(pos(f), this.at(S.planet(f.to)), '#5b9bd6aa', this.t * 14)
    // A trip in range is drawn from the fleet; one that is not, from the colony it falls short of.
    const tape = (a, b, d, col, off) => { const u = this.at(a), v = this.at(b); dash(u, v, col, off); return () => text(d.toFixed(1) + ' ly', (u.x + v.x) / 2, (u.y + v.y) / 2 + 5, col, 16) }
    const label = A?.from && A.to ? A.ok || !A.near ? tape(A.from, A.to, Math.hypot(A.from.x - A.to.x, A.from.y - A.to.y), A.ok ? '#8fd06a' : '#ff7a63', this.t * 22) : tape(A.near.p, A.to, A.near.d, '#ff7a63', 0) : !A && this.leash ? tape(this.leash.from, this.leash.to, this.leash.d, '#c3ccd8', 0) : null
    const spin = this.t / 26
    const names = []
    for (const p of [...S.planets].sort((a, b) => a.y - b.y)) {
      const q = this.at(p), r = this.radius(p); if (q.x < -50 || q.x > w + 50 || q.y < -50 || q.y > H + 50) continue
      const x = Math.round(q.x), y = Math.round(q.y), s = S.seen[p.id]
      if (this.sel === p.id) { h.strokeStyle = '#f0bf4a'; h.lineWidth = 2; const k = r + 7 + Math.sin(this.t * 5) * 1.5; for (let i = 0; i < 4; i++) { h.beginPath(); h.arc(x, y, k, i * 1.571 + .4, i * 1.571 + 1.17); h.stroke() } }
      if (!s) { c.fillStyle = '#0d1524'; c.beginPath(); c.arc(x, y, r - 2, 0, 7); c.fill(); c.strokeStyle = '#51617a'; c.stroke(); text('?', x, y + 6, '#8b9bb4', 18); if (A?.can && !A.can(p)) { c.fillStyle = '#04060f99'; c.beginPath(); c.arc(x, y, r + 1, 0, 7); c.fill() } continue }
      c.drawImage(ball(climate({ ...p, t: s.t }), r, spin + p.id * .137), x - r, y - r)
      if (A?.can && !A.can(p)) { c.fillStyle = '#04060fa8'; c.beginPath(); c.arc(x, y, r + 1, 0, 7); c.fill() }
      const F = s.owner >= 0 ? FACTIONS[S.players[s.owner].f] : null
      if (F) { const n = s.pop > 60 ? 2 : s.pop > 24 ? 1 : 0, k = r < 11 ? 0 : Math.min(n, r < 15 ? 1 : 2); draw(c, `hat.${S.players[s.owner].f}.${k}`, x - r * .12, y - r * .62) } else { const v = S.hab(p, 0); h.strokeStyle = v > .5 ? '#8fd06acc' : v > .15 ? '#f0bf4acc' : '#ff7a6377'; h.lineWidth = 1.5; h.beginPath(); h.arc(x, y, r + 3.5, .5, 2.64); h.stroke() }
      if (p.mark) { h.fillStyle = '#f0bf4a'; h.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .628 - 1.571, k = i % 2 ? 3.4 : 8; h[i ? 'lineTo' : 'moveTo'](x + r + 6 + Math.cos(a) * k, y - r - 2 + Math.sin(a) * k) } h.closePath(); h.strokeStyle = '#060a14'; h.lineWidth = 3; h.stroke(); h.fill() }
      if (z > 11.5 || s.owner === 0) names.push({ p, x, r, y, col: F ? F.color : '#c3ccd8', own: s.owner === 0 })
      if (s.owner === 0 && S.blockaded(p) && this.t % 1 < .6) text('BLOCKADED', x, y - r - 12, '#ff7a63', 14)
      // Ships in orbit: ours as they are, theirs as last seen.
      const here = [...S.fleets.filter(f => f.at === p.id && f.owner === 0).map(f => ({ o: 0, n: f.ships.length, troops: f.troops })), ...(s.fleets || []).map(f => ({ o: f.owner, n: Object.values(f.ships).reduce((a, b) => a + b, 0) }))]
      here.forEach((f, i) => { const fx = x + r + 9, fy = y - 2 + i * 15; draw(c, `${S.players[f.o].f}.d2`, fx, fy); if (f.n > 1) { h.textAlign = 'left'; text(f.n, fx + 9, fy + 6, FACTIONS[S.players[f.o].f].color, 14); h.textAlign = 'center' } })
    }
    // Names go under their world, or above it when a neighbour got there first.
    const put = [], size = z > 22 ? 17 : 15; h.font = `${size}px Jersey, sans-serif`
    for (const n of names.sort((a, b) => (b.p.id === this.sel) - (a.p.id === this.sel) || b.own - a.own || a.p.id - b.p.id)) {
      const w2 = h.measureText(n.p.name).width / 2 + 2, hit = y => put.some(o => Math.abs(o.x - n.x) < o.w + w2 && Math.abs(o.y - y) < size - 2), low = n.y + n.r + 14
      const y = [low, n.y - n.r - 9, low + 13].find(y => !hit(y)) ?? low
      put.push({ x: n.x, y, w: w2 }); text(n.p.name, n.x, y, n.col, size)
    }
    label?.()
    for (const f of flying) { const q = pos(f), d = S.planet(f.to), a = Math.atan2(-(d.y - f.y), d.x - f.x), k = ((Math.round(a / Math.PI * 8) % 16) + 16) % 16; draw(c, `${S.players[f.owner].f}.d${k}`, q.x, q.y); if (f.ships.length > 1) text(f.ships.length, q.x + 14, q.y + 5, FACTIONS[S.players[f.owner].f].color, 14); if (this.selFleet === f.id) { h.strokeStyle = '#f0bf4a'; h.lineWidth = 2; h.beginPath(); h.arc(q.x, q.y, 16, 0, 7); h.stroke() } }
  }
}
