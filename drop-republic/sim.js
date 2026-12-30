// The simulation. No DOM in here, so it runs headless in tests. All state is plain data and saves as JSON.
import { TECH_IDS, TECH_MAX, techCost, HULLS, HULL_IDS, BUILDINGS, buildingCost, lift, rangeAt, speedAt, FACTIONS, LEVELS, SIZES, HONOUR_STEPS, DOCTRINES, thrift, PROTOTYPE, FORTS } from './data.js'
import { STARS, TARGETS, HEROES, BATTLES, HOMES } from './names.js'
import { SpaceBattle, GroundBattle } from './battle.js'
import { think, foreignDrop } from './ai.js'

const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const round1 = v => Math.round(v * 10) / 10
// What sets one design of a hull apart from another.
const spec = (k, b) => { const H = HULLS[k]; return [H.gun ? b.guns : 0, b.shields, H.range ? b.range : 0, H.range ? b.speed : 0, b.mini].join() }
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

export class Sim {
  constructor(o = {}) {
    if (o.save) { Object.assign(this, JSON.parse(o.save)); this.index(); this.number(); this.chart(); return }
    const { seed = Date.now() >>> 0, size = 'medium', shape = 'cloud', foes = ['vermilion', 'ballot'], level = 'trooper', mission = null, tweak = {} } = o
    this.v = 1; this.seed = seed; this.rs = seed >>> 0 || 1
    this.size = size; this.shape = shape; this.level = level; this.mission = mission; this.tweak = tweak
    this.turn = 1; this.over = null; this.nextId = 1; this.news = []; this.stats = { battles: 0, won: 0, kills: 0, lost: 0, drops: 0, taken: 0, history: [] }
    this.planets = []; this.fleets = []; this.players = []; this.seen = {}
    this.generate(tweak.n || SIZES[size].n, shape, ['republic', ...foes])
    this.setup(); this.index(); this.look(); this.planets.forEach(p => this.label(p))
  }
  // Mission extras: the marked world, the brain bug, a spell of peace.
  setup() {
    const T = this.tweak, home = this.planets.find(p => p.home === 0), foe = this.planets.find(p => p.home === 1)
    if (T.mark === 'foe') { foe.mark = 1; if (T.brain) { foe.brain = 1 } }
    if (T.mark === 'front') {
      const p = this.planets.filter(p => p.owner < 0 && !p.gift && dist(p, home) > 6).sort((a, b) => Math.abs(dist(a, home) - dist(a, foe) * .9) - Math.abs(dist(b, home) - dist(b, foe) * .9))[0]
      Object.assign(p, { mark: 1, owner: 0, pop: 30, t: 24, g: 1, size: 70, foundry: 1, battery: 2, barracks: 2, troops: 6, metal: 160 }); p.names[0] = 'Fort Heinrich'; p.bat = this.batteryMax(p); this.addShips(p, 0, ['frigate', 'destroyer', 'fort'])
    }
  }
  index() { this.pid = new Map(this.planets.map(p => [p.id, p])) }
  save() { return JSON.stringify(this, (k, v) => k === 'pid' ? undefined : v) }
  rand = () => { this.rs = this.rs + 0x6D2B79F5 >>> 0; let t = Math.imul(this.rs ^ this.rs >>> 15, 1 | this.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  r(a, b) { return a + this.rand() * (b - a) }
  pick(l) { return l[this.rand() * l.length | 0] }
  me() { return this.players[0] }
  planet(id) { return this.pid.get(id) }
  // News keeps the name a world had when it happened.
  tell(k, d = {}) { this.news.push({ k, turn: this.turn, ...(d.p ? { at: this.planet(d.p).name } : {}), ...d }) }

  // ---------- names ----------
  // Names come from the seed and the world, not from the dice, so they can never change how a war goes.
  dice(...n) { let h = this.seed | 0; for (const v of n) { h = Math.imul(h ^ v, 0x5bd1e995); h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2f); h ^= h >>> 13 } return h >>> 0 }
  // Somewhere in the list at random, then along it to the first name no world has had.
  unused(l, ...n) { const used = new Set(this.planets.flatMap(p => Object.values(p.names))), at = this.dice(...n) % l.length; for (let i = 0; i < l.length; i++) { const s = l[(at + i) % l.length]; if (!used.has(s)) return s } return 'New ' + l[at] }
  // What a side calls a world. -1 is nobody: a star and a number.
  called(p, o) {
    if (p.names[o]) return p.names[o]
    if (o < 0) { const stars = this.planets.flatMap(q => q.names[-1] ? [q.names[-1].replace(/ \d+$/, '')] : []), l = STARS.filter(s => !stars.includes(s)); return p.names[-1] = `${l[this.dice(p.id, 1) % l.length]} ${2 + this.dice(p.id, 2) % 8}` }
    const P = this.players[o]; if (P.kind !== 'bug') return p.names[o] = this.unused(HEROES[P.f], p.id, 3, o)
    // Every swarm has its own word, so two broods are never confused over the radio.
    const word = TARGETS[(this.dice(4) + o * 5) % TARGETS.length]
    return p.names[o] = p.home === o ? `${word} Prime` : this.unused(Array.from({ length: 81 }, (_, i) => `${word} ${1 + i / 9 | 0}-${1 + i % 9}`), p.id, 5)
  }
  // A world goes by the name we know it under. An unmapped one keeps its star, whoever may be living there. Once we have named a world we never call it anything else.
  label(p) { const s = this.seen[p.id], o = p.mark ? p.owner : s ? s.owner : -1; p.name = p.names[0] || (o === 0 ? p.name || this.called(p, -1) : this.called(p, o)) }
  nameless() { return this.planets.filter(p => p.owner === 0 && !p.names[0]) }
  honours(p) { const l = Object.keys(BATTLES), out = []; for (let i = 0; out.length < 3; i++) { const s = this.unused(l, p.id, 6, i); if (!out.includes(s)) out.push(s) } return out }
  christen(p, name) { if (p.owner !== 0 || p.names[0] || !this.honours(p).includes(name)) return false; p.names[0] = p.name = name; return true }
  // Games saved before worlds had several names: ours keep the ones they have.
  chart() { if (this.planets.every(p => p.names)) return; for (const p of this.planets) { p.names = {}; if (p.owner === 0 || p.home === 0 || p.name === 'Fort Heinrich') p.names[0] = p.name; else if (HOMES[this.players[p.home]?.f]) p.names[p.home] = p.name } for (const p of this.planets) this.label(p) }

  // ---------- the map ----------
  generate(n, shape, factions) {
    const pts = [], k = Math.sqrt(n), W = k * 4.7, H = k * 6.6
    this.W = W; this.H = H
    const inside = (x, y) => {
      const u = x / W * 2 - 1, v = y / H * 2 - 1, d = Math.hypot(u, v)
      if (shape === 'ring') return d > .5 && d < 1.02
      if (shape === 'lanes') return Math.abs(v) > .2 || Math.abs(u) < .22
      if (shape === 'spiral') { const a = Math.atan2(v, u), arm = ((a - d * 3.4) / Math.PI % 1 + 1) % 1; return d < 1.02 && (d < .28 || arm < .52) }
      return true
    }
    for (let gap = 4.1; pts.length < n && gap > 1.5; gap -= .12) for (let i = 0; i < 260 && pts.length < n; i++) { const p = { x: this.r(0, W), y: this.r(0, H) }; if (inside(p.x, p.y) && pts.every(q => dist(p, q) > gap)) pts.push(p) }
    // Homes go as far apart as the map allows; the Republic starts low on the map, near the thumb.
    const homes = [pts.reduce((a, b) => b.y * 1.2 - Math.abs(b.x - W / 2) * .3 > a.y * 1.2 - Math.abs(a.x - W / 2) * .3 ? b : a)]
    while (homes.length < factions.length) homes.push(pts.filter(p => !homes.includes(p)).reduce((a, b) => Math.min(...homes.map(h => dist(h, b))) > Math.min(...homes.map(h => dist(h, a))) ? b : a))
    // Every home gets three neighbours within first reach.
    const kept = new Set(homes)
    for (const h of homes) for (const p of pts.filter(p => !kept.has(p)).sort((a, b) => dist(a, h) - dist(b, h)).slice(0, 3)) { const d = dist(p, h); kept.add(p); if (d > 5.8) { p.x = h.x + (p.x - h.x) * 5.8 / d; p.y = h.y + (p.y - h.y) * 5.8 / d } }
    // Names used to be dealt here. The shuffle stays, because every mission's map is laid out by the dice that follow it.
    Array.from({ length: 62 }, (_, i) => i).sort(() => this.rand() - .5)
    for (const p of pts) this.planets.push({ id: this.nextId++, name: '', names: {}, x: round1(p.x), y: round1(p.y), size: Math.round(this.r(28, 118)), g: round1(Math.exp(this.r(-1, .95))), t: Math.round(this.r(-105, 165)), metal: Math.round(this.r(40, 230) * (this.rand() < .18 ? 2.4 : 1)), owner: -1, pop: 0, fund: 'both', foundry: 0, battery: 0, barracks: 0, troops: 0, queue: [], bat: 0 })
    const L = LEVELS.find(l => l.id === this.level)
    factions.forEach((f, i) => {
      const F = FACTIONS[f], p = this.planets[pts.indexOf(homes[i])], rich = i ? L.start : (this.tweak.bonus || 0)
      this.players.push({ id: i, f, kind: F.kind, name: F.name, tech: Object.fromEntries(TECH_IDS.map(t => [t, 1 + (rich > 1 ? 1 : 0)])), prog: Object.fromEntries(TECH_IDS.map(t => [t, 0])), focus: { range: 2, speed: 1, guns: 2, shields: 2, mini: 1, suits: 1, radical: 1 }, budget: { save: 40, tech: 30, colony: 30 }, cr: 160 + rich * 120, metal: 70 + rich * 40, blue: {}, honour: 0, doctrines: [], alive: true, ai: {}, last: {} })
      Object.assign(p, { owner: i, pop: 78, size: 100, g: F.ideal.g, t: F.ideal.t, metal: 420, foundry: 2 + (rich > 1), battery: 1, barracks: 1, troops: 3, home: i })
      if (HOMES[f]) p.names[i] = HOMES[f]
      p.bat = this.batteryMax(p)
      this.addShips(p, i, ['scout', 'scout', 'frigate', 'colony', ...(rich ? ['frigate', 'destroyer'] : [])])
      // Two decent worlds close by, so nobody starts in a desert.
      this.planets.filter(q => q.owner < 0 && !q.gift).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, this.tweak.gifts || 2).forEach((q, j) => { q.gift = 1; q.t = Math.round(F.ideal.t + this.r(8, 24) * (j ? 1 : -1)); q.g = round1(clamp(F.ideal.g * this.r(.75, 1.35), .3, 2.6)); q.size = Math.round(this.r(58, 95)); q.metal = Math.max(q.metal, 130) })
    })
  }

