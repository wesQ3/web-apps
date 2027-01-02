// The simulation. No DOM in here, so it can run headless in tests.
import { W, D, HOUR, DAY, GATE, GATE_W, JOIN, CRANK_REACH, ROOMS, SHAFTS, RANKS, WONDERS, FIRST, LAST_A, LAST_B, stratumAt } from './data.js'

const WALK = 4.6          // tiles per second
const CLIMB = 1.7         // seconds per flight of stairs
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const at = (x, y) => y * W + x
export const VOWS = 1.6 * HOUR, FEAST = 2.6 * HOUR   // how long the parts of a wedding last
const GATHER = 4 * HOUR, PATIENCE = 14 * HOUR        // wait this long for guests, and for the couple

export function rng(seed) {
  let s = seed >>> 0 || 1
  return () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}

// Which dwarf sprite suits which job. Names match art/dwarves.png (see art.js).
const JOB_SPRITE = {
  kitchen: ['cook'], tavern: ['keeper'], market: ['trader', 'clerk'], brewery: ['brewer'], mason: ['mason', 'engraver'], carpenter: ['carpenter', 'woodworker'],
  weaver: ['weaver', 'clothier'], gemsetter: ['jeweler', 'gemsetter'], forge: ['smith', 'smelter', 'weaponsmith'], library: ['scholar'], sauna: ['soaper'], onsen: ['soaper', 'cook'],
  theater: ['bard', 'craftsman'], shroom: ['farmer', 'planter'], cereal: ['farmer', 'thresher', 'miller'], quarry: ['miner'], gemmine: ['miner'], adamant: ['miner'], magma: ['mechanic'],
  barracks: ['guard', 'soldier'], cleaner: ['soaper'], hospital: ['doctor', 'chief', 'surgeon'], station: ['mechanic', 'engineer'], throne: ['herald', 'guard'],
}
const PLAIN = ['peasant', 'peasant', 'potter', 'craftsman', 'fisher', 'hunter', 'herbalist', 'woodworker']
const VISITORS = ['trader', 'ranger', 'fisher', 'hunter', 'bard', 'priest', 'merchant']

export class Sim {
  constructor({ name = 'Gaterim', seed = Date.now() } = {}) {
    this.name = name
    this.seed = seed
    this.rand = rng(seed)
    this.t = 7 * HOUR
    this.money = 16000
    this.rank = 1
    this.stock = { food: 40, ale: 30, stone: 0, gems: 0, goods: 0 }
    this.rooms = new Map()
    this.shafts = new Map()
    this.dwarves = []
    this.nextId = 1
    this.dug = new Uint8Array(W * (D + 1))
    this.occ = new Int32Array(W * (D + 1))      // room id
    this.shaftAt = new Int32Array(W * (D + 1))  // shaft id
    this.seen = new Uint8Array(W * (D + 1))
    this.log = []
    this.events = []     // drained by the UI each frame
    this.artifacts = []
    this.wedding = null  // { a, b, stage: 'waiting' | 'gather' | 'vows' | 'feast', room, t, guests }
    this.today = this.blankDay()
    this.yesterday = this.blankDay()
    this.missed = { food: 0, drink: 0, fun: 0, shop: 0, bed: 0 }
    this.demand = { home: 40, trade: 0, fun: 0, earth: 0 }
    this.wind = 0.8
    this.power = { supply: 0, demand: 0 }
    this.liaison = null   // null | 'good'
    this.flags = {}
    this.stats = { deepest: 0, wait: 0, trips: 0 }
    this.version = 0
    this.routes = new Map()
    this.generate()
    for (let x = 0; x < W; x++) { this.dug[x] = 1; this.seen[x] = 1 }
    this.rebuild()
  }

  // ---------- the mountain ----------
  generate() {
    const r = rng(this.seed ^ 0x51ed)
    const side = r() < .5
    const span = (y, w, right) => ({ y, w, x: right ? W - w - 1 : 1 })
    this.river = span(10 + Math.floor(r() * 3), 17, side)
    this.lakes = [span(47, 16, !side), span(48, 22, !side), span(51, 18, side)]
    this.adamantine = [{ x: 6 + Math.floor(r() * 12), y: 57, w: 8 }, { x: 38 + Math.floor(r() * 14), y: 59, w: 8 }]
    this.seams = []
    for (let i = 0; i < 16; i++) {
      const y = 12 + Math.floor(i * 2.1 + r() * 3)
      this.seams.push({ y, x: Math.floor(r() * (W - 7)), w: 5 + Math.floor(r() * 4), hue: Math.floor(r() * 5) })
    }
    this.wonders = [[8, !side], [18, side], [28, !side], [37, side]].map(([y, right], i) => ({
      y: y + Math.floor(r() * 2), x: right ? 42 + Math.floor(r() * 14) : 2 + Math.floor(r() * 14), w: 6, kind: [2, 0, 1, 3][i], found: false }))
    this.treasure = new Map()
    for (let i = 0; i < 22; i++) this.treasure.set(at(Math.floor(r() * W), 3 + Math.floor(r() * (D - 4))), 300 + Math.floor(r() * r() * 5000))
    // Natural things never overlap.
    this.seams = this.seams.filter(s => !this.wonders.some(w => w.y === s.y && w.x < s.x + s.w && s.x < w.x + w.w) && !(s.y === this.river.y))
    this.lake = new Uint8Array(W * (D + 1))    // 1 river, 2 magma
    for (let x = 0; x < this.river.w; x++) this.lake[at(this.river.x + x, this.river.y)] = 1
    for (const l of this.lakes) for (let x = 0; x < l.w; x++) this.lake[at(l.x + x, l.y)] = 2
  }
  onSeam(list, x, y, w) { return list.some(s => s.y === y && x >= s.x && x + w <= s.x + s.w) }
  wonderAt(x, y) { return this.wonders.find(w => w.y === y && x >= w.x && x < w.x + w.w) }

