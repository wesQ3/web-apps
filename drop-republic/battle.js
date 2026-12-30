// Real-time battles, stepped by whoever owns them: the screen at 60 fps, or the simulation in a tight loop.
// Both kinds share a 320-wide field. No DOM in here.
export const FIELD = 320
export const STEP = 1 / 15
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

class Battle {
  constructor(rand) { this.rand = rand; this.t = 0; this.over = false; this.winner = -1; this.units = []; this.shots = []; this.fx = []; this.focus = null; this.nextId = 1 }
  r(a, b) { return a + this.rand() * (b - a) }
  live(side) { return this.units.filter(u => u.side === side && u.hp > 0 && !u.gone) }
  finish(winner) { if (this.over) return; this.over = true; this.winner = winner }
  run() { while (!this.over) this.step(); return this }
  // Where a blast would do most good against `side`.
  bestSpot(side, radius) {
    let best = null, top = 0
    const list = this.live(side)
    for (const u of list) { let n = 0; for (const v of list) if (dist(u, v) < radius) n += Math.min(v.hp, this.blast); if (n > top) { top = n; best = u } }
    return best && { x: best.x, y: best.y, value: top }
  }
  hurt(u, dmg) {
    if (u.hp <= 0 || u.gone) return
    u.hp -= dmg; u.hit = this.t
    if (u.hp <= 0) { u.hp = 0; u.died = this.t; this.fx.push({ k: 'die', x: u.x, y: u.y, t: this.t, u }) }
  }
  explode(x, y, radius, dmg, side, k) {
    this.fx.push({ k, x, y, r: radius, t: this.t })
    for (const u of this.units) { if (u.side !== side || u.falling > 0) continue; const d = dist(u, { x, y }); if (d < radius) this.hurt(u, dmg * (1 - .5 * d / radius)) }
  }
}

