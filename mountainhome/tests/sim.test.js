// Run with:  node tests/sim.test.js   or   gjs -m tests/sim.test.js
import { Sim } from '../sim.js'
import { ROOMS, SHAFTS, W, D, DAY, HOUR } from '../data.js'
const out = globalThis.console?.log ? s => console.log(s) : s => print(s)
let bad = 0
const ok = (v, what) => { if (!v) bad++; out(`${v ? 'ok  ' : 'FAIL'} ${what}`) }
const run = (s, secs) => { for (let t = 0; t < secs; t += 1 / 20) s.step(1 / 20) }

{ // building rules
  const s = new Sim({ seed: 7 })
  ok(!s.check('dorm', 20, 3).ok, 'a room needs a way in')
  ok(s.buildShaft('stairs', 30, 0, 4).ok, 'stairs from the surface')
  ok(s.check('dorm', 24, 3).ok, 'a room can join a dug level')
  ok(s.build('dorm', 20, 3).ok && s.dug[3 * W + 27], 'a gap is tunnelled automatically')
  ok(!s.check('dorm', 22, 3).ok, 'rooms cannot overlap')
  ok(!s.check('quarry', 20, 4).ok, 'quarries need rock')
  ok(!s.check('windmill', 30, 0).ok && s.check('windmill', 10, 0).ok, 'windmills stand clear of the gate')
  ok(!s.checkShaft('lift', 40, 0, 16).ok, 'lifts reach 15 levels')
  ok(!s.checkShaft('lift', 40, 9, 12).ok, 'a shaft must start somewhere reachable')
  s.buildShaft('crank', 50, 0, 9)
  ok(!s.check('dorm', 46, 8).ok, 'a crankshaft alone gives no way in')
  const m = s.money, room = [...s.rooms.values()][0]
  s.demolish(room); ok(s.money > m && !s.occ[3 * W + 21], 'demolition refunds and clears')
}
{ // routing with a change of lifts
  const s = new Sim({ seed: 7 }); s.money = 1e6
  s.buildShaft('lift', 30, 0, 9); s.buildShaft('lift', 40, 9, 20)
  s.build('dorm', 44, 20); run(s, 5)
  const d = s.spawn('res', 'peasant'), r = [...s.rooms.values()][0]
  const p = s.plan(d, 45, 20)
  ok(p && p.filter(l => l.k === 'ride').length === 2, 'routes change lifts when needed')
  s.go(d, r, 1, 'rest'); run(s, 60)
  ok(d.y === 20 && r.inside >= 1, 'a dwarf rides down and arrives')
}
{ // power
  const s = new Sim({ seed: 7 }); s.money = 1e6
  s.buildShaft('stairs', 30, 0, 4); s.build('brewery', 24, 3); s.build('windmill', 20, 0); run(s, 10)
  const b = [...s.rooms.values()].find(r => r.type === 'brewery')
  ok(s.powered(b) === 0, 'no crankshaft, no power')
  s.buildShaft('crank', 23, 0, 4); run(s, 1)
  ok(s.powered(b) === 1, 'a crankshaft carries power down')
  s.buildShaft('crank', 10, 4, 9); s.build('brewery', 5, 8) ; run(s, 10)
  ok(s.shafts.size === 3 && [...s.shafts.values()][2].net === [...s.shafts.values()][1].net, 'nearby crankshafts share a drive train')
}
{ // a deep lift only stops at Great Halls
  const s = new Sim({ seed: 7 }); s.money = 1e6; s.rank = 6
  const x = [...Array(W).keys()].find(x => s.checkShaft('deep', x, 0, 44).ok)
  const l = s.buildShaft('deep', x, 0, 44).shaft
  ok(l.stops.length === 1, 'deep lift skips plain levels')
  const y = 24; const h = [...Array(W).keys()].find(x => s.check('hall', x, y).ok); s.build('hall', h, y)
  ok(l.stops.length === 2 && l.stops[1] === y, 'deep lift stops at a Great Hall')
}
{ // every seed is winnable: river, magma, wonders and seams all fit the map
  let good = 0
  for (let i = 1; i <= 40; i++) { const s = new Sim({ seed: i * 977 }); s.money = 1e9; s.rank = 6; s.seen.fill(1)
    const fits = (id, y, w) => { const r = ROOMS[id]; for (let x = 0; x <= W - r.w; x++) { const c = s.check(id, x, y); if (c.ok || /to this level first|Something blocks/.test(c.why)) return true } return false }
    const any = id => { for (let y = 1; y <= D; y++) if (fits(id, y)) return true; return false }
    if (['wheel', 'magma', 'gemmine', 'adamant', 'throne', 'station'].every(any)) good++; else out('seed ' + i + ' ' + ['wheel', 'magma', 'gemmine', 'adamant', 'throne', 'station'].filter(k => !any(k))) }
  ok(good === 40, `all needed terrain exists (${good}/40 seeds)`)
}
{ // saving
  const s = new Sim({ seed: 7, name: 'Testhold' })
  s.buildShaft('stairs', 30, 0, 4); s.build('dorm', 24, 3); run(s, DAY)
  const b = Sim.load(JSON.parse(JSON.stringify(s.save())))
  ok(b.name === 'Testhold' && b.pop === s.pop && b.pop > 0 && b.rooms.size === 1 && b.shafts.size === 1 && b.day === s.day, `save and load keep the colony (${b.pop} dwarves)`)
  run(b, DAY); ok(b.pop > 0 && Number.isFinite(b.money), 'a loaded colony keeps living')
}
{ // weddings
  const town = () => {
    const s = new Sim({ seed: 7 }); s.money = 1e6; s.rank = 4; s.trouble = () => {}; s.migrate = () => {}; s.temper = () => {}
    s.buildShaft('lift', 30, 0, 9); s.build('hall', 34, 4); s.build('dorm', 24, 3); s.build('dorm', 18, 3); s.build('apt', 14, 3); run(s, 8)
    const homes = [...s.rooms.values()].filter(r => ROOMS[r.type].beds)
    for (const h of homes) for (let i = 0; i < ROOMS[h.type].beds; i++) { const d = s.spawn('res', 'peasant'); d.home = h.id; d.shift = 6; h.tenants.push(d.id) }
    return s
  }
  const until = (s, f, max) => { for (let t = 0; t < max && !f(); t++) run(s, 1); return f() }
  const whole = s => s.dwarves.every(d => d.kind !== 'res' || s.rooms.get(d.home)?.tenants.filter(i => i === d.id).length === 1) && [...s.rooms.values()].every(r => r.tenants.length <= (ROOMS[r.type].beds || 9) && r.inside >= 0 && r.coming >= 0)
  let kids = 0, same = 0
  for (let i = 0; i < 60; i++) { const s = town(); s.rand = (() => { let n = i * 7919 + 1; return () => (n = n * 48271 % 2147483647) / 2147483647 })(); s.dwarves.forEach((d, j) => d.child = j % 2 === 0); s.court(); const [a, b] = [s.person(s.wedding.a), s.person(s.wedding.b)]; if (a.child || b.child) kids++; if (a === b) same++ }
  ok(!kids && !same, 'only grown dwarves marry, and never themselves')
  { const s = town(); s.spawn('vis', 'trader'); for (const d of s.dwarves) if (d.kind === 'res') d.child = true; ok(!s.court() && !s.wedding, 'visitors and children never court') }
  const s = town(); s.court()
  const a = s.person(s.wedding.a), b = s.person(s.wedding.b), hall = s.venues()[0]
  run(s, DAY); ok(s.wedding?.stage === 'waiting' && !a.wed && !s.court(), 'a wedding waits for the player, one at a time')
  until(s, () => s.hour > 16 && s.hour < 17, DAY)
  ok(s.startWedding(hall.id).ok && s.wedding.guests.length > 3, `guests are called (${s.wedding.guests.length})`)
  const idler = s.spawn('res', 'peasant', hall.x + 4, hall.y); idler.until = s.t + DAY
  ok(until(s, () => s.wedding?.stage === 'vows', 200), 'the couple reach the hall')
  ok(idler.x < hall.x || idler.x > hall.x + hall.w || idler.y !== hall.y, 'loiterers clear the aisle'); s.remove(idler)
  ok(until(s, () => s.wedding?.stage === 'feast', 60) && a.wed && b.wed && a.mate === b.id && b.mate === a.id, 'vows make a marriage')
  ok(a.home === b.home && whole(s), 'newlyweds share a home, even when every bed is taken')
  ok(until(s, () => !s.wedding, 60) && s.dwarves.every(d => !d.rsvp && d.why !== 'wedding') && hall.inside >= 0, 'everyone goes back to their day')
  run(s, DAY * 2); ok(whole(s) && s.dwarves.every(d => d.st !== 'in' || d.until < s.t + DAY), 'nobody is left behind at the party')
  const l = Sim.load(JSON.parse(JSON.stringify(s.save()))); ok(l.person(a.id).mate === b.id && l.person(a.id).wed && l.person(a.id).home === l.person(b.id).home, 'marriages are saved')
  s.demolish(s.rooms.get(a.home)); s.build('apt', 8, 3); run(s, 8); b.home || s.house(b, [...s.rooms.values()].at(-1)); s.reunite(); ok(a.home && a.home === b.home, 'a couple who lose their home are housed together again')
  s.part(a); ok(!b.mate && !b.wed, 'a partner who leaves frees the other')
  { const s = town(); s.court(); const [a, b] = [s.person(s.wedding.a), s.person(s.wedding.b)], h = s.venues()[0]; s.startWedding(h.id); run(s, 3)
    const l = Sim.load(JSON.parse(JSON.stringify(s.save()))); ok(l.wedding?.stage === 'waiting' && l.wedding.a === a.id, 'saving mid-ceremony keeps the wedding waiting')
    s.demolish(h); run(s, 1); ok(s.wedding?.stage === 'waiting' && !a.rsvp && !a.wed, 'losing the hall postpones the wedding'); run(s, DAY); ok(whole(s) && s.dwarves.every(d => !d.rsvp), 'and nobody is stranded')
    ok(!s.startWedding(h.id).ok, 'a demolished hall is refused')
    const p = s.person(s.wedding.b); p.kind = 'leaving'; s.part(p); ok(!s.wedding && !a.mate, 'a sweetheart who leaves calls it off') }
}
out(bad ? `${bad} FAILED` : 'all passed')
if (bad) { if (globalThis.process) process.exitCode = 1 }