  // ---------- figures ----------
  trait(o, k) { return FACTIONS[this.players[o].f].traits[k] ?? 1 }
  has(o, d) { return this.players[o].doctrines.includes(d) }
  hab(p, o = p.owner) { const I = FACTIONS[this.players[o].f].ideal, t = 1 - Math.abs(p.t - I.t) / 70, g = clamp(1 - Math.abs(Math.log(p.g / I.g)) / 1.6, .1, 1); return t > 0 ? t * g : Math.max(-1, t) }
  maxPop(p, o = p.owner) { return Math.max(2, p.size * this.hab(p, o)) }
  blockaded(p) { return p.owner >= 0 && this.fleets.some(f => f.at === p.id && f.owner !== p.owner && this.power(f).gun > 0) }
  income(p) {
    if (p.owner < 0) return 0
    const h = this.hab(p), keep = 2 + Math.max(0, .35 - h) * 13
    let v = p.pop * .8 * this.trait(p.owner, 'income') * (1 + .08 * p.foundry) * (this.has(p.owner, 'taxes') ? 1.12 : 1)
    if (p.owner) v *= LEVELS.find(l => l.id === this.level).income
    return (this.blockaded(p) ? v * .4 : v) - keep
  }
  upkeep(o) { let v = 0; for (const f of this.fleets) if (f.owner === o) for (const s of f.ships) v += HULLS[s.k].cr * .014; return v }
  // Where next turn's money goes. The screens show exactly what the turn will do.
  forecast(o) {
    const P = this.players[o], own = this.planets.filter(p => p.owner === o), gross = own.reduce((n, p) => n + this.income(p), 0), up = this.upkeep(o), net = gross - up, b = P.budget, sum = b.save + b.tech + b.colony || 1
    const needy = own.filter(p => this.needs(p).length), colony = net > 0 && needy.length ? net * b.colony / sum : 0, tech = net > 0 ? net * b.tech / sum : 0
    return { gross, up, net, colony, tech, save: net - colony - tech, needy, share: needy.length ? colony / needy.length : 0, metal: needy.reduce((n, p) => n + this.dig(p, colony / needy.length), 0) }
  }
  needs(p) { const w = [], d = Math.abs(p.t - FACTIONS[this.players[p.owner].f].ideal.t); if (d >= .5 && p.fund !== 'mine' && p.fund !== 'none') w.push('terra'); if (p.metal >= .5 && p.fund !== 'terra' && p.fund !== 'none') w.push('mine'); return w }
  dig(p, cr) { const n = this.needs(p); return n.includes('mine') ? Math.min(p.metal, 1.5 * Math.pow(Math.max(0, cr / n.length), thrift.colony) * (.35 + .65 * Math.min(1, p.metal / 90)) * (this.has(p.owner, 'deep') ? 1.4 : 1)) : 0 }
  warm(p, cr) { const n = this.needs(p); return n.includes('terra') ? 1.05 * Math.pow(Math.max(0, cr / n.length), thrift.colony) * (this.has(p.owner, 'terraform') ? 1.5 : 1) : 0 }
  // One design per hull. It stays as drawn until someone draws a new one; the first ship of a new design costs extra.
  blueprint(o, k) { const b = this.players[o].blue[k]; return { k, range: 1, speed: 1, guns: 1, shields: 1, mini: 0, ...(b || {}) } }
  isNew(o, k) { return !!this.players[o].blue[k]?.proto }
  newest(o, k) { const T = this.players[o].tech; return { range: T.range, speed: T.speed, guns: T.guns, shields: T.shields, mini: Math.min(T.mini - 1, k === 'colony' ? 3 : 99) } }
  stale(o, k) { const b = this.blueprint(o, k), n = this.newest(o, k), H = HULLS[k]; return n.shields - b.shields + n.mini - b.mini + (H.gun ? n.guns - b.guns : 0) + (H.range ? n.range - b.range + n.speed - b.speed : 0) }
  design(o, k, d) {
    const P = this.players[o], T = P.tech, c = t => clamp(Math.round(d[t] || 1), 1, T[t]), b = { range: c('range'), speed: c('speed'), guns: c('guns'), shields: c('shields'), mini: clamp(Math.round(d.mini || 0), 0, T.mini - 1), proto: true }
    const now = spec(k, this.blueprint(o, k)), l = this.marks(o, k); if (spec(k, b) === now) return false
    // A drawing that never left the drawing board gives its number back.
    if (l.length > 1 && l.at(-1) === now && !this.afloat(o).some(s => s.k === k && spec(k, s) === now)) l.pop()
    P.blue[k] = b; if (!l.includes(spec(k, b))) l.push(spec(k, b)); return true
  }
  // Every design of a hull has a number, so old ships and new ones can be told apart. Ships keep the design they were built to.
  marks(o, k) { const M = this.players[o].marks ??= {}; return M[k] ??= [spec(k, { range: 1, speed: 1, guns: 1, shields: 1, mini: 0 })] }
  mark(o, s) { const l = this.marks(o, s.k), i = l.indexOf(spec(s.k, s)); return i < 0 ? l.length + 1 : i + 1 }
  afloat(o) { return [...this.fleets.filter(f => f.owner === o).flatMap(f => f.ships), ...this.planets.filter(p => p.owner === o).flatMap(p => p.queue.filter(q => q.ship).map(q => ({ id: Infinity, ...q.ship })))] }
  // Games saved before designs had numbers get them here, oldest ships first.
  number() { for (const P of this.players) if (!P.marks) { P.marks = {}; for (const s of [...this.afloat(P.id).sort((a, b) => a.id < b.id ? -1 : 1), ...Object.keys(P.blue).map(k => this.blueprint(P.id, k))]) { const l = this.marks(P.id, s.k); if (!l.includes(spec(s.k, s))) l.push(spec(s.k, s)) } } }
  price(o, k) { const c = this.cost(o, k), x = this.isNew(o, k) ? PROTOTYPE : 1; return { cr: c.cr * x, metal: c.metal, proto: x > 1 } }
  cost(o, k, b = this.blueprint(o, k)) {
    const H = HULLS[k], lv = (H.gun ? b.guns : 1) + b.shields + (H.range ? b.range * .5 + b.speed * .5 : 1) - 3
    return { cr: Math.round(H.cr * (1 + .13 * lv) * (1 + .09 * b.mini) * this.trait(o, 'cost') * (this.has(o, 'hulls') ? .88 : 1)), metal: Math.max(1, Math.round(H.metal * (1 + .07 * lv) * (k === 'colony' ? .95 : .89) ** b.mini)) }
  }
  stats1(o, s) {
    const H = HULLS[s.k]
    return { hp: H.hp * lift(s.shields) * this.trait(o, 'hp'), gun: H.gun * lift(s.guns) * this.trait(o, 'gun') * (this.has(o, 'gunnery') ? 1.12 : 1), range: H.range * rangeAt(s.range), speed: H.speed * speedAt(s.speed) * this.trait(o, 'speed') }
  }
  carry(o, ships) { return ships.reduce((n, s) => n + (s.k === 'transport' ? HULLS.transport.carry + (this.has(o, 'drops') ? 2 : 0) : 0), 0) }
  fleetRange(o, ships) { return Math.min(...ships.map(s => this.stats1(o, s).range)) }
  fleetSpeed(o, ships) { return Math.min(...ships.map(s => this.stats1(o, s).speed)) }
  power(f) { let gun = 0, hp = 0; for (const s of f.ships) { const q = this.stats1(f.owner, s); gun += q.gun; hp += q.hp * s.hp } return { gun, hp, v: Math.sqrt(gun * hp) } }
  batteryMax(p) { return p.battery * 46 * lift(this.players[p.owner].tech.shields) * this.trait(p.owner, 'battery') }
  batteryGun(p) { const m = this.batteryMax(p); return m ? p.battery * 11 * lift(this.players[p.owner].tech.guns) * this.trait(p.owner, 'battery') * (.4 + .6 * p.bat / m) : 0 }
  militia(p) { return p.pop / 24 * (this.has(p.owner, 'fights') ? 2 : 1) }
  troopLift(o) { return lift(this.players[o].tech.suits) ** .75 * this.trait(o, 'suits') }
  housing(p) { return p.barracks * 4 + (p.barracks && this.has(p.owner, 'service') ? 4 : 0) }
  // Rough strength of everything defending a world, for odds and for the enemy's planning.
  guard(p, not = -1) {
    let gun = 0, hp = 0
    for (const f of this.fleets) if (f.at === p.id && f.owner === p.owner && f.owner !== not) { const q = this.power(f); gun += q.gun; hp += q.hp }
    if (p.owner >= 0) { gun += this.batteryGun(p) * 1.1; hp += p.bat }
    return { v: Math.sqrt(gun * hp), gun, hp, ground: p.owner >= 0 ? (p.troops + this.militia(p) * .62) * this.troopLift(p.owner) * 1.08 : 0 }
  }
  // Range is counted from the closest colony, wherever the fleet itself may be.
  nearest(o, dest) { let d = Infinity, p = null; for (const q of this.planets) if (q.owner === o && q !== dest && dist(q, dest) < d) { d = dist(q, dest); p = q } return p && { p, d } }
  // The range technology a hull needs to cover d light-years, or 0 if no amount will do.
  rangeNeeded(k, d) { for (let lv = 1; lv <= TECH_MAX; lv++) if (HULLS[k].range * rangeAt(lv) + .01 >= d) return lv; return 0 }
  inRange(o, ships, dest) { const r = this.fleetRange(o, ships); return this.planets.some(p => p.owner === o && dist(p, dest) <= r + .01) }