// ---------- in orbit ----------
// a attacks from the left, b holds the right. Each side: { kind, ships:[{ref,k,hp,max,gun,speed}], nukes, auto }.
export class SpaceBattle extends Battle {
  constructor({ rand, a, b, battery = null, guns = [1, 1] }) {
    super(rand)
    this.type = 'space'; this.H = 200; this.sides = [a, b]; this.flee = [0, 0]; this.blast = 46 * Math.max(...guns); this.power = guns
    this.nukes = [a.nukes || 0, b.nukes || 0]
    for (const [side, s] of this.sides.entries()) {
      const n = s.ships.length
      s.ships.forEach((q, i) => {
        const col = i % 3, row = (i + .5) / n
        this.units.push({ id: this.nextId++, side, k: q.k, ref: q.ref, hp: q.hp, max: q.max, gun: q.gun, speed: 12 + q.speed * 3, x: side ? 300 - col * 26 : 20 + col * 26, y: 22 + row * 156 + this.r(-6, 6), cd: this.r(.8, 1.6) * (n && q.speed >= Math.max(0, ...this.sides[1 - side].ships.map(z => z.speed)) ? .45 : 1), bob: this.r(0, 6.28), range: q.k === 'dread' ? 165 : q.k === 'fort' ? 170 : q.k === 'destroyer' ? 140 : 115, home: 0 })
      })
    }
    if (battery) this.units.push({ id: this.nextId++, side: 1, k: 'battery', battery: true, hp: battery.hp, max: battery.max, gun: battery.gun, speed: 0, x: 306, y: 100, cd: 1.5, bob: 0, range: 400, plasma: b.kind === 'bug' })
  }
  target(u) {
    if (this.focus && u.side === this.focus.by) { const f = this.units.find(v => v.id === this.focus.id && v.hp > 0 && !v.gone); if (f) return f; this.focus = null }
    let best = null, top = 1e9
    for (const v of this.units) {
      if (v.side === u.side || v.hp <= 0 || v.gone) continue
      const d = dist(u, v) + (v.gun ? 0 : 70) + (v.battery ? 40 : 0) + (v.id * 7 + u.id * 13) % 40
      if (d < top) { top = d; best = v }
    }
    return best
  }
  order(side, what, arg) {
    if (what === 'focus') this.focus = { by: side, id: arg }
    if (what === 'withdraw' && !this.flee[side]) this.flee[side] = this.t || .01
    if (what === 'nuke' && this.nukes[side] > 0 && !this.flee[side]) {
      const spot = arg || this.bestSpot(1 - side, 30), from = this.live(side).filter(u => u.gun).sort((p, q) => q.max - p.max)[0]
      if (!spot || !from) return false
      this.nukes[side]--
      this.shots.push({ k: 'nuke', side, x: from.x, y: from.y, sx: from.x, sy: from.y, tx: spot.x, ty: spot.y, t: this.t, life: 1.1, dmg: 46 * this.power[side] })
      return true
    }
  }
  step(dt = STEP) {
    if (this.over) return
    this.t += dt
    for (const side of [0, 1]) if (this.sides[side].auto && this.nukes[side] > 0 && this.t > 3.5 && (this.nukeAt?.[side] || 0) < this.t) {
      const s = this.bestSpot(1 - side, 30); (this.nukeAt ||= [0, 0])[side] = this.t + 2.5
      if (s && s.value > 30 * this.power[side]) this.order(side, 'nuke', s)
    }
    for (const u of this.units) {
      if (u.hp <= 0 || u.gone) continue
      const dir = u.side ? -1 : 1
      if (this.flee[u.side] && u.speed) { u.x -= dir * (u.speed * 2.6) * dt; u.leaving = true; if (this.t - this.flee[u.side] > 3 || u.x < -20 || u.x > 340) u.gone = true; continue }
      const v = this.target(u)
      if (!v) continue
      const d = dist(u, v)
      if (u.speed) {
        // Close to three quarters of gun range, then hold the line and weave.
        const want = u.gun ? u.range * .75 : 190
        const go = d > want ? 1 : d < want * .7 ? -.5 : 0
        u.x = clamp(u.x + dir * go * u.speed * dt, 8, 312)
        u.y = clamp(u.y + Math.sin(this.t * .9 + u.bob) * 5 * dt + (d > want ? Math.sign(v.y - u.y) * u.speed * .25 * dt : 0), 14, this.H - 14)
      }
      u.cd -= dt
      if (u.gun && u.cd <= 0 && d < u.range) {
        const quick = u.k === 'frigate'
        u.cd = (quick ? 1 : u.battery ? 2.2 : 1.7) * this.r(.85, 1.15)
        const dmg = u.gun * (quick ? .6 : u.battery ? 1.3 : 1) * this.r(.75, 1.25), hit = this.rand() < (v.k === 'scout' || v.k === 'frigate' ? .76 : .9)
        const life = clamp(d / 260, .12, 1)
        this.shots.push({ k: u.plasma ? 'plasma' : this.sides[u.side].kind === 'bug' ? 'spit' : u.k === 'dread' ? 'beam' : 'shell', side: u.side, x: u.x, y: u.y, sx: u.x + dir * 8, sy: u.y, tx: v.x + (hit ? 0 : this.r(-20, 20)), ty: v.y + (hit ? this.r(-2, 2) : 16 * (this.rand() < .5 ? -1 : 1)), t: this.t, life: u.plasma ? life * 1.6 : life, dmg, at: hit ? v : null })
        u.fired = this.t
      }
    }
    for (const s of this.shots) {
      const f = (this.t - s.t) / s.life
      s.x = s.sx + (s.tx - s.sx) * f; s.y = s.sy + (s.ty - s.sy) * f
      if (f < 1) continue
      s.done = true
      if (s.k === 'nuke') this.explode(s.tx, s.ty, 32, s.dmg, 1 - s.side, 'nuke')
      else if (s.k === 'plasma') this.explode(s.tx, s.ty, 15, s.dmg, 1 - s.side, 'plasma')
      else if (s.at) { this.hurt(s.at, s.dmg); this.fx.push({ k: 'hit', x: s.tx, y: s.ty, t: this.t }) }
    }
    this.shots = this.shots.filter(s => !s.done); this.fx = this.fx.filter(f => this.t - f.t < 1.6)
    const n = [this.live(0), this.live(1)]
    if (!n[0].length || !n[1].length) { this.tail = (this.tail || 0) + dt; if (this.tail > 1.2) this.finish(n[0].length ? 0 : n[1].length ? 1 : -1) }
    else if (this.t > 80 || (!n[0].some(u => u.gun) && !n[1].some(u => u.gun))) this.finish(1)
  }
}

