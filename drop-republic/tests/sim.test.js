// Run with:  node tests/sim.test.js
import { Sim, dist } from '../sim.js'
import { SpaceBattle, GroundBattle } from '../battle.js'
import { MISSIONS, missionOptions, medals, randomMission } from '../campaign.js'
import { FOES, HULLS, FORTS, HONOUR_STEPS } from '../data.js'
import { STARS, HEROES, BATTLES } from '../names.js'
import { botTurn } from './bot.js'
let bad = 0
const ok = (v, what) => { if (!v) bad++; console.log(`${v ? 'ok  ' : 'FAIL'} ${what}`) }
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e
const fresh = o => new Sim({ seed: 5, size: 'small', foes: ['vermilion'], ...o })
const home = S => S.planets.find(p => p.home === 0)

{ // the map
  let fair = 0
  for (let i = 0; i < 60; i++) { const S = new Sim({ seed: i * 31 + 1, size: ['small', 'medium', 'large'][i % 3], shape: ['cloud', 'spiral', 'ring', 'lanes'][i % 4], foes: FOES.slice(i % 4, i % 4 + (i % 3 ? 3 : 2)) }); if (S.players.every(P => { const h = S.planets.find(p => p.home === P.id); return S.planets.filter(p => p !== h && dist(p, h) <= 6.2).length >= 3 }) && new Set(S.planets.map(p => p.name)).size === S.planets.length) fair++ }
  ok(fair === 60, `every home has three neighbours in first reach (${fair}/60)`)
}
{ // habitability and money
  const S = fresh(), p = home(S)
  ok(near(S.hab(p), 1), 'home is paradise')
  const F = S.forecast(0); ok(near(F.net, F.save + F.tech + F.colony), 'the forecast adds up')
  const cr = S.me().cr, want = cr + F.save; S.endTurn(); ok(near(S.me().cr, want, .01), 'the turn does what the forecast said')
  const q = S.planets.find(q => q.owner < 0); q.t = 150; q.g = 2.5; q.owner = 0; q.pop = 2; ok(S.income(q) < 0, 'a hostile outpost costs money')
}
{ // building
  const S = fresh(), p = home(S), P = S.me(); P.cr = 5000; P.metal = 900
  const c = S.price(0, 'destroyer'); S.build(0, p, 'destroyer'); ok(near(P.cr, 5000 - c.cr) && near(P.metal, 900 - c.metal), 'ships cost credits and metal')
  S.cancel(0, p, 0); ok(near(P.cr, 5000) && near(P.metal, 900), 'cancelling refunds everything')
  for (let i = 0; i < 6; i++) { S.build(0, p, 'fort'); p.queue = p.queue.slice(0, 8) }
  ok(S.forts(p) === FORTS, 'an orbit holds four forts')
  P.tech.guns = 4; S.design(0, 'frigate', S.newest(0, 'frigate')); const a = S.price(0, 'frigate').cr; p.queue = []; S.build(0, p, 'frigate'); ok(near(S.price(0, 'frigate').cr * 2, a, 1), 'the first ship of a design costs double')
  S.cancel(0, p, 0); ok(S.isNew(0, 'frigate'), 'cancelling a prototype keeps the design new')
  p.queue = []; P.tech.mini = 6; const m0 = S.cost(0, 'dread').metal; S.design(0, 'dread', { mini: 5 }); ok(S.cost(0, 'dread').metal < m0 * .65 && S.cost(0, 'dread').cr > HULLS.dread.cr * 1.3, 'miniaturisation trades credits for metal')
}
{ // movement, range and settling
  const S = fresh(), p = home(S), f = S.fleetAt(0, p.id), ark = f.ships.find(s => s.k === 'colony')
  const far = S.planets.reduce((a, b) => dist(b, p) > dist(a, p) ? b : a); ok(S.send(f, [ark.id], far) === 'Out of range', 'ships stay within range of a colony')
  const to = S.planets.filter(q => q.owner < 0 && S.inRange(0, [ark], q)).sort((a, b) => dist(a, p) - dist(b, p))[0], n = S.trip(0, [ark], p, to)
  ok(S.send(f, [ark.id], to) === '', 'an ark sets off'); for (let i = 0; i < n; i++) S.endTurn(); ok(to.owner === 0, `and settles after the promised ${n} turns`)
  const S2 = fresh(), f2 = S2.fleetAt(0, home(S2).id); S2.addShips(home(S2), 0, ['fort']); ok(S2.send(f2, [f2.ships.at(-1).id], S2.planets[3]) === 'Forts cannot move', 'forts stay put')
}
{ // battles
  const S = fresh(), foe = S.planets.find(p => p.home === 1), P = S.me(); P.tech.guns = P.tech.shields = P.tech.suits = 5
  for (const k of ['destroyer', 'transport', 'dread']) S.design(0, k, S.newest(0, k))
  const f = S.addShips(foe, 0, ['dread', 'dread', 'destroyer', 'destroyer', 'transport', 'transport', 'transport', 'transport']); f.troops = 16; f.fresh = true
  let asked = 0; S.endTurn(d => { asked = d.odds; return true }); ok(asked > 1 && foe.owner === 0, 'orbit, then boots, then the flag'); ok(P.honour > 0, 'service earns honour')
  let w = 0; for (let i = 0; i < 40; i++) { const r = S.rand, A = { kind: 'republic', regs: 8, lift: 1, auto: true }, B = { kind: i % 2 ? 'bug' : 'rebel', regs: 8, militia: 0, lift: 1, auto: true }; w += new GroundBattle({ rand: r, a: A, b: B }).run().winner === 0 } ok(w > 4 && w < 36, `equal infantry is no walkover (${w}/40)`)
  const mk = n => Array.from({ length: n }, () => ({ ref: {}, k: 'destroyer', hp: 54, max: 54, gun: 14, speed: 3 })); let sw = 0; for (let i = 0; i < 40; i++) sw += new SpaceBattle({ rand: S.rand, a: { kind: 'republic', ships: mk(5), nukes: 0 }, b: { kind: 'bug', ships: mk(5), nukes: 0 } }).run().winner === 0; ok(sw > 6 && sw < 34, `equal fleets are a coin toss (${sw}/40)`)
  const b = new SpaceBattle({ rand: S.rand, a: { kind: 'republic', ships: mk(3), nukes: 0 }, b: { kind: 'bug', ships: mk(9), nukes: 0 } }); b.order(0, 'withdraw'); b.run(); ok(b.winner === 1 && b.units.some(u => u.side === 0 && u.hp > 0), 'a fleet can withdraw')
  const g = new GroundBattle({ rand: S.rand, a: { kind: 'republic', regs: 6, lift: 1 }, b: { kind: 'bug', regs: 3, militia: 0, lift: 1 } }); while (g.t < 2.8) g.step(); g.order(0, 'withdraw'); g.run(); ok(g.left(0) > 2, `retrieval brings troopers home (${g.left(0).toFixed(1)} of 6)`)
}
{ // old ships and new ones
  const S = fresh(), p = home(S), P = S.me(), f = S.fleetAt(0, p.id), mk = () => f.ships.filter(s => s.k === 'frigate').map(s => S.mark(0, s)).join(); P.cr = 5000; P.metal = 900; P.tech.range = 3
  ok(S.design(0, 'frigate', S.blueprint(0, 'frigate')) === false && !S.isNew(0, 'frigate'), 'adopting the same drawing changes nothing and costs nothing')
  S.design(0, 'frigate', { range: 2 }); S.design(0, 'frigate', { range: 3 }); ok(S.mark(0, S.blueprint(0, 'frigate')) === 2, 'a design nobody built gives its number back')
  S.build(0, p, 'frigate'); for (let i = 0; i < 2; i++) S.endTurn(); ok(mk() === '1,2', `a new frigate stays apart from the old one (Mk ${mk()})`)
  const old = JSON.parse(S.save()); for (const q of old.players) delete q.marks; const T = new Sim({ save: JSON.stringify(old) }), g = T.fleetAt(0, p.id); ok(g.ships.filter(s => s.k === 'frigate').map(s => T.mark(0, s)).join() === '1,2', 'saves from before design numbers get them on loading')
  const [a, b] = f.ships.filter(s => s.k === 'frigate'), r = S.fleetRange(0, [b]); ok(S.fleetRange(0, [a, b]) === S.fleetRange(0, [a]) && r > S.fleetRange(0, [a]), 'a mixed fleet goes only as far as its shortest-ranged ship')
  ok(S.rangeNeeded('frigate', r) === 3 && S.rangeNeeded('frigate', r + .1) === 4 && S.rangeNeeded('frigate', 99) === 0, 'the range a trip needs is worked out right')
  let same = true; for (const q of S.planets) if (q.owner !== 0) same &&= S.inRange(0, [b], q) === (S.nearest(0, q).d <= r + .01); ok(same, 'the distance on screen agrees with the range rule')
}
{ // names
  const all = [STARS, ...Object.values(HEROES), Object.keys(BATTLES)]; ok(all.every(l => new Set(l).size === l.length && l.length >= 38) && Object.values(BATTLES).every(v => /, (AD )?\d+( BC)?$/.test(v)), `the lists hold no doubles, and ${Object.keys(BATTLES).length} battles have a place and a year`)
  let secret = true, themed = true, own = true, clash = 0, n = 0
  for (let i = 0; i < 12; i++) {
    const S = new Sim({ seed: i * 53 + 2, size: 'large', foes: [FOES[i % 6], FOES[(i + 1) % 6], FOES[(i + 3) % 6]] })
    for (let t = 0; t < 45 && !S.over; t++) {
      botTurn(S); S.endTurn(); for (const p of S.nameless()) { own &&= S.honours(p).length === 3; own &&= S.christen(p, S.honours(p)[1]) && p.name in BATTLES && !S.christen(p, S.honours(p)[0]) }
      for (const p of S.planets) { const s = S.seen[p.id]; if (p.names[0]) { themed &&= p.name === p.names[0]; continue } if (!s || s.owner < 0) secret &&= /^[A-Z][a-z]+ [2-9]$/.test(p.name); else { const P = S.players[s.owner]; n++; themed &&= P.kind === 'bug' ? /^[A-Z][\w-]+ (Prime|[1-9]-[1-9])$/.test(p.name) : p.home === s.owner || HEROES[P.f].includes(p.name) } }
    }
    clash += S.planets.length - new Set(S.planets.map(p => p.name)).size
  }
  ok(secret, 'an unmapped or empty world is a star and a number, whoever may be living there'); ok(themed && n > 500, `enemy worlds are named in the manner of their owners (${n} looked at)`); ok(own, 'we choose one battle of three, once'); ok(!clash, 'no two worlds share a name')
  const S = fresh(), p = home(S), q = S.planets.find(q => q.owner < 0), old = JSON.parse(S.save()); for (const w of old.planets) { delete w.names; w.name = 'Old ' + w.id } const T = new Sim({ save: JSON.stringify(old) }); ok(T.planet(p.id).name === 'Old ' + p.id && T.planet(q.id).name !== 'Old ' + q.id && !T.nameless().length, 'in older saves our worlds keep their names')
}
{ // saves
  const S = fresh({ foes: ['ochre', 'quiet'] }); for (let i = 0; i < 25; i++) { botTurn(S); S.endTurn() }
  const T = new Sim({ save: S.save() }); for (let i = 0; i < 15; i++) { botTurn(S); S.endTurn(); botTurn(T); T.endTurn() } ok(S.save() === T.save(), 'a loaded game plays on identically')
}
{ // doctrines
  const S = fresh(); S.me().honour = HONOUR_STEPS[1]; ok(S.votes() === 2 && S.ballot().length === 3, 'honour brings votes'); S.adopt(S.ballot()[0]); ok(S.votes() === 1, 'a vote is spent')
}
{ // missions
  let made = 0, won = []; for (const m of MISSIONS) { const S = new Sim(missionOptions(m)), g = S.goal(); if (!g.done && !g.fail) made++; while (!S.over && S.turn < 260) { botTurn(S); S.endTurn() } if (S.over?.won) won.push(m.id); console.log(`     ${String(m.id).padStart(2)} ${m.name.padEnd(30)} ${S.over ? S.over.won ? `won ${'*'.repeat(medals(m, S.turn))}` : 'lost ' + S.over.why : 'open'} turn ${S.turn} par ${m.par}`) }
  ok(made === 15, 'all fifteen missions start undecided'); ok(won.length >= 6, `a simple bot wins some of them (${won.join(' ')})`)
  let r = 0, seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 40; i++) { const m = randomMission(rnd, FOES), S = new Sim({ ...m, mission: { goal: m.goal } }); const g = S.goal(); if (!g.done && !g.fail) r++ } ok(r === 40, 'random missions are playable')
}
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0)