  // ---------- orders ----------
  fleetAt(o, pid) { return this.fleets.find(f => f.owner === o && f.at === pid) }
  addShips(p, o, list) {
    let f = this.fleetAt(o, p.id)
    if (!f) this.fleets.push(f = { id: this.nextId++, owner: o, at: p.id, x: p.x, y: p.y, ships: [], troops: 0 })
    for (const s of list) f.ships.push(typeof s === 'string' ? { id: this.nextId++, ...this.blueprint(o, s), proto: undefined, hp: 1 } : s)
    return f
  }
  canBuild(o, p, k) {
    if (p.owner !== o) return 'Not your world'
    if (this.blockaded(p)) return 'Blockaded'
    if (p.queue.length >= 8) return 'Queue is full'
    const P = this.players[o]
    let c
    if (BUILDINGS[k]) { const lv = p[k] + p.queue.filter(q => q.k === k).length; if (lv >= BUILDINGS[k].max) return 'At maximum'; c = buildingCost(k, lv) } else c = this.price(o, k)
    if (P.cr < c.cr) return 'Needs credits'
    if (P.metal < c.metal) return 'Needs metal'
    if (k === 'fort' && this.forts(p) >= FORTS) return 'Orbit is full'
    if (k === 'colony' && p.pop < 16) return 'Too few people'
    return ''
  }
  forts(p) { const f = this.fleetAt(p.owner, p.id); return (f ? f.ships.filter(s => s.k === 'fort').length : 0) + p.queue.filter(q => q.k === 'fort').length }
  build(o, p, k) {
    if (this.canBuild(o, p, k)) return false
    const P = this.players[o], c = BUILDINGS[k] ? buildingCost(k, p[k] + p.queue.filter(q => q.k === k).length) : this.price(o, k)
    P.cr -= c.cr; P.metal -= c.metal
    const ship = BUILDINGS[k] ? null : this.blueprint(o, k)
    if (ship) { delete ship.proto; if (c.proto) delete P.blue[k].proto }
    p.queue.push({ k, cr: c.cr, metal: c.metal, left: c.proto ? c.cr / PROTOTYPE : c.cr, ship, proto: c.proto })
    return true
  }
  cancel(o, p, i) { const q = p.queue[i]; if (!q || p.owner !== o) return false; const P = this.players[o]; P.cr += q.cr; P.metal += q.metal; if (q.proto && P.blue[q.k]) P.blue[q.k].proto = true; p.queue.splice(i, 1); return true }
  yard(p) { return (22 + 70 * p.foundry) * (p.owner && this.players[p.owner] ? LEVELS.find(l => l.id === this.level).income : 1) }
  // Turns until queue item i is finished.
  eta(p, i = p.queue.length - 1) { let n = 0; for (let j = 0; j <= i; j++) n += p.queue[j].left; return Math.max(1, Math.ceil(n / this.yard(p))) }
  scrap(o, f, ids) {
    const p = this.planet(f.at); if (!p || p.owner !== o || f.owner !== o) return 0
    let m = 0
    f.ships = f.ships.filter(s => { if (!ids.includes(s.id)) return true; m += this.cost(o, s.k, s).metal * (this.has(o, 'salvage') ? .95 : .7); return false })
    this.players[o].metal += m; this.trim(f); return m
  }
  trim(f) {
    const cap = this.carry(f.owner, f.ships)
    if (f.troops > cap) { const p = this.planet(f.at); if (p && p.owner === f.owner) p.troops += f.troops - cap; f.troops = cap }
    if (!f.ships.length) this.fleets = this.fleets.filter(q => q !== f)
  }
  embark(f, n) { const p = this.planet(f.at); if (!p || p.owner !== f.owner) return 0; n = clamp(n, -f.troops, Math.min(p.troops, this.carry(f.owner, f.ships) - f.troops)); f.troops += n; p.troops -= n; return n }
  // Sends some or all ships of a docked fleet. Returns an error string, or '' when under way.
  send(f, ids, dest, troops = null) {
    const go = f.ships.filter(s => ids.includes(s.id))
    if (f.at == null) return 'Already under way'
    if (!go.length) return 'Choose some ships'
    if (dest.id === f.at) return 'Already there'
    if (go.some(s => !HULLS[s.k].speed)) return 'Forts cannot move'
    if (!this.inRange(f.owner, go, dest)) return 'Out of range'
    const cap = this.carry(f.owner, go), from = this.planet(f.at), n = Math.min(cap, troops ?? f.troops, f.troops)
    this.fleets.push({ id: this.nextId++, owner: f.owner, at: null, from: from.id, to: dest.id, x: f.x, y: f.y, speed: this.fleetSpeed(f.owner, go), ships: go, troops: n })
    f.troops -= n; f.ships = f.ships.filter(s => !go.includes(s)); this.trim(f)
    return ''
  }
  // Turns a trip would take.
  trip(o, ships, a, b) { return Math.max(1, Math.ceil(dist(a, b) / this.fleetSpeed(o, ships) - .001)) }
  research(o, pts) {
    const P = this.players[o], open = TECH_IDS.filter(t => P.tech[t] < TECH_MAX), sum = open.reduce((n, t) => n + P.focus[t], 0)
    if (!sum) { P.cr += pts; return }
    for (const t of open) {
      P.prog[t] += this.insight(o, t, pts)
      while (P.tech[t] < TECH_MAX && P.prog[t] >= techCost(P.tech[t])) { P.prog[t] -= techCost(P.tech[t]); P.tech[t]++; if (t === 'radical') this.eureka(o); else if (!o) this.tell('tech', { t, lv: P.tech[t] }) }
    }
  }
  insight(o, t, pts) {
    const P = this.players[o], sum = TECH_IDS.filter(q => P.tech[q] < TECH_MAX).reduce((n, q) => n + P.focus[q], 0)
    return sum && P.focus[t] ? 1.75 * Math.pow(pts * P.focus[t] / sum, thrift.tech) * this.trait(o, 'research') * (this.has(o, 'science') ? 1.2 : 1) : 0
  }
  // Radical research pays off at random.
  eureka(o) {
    const P = this.players[o], own = this.planets.filter(p => p.owner === o); if (!own.length) return
    const what = this.pick(['tech', 'tech', 'warm', 'warm', 'ore', 'survey', 'grant', 'recruits']), out = { what }
    if (what === 'tech') { const t = this.pick(TECH_IDS.filter(t => t !== 'radical' && P.tech[t] < TECH_MAX)); if (t) { P.tech[t]++; out.t = t; out.lv = P.tech[t] } }
    if (what === 'warm') { const w = FACTIONS[P.f].ideal.t; for (const p of own) p.t += clamp(w - p.t, -14, 14) }
    if (what === 'ore') { const p = this.pick(own); p.metal += 90; out.p = p.id }
    if (what === 'survey' && !o) for (const p of this.planets) this.glimpse(p)
    if (what === 'grant') { out.n = 120 + 40 * P.tech.radical; P.cr += out.n }
    if (what === 'recruits') for (const p of own) p.troops += 2
    if (!o) this.tell('radical', out)
  }
  // Citizens hand in their saucepans: credits for metal, dearer with every drive in the same turn.
  drive(o) { const P = this.players[o], n = P.drives || 0; return { cr: Math.round(90 * 1.35 ** n), metal: 12 } }
  saucepans(o) { const P = this.players[o], d = this.drive(o); if (P.cr < d.cr) return false; P.cr -= d.cr; P.metal += d.metal; P.drives = (P.drives || 0) + 1; return true }
  honour(o, n) { this.players[o].honour += n }
  votes(o = 0) { const P = this.players[o]; return HONOUR_STEPS.filter(s => P.honour >= s).length - P.doctrines.length }
  ballot() { const left = Object.keys(DOCTRINES).filter(d => !this.has(0, d)); const out = []; let s = this.seed + this.me().doctrines.length * 7919; while (out.length < 3 && left.length) { s = Math.imul(s ^ s >>> 13, 1540483477) >>> 0; out.push(left.splice(s % left.length, 1)[0]) } return out }
  adopt(d) { if (this.votes() > 0 && !this.has(0, d)) { this.me().doctrines.push(d); return true } return false }