// ---------- on the ground ----------
export const TROOPS = {
  trooper: { hp: 20, dps: 5, range: 74, speed: 21, slots: 1 }, marauder: { hp: 66, dps: 14, range: 96, speed: 15, slots: 3 },
  warrior: { hp: 25, dps: 9.5, range: 9, speed: 35, slots: 1 }, spitter: { hp: 48, dps: 11, range: 48, speed: 19, slots: 2 }, caster: { hp: 60, dps: 15, range: 165, speed: 5, slots: 3 },
  militia: { hp: 18, dps: 4.8, range: 72, speed: 20, slots: 1 }, tank: { hp: 74, dps: 14, range: 104, speed: 13, slots: 3 },
}
const ARMY = { republic: ['trooper', 'trooper', 'trooper', 'marauder', 'trooper', 'trooper'], bug: ['warrior', 'warrior', 'warrior', 'spitter', 'warrior', 'warrior', 'caster'], rebel: ['militia', 'militia', 'militia', 'tank', 'militia', 'militia'] }
export const SQUAD = 3   // figures on the field for one regiment
const MAX_FIELD = 34

// a drops, b defends. Each: { kind, regs, militia, lift, auto }
export class GroundBattle extends Battle {
  constructor({ rand, a, b, strikes = 0, strikeLift = 1, brain = false }) {
    super(rand)
    this.type = 'ground'; this.H = 110; this.sides = [a, b]; this.strikes = strikes; this.blast = 42 * strikeLift; this.leaving = 0; this.saved = 0
    this.pool = [this.muster(a), this.muster(b)]
    this.total = this.pool.map(p => p.reduce((n, q) => n + q.slots, 0))
    this.gone = 0
    if (brain) this.units.push({ id: this.nextId++, side: 1, k: 'brain', hp: 240 * b.lift, max: 240 * b.lift, dps: 0, range: 0, speed: 0, x: 300, y: 55, cd: 1, slots: 0 })
    this.deploy(0); this.deploy(1)
  }
  muster(s) {
    const out = [], line = ARMY[s.kind], add = (slots, q) => { for (let i = 0; slots > 0; i++) { let k = line[i % line.length]; if (TROOPS[k].slots > slots) k = line[0]; out.push({ k, q, slots: TROOPS[k].slots }); slots -= TROOPS[k].slots } }
    add(Math.round(s.regs * SQUAD), 1); if (s.militia) add(Math.round(s.militia * SQUAD), .62)
    return out
  }
  deploy(side) {
    const s = this.sides[side]
    let room = MAX_FIELD - this.live(side).length
    while (room-- > 0 && this.pool[side].length) {
      const { k, q, slots } = this.pool[side].shift(), T = TROOPS[k], f = s.lift * q * (side ? 1.08 : 1)
      const x = side ? k === 'caster' ? this.r(270, 312) : this.r(190, 300) : this.r(14, 100)
      this.units.push({ id: this.nextId++, side, k, q, slots, hp: T.hp * f, max: T.hp * f, dps: T.dps * f, range: T.range * this.r(.72, 1.15), speed: T.speed * this.r(.9, 1.1), x: side && this.t > 1 ? 316 : x, y: this.r(6, this.H - 6), cd: this.r(.2, 1), falling: side ? 0 : this.r(.9, 2.6), face: side ? -1 : 1 })
    }
  }
  order(side, what, arg) {
    if (what === 'strike' && this.strikes > 0 && !this.leaving) {
      const p = arg || this.bestSpot(1, 26); if (!p) return false
      this.strikes--; this.shots.push({ k: 'strike', side: 0, tx: p.x, ty: p.y, x: p.x, y: p.y, t: this.t, life: .9 }); return true
    }
    if (what === 'withdraw' && !this.leaving && this.t > 2.6) { this.leaving = this.t; return true }
  }
  step(dt = STEP) {
    if (this.over) return
    this.t += dt
    if (this.sides[0].auto && this.strikes > 0 && this.t > 3 && (this.strikeAt || 0) < this.t) { const s = this.bestSpot(1, 26); this.strikeAt = this.t + 2; if (s && s.value > this.blast * 1.4) this.order(0, 'strike', s) }
    this.deployAt = (this.deployAt || 1.5) - dt
    if (this.deployAt <= 0) { this.deployAt = 1.5; if (!this.leaving) this.deploy(0); this.deploy(1) }
    for (const u of this.units) {
      if (u.hp <= 0 || u.gone) continue
      if (u.falling > 0) { u.falling -= dt; if (u.falling <= 0) this.fx.push({ k: 'land', x: u.x, y: u.y, t: this.t }); continue }
      if (this.leaving && u.side === 0) { u.x -= u.speed * 1.5 * dt; u.face = -1; u.moving = true; if (u.x < 14) { u.gone = true; this.saved += u.slots } continue }
      let v = null, top = 1e9
      for (const w of this.units) { if (w.side === u.side || w.hp <= 0 || w.gone || w.falling > 0) continue; const d = dist(u, w) + (w.k === 'brain' ? 60 : 0); if (d < top) { top = d; v = w } }
      u.moving = false
      if (!v) { if (u.side && u.k !== 'caster' && u.speed && u.x > 170) { u.x -= u.speed * .4 * dt; u.moving = true } continue }
      const d = dist(u, v)
      if (v.x !== u.x) u.face = v.x > u.x ? 1 : -1
      if (d > u.range) { u.moving = true; const s = u.speed * dt / d; u.x += (v.x - u.x) * s; u.y = clamp(u.y + (v.y - u.y) * s, 4, this.H - 4) }
      u.cd -= dt
      if (d <= u.range + 2 && u.cd <= 0 && u.dps) {
        const slow = u.k === 'caster' ? 2.6 : u.k === 'tank' ? 2 : u.k === 'marauder' ? 1.6 : u.k === 'spitter' ? 1.2 : .8
        u.cd = slow * this.r(.85, 1.15); u.fired = this.t
        const dmg = u.dps * slow * this.r(.75, 1.25)
        if (u.k === 'warrior') { this.hurt(v, dmg); continue }
        const splash = u.k === 'caster' || u.k === 'tank' || u.k === 'marauder'
        this.shots.push({ k: { trooper: 'tracer', militia: 'tracer', marauder: 'rocket', tank: 'rocket', spitter: 'flame', caster: 'plasma' }[u.k], side: u.side, sx: u.x + u.face * 6, sy: u.y, x: u.x, y: u.y, tx: v.x, ty: v.y, t: this.t, life: u.k === 'caster' ? 1.3 : splash ? .5 : u.k === 'spitter' ? .3 : .12, dmg: splash ? dmg * .62 : dmg, at: splash ? null : v })
      }
    }
    // Keep figures from standing inside each other. Depth is stretched on screen, so a small step there reads as a big one.
    const up = this.units.filter(u => u.hp > 0 && !u.gone && !(u.falling > 0) && u.speed)
    for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) { const p = up[i], q = up[j], dx = p.x - q.x, dy = p.y - q.y, big = p.slots + q.slots > 2 ? 1.5 : 1; if (Math.abs(dx) < 12 * big && Math.abs(dy) < 4 * big) { const k = .5 * (p.side === q.side ? 1 : .3), sx = dx || (p.id - q.id) * .1, sy = dy || (p.id % 2 ? 1 : -1) * .1; p.x = clamp(p.x + Math.sign(sx) * k * 1.3, 4, 316); q.x = clamp(q.x - Math.sign(sx) * k * 1.3, 4, 316); p.y = clamp(p.y + Math.sign(sy) * k, 4, this.H - 4); q.y = clamp(q.y - Math.sign(sy) * k, 4, this.H - 4) } }
    for (const s of this.shots) {
      const f = (this.t - s.t) / s.life
      if (s.k !== 'strike') { s.x = s.sx + (s.tx - s.sx) * f; s.y = s.sy + (s.ty - s.sy) * f }
      if (f < 1) continue
      s.done = true
      if (s.k === 'strike') this.explode(s.tx, s.ty, 27, this.blast, 1, 'nuke')
      else if (s.at) { this.hurt(s.at, s.dmg); this.fx.push({ k: 'hit', x: s.tx, y: s.ty, t: this.t }) }
      else this.explode(s.tx, s.ty, 13, s.dmg, 1 - s.side, s.k === 'plasma' ? 'plasma' : 'boom')
    }
    this.shots = this.shots.filter(s => !s.done); this.fx = this.fx.filter(f => this.t - f.t < 1.6)
    if (this.units.length > 130) this.units = this.units.filter(u => u.hp > 0 && !u.gone || this.t - (u.died ?? 0) < 6)
    const a = this.live(0).length + (this.leaving ? 0 : this.pool[0].length), b = this.live(1).length + this.pool[1].length
    if (this.leaving && this.t - this.leaving > 7) { for (const u of this.live(0)) u.hp = 0; this.finish(1) }
    else if (!a || !b) { this.tail = (this.tail || 0) + dt; if (this.tail > 1.4) this.finish(a ? 0 : 1) }
    else if (this.t > 100) this.finish(1)
  }
  // Regiments still standing, counting anyone never landed or already lifted off.
  left(side) {
    let n = side ? 0 : this.saved
    for (const u of this.units) if (u.side === side && u.hp > 0 && !u.gone && u.q === 1) n += u.slots
    for (const p of this.pool[side]) if (p.q === 1) n += p.slots
    return n / SQUAD
  }
}