  // ---------- time ----------
  get hour() { return this.t / HOUR % 24 }
  get day() { return Math.floor(this.t / DAY) }
  get pop() { let n = 0; for (const d of this.dwarves) if (d.kind === 'res') n++; return n }
  get mood() { let n = 0, m = 0; for (const d of this.dwarves) if (d.kind === 'res') { n++; m += d.mood } return n ? m / n : 70 }
  blankDay() { return { rent: 0, inn: 0, trade: 0, fun: 0, export: 0, upkeep: 0, imports: 0, tithe: 0, other: 0, visitors: 0 } }
  earn(n, kind, x, y) {
    this.money += n
    if (this.today[kind] !== undefined) this.today[kind] += n
    if (x !== undefined && n > 0) this.emit('coin', { n, x, y })
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); if (this.events.length > 400) this.events.splice(0, 200) }
  say(text, tone = 'info', x, y) {
    const e = { text, tone, x, y, day: this.day, hour: Math.floor(this.hour) }
    this.log.unshift(e); if (this.log.length > 60) this.log.pop()
    this.emit('say', e)
  }

  // ---------- digging and building ----------
  digCost(x, y) { return x < 0 || x >= W || y < 1 || y > D || this.dug[at(x, y)] ? 0 : stratumAt(y).dig }

  // Returns { ok, cost, why, joins }. Rooms join the nearest tunnel on their level and anything close by: joins lists the corridors dug to do it.
  check(id, x, y) {
    if (id === 'corridor') return this.checkCorridor(x, y)
    const r = ROOMS[id]
    const no = why => ({ ok: false, why, cost: r.cost })
    const surface = r.where === 'surface'
    if (r.rank > this.rank) return no(`Needs rank ${RANKS[r.rank].name}`)
    if (x < 0 || x + r.w > W) return no('Off the edge of the map')
    if (surface !== (y === 0)) return no(surface ? 'Build this on the surface' : 'Build this underground')
    const top = y - r.h + 1
    if (!surface && (top < 1 || y > D)) return no(y > D ? 'Nothing lies deeper' : 'Too close to the surface')
    if (surface && x < GATE + GATE_W + 1 && x + r.w > GATE - 1) return no('Too close to the gate')
    let cost = r.cost
    for (let yy = top; yy <= y; yy++) for (let i = 0; i < r.w; i++) {
      const c = at(x + i, yy)
      if (this.occ[c]) return no('Something is already here')
      if (this.shaftAt[c]) return no('A shaft is in the way')
      if (this.lake[c] && !(this.lake[c] === 1 && r.where === 'river') && !(this.lake[c] === 2 && r.where === 'magma')) return no(this.lake[c] === 1 ? 'The river runs here' : 'That is magma')
      if (id !== 'wonder' && this.wonderAt(x + i, yy)) return no(this.wonderAt(x + i, yy).found ? 'Tap the wonder to open it' : 'The rock here rings hollow')
      cost += this.digCost(x + i, yy)
    }
    const s = stratumAt(y).id
    if (r.where === 'soil' && s !== 'soil' && s !== 'cavern') return no('Needs loam (1–5) or cavern moss (27–31)')
    if (r.where === 'rock' && y < 6) return no('Needs rock, at level 6 or below')
    if (r.where === 'deep' && y < 20) return no('Build at level 20 or below')
    if (r.where === 'throne' && y < 45) return no('Build at level 45 or below')
    if (r.where === 'gems' && !this.onSeam(this.seams, x, y, r.w)) return no('Needs a gem seam')
    if (r.where === 'adamant' && !this.onSeam(this.adamantine, x, y, r.w)) return no('Needs an adamantine vein')
    if (r.where === 'river' && !this.lakeSpan(x, y, r.w, 1)) return no('Must sit in the underground river')
    if (r.where === 'magma' && !this.lakeSpan(x, y, r.w, 2)) return no('Must sit in the magma sea')
    if (r.unique !== false && ['throne', 'station'].includes(id) && this.count(id)) return no('You only need one')
    const link = surface ? null : this.link(x, y, r.w, id === 'hall')
    if (!surface && !link) return no(this.levelOpen(y) ? 'Something blocks the way there' : 'Bring stairs or a lift to this level first')
    const way = link && link[1] > link[0] ? [{ x0: link[0], x1: link[1], y }] : []
    const join = this.afford(cost, way, surface ? [] : Array.from({ length: r.h }, (_, i) => this.sides(x, y - i, r.w)).flat())
    cost = join.cost
    if (cost > this.money) return { ok: false, why: 'Not enough ☼', cost, joins: join.joins }
    const warn = r.power && this.reachCrank(x, x + r.w, y - r.h + 1, y) < 0 ? 'No crankshaft within 14 tiles' : r.gen && r.where !== 'surface' && this.reachCrank(x, x + r.w, y, y) < 0 ? this.crankSpots({ x, y, w: r.w, h: 1 }).length ? 'Add a crankshaft nearby to carry this power' : 'Too far out for any crankshaft to reach' : this.homeNoise(id, x, y) || join.warn
    return { ok: true, cost, joins: join.joins, warn }
  }
  // The small gaps between [x, x+w) and a tunnel on either side.
  sides(x, y, w) {
    const out = []
    let a = x - 1, b = x + w
    while (a >= 0 && !this.dug[at(a, y)] && this.softRock(a, y)) a--
    while (b < W && !this.dug[at(b, y)] && this.softRock(b, y)) b++
    if (a >= 0 && a < x - 1 && this.dug[at(a, y)]) out.push({ x0: a + 1, x1: x, y })
    if (b < W && b > x + w && this.dug[at(b, y)]) out.push({ x0: x + w, x1: b, y })
    return out.filter(j => j.x1 - j.x0 <= JOIN)
  }
  joinCost(l) { let n = 0; for (const j of l) for (let i = j.x0; i < j.x1; i++) n += this.digCost(i, j.y); return n }
  // Open the small gaps too if the treasury allows, or else only the way in.
  afford(cost, way, small) {
    const all = [...way, ...small.filter(j => !way.some(o => o.y === j.y && o.x0 === j.x0))]
    const full = cost + this.joinCost(all), least = cost + this.joinCost(way)
    return full <= this.money || least > this.money || full === least ? { cost: full <= this.money ? full : least, joins: full <= this.money ? all : way } : { cost: least, joins: way, warn: 'Not enough ☼ to open the small gaps beside it' }
  }
  // Every small gap the treasury can pay to open, cheapest first.
  openable() {
    const all = this.gaps().filter(g => g.wide <= JOIN).map(g => ({ x0: g.x, x1: g.x + g.w, y: g.y })).map(j => ({ ...j, cost: this.joinCost([j]) })).sort((a, b) => a.cost - b.cost)
    const list = []
    let cost = 0
    for (const j of all) { if (cost + j.cost > this.money) break; cost += j.cost; list.push(j) }
    return { all: all.length, list, cost }
  }
  openGaps() {
    const q = this.openable()
    if (!q.list.length) return q
    this.earn(-q.cost, 'build'); this.digJoins(q.list); this.rebuild()
    return q
  }
  digJoins(l) { for (const j of l || []) for (let i = j.x0; i < j.x1; i++) this.dig(i, j.y) }
  // Can a tunnel be dug through this cell?
  softRock(x, y) { const n = this.wonderAt(x, y); return !this.lake[at(x, y)] && (!n || n.found) }
  // A corridor through the rock at x. Between two tunnels it opens the whole gap, whatever its width;
  // past the end of one it runs on as far as x. Returns what check() does, with x and w for the rock to clear.
  checkCorridor(x, y) {
    const no = why => ({ ok: false, why, cost: 0, x, w: 1 })
    if (x < 0 || x >= W) return no('Off the edge of the map')
    if (y < 1) return no('Build this underground')
    if (y > D) return no('Nothing lies deeper')
    if (this.dug[at(x, y)]) return no('Already open. Point at solid rock')
    if (this.lake[at(x, y)]) return no(this.lake[at(x, y)] === 1 ? 'The river runs here' : 'That is magma')
    if (this.wonderAt(x, y)) return no(this.wonderAt(x, y).found ? 'Tap the wonder to open it' : 'The rock here rings hollow')
    // A bare shaft is nowhere to go, so look past it.
    const end = dir => { let i = x + dir; while (i >= 0 && i < W && (this.dug[at(i, y)] ? this.isBare(i, y) : this.softRock(i, y))) i += dir; return i >= 0 && i < W && this.dug[at(i, y)] ? i : null }
    const a = end(-1), b = end(1), open = i => i !== null && this.reach[this.seg[at(i, y)]], gap = a !== null && b !== null
    if (!open(a) && !open(b)) return no(this.levelOpen(y) ? 'Something blocks the way there' : 'Bring stairs or a lift to this level first')
    const from = gap || open(a) ? a + 1 : x, to = gap || !open(a) ? b : x + 1
    let cost = 0, n = 0
    for (let i = from; i < to; i++) { cost += this.digCost(i, y); n += !this.dug[at(i, y)] }
    const c = { ok: true, cost, x: from, w: to - from, n, gap }
    return cost > this.money ? { ...c, ok: false, why: 'Not enough ☼' } : c
  }
  // A tunnel that is only a shaft nobody can get off at: a crankshaft, or a Deep Lift going by.
  isBare(x, y) { return !!this.bare[this.seg[at(x, y)]] }
  // Every stretch of rock that keeps two tunnels on one level apart. Bare shafts in the middle of one are part of it.
  // w is its whole width and wide the widest piece of rock in it.
  gaps() {
    const out = []
    for (let y = 1; y <= D; y++) {
      let from = -1, n = 0, wide = 0
      for (let x = 0; x < W; x++) {
        if (!this.dug[at(x, y)]) { if (!this.softRock(x, y)) from = -1; wide = Math.max(wide, ++n); continue }
        if (this.isBare(x, y)) { n = 0; continue }
        if (from >= 0 && x > from && (this.reach[this.seg[at(from - 1, y)]] || this.reach[this.seg[at(x, y)]])) out.push({ x: from, y, w: x - from, wide })
        from = x + 1; n = wide = 0
      }
    }
    return out
  }
  homeNoise(id, x, y) {
    const r = ROOMS[id]
    if (!r?.beds && !r?.guests) return ''
    return this.noiseAt({ type: id, x, y, w: r.w, h: 1 }) ? 'Noisy neighbours! Sleepers will grumble' : ''
  }
  lakeSpan(x, y, w, kind) { for (let i = 0; i < w; i++) if (this.lake[at(x + i, y)] !== kind) return false; return true }
  hallOn(y) { for (const r of this.rooms.values()) if (r.type === 'hall' && r.y === y) return true; return false }
  levelDug(y) { for (let x = 0; x < W; x++) if (this.dug[at(x, y)]) return true; return false }
  levelOpen(y) { for (let x = 0; x < W; x++) if (this.reach[this.seg[at(x, y)]]) return true; return false }
  // Tunnel needed to join [x, x+w) at level y to a tunnel dwarves can walk to: [from, to), possibly empty.
  link(x, y, w, hall) {
    const joins = i => { const c = at(i, y); return this.dug[c] && (this.reach[this.seg[c]] || hall && this.shafts.get(this.shaftAt[c])?.kind === 'deep') }
    for (let i = 0; i < w; i++) if (joins(x + i)) return [x, x]
    const pass = i => this.softRock(i, y)
    let left = null, right = null
    for (let i = x - 1; i >= 0; i--) { if (joins(i)) { left = [i + 1, x]; break } if (!pass(i)) break }
    for (let i = x + w; i < W; i++) { if (joins(i)) { right = [x + w, i]; break } if (!pass(i)) break }
    if (!left || !right) return left || right
    return left[1] - left[0] <= right[1] - right[0] ? left : right
  }
  dig(x, y) {
    const c = at(x, y)
    if (this.dug[c]) return
    this.dug[c] = 1
    if (y > this.stats.deepest) {
      const old = stratumAt(this.stats.deepest || 1)
      this.stats.deepest = y
      const now = stratumAt(y)
      if (now !== old) this.say(`You have struck ${now.name.toLowerCase()}!`, 'good', x, y)
    }
    if (stratumAt(y).id !== 'soil') this.stock.stone += .25
    const loot = this.treasure.get(c)
    if (loot) { this.treasure.delete(c); this.earn(loot, 'other', x, y); this.say(`The miners found a buried hoard worth ${loot}☼!`, 'good', x, y); this.emit('treasure', { x, y }) }
  }
  reveal() {
    for (let y = 1; y <= D; y++) for (let x = 0; x < W; x++) if (this.dug[at(x, y)])
      for (let yy = Math.max(1, y - 2); yy <= Math.min(D, y + 2); yy++) for (let xx = Math.max(0, x - 7); xx <= Math.min(W - 1, x + 7); xx++) this.seen[at(xx, yy)] = 1
    for (const w of this.wonders) if (!w.found) for (let i = 0; i < w.w; i++) if (this.seen[at(w.x + i, w.y)]) {
      w.found = true; this.say(`Your miners broke through to the ${WONDERS[w.kind].name}!`, 'good', w.x + 3, w.y); this.emit('wonder', { x: w.x + 3, y: w.y }); break
    }
    if (!this.flags.river) for (let i = 0; i < this.river.w; i++) if (this.seen[at(this.river.x + i, this.river.y)]) {
      this.flags.river = true; this.say('An underground river! Water wheels can turn here.', 'good', this.river.x + 8, this.river.y); break
    }
    if (!this.flags.magma) for (const l of this.lakes) for (let i = 0; i < l.w; i++) if (this.seen[at(l.x + i, l.y)] && !this.flags.magma) {
      this.flags.magma = true; this.say('Horrifying! Wonderful! You have found the magma sea.', 'good', l.x + 8, l.y)
    }
  }
  build(id, x, y, free) {
    const c = this.check(id, x, y)
    if (!c.ok && !free) return c
    const r = ROOMS[id]
    if (!r) x = c.x
    if (!free) this.earn(-c.cost, 'build')
    this.digJoins(c.joins)
    const h = r ? r.h : 1, w = r ? r.w : c.w
    for (let yy = y - h + 1; yy <= y; yy++) for (let i = 0; i < w; i++) if (yy > 0) this.dig(x + i, yy)
    let room = null
    if (r) {
      room = { id: this.nextId++, type: id, x, y, w, h, rent: 1, staff: [], tenants: [], inside: 0, coming: 0, prog: 0, visits: 0, last: 0, eval: 70, build: free ? 0 : 3 + w * .3, made: 0, madeLast: 0, dirty: 0, fire: 0, broken: 0, spent: c.cost || r.cost }
      if (id === 'wonder') room.kind = this.wonderAt(x, y).kind
      if (id === 'theater') this.newPlay(room, true)
      this.rooms.set(room.id, room)
      this.mark(room, room.id)
    }
    this.rebuild()
    this.emit('built', { x, y, w, h })
    return { ok: true, room, cost: c.cost }
  }
  mark(r, v) { for (let yy = r.y - r.h + 1; yy <= r.y; yy++) for (let i = 0; i < r.w; i++) this.occ[at(r.x + i, yy)] = v }
  count(type) { let n = 0; for (const r of this.rooms.values()) if (r.type === type && r.build <= 0) n++; return n }

  checkShaft(kind, x, y0, y1, skip) {
    const s = SHAFTS[kind]
    const no = why => ({ ok: false, why, cost: s.base + s.per * (y1 - y0) })
    if (s.rank > this.rank) return no(`Needs rank ${RANKS[s.rank].name}`)
    if (x < 0 || x + s.w > W || y0 < 0 || y1 > D) return no('Off the edge of the map')
    if (y1 <= y0) return no('Needs at least two levels')
    if (y1 - y0 > s.max) return no(`Reaches ${s.max} levels at most`)
    let cost = skip ? 0 : s.base + (s.car || 0)
    let joined = !!skip
    for (let y = y0; y <= y1; y++) {
      const had = skip && y >= skip.y0 && y <= skip.y1
      if (!had) { if (skip || y > y0) cost += s.per }
      for (let i = 0; i < s.w; i++) {
        const c = at(x + i, y)
        if (had) continue
        if (this.occ[c]) return no(`A room is in the way on level ${y}`)
        if (this.shaftAt[c]) return no('Another shaft is in the way')
        if (this.lake[c]) return no(`${this.lake[c] === 1 ? 'The river' : 'Magma'} blocks the shaft on level ${y}`)
        if (this.wonderAt(x + i, y)) return no('A natural cavern blocks the shaft')
        cost += this.digCost(x + i, y)
      }
    }
    // Tunnel across on the first level where dwarves can get to it.
    let link = null, linkY = 0, way = []
    for (let y = y0; y <= y1 && !joined; y++) {
      link = y ? this.link(x, y, s.w) : [x, x]
      if (link) { joined = true; linkY = y; if (link[1] > link[0]) way = [{ x0: link[0], x1: link[1], y }] }
    }
    if (!joined && kind === 'crank') for (let y = y0; y <= y1; y++) if (this.levelDug(y)) joined = true
    if (!joined) return no('Start from the surface or a level dwarves can reach')
    // Then open the small gaps on every level. Where nobody gets off, that is only worth it to join what lies on both sides.
    const small = [], open = (i, y) => i >= 0 && i < W && !!this.dug[at(i, y)]
    for (let y = Math.max(1, y0); y <= y1; y++) if (!skip || y < skip.y0 || y > skip.y1) {
      const l = this.sides(x, y, s.w)
      if (kind === 'stairs' || kind === 'lift' || kind === 'deep' && this.hallOn(y) || l.length + open(x - 1, y) + open(x + s.w, y) > 1) small.push(...l)
    }
    const join = this.afford(cost, way, small)
    if (join.cost > this.money) return { ok: false, why: 'Not enough ☼', cost: join.cost, joins: join.joins }
    return { ok: true, cost: join.cost, joins: join.joins, warn: join.warn }
  }
  buildShaft(kind, x, y0, y1, free) {
    const c = this.checkShaft(kind, x, y0, y1)
    if (!c.ok && !free) return c
    if (!free) this.earn(-c.cost, 'build')
    const s = { id: this.nextId++, kind, x, y0, y1, w: SHAFTS[kind].w, cars: [], q: {}, wait: 3, skip: [], park: 'top', load: 0, spent: c.cost || 0 }
    this.shafts.set(s.id, s)
    this.digJoins(c.joins)
    if (SHAFTS[kind].car) this.addCar(s, true)
    this.markShaft(s)
    this.rebuild()
    this.emit('built', { x, y: y1, w: s.w, h: y1 - y0 + 1 })
    return { ok: true, shaft: s, cost: c.cost }
  }
  markShaft(s) { for (let y = s.y0; y <= s.y1; y++) for (let i = 0; i < s.w; i++) { if (y) this.dig(s.x + i, y); this.shaftAt[at(s.x + i, y)] = s.id } }
  extendShaft(s, y0, y1) {
    const c = this.checkShaft(s.kind, s.x, Math.min(y0, s.y0), Math.max(y1, s.y1), s)
    if (!c.ok) return c
    this.earn(-c.cost, 'build'); s.spent += c.cost
    s.y0 = Math.min(y0, s.y0); s.y1 = Math.max(y1, s.y1)
    this.digJoins(c.joins); this.markShaft(s); this.rebuild()
    this.emit('built', { x: s.x, y: s.y1, w: s.w, h: 1 })
    return c
  }
  addCar(s, free) {
    const k = SHAFTS[s.kind]
    if (s.cars.length >= k.cars) return { ok: false, why: `${k.cars} cars at most` }
    if (!free) { if (this.money < k.car) return { ok: false, why: 'Not enough ☼' }; this.earn(-k.car, 'build') }
    s.cars.push({ y: s.y0, dir: 0, pax: [], door: 0, calls: [] })
    return { ok: true }
  }
  removeCar(s) {
    if (s.cars.length < 2) return
    const i = s.cars.findIndex(c => !c.pax.length)
    if (i >= 0) s.cars.splice(i, 1)
  }
  demolish(r) {
    if (r.kind && SHAFTS[r.kind]) {
      this.shafts.delete(r.id)
      for (let y = r.y0; y <= r.y1; y++) for (let i = 0; i < r.w; i++) this.shaftAt[at(r.x + i, y)] = 0
      for (const d of this.dwarves) if (d.shaft === r.id) { d.shaft = 0; d.y = clamp(Math.round(d.fy), 0, D); d.fy = d.y; this.think(d, 'was tipped out of a shaft', -8); d.st = 'idle' }
    } else {
      this.rooms.delete(r.id)
      this.mark(r, 0)
      for (const d of this.dwarves) {
        if (d.job === r.id) { d.job = 0; d.spr = d.plain }
        if (d.home === r.id) { d.home = 0; this.think(d, 'lost their home', -20) }
        if (d.dest === r.id) { d.dest = 0; if (d.st === 'in') { d.st = 'idle'; d.x = r.x + r.w / 2; d.y = d.fy = r.y } else d.lost = true }
      }
    }
    const back = Math.floor(r.spent * .4)
    this.earn(back, 'build')
    this.rebuild()
    return back
  }

  // ---------- networks ----------
  rebuild() {
    this.version++
    this.reveal()
    this.seg = new Int32Array(W * (D + 1))
    let n = 0
    for (let y = 0; y <= D; y++) { let on = false; for (let x = 0; x < W; x++) { const c = at(x, y); if (this.dug[c]) { if (!on) { n++; on = true } this.seg[c] = n } else on = false } }
    this.segCount = n
    const halls = new Set([0])
    for (const r of this.rooms.values()) if (r.type === 'hall') halls.add(r.y)
    this.bare = new Uint8Array(n + 1).fill(1); this.bare[0] = 0
    for (let y = 0; y <= D; y++) for (let x = 0; x < W; x++) { const c = at(x, y), k = this.shafts.get(this.shaftAt[c])?.kind; if (!(k === 'crank' || k === 'deep' && !halls.has(y))) this.bare[this.seg[c]] = 0 }
    // A port is one place to board one shaft.
    this.ports = []
    this.portsBySeg = Array.from({ length: n + 1 }, () => [])
    for (const s of this.shafts.values()) {
      s.ports = {}
      if (s.kind === 'crank') continue
      s.stops = []
      for (let y = s.y0; y <= s.y1; y++) {
        if (s.kind === 'deep' && !halls.has(y) || s.kind === 'lift' && s.skip.includes(y)) continue
        const p = { i: this.ports.length, s, y, x: s.x + s.w / 2, seg: this.seg[at(s.x, y)] }
        this.ports.push(p); s.ports[y] = p; s.stops.push(y); this.portsBySeg[p.seg].push(p)
        s.q[y] ||= { up: [], down: [] }
      }
      // Anyone waiting where the shaft no longer stops must find another way.
      for (const y in s.q) if (!s.ports[y]) { for (const d of [...s.q[y].up, ...s.q[y].down]) { d.st = 'idle'; d.shaft = 0; d.lost = true } delete s.q[y] }
    }
    // Which tunnels can be walked to from the gate?
    this.reach = new Uint8Array(n + 1)
    const todo = [this.seg[GATE]]
    this.reach[todo[0]] = 1
    while (todo.length) for (const p of this.portsBySeg[todo.pop()]) for (const y in p.s.ports) { const g = p.s.ports[y].seg; if (!this.reach[g]) { this.reach[g] = 1; todo.push(g) } }
    for (const r of this.rooms.values()) r.cut = !this.reach[this.seg[at(r.x, r.y)]]
    this.routes.clear()
    this.buildPower()
    for (const r of this.rooms.values()) r.loud = this.noiseAt(r)
  }
  noiseAt(r) {
    if (!ROOMS[r.type].beds && !ROOMS[r.type].guests) return 0
    let n = 0
    for (const o of this.rooms.values()) if (ROOMS[o.type].noise && o.y >= r.y - o.h - 0 && o.y - o.h + 1 <= r.y + 1) {
      const gap = o.x > r.x ? o.x - r.x - r.w : r.x - o.x - o.w
      const same = r.y <= o.y && r.y > o.y - o.h
      if (same ? gap < 5 : gap < 0) n++
    }
    return Math.min(n, 3)
  }
  // Crankshafts within reach of each other on a shared level, or end to end, join into one drive train.
  meshes(a, b) { return a.y0 <= b.y1 && b.y0 <= a.y1 && Math.abs(a.x - b.x) <= CRANK_REACH || a.x === b.x && (a.y0 === b.y1 + 1 || b.y0 === a.y1 + 1) }
  buildPower() {
    const cranks = [...this.shafts.values()].filter(s => s.kind === 'crank')
    const parent = cranks.map((_, i) => i)
    const find = i => parent[i] === i ? i : parent[i] = find(parent[i])
    cranks.forEach((a, i) => cranks.forEach((b, j) => { if (j > i && this.meshes(a, b)) parent[find(i)] = find(j) }))
    cranks.forEach((c, i) => c.net = find(i))
    this.nets = cranks.map(() => ({ supply: 0, demand: 0, ratio: 0 }))
    this.cranks = cranks
    const near = (...a) => this.reachCrank(...a)
    for (const r of this.rooms.values()) r.net = near(r.x, r.x + r.w, r.y - r.h + 1, r.y)
    for (const s of this.shafts.values()) if (SHAFTS[s.kind].power) s.net = near(s.x, s.x + s.w, s.y0, s.y1)
    this.runPower()
  }
  // The drive train that reaches tiles [x0, x1) on levels y0..y1, or -1.
  reachCrank(x0, x1, y0, y1) {
    let best = -1, d = CRANK_REACH + 1
    for (const c of this.cranks) if (c.y0 <= y1 && c.y1 >= y0) { const g = c.x >= x1 ? c.x - x1 : c.x < x0 ? x0 - c.x - 1 : 0; if (g < d) { d = g; best = c.net } }
    return best
  }
  runPower() {
    for (const n of this.nets) { n.supply = 0; n.demand = 0 }
    const total = { supply: 0, demand: 0 }
    for (const r of this.rooms.values()) {
      const k = ROOMS[r.type]
      if (r.build > 0 || r.broken) continue
      if (k.gen) { r.out = k.gen * (r.type === 'windmill' ? this.wind : k.jobs ? .4 + .6 * r.staff.length / k.jobs : 1); if (r.net >= 0) { this.nets[r.net].supply += r.out } total.supply += r.out }
      if (k.power) { if (r.net >= 0) this.nets[r.net].demand += k.power; total.demand += k.power }
    }
    for (const s of this.shafts.values()) { const k = SHAFTS[s.kind]; if (k.power) { const p = k.power * s.cars.length; if (s.net >= 0) this.nets[s.net].demand += p; total.demand += p } }
    for (const n of this.nets) n.ratio = n.supply <= 0 ? 0 : n.demand <= n.supply ? 1 : n.supply / n.demand
    this.power = total
  }
  // ---------- planning crankshafts ----------
  // Could a crankshaft pass through this cell?
  crankFits(x, y) { const c = at(x, y); return x >= 0 && x < W && y >= 0 && y <= D && !this.occ[c] && !this.shaftAt[c] && !this.lake[c] && !this.wonderAt(x, y) }
  // Every cell where a crankshaft would reach this room.
  crankSpots(r) {
    const out = []
    for (let y = r.y - r.h + 1; y <= r.y; y++) for (let x = r.x - CRANK_REACH - 1; x <= r.x + r.w + CRANK_REACH; x++)
      if ((x < r.x || x >= r.x + r.w) && this.crankFits(x, y) && (this.crankFits(x, y - 1) || this.crankFits(x, y + 1))) out.push({ x, y })
    return out
  }
  // Rooms that make or use power but have no crankshaft in reach.
  loose() { return [...this.rooms.values()].filter(r => (ROOMS[r.type].gen || ROOMS[r.type].power) && r.net < 0) }
  // Everything a crankshaft at x reaches directly: { o, kind, x0, x1, y }, where y is a level they share.
  crankLinks(x, y0, y1, self) {
    const out = [], add = (o, kind, x0, w, top, y) => {
      const gap = x >= x0 + w ? x - x0 - w : x < x0 ? x0 - x - 1 : 0
      if (kind === 'crank' ? this.meshes(o, { x, y0, y1 }) : top <= y1 && y >= y0 && gap <= CRANK_REACH) out.push({ o, kind, x0, x1: x0 + w, y: Math.max(y0, Math.min(y1, y)) })
    }
    for (const r of this.rooms.values()) { const k = ROOMS[r.type]; if (k.gen || k.power) add(r, k.gen ? 'gen' : 'use', r.x, r.w, r.y - r.h + 1, r.y) }
    for (const s of this.shafts.values()) if (s !== self && (s.kind === 'crank' || SHAFTS[s.kind].power)) add(s, s.kind === 'crank' ? 'crank' : 'lift', s.x, s.w, s.y0, s.y1)
    return out
  }
  // What its drive train would make and use if this crankshaft stood here.
  tryCrank(x, y0, y1) {
    const s = { id: -1, kind: 'crank', x, y0, y1, w: 1, cars: [] }
    this.shafts.set(-1, s); this.buildPower()
    const { supply, demand } = this.nets[s.net]
    this.shafts.delete(-1); this.buildPower()
    return { supply, demand, links: this.crankLinks(x, y0, y1) }
  }
  // Machines worth running a crankshaft to, the ones that could do most good first.
  unpowered() {
    const rank = r => {
      const k = ROOMS[r.type], n = this.nets[r.net]
      if (k.gen) return n?.demand ? 0 : 1
      return k.power && !n ? 2 : k.power && !n.supply ? 3 : 0
    }
    return [...this.rooms.values()].filter(rank).map(r => ({ r, rank: rank(r) }))
  }
  // The cheapest useful crankshaft for a room, or for the drive train it is on. Best is one that ties it
  // to another train, then to something it could power or be powered by, then one that heads that way
  // for a second shaft to finish, and last one which merely reaches it.
  planCrank(r, only) {
    const gen = ROOMS[r.type].gen, mine = this.cranks.filter(c => c.net === r.net)
    const span = (o, pad) => ({ x0: o.x - pad, x1: o.x + o.w - 1 + pad, y0: o.y0 ?? o.y - o.h + 1, y1: o.y1 ?? o.y })
    const from = mine.length ? mine.map(c => span(c, CRANK_REACH)) : [span(r, CRANK_REACH + 1)]
    const trains = this.cranks.filter(c => c.net !== r.net && (gen || this.nets[c.net].supply > 0)).flatMap(c => [span(c, CRANK_REACH), { x0: c.x, x1: c.x, y0: c.y0 - 1, y1: c.y1 + 1 }])
    const others = [...this.rooms.values()].filter(o => o !== r && (r.net < 0 || o.net !== r.net) && (gen ? ROOMS[o.type].power : ROOMS[o.type].gen)).map(o => span(o, CRANK_REACH + 1))
    const search = (goals, stretch) => {
      let best = null, score = Infinity
      for (const a of from) for (let x = Math.max(0, a.x0); x <= Math.min(W - 1, a.x1); x++) {
        if (only !== undefined && x !== only) continue
        for (const g of goals) {
          const short = g ? Math.max(0, g.x0 - x, x - g.x1) : 0
          if (short && !stretch) continue
          const extra = short * 200 + (!a.y0 && x >= GATE - 1 && x < GATE + GATE_W + 1 ? 1e5 : 0) + Math.max(0, r.x - x, x - r.x - r.w) * 4
          const lo = g ? Math.max(a.y0, g.y0) : a.y0, hi = g ? Math.min(a.y1, g.y1) : a.y0
          // On levels they share, a stub will do. Otherwise run from one to the other.
          const tries = []
          if (lo <= hi && g) for (let y = lo; y <= hi; y++) tries.push([y, y + 1], [y - 1, y])
          else if (lo > hi) tries.push([hi, lo])
          else for (let y = a.y0; y <= a.y1; y++) tries.push([y - 3, y], [y - 2, y], [y - 1, y], [y, y + 1])
          for (let [y0, y1] of tries) {
            if (!y0 && y1 < 3) y1 = 3       // from the surface, go deep enough to be handy
            const less = g ? 0 : (3 - y1 + y0) * 200
            if (extra + less + 80 >= score) continue
            const c = this.checkShaft('crank', x, y0, y1)
            if ((c.ok || c.why === 'Not enough ☼') && c.cost + extra + less < score) { score = c.cost + extra + less; best = { x, y0, y1 } }
          }
        }
      }
      return best
    }
    return search(trains) || search(others) || search(trains, true) || search(others, true) || (mine.length ? null : search([null]))
  }
  powered(r) { return r.net >= 0 && this.nets[r.net] ? this.nets[r.net].ratio : 0 }

  // ---------- finding the way ----------
  // Distances from every port to one spot, computed backwards and cached for a while.
  field(x, y) {
    const seg = this.seg[at(clamp(Math.floor(x), 0, W - 1), y)]
    const key = Math.floor(x) + y * W
    const hit = this.routes.get(key)
    if (hit && this.t - hit.t < 25) return hit
    const n = this.ports.length
    const dist = new Float64Array(n).fill(Infinity), next = new Int32Array(n).fill(-1), done = new Uint8Array(n)
    const heap = []
    const push = (i, d) => { let c = heap.length; heap.push([d, i]); while (c) { const p = c - 1 >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p } }
    const pop = () => {
      const top = heap[0], last = heap.pop()
      if (heap.length) { heap[0] = last; let c = 0; for (;;) { let m = c; const l = c * 2 + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m } }
      return top
    }
    for (const p of this.portsBySeg[seg] || []) { dist[p.i] = Math.abs(p.x - x) / WALK; push(p.i, dist[p.i]) }
    while (heap.length) {
      const [d, i] = pop()
      if (done[i]) continue
      done[i] = 1
      const p = this.ports[i]
      const relax = (q, c) => { if (!done[q.i] && d + c < dist[q.i]) { dist[q.i] = d + c; next[q.i] = i; push(q.i, d + c) } }
      if (p.s.kind === 'stairs') {
        if (p.s.ports[p.y - 1]) relax(p.s.ports[p.y - 1], CLIMB * 1.6)
        if (p.s.ports[p.y + 1]) relax(p.s.ports[p.y + 1], CLIMB * 1.6)
      } else {
        const v = this.liftSpeed(p.s)
        for (const yy of p.s.stops) if (yy !== p.y) relax(p.s.ports[yy], 2 + p.s.wait * 1.3 + Math.abs(yy - p.y) / v)
      }
      for (const q of this.portsBySeg[p.seg]) if (q !== p) relax(q, Math.abs(q.x - p.x) / WALK + .2)
    }
    const f = { t: this.t, seg, x, dist, next }
    this.routes.set(key, f)
    return f
  }
  liftSpeed(s) { const k = SHAFTS[s.kind]; return k.speed + (k.fast - k.speed) * this.powered(s) }
  cost(d, x, y) {
    const f = this.field(x, y), seg = this.seg[at(clamp(Math.floor(d.x), 0, W - 1), d.y)]
    if (seg === f.seg) return Math.abs(d.x - x) / WALK
    let best = Infinity
    for (const p of this.portsBySeg[seg] || []) best = Math.min(best, Math.abs(p.x - d.x) / WALK + f.dist[p.i])
    return best
  }
  plan(d, x, y) {
    const f = this.field(x, y), seg = this.seg[at(clamp(Math.floor(d.x), 0, W - 1), d.y)]
    if (seg === f.seg) return [{ k: 'walk', x }]
    let best = Infinity, p = null
    for (const q of this.portsBySeg[seg] || []) { const c = Math.abs(q.x - d.x) / WALK + f.dist[q.i]; if (c < best) { best = c; p = q } }
    if (!p || best === Infinity) return null
    const legs = [{ k: 'walk', x: p.x }]
    for (let guard = 0; guard < 200; guard++) {
      const i = f.next[p.i]
      if (i < 0) break
      const q = this.ports[i]
      if (q.s === p.s) {
        const l = legs[legs.length - 1]
        if (l.k === 'ride' && l.s === p.s.id && p.s.kind === 'stairs') l.to = q.y
        else legs.push({ k: 'ride', s: p.s.id, from: p.y, to: q.y })
      } else legs.push({ k: 'walk', x: q.x })
      p = q
    }
    legs.push({ k: 'walk', x })
    return legs
  }

  // ---------- dwarves ----------
  name1() { const r = this.rand; return `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST_A[Math.floor(r() * LAST_A.length)]}${LAST_B[Math.floor(r() * LAST_B.length)]}` }
  pick(a) { return a[Math.floor(this.rand() * a.length)] }
  spawn(kind, spr, x = GATE + 1 + this.rand() * 4, y = 0) {
    const r = this.rand
    const d = { id: this.nextId++, kind, name: this.name1(), spr, plain: spr, x, y, fy: y, st: 'idle', dir: r() < .5 ? -1 : 1, plan: null, dest: 0, home: 0, job: 0, shaft: 0, until: 0, shift: 6, food: 60 + r() * 40, drink: 50 + r() * 50, fun: 40 + r() * 50, shop: 40 + r() * 60, mood: 65, stress: 0, waited: 0, thoughts: [], child: false }
    this.dwarves.push(d)
    return d
  }
  think(d, text, mood = 0) {
    d.mood = clamp(d.mood + mood, 0, 100)
    if (d.thoughts[0]?.text !== text) { d.thoughts.unshift({ text, mood }); if (d.thoughts.length > 6) d.thoughts.pop() }
  }
  remove(d) {
    d.gone = true
    this.part(d)
    const h = this.rooms.get(d.home), j = this.rooms.get(d.job), t = this.rooms.get(d.dest)
    if (h) h.tenants = h.tenants.filter(i => i !== d.id)
    if (j) j.staff = j.staff.filter(i => i !== d.id)
    if (t) { if (d.st === 'in') t.inside--; else t.coming-- }
    const s = this.shafts.get(d.shaft)
    if (s) for (const y in s.q) for (const k of ['up', 'down']) s.q[y][k] = s.q[y][k].filter(o => o !== d)
  }
  // Send a dwarf to a room (or, with no room, back out of the gate).
  go(d, room, hours, why, spot) {
    this.release(d)
    const x = spot !== undefined ? spot : room ? room.x + .8 + this.rand() * (room.w - 1.6) : GATE + 1 + this.rand() * 4
    const plan = this.plan(d, x, room ? room.y : 0)
    if (!plan) return false
    d.plan = plan; d.leg = 0; d.st = 'walk'; d.why = why; d.hours = hours; d.lost = false; d.waited = 0; d.flights = 0
    d.dest = room ? room.id : 0
    if (room) room.coming++
    return true
  }
  release(d) {
    const r = this.rooms.get(d.dest)
    if (r) { if (d.st === 'in') r.inside = Math.max(0, r.inside - 1); else r.coming = Math.max(0, r.coming - 1) }
    d.dest = 0
  }
  rest(d, hours) { d.st = 'idle'; d.until = this.t + hours * HOUR }

  working(d) { const h = (this.hour - d.shift + 24) % 24; return h < 8 }
  sleeping(d) { const h = (this.hour - d.shift + 24) % 24; return h >= 15.5 }

  decide(d) {
    if (d.kind === 'vis' || d.kind === 'vip') return this.decideVisitor(d)
    if (d.kind === 'migrant') { d.kind = 'res' }
    if (d.kind === 'leaving') { if (d.y === 0 && Math.abs(d.x - GATE - 3) < 4) return this.remove(d); if (!this.go(d, null, 0, 'leaving')) this.remove(d); return }
    if (d.moody) return this.rest(d, .5)
    const home = this.rooms.get(d.home), job = this.rooms.get(d.job)
    if (job && this.working(d) && !d.child && !job.broken) {
      const left = 8 - (this.hour - d.shift + 24) % 24
      if (left > .4 && this.go(d, job, left, 'work')) return
      if (left > .4) this.think(d, 'could not reach work', -4)
    }
    if (this.sleeping(d) && home) {
      const left = 24 - (this.hour - d.shift + 24) % 24
      if (this.go(d, home, left, 'sleep')) return
    }
    const wants = [['food', d.food], ['drink', d.drink], ['fun', d.fun], ['shop', d.shop + 25]].sort((a, b) => a[1] - b[1])
    for (const [need, v] of wants) {
      if (v > 62) break
      const r = this.choose(d, need)
      if (r && this.go(d, r, .7 + this.rand() * .8, need)) return
      if (!r && v < 30 && need !== 'shop') this.think(d, { food: 'went hungry', drink: 'is dangerously sober', fun: 'was bored to tears' }[need], -1)
      if (need === 'food' && v < 15) { d.food = 45; this.think(d, 'ate a rat', -5) }      // colonies muddle through
      if (need === 'drink' && v < 10) { d.drink = 35; this.think(d, 'drank murky water', -5) }
    }
    if (home && d.dest !== d.home) { if (this.go(d, home, 1 + this.rand(), 'rest')) return }
    this.rest(d, .4 + this.rand() * .5)
  }
  // A play draws crowds when it is new and bores them within a couple of months.
  newPlay(r, free) {
    const cost = 900
    if (!free) { if (this.money < cost) return { ok: false, why: 'Not enough ☼' }; this.earn(-cost, 'other') }
    r.play = { day: this.day, title: this.pick([`The ${this.pick(LAST_A)} and the ${this.pick(LAST_B)}`, `${this.pick(FIRST)}, Prince of Barrels`, `Much Ado About ${this.pick(LAST_A)}s`, `The Taming of the ${this.pick(['Carp', 'Troll', 'Magma Crab', 'Mother-in-Law'])}`, `${this.pick(FIRST)} and ${this.pick(FIRST)}`, `A Midwinter Night's ${this.pick(['Ale', 'Tantrum', 'Mining'])}`, `The Merchant of ${this.name}`, `Waiting for ${this.pick(FIRST)}'s Lift`]) }
    return { ok: true }
  }
  freshness(r) { return r.play ? clamp(1.25 - (this.day - r.play.day) * .16, .3, 1.25) : .3 }
  open(r) {
    const k = ROOMS[r.type]
    if (r.build > 0 || r.broken || r.fire > 0) return false
    if (k.jobs && k.need && !r.staff.length) return false
    if (k.power && k.need && this.powered(r) < .35) return false
    return true
  }
  choose(d, need) {
    let best = null, score = -Infinity, any = false, full = false
    for (const r of this.rooms.values()) {
      const k = ROOMS[r.type]
      if (k.need !== need || !this.open(r) || this.wedding?.room === r.id) continue
      any = true
      if (r.inside + r.coming >= k.cap) { full = true; continue }
      const c = this.cost(d, r.x + r.w / 2, r.y)
      if (c === Infinity) continue
      const s = (k.joy || 60) * .35 * (r.type === 'theater' ? this.freshness(r) : 1) - c * 1.1 + this.rand() * 22 - (r.id === d.lastFun ? 25 : 0)
      if (s > score) { score = s; best = r }
    }
    if (!best) this.missed[need] += full || any ? 1 : 1.5
    return best
  }
  decideVisitor(d) {
    if (d.y === 0 && d.bye && Math.abs(d.x - GATE - 3) < 5) { this.farewell(d); return this.remove(d) }
    if (d.stay && (this.hour > 20 || this.hour < 5) && !d.bye) {
      const inn = this.rooms.get(d.home) || this.bookInn(d)
      if (inn) { const left = (24 - this.hour + 7 + this.rand() * 2) % 24; if (this.go(d, inn, left, 'sleep')) return }
      else { this.missed.bed++; d.stay = false; d.failed = (d.failed || 0) + 1 }
    }
    if (d.slept && !d.bye && d.kind === 'vis') d.bye = this.rand() < .7
    while (d.wishes.length && !d.bye) {
      const w = d.wishes.shift(), r = this.choose(d, w)
      if (r && this.go(d, r, .7 + this.rand(), w)) return
      d.failed = (d.failed || 0) + 1
    }
    if (d.stay && !d.slept && this.hour > 5) return this.rest(d, .6)
    d.bye = true
    if (!this.go(d, null, 0, 'leaving')) { this.farewell(d); this.remove(d) }
  }
  bookInn(d) {
    for (const r of this.rooms.values()) if (r.type === 'inn' && r.build <= 0 && !r.broken && !r.dirty && r.tenants.length < 2 && this.cost(d, r.x + 1, r.y) < Infinity) { r.tenants.push(d.id); d.home = r.id; return r }
    return null
  }
  farewell(d) {
    if (d.kind !== 'vip') return
    const score = Math.round(clamp(100 - d.stress * 1.1 - (d.failed || 0) * 18 - (d.slept ? 0 : 25), 0, 100))
    this.flags.vipOut = false
    if (score >= 55) { this.liaison = 'good'; this.say(`The Outpost Liaison departs delighted (${score}/100) and will praise ${this.name} to the monarch.`, 'good') }
    else this.say(`The Outpost Liaison leaves unimpressed (${score}/100). ${d.stress > 30 ? 'Too long waiting for lifts.' : !d.slept ? 'There was no clean inn room.' : 'Too little to see and do.'}`, 'bad')
    this.emit('vip', { score })
  }

  arrive(d) {
    const r = this.rooms.get(d.dest)
    if (!r) return this.rest(d, .1)
    r.coming--; r.inside++
    d.st = 'in'; d.y = d.fy = r.y
    const k = ROOMS[r.type]
    d.until = this.t + d.hours * HOUR
    if (d.waited > 14) this.think(d, d.waited > 30 ? 'was furious after an endless wait for a lift' : 'was annoyed waiting for a lift', d.waited > 30 ? -6 : -2)
    if (d.flights > 4) { this.think(d, 'has sore legs from all the stairs', -2); d.stress = clamp(d.stress + 6, 0, 100) }
    if (d.why === 'sleep' || d.why === 'work' || d.why === 'rest' || d.why === 'wedding') return
    // A paying visit.
    r.visits++
    d.lastFun = d.why === 'fun' ? r.id : d.lastFun
    let price = k.price * (r.rent === 2 ? 1.35 : r.rent === 0 ? .7 : 1)
    if (k.eat) {
      if (this.stock[k.eat] >= 1) this.stock[k.eat]--
      else { const c = { food: 7, ale: 9, goods: 27 }[k.eat]; this.money -= c; this.today.imports -= c }
    }
    if (price) this.earn(Math.round(price), k.need === 'fun' ? 'fun' : 'trade', r.x + r.w / 2, r.y - r.h + 1)
    d[k.need] = clamp(d[k.need] + (k.joy || 70), 0, 100)
    if (k.need === 'drink') { d.fun = clamp(d.fun + 18, 0, 100); if (this.rand() < .15) d.drunk = this.t + 3 * HOUR }
    if (k.relax) d.stress = clamp(d.stress - k.relax, 0, 100)
    const praise = { food: 'enjoyed a hot meal', drink: 'enjoyed a fine ale', shop: 'bought something shiny', fun: `enjoyed the ${k.name}` }[k.need]
    this.think(d, praise, k.need === 'fun' ? 3 : 1.5)
  }

  stepDwarf(d, dt) {
    // One tick is a fraction of a second, so appetites are written per game hour.
    const h = dt / HOUR
    if (d.kind === 'res') {
      const asleep = d.st === 'in' && d.why === 'sleep'
      d.food = Math.max(0, d.food - h * (asleep ? 1.5 : 4)); d.drink = Math.max(0, d.drink - h * (asleep ? 1.5 : 5)); d.fun = Math.max(0, d.fun - h * 2.6); d.shop = Math.max(0, d.shop - h * 1.6)
      d.stress = Math.max(0, d.stress - h * (asleep ? 4 : 1) * (this.care ? 1.8 : 1))
    }
    if (d.rsvp && (d.st === 'idle' || d.why !== 'wedding' && (d.st === 'in' || d.st === 'walk'))) return this.attend(d)
    if (d.st === 'idle') {
      if (d.lost) { d.lost = false; const r = this.rooms.get(d.dest); if (r && this.go(d, r, d.hours, d.why)) return }
      if (this.t >= d.until) this.decide(d)
      return
    }
    if (d.st === 'in') {
      if (this.t < d.until) return
      const r = this.rooms.get(d.dest)
      if (r) d.y = d.fy = r.y
      if (d.why === 'sleep' && r?.type === 'inn') this.checkout(d, r)
      this.release(d); d.st = 'idle'
      if (d.why === 'sleep') d.slept = true
      return this.decide(d)
    }
    if (d.st === 'walk') {
      if (d.lost) { d.st = 'idle'; return }
      const leg = d.plan[d.leg]
      if (!leg) { if (d.dest) return this.arrive(d); d.st = 'idle'; d.until = this.t; return }
      if (leg.k === 'walk') {
        const step = WALK * dt * (d.stress > 60 ? 1.15 : 1) * (d.child ? 1.2 : 1), gap = leg.x - d.x
        if (Math.abs(gap) <= step) { d.x = leg.x; d.leg++ } else { d.dir = Math.sign(gap); d.x += d.dir * step }
        return
      }
      const s = this.shafts.get(leg.s)
      if (!s || !s.ports[leg.from] || !s.ports[leg.to]) { d.st = 'idle'; d.lost = true; return }
      d.shaft = s.id
      if (s.kind === 'stairs') { d.st = 'climb'; d.goal = leg.to; return }
      s.q[leg.from][leg.to < leg.from ? 'up' : 'down'].push(d)
      d.goal = leg.to; d.st = 'wait'; d.since = this.t
      d.wx = d.x + (d.id % 2 ? 1 : -1) * (1.1 + Math.min(6, s.q[leg.from].up.length + s.q[leg.from].down.length) * .32)
      return
    }
    if (d.st === 'climb') {
      const step = dt / CLIMB, gap = d.goal - d.fy
      const s = this.shafts.get(d.shaft)
      if (Math.abs(gap) <= step) { d.flights += 1; d.fy = d.y = d.goal; d.shaft = 0; d.st = 'walk'; d.leg++; if (s) d.x = s.x + s.w / 2; return }
      const before = Math.floor(d.fy)
      d.fy += Math.sign(gap) * step
      if (Math.floor(d.fy) !== before) d.flights++
      if (s) { const f = d.fy - Math.floor(d.fy); d.x = s.x + .35 + (Math.floor(d.fy) % 2 ? 1 - f : f) * (s.w - .7); d.dir = (Math.floor(d.fy) % 2 ? -1 : 1) * Math.sign(gap) }
      return
    }
    if (d.st === 'wait') {
      const w = this.t - d.since
      const gap = d.wx - d.x
      if (Math.abs(gap) > .1) d.x += Math.sign(gap) * Math.min(Math.abs(gap), dt * 2.5)
      if (w > 7) d.stress = clamp(d.stress + dt * (this.rooms.get(d.home)?.type === 'noble' ? 1.4 : .75), 0, 100)
      if (w > 60) {      // give up on this lift; its poor record will steer the next plan elsewhere
        const s = this.shafts.get(d.shaft)
        if (s) { for (const k of ['up', 'down']) s.q[d.y][k] = s.q[d.y][k].filter(o => o !== d); s.wait = Math.max(s.wait, 25) }
        this.routes.clear(); d.shaft = 0; d.waited += w; d.st = 'idle'; d.lost = true; d.until = this.t
      }
    }
  }
  checkout(d, r) {
    const price = Math.round(ROOMS.inn.price * (r.rent === 2 ? 1.35 : r.rent === 0 ? .7 : 1))
    this.earn(price, 'inn', r.x + 1, r.y)
    r.visits++; d.home = 0
    r.tenants = r.tenants.filter(i => i !== d.id)
    if (!r.tenants.length) r.dirty = r.dirty || .01
  }

  // ---------- lifts ----------
  stepLift(s, dt) {
    const k = SHAFTS[s.kind], v = this.liftSpeed(s)
    s.think = (s.think || 0) - dt
    if (s.think <= 0) { s.think = .25; this.dispatch(s, k) }
    for (const c of s.cars) {
      if (c.door > 0) { c.door -= dt; continue }
      const goals = c.calls.concat(c.pax.map(p => p.goal))
      if (!goals.length) {
        c.dir = 0
        const n = s.cars.indexOf(c), top = s.stops[0] ?? s.y0, bot = s.stops[s.stops.length - 1] ?? s.y1
        const rest = s.park === 'top' ? top : s.park === 'bottom' ? bot : Math.round(top + (bot - top) * (s.cars.length > 1 ? n / (s.cars.length - 1) : .5))
        const gap = rest - c.y
        if (s.park !== 'stay' && Math.abs(gap) > .01) c.y += Math.sign(gap) * Math.min(Math.abs(gap), v * dt * .7)
        continue
      }
      if (!c.dir || !goals.some(g => (g - c.y) * c.dir > -.001)) c.dir = Math.sign(goals.reduce((a, b) => Math.abs(b - c.y) < Math.abs(a - c.y) ? b : a) - c.y) || c.dir || 1
      let next = null
      for (const g of goals) if ((g - c.y) * c.dir > -.001 && (next === null || (g - next) * c.dir < 0)) next = g
      if (next === null) { c.dir = -c.dir; continue }
      const gap = next - c.y
      if (Math.abs(gap) <= v * dt) { c.y = next; this.stopCar(s, k, c, next) } else c.y += Math.sign(gap) * v * dt
      for (const p of c.pax) p.fy = c.y
    }
  }
  dispatch(s, k) {
    for (const c of s.cars) c.calls = []
    for (const y of s.stops) for (const way of ['up', 'down']) {
      const q = s.q[y]?.[way]
      if (!q?.length) continue
      const dir = way === 'up' ? -1 : 1
      const ranked = s.cars.filter(c => c.pax.length < k.cap).map(c => {
        const gap = y - c.y
        let cost = Math.abs(gap)
        if (c.dir && !(Math.sign(gap || dir) === c.dir && c.dir === dir)) cost += 6 + c.pax.length
        return { c, cost: cost + c.calls.length * 1.5 + c.pax.length * .4 }
      }).sort((a, b) => a.cost - b.cost)
      for (const r of ranked.slice(0, Math.ceil(q.length / k.cap))) if (!r.c.calls.includes(y)) r.c.calls.push(y)
    }
  }
  stopCar(s, k, c, y) {
    let moved = 0
    c.pax = c.pax.filter(p => { if (p.goal !== y) return true; p.st = 'walk'; p.y = p.fy = y; p.x = s.x + s.w / 2; p.shaft = 0; p.leg++; moved++; return false })
    c.calls = c.calls.filter(l => l !== y)
    const q = s.q[y]
    if (q) {
      if (!c.pax.length && !q[c.dir < 0 ? 'up' : 'down'].length) c.dir = q.up.length ? -1 : q.down.length ? 1 : c.dir
      const line = q[c.dir < 0 ? 'up' : 'down']
      while (line.length && c.pax.length < k.cap) {
        const d = line.shift()
        if (d.gone) continue
        const w = this.t - d.since
        d.waited += w; s.wait += (w - s.wait) * .08
        this.stats.wait += (w - this.stats.wait) * .02
        d.st = 'ride'; d.x = s.x + s.w / 2; c.pax.push(d); moved++
      }
    }
    if (moved) { c.door = .45 + moved * .07; this.emit('ding', { x: s.x, y }) }
    else c.door = .15
  }

  // ---------- the clock ----------
  step(dt) {
    const before = this.hour
    this.t += dt
    for (const s of this.shafts.values()) if (s.cars.length) this.stepLift(s, dt)
    let gone = false
    for (const d of this.dwarves) { if (!d.gone) this.stepDwarf(d, dt); if (d.gone) gone = true }
    if (gone) this.dwarves = this.dwarves.filter(d => !d.gone)
    for (const r of this.rooms.values()) this.stepRoom(r, dt)
    if (this.wedding?.room) this.stepWedding()
    if (Math.floor(before * 4) !== Math.floor(this.hour * 4)) this.quarter()
    if (Math.floor(before) !== Math.floor(this.hour)) this.hourly(Math.floor(this.hour))
  }
  stepRoom(r, dt) {
    const k = ROOMS[r.type]
    if (r.build > 0) { r.build -= dt; if (r.build <= 0) { r.build = 0; this.emit('done', { x: r.x + r.w / 2, y: r.y }); this.runPower() } return }
    if (r.fire > 0) this.burn(r, dt)
    if (r.broken || !k.make || r.fire > 0) return
    const cap = 150 + this.rank * 150
    r.idle = ''
    if (!r.staff.length) { r.idle = 'staff'; return }
    if (r.inside < 1) return
    if (k.use && this.stock[k.use[0]] < k.use[1]) { r.idle = 'supplies'; return }
    if (this.stock[k.make[0]] >= cap) { r.idle = 'full'; return }
    const p = k.power ? this.powered(r) : 1
    if (p < .3) r.idle = 'power'
    let speed = Math.min(r.inside, k.jobs) * (.2 + .8 * p)
    if (r.type === 'forge' && r.y >= 37) speed *= 1.5
    r.prog += speed * dt / HOUR / k.hours / 1.0
    if (r.prog >= 1) {
      r.prog -= 1
      if (k.use) this.stock[k.use[0]] -= k.use[1]
      this.stock[k.make[0]] += k.make[1]
      r.made += k.make[1]
      this.emit('make', { x: r.x + r.w / 2, y: r.y, what: k.make[0], n: k.make[1] })
    }
  }
  get wet() { return this.day > 0 && rng(this.seed + this.day * 7919)() < .22 }
  quarter() {
    const w = Math.sin(this.t / DAY * 5.1) * .3 + Math.sin(this.t / DAY * 13.7 + 2) * .2 + .85
    this.wind = clamp(w + (this.wet ? .3 : 0), .3, 1.5)
    this.runPower()
    // Moods drift toward what daily life deserves.
    for (const d of this.dwarves) if (d.kind === 'res') {
      const h = this.rooms.get(d.home)
      let goal = 58 + (h ? ROOMS[h.type].quality : -25)
      goal += d.fun > 45 ? 9 : d.fun < 15 ? -14 : 0
      goal += d.food < 20 ? -12 : 4
      goal += d.drink < 20 ? -14 : 5
      goal -= d.stress * .55
      if (d.wed && h?.tenants.includes(d.mate)) goal += 6
      if (h) goal -= h.loud * 7 - (h.rent === 0 ? 8 : h.rent === 2 ? -10 : 0)
      if (!d.job && !d.child && h?.type !== 'noble') goal -= 5
      goal += Math.min(10, this.artifacts.length * 2)
      d.mood += (clamp(goal, 0, 100) - d.mood) * .045
      if (h?.type === 'noble' && d.stress > 40) d.mood -= .3
    }
    for (const r of this.rooms.values()) {
      if (r.type === 'fountain' && this.open(r)) for (const d of this.dwarves) if (d.y === r.y && Math.abs(d.x - r.x - 1) < 6) d.stress = Math.max(0, d.stress - 3)
      if (r.tenants.length && ROOMS[r.type].beds) { let m = 0, n = 0; for (const d of this.dwarves) if (d.home === r.id) { m += d.mood; n++ } if (n) r.eval += (m / n - r.eval) * .3 }
      else if (ROOMS[r.type].cap && ROOMS[r.type].need) r.eval = clamp((r.last || r.visits) / ROOMS[r.type].cap * 55, 0, 100)
    }
    this.hire()
  }
  hire() {
    const free = this.dwarves.filter(d => d.kind === 'res' && !d.job && !d.child && this.rooms.get(d.home)?.type !== 'noble')
    if (!free.length) return
    // Basic needs come first when hands are short.
    const order = { shroom: 0, cereal: 0, kitchen: 0, tavern: 0, brewery: 1, barracks: 2, hospital: 2, cleaner: 2 }
    const jobs = [...this.rooms.values()].filter(r => r.build <= 0 && r.staff.length < (ROOMS[r.type].jobs || 0)).sort((a, b) => a.staff.length - b.staff.length || (order[a.type] ?? 3) - (order[b.type] ?? 3))
    for (const r of jobs) {
      if (!free.length) break
      let best = -1, c = Infinity
      for (let i = 0; i < Math.min(free.length, 12); i++) { const h = this.rooms.get(free[i].home); const q = h ? this.cost({ x: h.x + 1, y: h.y }, r.x + 1, r.y) : 50; if (q < c) { c = q; best = i } }
      if (best < 0) continue
      const d = free.splice(best, 1)[0]
      d.job = r.id; r.staff.push(d.id)
      d.shift = (ROOMS[r.type].need || r.type === 'barracks' ? [6, 14, 10, 18] : [6, 8, 7, 14])[(r.staff.length - 1 + r.id) % 4]
      d.spr = this.pick(JOB_SPRITE[r.type] || PLAIN)
    }
  }
  hourly(h) {
    this.care = [...this.rooms.values()].some(r => r.type === 'hospital' && r.build <= 0 && !r.broken && r.staff.length)
    // Rent, wages and the rest of the ledger close at midnight.
    if (h === 0) this.midnight()
    this.migrate(h)
    if (h >= 7 && h <= 17) this.visitors(h)
    if (h === 9) this.caravan()
    for (const r of this.rooms.values()) if (r.dirty) this.clean(r)
    for (const d of this.dwarves) if (d.kind === 'res' && !d.rsvp && this.rand() < .25) this.temper(d)
    if (this.day > 1) this.trouble(h)
    if (h === 12) this.checkVip()
    if (h === 10 && this.day - (this.flags.wedDay ?? 0) >= 3 && this.rand() < .3) this.court()
    this.measure()
    this.checkRank()
  }
  clean(r) {
    const crews = [...this.rooms.values()].filter(o => o.type === 'cleaner' && o.staff.length && o.build <= 0)
    let hands = 0
    for (const c of crews) hands += c.staff.length * .8
    const mess = [...this.rooms.values()].filter(o => o.dirty).length
    r.dirty += 1
    if (hands && this.rand() < hands / mess) { r.dirty = 0; return }
    if (r.dirty > 40 && !r.vermin) { r.vermin = true; this.say('Rats have moved into an inn room! Build a Chamber Crew.', 'bad', r.x, r.y) }
  }
  midnight() {
    this.reunite()
    for (const r of this.rooms.values()) {
      const k = ROOMS[r.type]
      if (k.beds) { const n = r.tenants.length; if (n) this.earn(Math.round(n * k.rent * [.7, 1, 1.35][r.rent]), 'rent') }
      this.earn(-Math.round((k.upkeep || 0) + k.cost * .012 + r.staff.length * 14), 'upkeep')
      r.last = r.visits; r.visits = 0; r.madeLast = r.made; r.made = 0
    }
    for (const s of this.shafts.values()) if (s.cars.length) this.earn(-s.cars.length * (s.kind === 'deep' ? 60 : 18), 'upkeep')
    const t = this.today, due = Math.round((t.rent + t.inn + t.trade + t.fun + t.export) * (RANKS[this.rank].tithe || 0))
    if (due) this.earn(-due, 'tithe')
    this.yesterday = this.today; this.today = this.blankDay()
    const y = this.yesterday
    this.emit('ledger', { net: y.rent + y.inn + y.trade + y.fun + y.export + y.upkeep + y.imports + y.tithe })
    if (this.day % 12 === 0) { this.say(`A new year dawns over ${this.name}. Grandfather Frostbeard's goat sleigh was seen over the peak!`, 'good'); this.emit('sleigh') }
  }
  vacancies() { const v = []; for (const r of this.rooms.values()) { const b = ROOMS[r.type].beds; if (b && r.build <= 0 && !r.broken) for (let i = r.tenants.length; i < b; i++) v.push(r) } return v }
  openJobs() { let n = 0; for (const r of this.rooms.values()) if (r.build <= 0) n += Math.max(0, (ROOMS[r.type].jobs || 0) - r.staff.length); return n }
  idlers() { let n = 0; for (const d of this.dwarves) if (d.kind === 'res' && !d.job && !d.child && this.rooms.get(d.home)?.type !== 'noble') n++; return n }
  migrate(h) {
    if (h < 6 || h > 20) return
    const v = this.vacancies(), pop = this.pop, mood = this.mood
    if (!v.length) return
    let n = 2 + pop * .035
    if (mood < 45) n *= .3; else if (mood > 65) n *= 1.4
    if (this.idlers() > 6 + pop * .25) n *= .25
    if (h === 7) n *= 3
    n = Math.min(v.length, Math.floor(n + this.rand()))
    let moved = 0
    for (let i = 0; i < n; i++) {
      const r = v[Math.floor(this.rand() * v.length)]
      if (r.tenants.length >= ROOMS[r.type].beds) continue
      const d = this.spawn('res', r.type === 'noble' ? this.pick(['noble', 'noblewoman', 'count']) : this.pick(PLAIN))
      if (this.cost(d, r.x + 1, r.y) === Infinity) { this.dwarves.pop(); continue }
      if (r.type !== 'noble' && this.rand() < .1) { d.child = true; d.spr = d.plain = 'child' }
      d.home = r.id; d.shift = this.pick([6, 7, 8, 14]); r.tenants.push(d.id); moved++
      this.think(d, `has arrived at ${this.name}`, 5)
    }
    if (moved > 5) this.say(`A wave of ${moved} migrants has arrived!`, 'good')
    if (moved && !this.flags.first) { this.flags.first = true; this.say(`The first settlers have come to ${this.name}. Strike the earth!`, 'good') }
  }
  visitors(h) {
    let pull = 0
    for (const r of this.rooms.values()) if (this.open(r)) { const k = ROOMS[r.type]; if (k.need) pull += (k.cap * (k.need === 'fun' ? .5 : .3)) * (r.type === 'wonder' || r.type === 'onsen' ? 1.8 : 1); if (k.guests) pull += 1.5 }
    pull = Math.min(pull, 8 + this.rank * 22) * (this.mood / 65)
    const station = [...this.rooms.values()].find(r => r.type === 'station' && this.open(r) && this.powered(r) > .35 && r.staff.length)
    const total = pull * (station ? 1.5 : 1) * (this.wet && !station ? .55 : 1)
    let n = total / 11
    n = Math.floor(n + this.rand())
    const inns = [...this.rooms.values()].filter(r => r.type === 'inn' && !r.dirty).length
    for (let i = 0; i < n; i++) {
      const rail = station && this.rand() < .5
      const d = this.spawn('vis', this.pick(VISITORS), rail ? station.x + 2 + this.rand() * 6 : undefined, rail ? station.y : 0)
      const menu = ['food', 'drink', 'fun', 'fun', 'shop']
      d.wishes = Array.from({ length: 1 + Math.floor(this.rand() * 3) }, () => this.pick(menu))
      d.stay = this.rand() < Math.min(.7, inns * .08)
      this.today.visitors++
    }
  }
  caravan() {
    if (this.day % 3 !== 1) { this.exportGoods(.5); return }
    const from = this.pick(['the hill dwarves', 'the human plains', 'the elven woods', 'a far Mountainhome'])
    const made = this.exportGoods(1)
    this.emit('caravan')
    this.say(made ? `A caravan from ${from} bought crafts worth ${made}☼.` : `A caravan from ${from} found no crafts to buy. Workshops make crafts.`, made ? 'good' : 'info')
  }
  exportGoods(share) {
    const keep = this.count('market') * 6
    const n = Math.floor(Math.max(0, this.stock.goods - keep) * share)
    if (!n) return 0
    this.stock.goods -= n
    this.earn(n * 26, 'export', GATE + 3, 0)
    return n * 26
  }
  temper(d) {
    if (d.mood > 22) return
    if (d.mood < 10 && this.rand() < .35 && !d.child) {
      const near = [...this.rooms.values()].filter(r => r.build <= 0 && !r.broken && Math.abs(r.y - d.y) < 4 && r.type !== 'throne' && r.type !== 'wonder')
      const r = near.length && this.pick(near)
      if (r) { r.broken = 1; this.say(`${d.name} throws a tantrum and wrecks the ${ROOMS[r.type].name}!`, 'bad', r.x, r.y); this.think(d, 'took joy in destruction lately', 25); this.emit('smash', { x: r.x + r.w / 2, y: r.y }); this.runPower(); return }
    }
    if (this.rand() < .4) {
      const why = this.grievance(d)
      const h = this.rooms.get(d.home), j = this.rooms.get(d.job)
      if (h) h.tenants = h.tenants.filter(i => i !== d.id)
      if (j) j.staff = j.staff.filter(i => i !== d.id)
      d.home = d.job = 0; d.kind = 'leaving'; this.release(d); this.part(d)
      if (d.st === 'in') { d.st = 'idle'; d.until = 0 }
      this.left ||= {}
      this.left[why] = (this.left[why] || 0) + 1
      if (d.pet || !this.lastLeft || this.t - this.lastLeft > 14 * HOUR) {
        const n = Object.values(this.left).reduce((a, b) => a + b, 0), main = Object.entries(this.left).sort((a, b) => b[1] - a[1])[0][0]
        this.say(n > 1 && !d.pet ? `${n} dwarves have left ${this.name}. Most of them ${main}.` : `${d.name} has had enough and is leaving. They ${why}.`, 'bad', d.x, d.y)
        this.lastLeft = this.t; this.left = {}
      }
    }
  }
  grievance(d) {
    const h = this.rooms.get(d.home)
    if (!d.home) return 'had nowhere to sleep'
    if (d.stress > 30) return 'spent too long queueing for lifts'
    if (d.drink < 25) return 'could not get a drink'
    if (d.food < 25) return 'could not get a decent meal'
    if (h?.loud) return 'could not sleep for the noise'
    if (h?.rent === 2) return 'thought the rent was robbery'
    if (d.fun < 25) return 'had nothing fun to do'
    return 'longed for something better'
  }
  repairCost(r) { return Math.round(ROOMS[r.type].cost * .25) }
  // The wrecked rooms the treasury can pay for: this one first, then the cheapest.
  repairable(first) {
    const all = [...this.rooms.values()].filter(r => r.broken).sort((a, b) => (b === first) - (a === first) || this.repairCost(a) - this.repairCost(b))
    const list = []
    let cost = 0
    for (const r of all) { const c = this.repairCost(r); if (cost + c > this.money) break; cost += c; list.push(r) }
    return { all: all.length, list, cost }
  }
  repair(r) {
    const c = this.repairCost(r)
    if (this.money < c) return { ok: false, why: 'Not enough ☼' }
    this.earn(-c, 'build'); r.broken = 0; r.vermin = false; r.dirty = 0; this.runPower()
    return { ok: true }
  }

  // ---------- trouble ----------
  militia() { let n = 0; for (const r of this.rooms.values()) if (r.type === 'barracks' && r.build <= 0) n += r.staff.length; return n }
  trouble(h) {
    if (this.ask || this.wedding?.room) return   // nobody dares interrupt a wedding
    const r = this.rand, roll = r()
    this.quiet = (this.quiet ?? 20) - 1
    if (this.quiet > 0) return
    const chance = .06 + this.rank * .01
    if (roll > chance) return
    this.quiet = 18
    const kinds = ['mood', 'mood', 'love', 'thief']
    if (this.rank >= 2) kinds.push('fire', 'siege', 'cat')
    if (this.rank >= 3) kinds.push('siege')
    if (this.stats.deepest >= 30) kinds.push('beast', 'beast')
    if (this.count('adamant')) kinds.push('circus', 'circus', 'circus')
    this.happen(this.pick(kinds))
  }
  happen(kind) {
    const r = this.rand
    if (kind === 'mood') {
      const shop = [...this.rooms.values()].filter(o => ROOMS[o.type].make?.[0] === 'goods' && o.build <= 0 && o.staff.length)
      if (!shop.length) return
      const room = this.pick(shop), d = this.dwarves.find(o => o.id === room.staff[0])
      if (!d) return
      const thing = this.pick(['mug', 'throne', 'door', 'crown', 'amulet', 'coffer', 'figurine', 'lute', 'hammer', 'cabinet', 'puzzlebox'])
      const stuff = this.pick(['granite', 'mushroom wood', 'cave silk', 'silver', 'gabbro', 'plump helmet', 'rat bone', 'black diamond'])
      const title = `${this.pick(LAST_A)}${this.pick(LAST_B)} the ${this.pick(['Eternal', 'Beardy', 'Whispering', 'Unquenched', 'Final', 'Radiant', 'Slightly Damp'])} ${this.pick(['Dusk', 'Barrel', 'Echo', 'Deep', 'Breakfast', 'Oath', 'Nap'])}`
      const value = 800 + Math.floor(r() * 1800 * this.rank)
      const image = this.pick(['a dwarf waiting for a lift', 'a cheese', 'a dwarf and a carp. The dwarf is running', 'itself', 'mushrooms', `the founding of ${this.name}`])
      this.artifacts.push({ title, thing, stuff, value, by: d.name, image, day: this.day })
      this.earn(value, 'other', room.x + 2, room.y); d.mood = 100; d.moody = 0
      this.say(`${d.name} was struck by a strange mood and created ${title}, a ${stuff} ${thing}! It menaces with spikes and depicts ${image}.`, 'good', room.x + 1, room.y)
      this.emit('artifact', { x: room.x + 2, y: room.y })
    } else if (kind === 'love') {
      this.court()
    } else if (kind === 'cat') {
      if (!this.pop) return
      const d = this.pick(this.dwarves.filter(o => o.kind === 'res')); this.flags.cats = (this.flags.cats || 0) + 1
      this.think(d, 'was adopted by a cat', 15); d.cat = true; this.say(`A cat has adopted ${d.name}. Dwarves do not get a say in this.`, 'info')
      for (const o of this.rooms.values()) o.vermin = false
    } else if (kind === 'thief') {
      const m = this.militia()
      if (r() < .15 + m * .12) this.say('The militia caught a kobold thief red-handed. It dropped a shoe.', 'good')
      else { const loss = Math.min(Math.floor(Math.max(0, this.money) * .08), 400 * this.rank); if (loss > 0) { this.earn(-loss, 'other'); this.say(`A kobold thief slipped in and stole ${loss}☼! A Barracks would help.`, 'bad') } }
      this.emit('thief')
    } else if (kind === 'fire') {
      const c = [...this.rooms.values()].filter(o => ['kitchen', 'tavern', 'brewery', 'forge', 'carpenter', 'dorm'].includes(o.type) && o.build <= 0 && !o.broken)
      if (!c.length) return
      const o = this.pick(c); o.fire = .01; o.spread = 0
      this.say(`Fire! The ${ROOMS[o.type].name} on level ${o.y} is burning!`, 'bad', o.x + 1, o.y); this.emit('fire', { x: o.x, y: o.y })
    } else if (kind === 'siege') {
      const tribute = Math.round(Math.min(600 * this.rank * this.rank, 300 + Math.max(0, this.money) * .3) / 10) * 10
      const odds = clamp(.12 + this.militia() * .11, 0, .95)
      this.ask = { title: 'A vile force of darkness has arrived!', spr: 'goblin', text: `Goblins are camped at the gate of ${this.name}. They want ${tribute}☼ to go away. Your militia has ${this.militia()} dwarves, giving about a ${Math.round(odds * 100)}% chance of victory.`, yes: `Pay ${tribute}☼`, no: 'Fight!', kind, tribute, odds }
    } else if (kind === 'beast' || kind === 'circus') {
      const bottom = [...this.rooms.values()].filter(o => o.y >= (kind === 'circus' ? 50 : 24) && o.build <= 0 && !o.broken && !['throne', 'wonder'].includes(o.type))
      if (!bottom.length) return
      const odds = clamp(this.militia() * (kind === 'circus' ? .035 : .08), 0, .95)
      const body = this.pick(['a towering eyeless newt', 'a huge feathered toad', 'a great three-eyed centipede', 'an enormous skinless owl'])
      const breath = this.pick(['Beware its poisonous vapours!', 'It has a gaunt appearance and it squirms and fidgets.', 'Beware its deadly dust!'])
      const lost = Math.min(bottom.length, kind === 'circus' ? 6 : 2)
      if (r() < odds) { const prize = 1500 * this.rank; this.earn(prize, 'other'); this.say(kind === 'circus' ? `Clowns poured out of the adamantine! The militia drove the whole circus back below. (+${prize}☼)` : `A Forgotten Beast came, ${body}. The militia slew it and sold the bones. (+${prize}☼)`, 'good', bottom[0].x, bottom[0].y) }
      else {
        for (let i = 0; i < lost; i++) bottom.splice(Math.floor(r() * bottom.length), 1)[0].broken = 1
        this.say(kind === 'circus' ? `You dug too deep. The circus is in town and ${lost} rooms are wrecked! Such fun.` : `A Forgotten Beast has come! ${body[0].toUpperCase() + body.slice(1)}. ${breath} It wrecked ${lost} rooms.`, 'bad', undefined)
        this.runPower()
      }
      this.emit('beast')
    }
  }
  answer(yes) {
    const a = this.ask
    this.ask = null
    if (!a) return
    if (a.kind === 'siege') {
      if (yes) { this.earn(-a.tribute, 'other'); this.say('The goblins take your coin and wander off, giggling.', 'info'); return }
      if (this.rand() < a.odds) { const loot = a.tribute; this.earn(loot, 'other'); this.say(`Victory! The militia routed the goblins and sold their socks for ${loot}☼.`, 'good'); for (const d of this.dwarves) if (d.kind === 'res') this.think(d, 'was proud of the militia', 4) }
      else {
        const c = [...this.rooms.values()].filter(o => o.y <= 8 && o.build <= 0 && !o.broken && o.type !== 'wonder')
        const n = Math.min(c.length, 1 + this.rank)
        for (let i = 0; i < n; i++) c.splice(Math.floor(this.rand() * c.length), 1)[0].broken = 1
        const loss = Math.min(Math.max(0, Math.floor(this.money * .15)), a.tribute); this.earn(-loss, 'other')
        this.say(`The goblins broke through, wrecked ${n} rooms and took ${loss}☼.`, 'bad'); this.runPower()
      }
    }
  }
  burn(r, dt) {
    r.fire += dt
    const m = this.militia(), quench = m ? Math.max(5, 16 - m) : 28
    r.spread = (r.spread || 0) + dt
    if (r.spread > 13) {
      r.spread = 0
      for (const o of this.rooms.values()) if (o.fire === 0 && !o.broken && o.build <= 0 && ROOMS[o.type].where !== 'surface' && Math.abs(o.y - r.y) <= 1 && o.x < r.x + r.w + 1 && r.x < o.x + o.w + 1 && this.rand() < .2) { o.fire = .01; o.spread = 0; break }
    }
    if (r.fire > quench) { r.fire = 0; r.broken = 1; this.say(`The fire is out. The ${ROOMS[r.type].name} on level ${r.y} needs repairs.`, 'info', r.x + 1, r.y); this.runPower() }
  }

  // ---------- weddings ----------
  person(id) { return id ? this.dwarves.find(d => d.id === id && d.kind === 'res') : undefined }
  isNoble(d) { return this.rooms.get(d.home)?.type === 'noble' }
  // Two grown, single residents fall for each other. The wedding then waits until the player names the hour.
  court() {
    if (this.wedding) return false
    const free = this.dwarves.filter(d => d.kind === 'res' && !d.child && !d.mate && !d.moody && this.rooms.has(d.home))
    if (free.length < 2) return false
    const a = this.pick(free)
    const others = free.filter(d => d !== a && this.isNoble(d) === this.isNoble(a))
    if (!others.length) return false
    // Workmates and neighbours meet more often than strangers do.
    const near = others.filter(d => d.home === a.home || d.job && d.job === a.job)
    const b = this.pick(near.length && this.rand() < .7 ? near : others)
    a.mate = b.id; b.mate = a.id; a.wed = b.wed = false
    this.wedding = { a: a.id, b: b.id, stage: 'waiting' }
    this.flags.wedDay = this.day
    this.think(a, `fell in love with ${b.name}`, 10); this.think(b, `fell in love with ${a.name}`, 10)
    this.say(`${a.name} and ${b.name} are in love and wish to marry! Hold the wedding whenever it suits you.`, 'good', a.x, a.y)
    this.emit('love')
    return true
  }
  canHost(r) { return !!r && (r.type === 'hall' || r.type === 'wonder') && r.build <= 0 && !r.broken && !(r.fire > 0) && !r.cut }
  venues() { return [...this.rooms.values()].filter(r => this.canHost(r)) }
  // Whoever is awake, off duty and closest comes along.
  guestsFor(r) {
    const w = this.wedding, a = this.person(w?.a), b = this.person(w?.b)
    if (!a || !b) return []
    const close = d => d.home && (d.home === a.home || d.home === b.home) || d.job && (d.job === a.job || d.job === b.job)
    return this.dwarves.filter(d => d.kind === 'res' && d !== a && d !== b && !d.moody && !this.sleeping(d) && !(d.job && !d.child && this.working(d)))
      .map(d => ({ d, c: this.cost(d, r.x + r.w / 2, r.y) - (close(d) ? 12 : 0) })).filter(o => o.c < 45)
      .sort((p, q) => p.c - q.c).slice(0, r.type === 'hall' ? 14 : 10).map(o => o.d)
  }
  startWedding(id) {
    const w = this.wedding, r = this.rooms.get(id), a = this.person(w?.a), b = this.person(w?.b)
    if (!a || !b || w.stage !== 'waiting') return { ok: false, why: 'Nobody is waiting to marry' }
    if (!this.canHost(r)) return { ok: false, why: 'That place cannot hold a wedding now' }
    const mid = r.x + r.w / 2, guests = this.guestsFor(r)
    Object.assign(w, { stage: 'gather', room: r.id, t: this.t, begun: this.t, here: 0, guests: guests.map(d => d.id) })
    a.spot = mid - .75; b.spot = mid + .75
    // Guests line both sides of the aisle.
    const room = r.w / 2 - 2.4, rows = Math.max(1, Math.ceil(guests.length / 2) - 1)
    guests.forEach((d, i) => { const far = 1.8 + (i >> 1) / rows * room; d.spot = mid + (i % 2 ? far : -far) })
    for (const d of [a, b, ...guests]) d.rsvp = true
    this.clearHall(r)
    this.say(`Wedding bells! ${a.name} and ${b.name} are off to the ${r.type === 'wonder' ? WONDERS[r.kind].name : ROOMS.hall.name}.`, 'good', mid, r.y)
    return { ok: true, room: r }
  }
  // Anyone who is only passing the time there makes way.
  clearHall(r) { for (const d of this.dwarves) if (d.dest === r.id && !d.rsvp) { d.hours = .1; if (d.st === 'in') d.until = this.t } }
  // Loiterers with nowhere to be step out into the tunnel.
  stepAside(r) {
    const outs = [r.x - .7, r.x + r.w + .7].filter(x => x > 0 && x < W && this.dug[at(Math.floor(x), r.y)])
    if (!outs.length) return
    for (const d of this.dwarves) if (d.st === 'idle' && !d.rsvp && d.y === r.y && d.x > r.x && d.x < r.x + r.w) {
      const x = outs.reduce((p, q) => Math.abs(q - d.x) < Math.abs(p - d.x) ? q : p)
      d.plan = [{ k: 'walk', x: x + (x < r.x ? -1 : 1) * this.rand() * .2 }]; d.leg = 0; d.st = 'walk'; d.why = ''
    }
  }
  attend(d) {
    const w = this.wedding, r = this.rooms.get(w?.room)
    if (r && this.go(d, r, 1e4, 'wedding', d.spot)) return
    d.rsvp = false; d.why = ''; d.st = 'idle'; d.until = this.t
    if (r && (d.id === w.a || d.id === w.b)) this.endWedding(`${d.name} could not reach the wedding`)
    else if (w?.guests) w.guests = w.guests.filter(i => i !== d.id)
  }
  stepWedding() {
    const w = this.wedding, r = this.rooms.get(w.room), a = this.person(w.a), b = this.person(w.b)
    if (!a || !b) return this.endWedding()
    if (!this.canHost(r)) return this.endWedding('The hall is no longer fit for a wedding')
    this.stepAside(r)
    const here = d => d?.st === 'in' && d.why === 'wedding', spent = this.t - w.t
    if (w.stage === 'gather') {
      w.here = w.guests.filter(i => here(this.person(i))).length
      if (here(a) && here(b) && (w.here === w.guests.length || spent > GATHER)) { w.stage = 'vows'; w.t = this.t; this.clearHall(r); this.emit('vows', { x: r.x + r.w / 2, y: r.y }) }
      else if (spent > PATIENCE) this.endWedding('The couple were stuck on the way')
    } else if (w.stage === 'vows' && spent >= VOWS) {
      w.stage = 'feast'; w.t = this.t
      this.marry(a, b)
      this.emit('wed', { x: r.x + r.w / 2, y: r.y })
    } else if (w.stage === 'feast' && spent >= FEAST) this.endWedding()
  }
  marry(a, b) {
    a.mate = b.id; b.mate = a.id; a.wed = b.wed = true
    for (const [d, o] of [[a, b], [b, a]]) { this.think(d, `got married to ${o.name}`, 30); d.stress = 0; d.fun = d.food = d.drink = 100 }
    const home = this.settle(a, b)
    this.say(`${a.name} and ${b.name} are married! ${home ? `They will share ${home.type === 'dorm' ? 'a corner of the' : 'the'} ${ROOMS[home.type].name} on level ${home.y}.` : 'They are still looking for a home to share.'}`, 'good', a.x, a.y)
  }
  // Everyone goes back to their day. A wedding cut short before the vows are done can be held again.
  endWedding(why) {
    const w = this.wedding, done = w.stage === 'feast', a = this.person(w.a), b = this.person(w.b), guests = new Set(w.guests)
    for (const d of this.dwarves) {
      if (done && d.kind === 'res' && d !== a && d !== b) {
        if (guests.has(d.id) && d.st === 'in' && d.why === 'wedding') { this.think(d, 'danced at a wedding', 9); d.fun = 100; d.drink = clamp(d.drink + 40, 0, 100); d.food = clamp(d.food + 40, 0, 100) }
        else this.think(d, 'heard wedding bells', 2)
      }
      if (!d.rsvp) continue
      d.rsvp = false
      if (d.why !== 'wedding') continue
      if (d.st === 'in' || d.st === 'walk' || d.st === 'idle') { this.release(d); d.st = 'idle'; d.until = this.t; d.why = '' }
      else { d.why = 'rest'; d.hours = .1 }   // still on the stairs or a lift: look in, then go home
    }
    if (done || !a || !b) this.wedding = null
    else { this.wedding = { a: a.id, b: b.id, stage: 'waiting' }; this.say(`${why}. ${a.name} and ${b.name} will wait for another day.`, 'bad', a.x, a.y) }
  }
  // Somebody left for good. Their partner stays behind.
  part(d) {
    const o = this.person(d.mate)
    if (o && o.mate === d.id) { this.think(o, `had their heart broken when ${d.name} left`, -15); o.mate = 0; o.wed = false }
    const w = this.wedding
    d.mate = 0; d.wed = false
    if (w && (w.a === d.id || w.b === d.id)) { if (w.room) this.endWedding(); else this.wedding = null; if (o) this.say(`${d.name} is gone. There will be no wedding with ${o.name}.`, 'bad') }
  }
  // Find a married couple one home: free beds first, the nicest on offer, or else trade places with a room-mate.
  settle(a, b) {
    const ha = this.rooms.get(a.home), hb = this.rooms.get(b.home)
    if (ha && ha === hb) return ha
    const noble = this.isNoble(a) || this.isNoble(b)
    const need = r => 2 - (r === ha) - (r === hb)
    const fit = [...this.rooms.values()].filter(r => ROOMS[r.type].beds >= 2 && (r.type === 'noble') === noble && r.build <= 0 && !r.broken && !r.cut)
      .filter(r => ROOMS[r.type].beds - r.tenants.length >= need(r)).sort((p, q) => ROOMS[q.type].quality - ROOMS[p.type].quality || need(p) - need(q))[0]
    if (fit) { this.house(a, fit); this.house(b, fit); return fit }
    const trades = [[ha, a, hb, b], [hb, b, ha, a]].filter(([r, , o]) => r && o && !r.broken).sort((p, q) => ROOMS[q[0].type].quality - ROOMS[p[0].type].quality)
    for (const [r, stays, other, moves] of trades) {
      const mate = r.tenants.map(i => this.person(i)).find(d => d && d !== stays && !(d.wed && r.tenants.includes(d.mate)))
      if (!mate) continue
      this.house(moves, r); this.house(mate, other); this.think(mate, 'gave up a bed for some newlyweds', 0)
      return r
    }
    return null
  }
  house(d, r) {
    const old = this.rooms.get(d.home)
    if (old === r) return
    if (old) old.tenants = old.tenants.filter(i => i !== d.id)
    d.home = r.id; r.tenants.push(d.id)
  }
  // Couples parted by demolition or a full house get another try every night.
  reunite() { for (const d of this.dwarves) if (d.kind === 'res' && d.wed && d.id < d.mate) { const o = this.person(d.mate); if (o && (d.home || o.home) && d.home !== o.home) this.settle(d, o) } }

  // ---------- progress ----------
  measure() {
    for (const k in this.missed) this.missed[k] *= .9
    const v = this.vacancies().length, pop = this.pop, jobs = this.openJobs(), idle = this.idlers()
    const cap = { food: 0, drink: 0, fun: 0 }
    let use = 0, make = 0
    for (const r of this.rooms.values()) { const k = ROOMS[r.type]; if (k.need in cap && !r.broken) cap[k.need] += k.cap; if (k.make?.[0] === 'food') make += (k.jobs * 8 / k.hours) * k.make[1]; if (k.use?.[0] === 'food') use += k.jobs * 8 / k.hours * .7 }
    use += pop * .9
    const lerp = (key, goal) => this.demand[key] += (clamp(goal, -100, 100) - this.demand[key]) * .35
    lerp('home', 45 + jobs * 7 - v * 9 - Math.max(0, idle - 3 - pop * .08) * 3 + this.missed.bed * 4)
    lerp('trade', pop ? (pop * .22 - cap.food) * 4 + (pop * .26 - cap.drink) * 3 + (this.missed.food + this.missed.drink + this.missed.shop) * 2 + Math.max(0, idle - 3) * 5 : 0)
    lerp('fun', pop ? (pop * .24 - cap.fun) * 3 + this.missed.fun * 3 : 0)
    lerp('earth', pop ? (use - make) / Math.max(12, use) * 110 + (this.stock.food < pop * .5 ? 45 : 0) : 10)
  }
  needsMet(n) {
    if (n === '@fun') return [...this.rooms.values()].some(r => ROOMS[r.type].cat === 'fun' && r.build <= 0)
    if (n === '@liaison') return this.liaison === 'good'
    if (n === '@mood') return this.mood >= 60
    return this.count(n) > 0
  }
  checkRank() {
    const n = RANKS[this.rank + 1]
    if (!n || this.pop < n.pop || !n.needs.every(([k]) => this.needsMet(k))) return
    this.rank++
    this.earn(n.bonus, 'other')
    this.say(this.rank === 6 ? `The monarch has arrived! ${this.name} is a Mountainhome!` : `${this.name} is now a ${n.name}! The monarch sends ${n.bonus}☼.`, 'good')
    this.emit('rank', { rank: this.rank })
  }
  checkVip() {
    if (this.rank !== 3 || this.liaison === 'good' || this.flags.vipOut || this.pop < 100 || this.day % 2) return
    this.flags.vipOut = true
    const d = this.spawn('vip', 'liaison')
    d.name = 'The Outpost Liaison'; d.wishes = ['drink', 'fun', 'food', 'fun']; d.stay = true
    this.vip = d.id
    this.say('The Outpost Liaison has arrived to inspect the colony! Have a clean inn room and keep the lifts moving.', 'info', GATE + 2, 0)
  }

  // ---------- saving ----------
  save() {
    const keep = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]))
    return {
      v: 1, ...keep(this, ['name', 'seed', 't', 'money', 'rank', 'stock', 'nextId', 'artifacts', 'today', 'yesterday', 'demand', 'liaison', 'flags', 'stats', 'quiet', 'log']),
      dug: Array.from({ length: D + 1 }, (_, y) => { let s = ''; for (let x = 0; x < W; x++) s += this.dug[at(x, y)]; return s }),
      treasure: [...this.treasure],
      wedding: this.wedding && this.wedding.stage !== 'feast' ? { a: this.wedding.a, b: this.wedding.b, stage: 'waiting' } : null,   // a ceremony in progress is held again
      rooms: [...this.rooms.values()].map(r => ({ ...r, staff: undefined, tenants: undefined, inside: 0, coming: 0 })),
      shafts: [...this.shafts.values()].map(s => ({ ...keep(s, ['id', 'kind', 'x', 'y0', 'y1', 'w', 'skip', 'park', 'spent', 'wait']), n: s.cars.length })),
      dwarves: this.dwarves.filter(d => d.kind === 'res').map(d => ({ ...keep(d, ['id', 'name', 'spr', 'plain', 'home', 'job', 'shift', 'child', 'thoughts', 'pet', 'mate', 'wed']), n: [d.food, d.drink, d.fun, d.shop, d.mood, d.stress].map(Math.round) })),
    }
  }
  static load(o) {
    const s = new Sim({ name: o.name, seed: o.seed })
    for (const k of ['t', 'money', 'rank', 'stock', 'nextId', 'artifacts', 'today', 'yesterday', 'demand', 'liaison', 'flags', 'stats', 'quiet', 'log']) if (o[k] !== undefined) s[k] = o[k]
    s.flags.vipOut = false
    o.dug.forEach((row, y) => { for (let x = 0; x < W; x++) s.dug[at(x, y)] = +row[x] })
    s.treasure = new Map(o.treasure)
    for (const r of o.rooms) { if (!ROOMS[r.type]) continue; r.staff = []; r.tenants = []; s.rooms.set(r.id, r); s.mark(r, r.id) }
    for (const h of o.shafts) {
      const n = { ...h, cars: [], q: {}, load: 0 }
      s.shafts.set(n.id, n); for (let i = 0; i < h.n; i++) s.addCar(n, true); s.markShaft(n)
    }
    s.quietLoad = true
    s.rebuild()
    for (const d of o.dwarves) {
      const n = s.spawn('res', d.spr)
      Object.assign(n, d); delete n.n
      ;[n.food, n.drink, n.fun, n.shop, n.mood, n.stress] = d.n
      const h = s.rooms.get(n.home), j = s.rooms.get(n.job)
      if (h) { h.tenants.push(n.id); n.x = h.x + .8 + s.rand() * (h.w - 1.6); n.y = n.fy = h.y } else n.home = 0
      if (j) j.staff.push(n.id); else n.job = 0
      n.until = s.t + s.rand() * HOUR
    }
    if (s.person(o.wedding?.a) && s.person(o.wedding?.b)) s.wedding = o.wedding
    s.nextId = Math.max(o.nextId, s.nextId)
    s.events = []; s.log = o.log || []
    s.runPower()
    return s
  }
}