  // ---------- the turn ----------
  // A generator, so the screen can stop to show a battle or ask about a drop. Headless callers use endTurn().
  *playTurn() {
    if (this.over) return
    this.news = []
    for (const P of this.players) if (P.id && P.alive) think(this, P)
    for (const f of this.fleets) if (f.at == null) {
      const d = this.planet(f.to), left = dist(f, d)
      if (left <= f.speed + .001) { f.x = d.x; f.y = d.y; f.arrive = d.id } else { f.x += (d.x - f.x) * f.speed / left; f.y += (d.y - f.y) * f.speed / left }
    }
    const fresh = this.fleets.filter(f => f.arrive)
    for (const f of fresh) this.dock(f)
    for (const p of this.planets) yield* this.contest(p)
    for (const p of this.planets) { this.settle(p); this.bombard(p) }
    this.economy()
    for (const P of this.players) if (P.alive && !this.planets.some(p => p.owner === P.id)) { P.alive = false; this.fleets = this.fleets.filter(f => f.owner !== P.id); this.tell('fall', { o: P.id }) }
    this.look(); this.judge()
    const mine = this.planets.filter(p => p.owner === 0)
    this.stats.history.push(this.players.map(P => this.planets.filter(p => p.owner === P.id).length))
    this.turn++
    if (this.votes() > 0) this.tell('vote')
    if (mine.length && this.forecast(0).net < 0) this.tell('broke')
  }
  endTurn(decide) { const g = this.playTurn(); let s = g.next(); while (!s.done) { if (s.value.battle) s.value.battle.run(); s = g.next(s.value.drop ? decide ? decide(s.value) : true : undefined) } }
  dock(f) {
    const p = this.planet(f.arrive), g = this.fleets.find(q => q !== f && q.owner === f.owner && q.at === p.id)
    if (!f.owner) this.tell('arrive', { p: p.id, ships: f.ships.map(s => ({ k: s.k, mark: this.mark(0, s) })), troops: f.troops })
    delete f.arrive; delete f.to; delete f.from; delete f.speed; f.at = p.id; f.fresh = true
    if (g) { g.ships.push(...f.ships); g.troops += f.troops; g.fresh = true; this.fleets = this.fleets.filter(q => q !== f) }
  }
  side(o, ships) {
    const kind = this.players[o].kind, dreads = ships.filter(s => s.k === 'dread').length, armed = ships.some(s => HULLS[s.k].gun)
    return { owner: o, kind, auto: true, nukes: !armed || kind === 'bug' ? 0 : o ? dreads : 1 + dreads + (this.has(0, 'nukes') ? 1 : 0), ships: ships.map(s => { const q = this.stats1(o, s); return { ref: s, k: s.k, hp: q.hp * s.hp, max: q.hp, gun: q.gun, speed: q.speed } }) }
  }
  *contest(p) {
    for (let guard = 0; guard < 8; guard++) {
      const here = this.fleets.filter(f => f.at === p.id)
      // Scouts peek and usually live. They never start a battle.
      const peek = f => f.ships.every(s => s.k === 'scout')
      for (const f of here) if (peek(f) && p.owner >= 0 && p.owner !== f.owner && f.fresh) {
        f.fresh = false; if (f.owner === 0) this.glimpse(p)
        const armed = p.bat > 0 || here.some(g => g.owner === p.owner && this.power(g).gun)
        if (armed && this.rand() < .3) { this.fleets = this.fleets.filter(g => g !== f); if (!f.owner) this.tell('scoutlost', { p: p.id }) }
      }
      const fleets = this.fleets.filter(f => f.at === p.id && !peek(f))
      const armed = f => this.power(f).gun > 0
      let a = null, b = null, battery = null
      const holder = p.owner >= 0 ? fleets.find(f => f.owner === p.owner) : null
      a = fleets.find(f => f.owner !== p.owner && p.owner >= 0 && (armed(f) || p.bat > 0 || holder && armed(holder)))
      if (a && (p.bat > 0 || holder)) { b = holder; battery = p.bat > 0 } else {
        a = null
        for (const f of fleets) for (const g of fleets) if (!a && f.owner !== g.owner && f.owner !== p.owner && g.owner !== p.owner && armed(f)) { a = f; b = g }
      }
      if (!a) break
      const bo = b ? b.owner : p.owner, As = a.ships, Bs = b ? b.ships : []
      const sa = this.side(a.owner, As), sb = this.side(bo, Bs), max = battery ? this.batteryMax(p) : 0
      const gunLift = o => lift(this.players[o].tech.guns)
      const battle = new SpaceBattle({ rand: this.rand, a: sa, b: sb, battery: battery ? { hp: p.bat, max, gun: this.batteryGun(p) } : null, guns: [gunLift(a.owner), gunLift(bo)] })
      battle.planet = p.id; battle.mine = a.owner === 0 ? 0 : bo === 0 ? 1 : -1
      if (battle.mine >= 0) { this.glimpse(p); yield { battle, p, a: a.owner, b: bo } }
      if (!battle.over) battle.run()
      this.afterSpace(p, battle, a, b, battery)
    }
    // Boots on the ground.
    for (const f of this.fleets.filter(f => f.at === p.id && f.troops > 0 && f.owner !== p.owner && p.owner >= 0)) {
      if (p.bat > 0 || p.owner === f.owner || this.fleets.some(g => g.at === p.id && g.owner === p.owner && this.power(g).gun)) continue
      const D = p.owner, odds = f.troops * this.troopLift(f.owner) / (this.guard(p).ground || .1)
      if (f.owner === 0) { this.glimpse(p); if (!(yield { drop: true, p, f, odds })) continue } else if (!foreignDrop(this, f, p, odds)) continue
      const orbit = this.power(f).gun, strikes = f.owner ? Math.min(2, orbit / 40 | 0) : (orbit ? 1 + Math.min(3, orbit / 45 | 0) : 0) + (this.has(0, 'nukes') ? 1 : 0)
      const battle = new GroundBattle({ rand: this.rand, a: { owner: f.owner, kind: this.players[f.owner].kind, regs: f.troops, lift: this.troopLift(f.owner), auto: true }, b: { owner: D, kind: this.players[D].kind, regs: p.troops, militia: this.militia(p), lift: this.troopLift(D), auto: true }, strikes, strikeLift: lift(this.players[f.owner].tech.guns), brain: !!p.brain })
      battle.planet = p.id; battle.mine = f.owner === 0 ? 0 : D === 0 ? 1 : -1
      if (battle.mine >= 0) yield { battle, p, a: f.owner, b: D }
      if (!battle.over) battle.run()
      this.afterGround(p, battle, f)
    }
    for (const f of this.fleets) if (f.at === p.id) delete f.fresh
  }
  afterSpace(p, b, fa, fb, battery) {
    const lost = [[], []]
    for (const u of b.units) {
      if (u.battery) { p.bat = Math.max(0, u.hp); if (p.bat < 1) p.bat = 0; continue }
      u.ref.hp = u.hp / u.max; if (u.hp <= 0) lost[u.side].push(u.ref)
    }
    let metal = 0
    for (const [i, f] of [fa, fb].entries()) { if (!f) continue; for (const s of lost[i]) metal += this.cost(f.owner, s.k, s).metal * .35; const cap0 = this.carry(f.owner, f.ships); f.ships = f.ships.filter(s => !lost[i].includes(s)); const cap = this.carry(f.owner, f.ships); if (cap < cap0) f.troops = Math.min(f.troops, Math.floor(f.troops * cap / cap0)); this.trim(f) }
    const A = fa.owner, B = fb ? fb.owner : p.owner, w = b.winner, owner = w === 0 ? A : B
    if (w >= 0) this.players[owner].metal += metal * (this.has(owner, 'salvage') ? 2.2 : 1)
    // Whoever lost and still flies goes home. A beaten home fleet slips away too.
    for (const f of [fa, fb]) if (f && f.ships.length && (w === 0 ? f === fb : f === fa)) this.retreat(f)
    if (b.mine >= 0) {
      const S = this.stats, won = w === b.mine, kills = lost[1 - b.mine].length, gone = lost[b.mine].length
      S.battles++; S.won += won; S.kills += kills; S.lost += gone
      this.honour(0, kills * 1 + (won ? 2 : 0) + (won && battery && b.mine === 0 ? 2 : 0))
      this.tell('space', { p: p.id, won, foe: b.mine ? A : B, kills, lost: gone, metal: won ? Math.round(metal) : 0, defend: b.mine === 1, fled: b.flee[b.mine] > 0 })
    } else for (const [i, o] of [A, B].entries()) if (lost[i].length) (this.players[o].ai.lost ||= {})[p.id] = this.turn
    if (A && w !== 0) { const ai = this.players[A].ai; ai.fear = Math.min(1.6, (ai.fear || 1) + .15); (ai.burnt ||= {})[p.id] = this.turn }
    if (B && w === 0) { const ai = this.players[B].ai; ai.hurt = this.turn }
  }
  retreat(f) {
    const here = this.planet(f.at), own = this.planets.filter(q => q.owner === f.owner && q.id !== f.at).sort((a, b) => dist(a, here) - dist(b, here))
    const go = f.ships.filter(s => HULLS[s.k].speed)
    if (!own.length || !go.length) { if (this.planet(f.at).owner !== f.owner) this.fleets = this.fleets.filter(q => q !== f); return }
    f.ships = go; Object.assign(f, { at: null, from: here.id, to: own[0].id, speed: this.fleetSpeed(f.owner, go) })
  }
  afterGround(p, b, f) {
    const D = p.owner, A = f.owner, left = Math.min(f.troops, Math.round(b.left(0) + .2)), won = b.winner === 0, sent = f.troops, hold = p.troops
    if (won) {
      const back = this.has(A, 'medics') ? Math.round((sent - left) / 3) : 0
      f.troops = 0; Object.assign(p, { owner: A, troops: Math.max(1, left + back), pop: Math.max(2, p.pop * (this.players[A].kind === this.players[D].kind || this.players[A].kind !== 'bug' && this.players[D].kind !== 'bug' ? .6 : .12)), queue: [], bat: 0, battery: p.battery >> 1, foundry: Math.max(0, p.foundry - 1), barracks: p.barracks >> 1, fund: 'both' })
      if (p.brain) { p.brain = 0; this.flagBrain = true }
      const loot = this.players[D].metal * .15; this.players[D].metal -= loot; this.players[A].metal += loot
      for (const g of this.fleets.filter(g => g.at === p.id && g.owner === D)) this.retreat(g)
    } else { f.troops = b.leaving ? left : 0; p.troops = Math.min(hold, Math.max(0, Math.round(b.left(1)))) }
    if (b.mine >= 0) {
      const mine = b.mine === (won ? 0 : 1)
      this.stats.battles++; this.stats.won += mine; if (!b.mine) this.stats.drops++; if (won && !A) this.stats.taken++
      this.honour(0, (mine ? 4 : 0) + (won && !A ? 4 : 0) + (b.mine === 0 ? 1 : 0))
      this.tell('ground', { p: p.id, won: mine, foe: b.mine ? A : D, defend: b.mine === 1, sent, left: b.mine ? p.troops : won ? p.troops : f.troops, fled: !!b.leaving })
    } else if (won) this.tell('taken', { p: p.id, by: A, from: D })
    if (D && won) (this.players[D].ai.hurt = this.turn)
  }
  settle(p) {
    if (p.owner >= 0) return
    const f = this.fleets.find(f => f.at === p.id && f.ships.some(s => s.k === 'colony')); if (!f) return
    if (this.fleets.some(g => g.at === p.id && g.owner !== f.owner && this.power(g).gun)) return
    const i = f.ships.findIndex(s => s.k === 'colony')
    f.ships.splice(i, 1); Object.assign(p, { owner: f.owner, pop: Math.min(HULLS.colony.pop, Math.max(3, this.maxPop(p, f.owner))), troops: 0, fund: 'both', queue: [] })
    if (f.troops) { p.troops += f.troops; f.troops = 0 }
    this.trim(f)
    if (!f.owner) { this.tell('settle', { p: p.id }); this.honour(0, 1) } else if (this.seen[p.id]?.turn >= this.turn - 1) this.tell('rival', { p: p.id, by: f.owner })
  }
  // Warships left above a disarmed enemy world grind it down.
  bombard(p) {
    if (p.owner < 0 || p.bat > 0) return
    for (const f of this.fleets) if (f.at === p.id && f.owner !== p.owner && !f.hold) {
      const g = this.power(f).gun; if (!g) continue
      p.pop -= g * .11; if (this.rand() < g / 70) p.troops = Math.max(0, p.troops - 1)
      if (this.rand() < g / 160) { const k = this.pick(['foundry', 'battery', 'barracks']); p[k] = Math.max(0, p[k] - 1) }
      if (p.pop < 1) {
        const o = p.owner; Object.assign(p, { owner: -1, pop: 0, troops: 0, queue: [], foundry: 0, battery: 0, barracks: 0, bat: 0 }); if (p.brain) { p.brain = 0; this.flagBrain = true }
        if (!f.owner) this.honour(0, 3)
        if (!f.owner || !o) this.tell('ash', { p: p.id, by: f.owner, from: o }); return
      }
      if (!f.owner || !p.owner) this.tell('bombard', { p: p.id, by: f.owner, from: p.owner })
    }
  }
  economy() {
    for (const P of this.players) {
      if (!P.alive) continue
      const F = this.forecast(P.id)
      P.last = { net: F.net, metal: F.metal }
      P.drives = 0; P.metal += this.planets.filter(p => p.owner === P.id && p.pop >= 5).length * .5
      P.cr += F.save; if (F.tech > 0) this.research(P.id, F.tech)
      for (const p of F.needy) {
        const m = this.dig(p, F.share), w = this.warm(p, F.share), want = FACTIONS[P.f].ideal.t - p.t
        p.metal = Math.max(0, p.metal - m); P.metal += m
        if (p.metal < .5 && m > 0 && !P.id) this.tell('dry', { p: p.id })
        if (w) { p.t += clamp(want, -w, w); if (Math.abs(want) <= w && !P.id) this.tell('green', { p: p.id }) }
      }
      if (P.cr < 0) { // The treasury is empty: the newest hulls are sold for what they fetch.
        const f = this.fleets.filter(f => f.owner === P.id && f.at != null).sort((a, b) => b.ships.length - a.ships.length)[0]
        if (f && P.cr < -40) { const s = f.ships.pop(); P.cr += this.cost(P.id, s.k, s).cr * .4; this.trim(f); if (!P.id) this.tell('sold', { k: s.k }) }
      }
    }
    for (const p of this.planets) {
      if (p.owner < 0) continue
      const o = p.owner, max = this.maxPop(p), siege = this.blockaded(p)
      p.pop = p.pop > max ? Math.max(max, p.pop * .93) : Math.min(max, p.pop + (.4 + p.pop * .11 * (1 - p.pop / max)) * this.trait(o, 'growth'))
      if (siege) continue
      p.bat = Math.min(this.batteryMax(p), p.bat + this.batteryMax(p) * .34)
      if (p.barracks && p.troops < this.housing(p)) p.troops = Math.min(this.housing(p), p.troops + p.barracks + (this.has(o, 'service') ? 1 : 0))
      let work = this.yard(p)
      while (p.queue.length && work > 0) {
        const q = p.queue[0], d = Math.min(work, q.left); q.left -= d; work -= d
        if (q.left > .01) break
        p.queue.shift()
        if (q.ship) { if (q.k === 'colony') p.pop = Math.max(4, p.pop - HULLS.colony.pop * .6); this.addShips(p, o, [{ id: this.nextId++, ...q.ship, hp: 1 }]) } else { p[q.k]++; if (q.k === 'battery') p.bat = this.batteryMax(p) }
        if (!o) this.tell('built', { p: p.id, what: q.k, mark: q.ship ? this.mark(0, { ...q.ship }) : 0 })
      }
      const f = this.fleetAt(o, p.id); if (f) for (const s of f.ships) s.hp = Math.min(1, s.hp + .25 + .08 * p.foundry)
    }
  }

