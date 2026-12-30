// Draws a battle at 320 pixels across, as nature intended, or wider when the phone is on its side.
// The battle itself runs in battle.js, on a field always 320 wide.
import { draw, ball, img, land, canvas, paintBall } from './art.js'
import { STEP } from './battle.js'
import { sfx } from './sound.js'
const lerp = (a, b, k) => a + (b - a) * k
const HZ = 290   // the horizon's row in the land pictures

export class Stage {
  constructor(cv, battle, { factions, climate, mine, onPick }) {
    Object.assign(this, { cv, b: battle, f: factions, climate, mine, onPick }); this.c = cv.getContext('2d'); this.acc = 0; this.heard = new WeakSet(); this.bits = []; this.shake = 0; this.t = 0
    this.space = battle.type === 'space'; this.ready = this.space ? Promise.resolve() : land(climate).then(i => this.back = i)
    if (this.space) { this.R = 118; this.disc = canvas(this.R * 2, this.R * 2); this.dx = this.disc.getContext('2d'); this.dd = this.dx.createImageData(this.R * 2, this.R * 2) }
    cv.onpointerdown = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320, y = this.unY((e.clientY - r.top) / r.height * this.h); this.pick(x, y) }
    this.resize()
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), a = Math.max(.2, r.width / Math.max(1, r.height)); this.h = Math.max(240, Math.round(320 / a)); this.w = Math.max(320, Math.round(this.h * a)); this.cv.width = this.w; this.cv.height = this.h
    const px = n => Math.round(n * this.h / Math.max(1, r.height)); this.hz = Math.min(HZ, Math.round(this.h * (this.w > 320 ? .3 : .4)))   // the buttons are sized in screen pixels, so the margins are too
    this.m = this.space ? [px(70), px(95)] : [this.hz + 16, px(112)]
  }
  X(x) { return x * this.w / 320 }
  Y(y) { return this.space ? this.m[0] + y / 200 * (this.h - this.m[0] - this.m[1]) : this.m[0] + y / 110 * (this.h - this.m[0] - this.m[1]) }
  unY(p) { return (p - this.m[0]) / (this.h - this.m[0] - this.m[1]) * (this.space ? 200 : 110) }
  pick(x, y) {
    if (this.mine < 0) return
    if (this.space) { let best = null, top = 34; for (const u of this.b.live(1 - this.mine)) { const d = Math.hypot(this.X(u.x - x), this.Y(u.y) - this.Y(y)); if (d < top) { top = d; best = u } } this.onPick({ x, y, unit: best }) } else this.onPick({ x, y: Math.max(4, Math.min(106, y)) })
  }
  tick(dt, speed) {
    this.t += dt; this.acc += dt * speed
    while (this.acc >= STEP) { for (const u of this.b.units) { u.ox = u.x; u.oy = u.y } for (const s of this.b.shots) { s.ox = s.x; s.oy = s.y } this.b.step(); this.acc -= STEP; this.listen(); if (this.b.over) { this.acc = 0; break } }
    this.draw(this.acc / STEP)
  }
  listen() {
    const b = this.b, seen = this.heard, pan = x => (x / 160 - 1) * .6
    for (const s of b.shots) if (!seen.has(s)) { seen.add(s); const p = pan(s.sx ?? s.x); s.k === 'shell' ? sfx('shell', .3, p, .9 + Math.random() * .25) : s.k === 'beam' ? sfx('beam', .4, p) : s.k === 'spit' ? sfx('spit', .4, p, .85 + Math.random() * .3) : s.k === 'plasma' ? sfx('plasma', .6, p) : s.k === 'nuke' ? sfx('launch', .8, p) : s.k === 'tracer' ? sfx('rifle', .3, p, .9 + Math.random() * .2) : s.k === 'rocket' ? sfx('rocket', .5, p) : s.k === 'flame' ? sfx('flame', .4, p) : s.k === 'strike' && sfx('alarm', .5) }
    for (const f of b.fx) if (!seen.has(f)) {
      seen.add(f); const p = pan(f.x)
      if (f.k === 'nuke') { sfx('nuke', 1, p); this.shake = 9; this.flash = 1 } else if (f.k === 'land') { sfx('land', .4, p, .9 + Math.random() * .3); this.dust(f.x, f.y, 5) } else if (f.k === 'plasma' || f.k === 'boom') sfx('boom', .5, p)
      else if (f.k === 'die') { const bug = this.f[f.u.side].kind === 'bug'; if (this.space) { sfx('boom', f.u.k === 'dread' ? 1 : .6, p, f.u.k === 'dread' ? .7 : 1); this.shake = Math.max(this.shake, f.u.k === 'dread' ? 6 : 2) } else if (bug) sfx(f.u.k === 'warrior' ? 'screech' : 'roar', .35, p, .85 + Math.random() * .3); this.burst(f.x, f.y, bug) }
    }
    for (const u of b.units) if (u.k === 'warrior' && u.fired === b.t) sfx('claw', .3, pan(u.x))
  }
  burst(x, y, bug) { for (let i = 0; i < (this.space ? 9 : 5); i++) this.bits.push({ x: this.X(x), y: this.Y(y) - (this.space ? 0 : 8), vx: (Math.random() - .5) * 60, vy: (Math.random() - .7) * 55, t: .5 + Math.random() * .5, c: bug ? ['#b8ff5a', '#6fae2e', '#d8c08a'][i % 3] : ['#ffc86a', '#ff7a3a', '#8d97a0'][i % 3], g: this.space ? 0 : 120 }) }
  dust(x, y, n) { for (let i = 0; i < n; i++) this.bits.push({ x: this.X(x), y: this.Y(y), vx: (Math.random() - .5) * 50, vy: -Math.random() * 26, t: .45, c: '#d8c8a8', g: 60 }) }
  draw(k) {
    const c = this.c, b = this.b, w = this.w, h = this.h
    c.setTransform(1, 0, 0, 1, 0, 0); if (this.shake > .3) { c.translate(Math.round((Math.random() - .5) * this.shake), Math.round((Math.random() - .5) * this.shake)); this.shake *= .88 }
    this.space ? this.sky(c, w, h) : this.field(c, w, h)
    const at = u => ({ x: this.X(lerp(u.ox ?? u.x, u.x, k)), y: this.Y(lerp(u.oy ?? u.y, u.y, k)) })
    this.space ? this.fleet(c, at) : this.army(c, at)
    for (const s of b.shots) this.shot(c, s, at(s))
    for (const f of b.fx) this.boom(c, f)
    for (const p of this.bits) { p.t -= 1 / 60; p.x += p.vx / 60; p.y += p.vy / 60; p.vy += p.g / 60; c.fillStyle = p.c; c.fillRect(Math.round(p.x), Math.round(p.y), 2, 2) } this.bits = this.bits.filter(p => p.t > 0)
    if (this.flash > .05) { c.globalAlpha = this.flash * .75; c.fillStyle = '#fffbe8'; c.fillRect(-9, -9, w + 18, h + 18); c.globalAlpha = 1; this.flash *= .82 }
  }
  sky(c, w, h) {
    const n = img(this.f[1].kind === 'bug' ? 'neb-ember' : 'neb-sky'), o = this.t * 5 % 512 | 0; for (let y = 0; y < h; y += 512) for (let x = -o; x < w; x += 512) c.drawImage(n, x, y)
    if (!this.lastDisc || this.t - this.lastDisc > .12) { this.lastDisc = this.t; paintBall(this.dd.data, this.R, this.climate, this.t / 90); this.dx.putImageData(this.dd, 0, 0) }
    c.drawImage(this.disc, w - 94, Math.round(h * .5 - this.R + 30))
  }
  fleet(c, at) {
    const b = this.b, fo = b.focus && b.units.find(u => u.id === b.focus.id)
    for (const u of b.units) {
      if (u.hp <= 0 || u.gone) continue
      const p = at(u), y = p.y + Math.sin(this.t * 1.6 + u.bob) * 1.5
      if (u.battery) { draw(c, 'icon.battery', p.x - 4, y, true); this.bar(c, p.x - 4, y + 17, 26, u) } else { draw(c, `${this.f[u.side].f}.${u.k}`, p.x, y, u.side === 1 !== !!u.leaving); this.bar(c, p.x, y + (u.k === 'dread' ? 21 : 15), u.k === 'dread' ? 34 : 18, u) }
      if (b.t - (u.hit ?? -9) < .12) { c.strokeStyle = '#a8e4ff'; c.beginPath(); c.ellipse(p.x, y, u.k === 'dread' ? 40 : 22, u.k === 'dread' ? 20 : 13, 0, 0, 7); c.stroke() }
      if (fo === u) { c.strokeStyle = '#ff5a3c'; const r = 18 + Math.sin(this.t * 9) * 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(p.x, y, r, i * 1.571 + .3, i * 1.571 + 1.27); c.stroke() } }
    }
  }
  bar(c, x, y, w, u) { const f = u.hp / u.max; if (f >= 1) return; x = Math.round(x - w / 2); y = Math.round(y); c.fillStyle = '#060a14'; c.fillRect(x - 1, y - 1, w + 2, 4); c.fillStyle = f > .5 ? '#8fd06a' : f > .25 ? '#f0bf4a' : '#ff5a3c'; c.fillRect(x, y, Math.max(1, Math.round(w * f)), 2) }
  field(c, w, h) { if (!this.back) { c.fillStyle = '#222'; c.fillRect(0, 0, w, h); return } 
    // The picture is one phone wide; either side of it stands its mirror image.
    const dy = this.hz - HZ, x0 = Math.round((w - 320) / 2), strip = () => { c.drawImage(this.back, 0, dy); if (dy + 760 < h) c.drawImage(this.back, 0, 759, 320, 1, 0, dy + 759, 320, h - dy - 759) }
    for (let i = -Math.ceil(x0 / 320); i <= Math.ceil(x0 / 320); i++) { c.save(); c.translate(x0 + i * 320 + (i % 2 ? 320 : 0), 0); if (i % 2) c.scale(-1, 1); strip(); c.restore() }
  }
  army(c, at) {
    const b = this.b, list = b.units.filter(u => !u.gone).sort((p, q) => (p.hp > 0) - (q.hp > 0) || p.y - q.y)
    for (const u of list) {
      const p = at(u), f = this.f[u.side].f, flip = u.face < 0, n = `${f}.${u.k}.`, x = p.x; let y = p.y
      if (u.falling > 0) { const z = u.falling * 190; c.fillStyle = '#0006'; c.beginPath(); c.ellipse(x, y, 5, 2, 0, 0, 7); c.fill(); if (y - z > -30) { c.fillStyle = '#ffb45a88'; c.fillRect(Math.round(x) - 1, Math.round(y - z - 34), 2, 26); draw(c, 'capsule', x, y - z) } continue }
      if (u.hp <= 0) { const a = b.t - u.died; if (a > 7) continue; if (a > 5) c.globalAlpha = 1 - (a - 5) / 2; draw(c, n + 'die' + Math.min(2, a * 7 | 0), x, y, flip); c.globalAlpha = 1; continue }
      c.fillStyle = '#0005'; c.beginPath(); c.ellipse(x, y, u.k === 'brain' ? 20 : u.slots > 1 ? 11 : 7, u.slots > 1 ? 4 : 2.5, 0, 0, 7); c.fill()
      const since = b.t - (u.fired ?? -9), pose = since < .35 && u.k !== 'brain' ? 'shoot' + (since < .17 ? 1 : 0) : u.moving || u.k === 'brain' ? 'run' + ((b.t * (u.k === 'brain' ? 4 : 11) + u.id) % 6 | 0) : 'shoot0'
      // Troopers bound over the ground on their jets while they run.
      if (u.moving && (u.k === 'trooper' || u.k === 'marauder')) { const j = (b.t * .55 + u.id * .37) % 1; if (j < .4) { y -= Math.sin(j / .4 * Math.PI) * 17; c.fillStyle = '#9fe0ff'; c.fillRect(Math.round(x - (flip ? -5 : 7)), Math.round(y - 8), 2, 6 + Math.random() * 4); draw(c, n + 'drop0', x, y, flip); continue } }
      draw(c, n + pose, x, y, flip); if (u.k === 'brain') this.bar(c, x, y - 32, 40, u)
    }
  }
  shot(c, s, p) {
    s = { ...s, sx: this.X(s.sx ?? 0), tx: this.X(s.tx) }
    const x = Math.round(p.x), y = Math.round(p.y), lift = this.space ? 0 : -13, sy = this.Y(s.sy ?? 0) + lift, ty = this.Y(s.ty) + lift, f = Math.min(1, (this.b.t - s.t) / s.life)
    if (s.k === 'beam') { c.strokeStyle = s.side ? '#ff9a5a' : '#8fe0ff'; c.lineWidth = f < .5 ? 2 : 1; c.beginPath(); c.moveTo(s.sx, sy); c.lineTo(s.tx, ty); c.stroke(); c.lineWidth = 1; return }
    if (s.k === 'tracer') { c.strokeStyle = s.side ? '#ffb0ff' : '#ffe48a'; c.beginPath(); const a = Math.random() * .6; c.moveTo(lerp(s.sx, s.tx, a), lerp(sy, ty, a)); c.lineTo(lerp(s.sx, s.tx, a + .3), lerp(sy, ty, a + .3)); c.stroke(); return }
    if (s.k === 'strike') { const r = 24; c.strokeStyle = this.t % .2 < .1 ? '#ff5a3c' : '#ffe48a'; c.beginPath(); c.ellipse(s.tx, this.Y(s.ty), r * (1.5 - f * .5), r * .42 * (1.5 - f * .5), 0, 0, 7); c.stroke(); if (f > .72) { c.fillStyle = '#fff6c8'; c.fillRect(s.tx - 2, -9, 4, this.Y(s.ty) + 9); c.fillStyle = '#ffb45a88'; c.fillRect(s.tx - 5, -9, 10, this.Y(s.ty) + 9) } return }
    if (s.k === 'nuke') { c.fillStyle = '#ffb45a'; c.fillRect(x - 7, y, 6, 2); c.fillStyle = '#fff'; c.fillRect(x - 2, y - 1, 6, 3); c.fillStyle = '#d23c30'; c.fillRect(x + 3, y - 1, 2, 3); return }
    const arc = s.k === 'plasma' && !this.space ? Math.sin(f * Math.PI) * -54 : 0
    if (s.k === 'plasma') { c.fillStyle = '#3fc23c'; c.beginPath(); c.arc(x, y + lift + arc, 5, 0, 7); c.fill(); c.fillStyle = '#e8ffb0'; c.beginPath(); c.arc(x, y + lift + arc, 2.5, 0, 7); c.fill(); return }
    if (s.k === 'flame') { for (let i = 0; i < 4; i++) { const a = f * Math.random(); c.fillStyle = ['#ffe27a', '#f79a2c', '#c4441c'][i % 3]; const r = 2 + a * 4; c.fillRect(lerp(s.sx, s.tx, a) - r / 2, lerp(sy, ty, a) - r / 2 + (Math.random() - .5) * 6, r, r) } return }
    if (s.k === 'rocket') { c.fillStyle = '#ffd27a'; c.fillRect(x - 3, y + lift, 6, 2); return }
    const dx = Math.sign(s.tx - s.sx) || 1; c.fillStyle = s.k === 'spit' ? '#b8ff5a' : s.side ? '#ffc86a' : '#9fe4ff'; c.fillRect(x - 3, y, 7, 2); c.fillStyle = '#fff'; c.fillRect(x + dx * 2, y, 2, 2)
  }
  boom(c, f) {
    const a = this.b.t - f.t, y = this.Y(f.y), X = this.X(f.x); let name, n, d
    if (f.k === 'nuke') [name, n, d] = ['nuke', 14, 1.1]; else if (f.k === 'plasma') [name, n, d] = ['plasma', 8, .5]; else if (f.k === 'boom') [name, n, d] = ['boom', 9, .5]; else if (f.k === 'die' && (this.space || f.u?.k === 'tank' || f.u?.k === 'marauder')) [name, n, d] = ['boom', 9, .7]; else if (f.k === 'hit' && this.space) { if (a < .1) { c.fillStyle = '#fff3c0'; c.fillRect(X - 2, y - 2, 4, 4) } return } else return
    if (a < d) draw(c, name + Math.min(n - 1, a / d * n | 0), X, y - (this.space ? 0 : name === 'nuke' ? 22 : 8), false, this.space && f.u?.k === 'dread' ? 2 : 1)
  }
}