  // ---------- what the Republic can see ----------
  glimpse(p) {
    const fl = this.fleets.filter(f => f.at === p.id && f.owner).map(f => ({ owner: f.owner, ships: f.ships.reduce((m, s) => (m[s.k] = (m[s.k] || 0) + 1, m), {}), v: this.power(f).v }))
    this.seen[p.id] = { turn: this.turn, owner: p.owner, pop: p.pop, t: p.t, metal: p.metal, foundry: p.foundry, battery: p.battery, bat: p.bat, barracks: p.barracks, troops: p.troops, fleets: fl, guard: p.owner > 0 ? this.guard(p) : null }
    this.label(p)
  }
  look() {
    const eyes = [...this.planets.filter(p => p.owner === 0).map(p => ({ x: p.x, y: p.y, r: 5 + .5 * this.me().tech.range })), ...this.fleets.filter(f => f.owner === 0).map(f => ({ x: f.x, y: f.y, r: f.ships.some(s => s.k === 'scout') ? 4.6 : 2.6 }))]
    this.eyes = eyes
    for (const p of this.planets) if (eyes.some(e => dist(e, p) <= e.r)) this.glimpse(p)
  }
  visible(q) { return this.eyes.some(e => dist(e, q) <= e.r) }

  // ---------- winning ----------
  goal() {
    const M = this.mission, mine = this.planets.filter(p => p.owner === 0), foes = this.players.filter(P => P.id && P.alive)
    const g = M?.goal || { k: 'conquer' }
    switch (g.k) {
      case 'colonies': return { text: `Hold ${g.n} worlds`, now: mine.length, need: g.n, done: mine.length >= g.n }
      case 'capture': { const p = this.planets.find(p => p.mark); return { text: `Take ${p.name}`, now: +(p.owner === 0), need: 1, done: p.owner === 0, p: p.id } }
      case 'hold': { const p = this.planets.find(p => p.mark); return { text: `Keep ${p.name} until turn ${g.turn}`, now: Math.min(this.turn, g.turn), need: g.turn, done: this.turn >= g.turn && p.owner === 0, fail: p.owner !== 0, p: p.id } }
      case 'brain': { const p = this.planets.find(p => p.mark); return { text: `Capture the brain bug on ${p.name}`, now: +(p.owner === 0), need: 1, done: p.owner === 0, fail: p.owner !== 0 && !p.brain, p: p.id } }
      case 'metal': return { text: `Stockpile ${g.n} metal`, now: Math.floor(this.me().metal), need: g.n, done: this.me().metal >= g.n }
      case 'citizens': return { text: `Earn ${g.n} honour`, now: Math.floor(this.me().honour), need: g.n, done: this.me().honour >= g.n }
    }
    const total = this.players.length - 1
    // Holding seven worlds in ten settles it. The rest is paperwork.
    if (mine.length >= this.planets.length * .7 && !this.mission?.strict) return { text: 'Seven worlds in ten are ours', now: total, need: total, done: true, landslide: true }
    return { text: total === 1 ? `Destroy ${this.players[1].name}` : 'Destroy every enemy of the Republic', now: total - foes.length, need: total, done: !foes.length }
  }
  judge() {
    const g = this.goal(), limit = this.mission?.limit
    if (!this.planets.some(p => p.owner === 0) || g.fail) this.over = { won: false, why: g.fail ? 'goal' : 'lost' }
    else if (g.done) this.over = { won: true }
    else if (!this.players.some(P => P.id && P.alive)) this.over = { won: true }
    else if (limit && this.turn >= limit) this.over = { won: false, why: 'late' }
    if (this.over) this.over.turn = this.turn
  }
}
