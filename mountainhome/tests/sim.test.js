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
{ // planning crankshafts
  let engines = 0, joined = 0, wheels = 0, turned = 0, odd = 0, shafts = 0, useful = 0
  for (let seed = 1; seed <= 20; seed++) {
    const s = new Sim({ seed }); s.money = 1e7; s.rank = 6
    s.build('windmill', 20, 0); s.buildShaft('stairs', 30, 0, 4); s.build('brewery', 24, 3)
    const ale = [...s.rooms.values()].find(r => r.type === 'brewery')
    const mill = [...s.rooms.values()].find(r => r.type === 'windmill'), q = s.planCrank(mill)
    if (!q || !s.buildShaft('crank', q.x, q.y0, q.y1).ok || q.y1 < 3) { odd++; continue }
    for (let y = 4; y < 60; y += 15) { const x = [...Array(W).keys()].find(x => s.checkShaft('lift', x, Math.max(0, y - 4), Math.min(60, y + 11)).ok); if (x !== undefined) s.buildShaft('lift', x, Math.max(0, y - 4), Math.min(60, y + 11)) }
    for (const [id, ys] of [['wheel', [s.river.y]], ['magma', [47, 48, 51]]]) for (const y of ys) {
      const x = [...Array(W).keys()].find(x => s.check(id, x, y).ok && !s.check(id, x, y).warn?.startsWith('Too far'))
      if (x === undefined) continue
      const r = s.build(id, x, y).room; for (const o of s.rooms.values()) o.build = 0; s.runPower(); id === 'magma' ? engines++ : wheels++
      if (id === 'magma') for (let i = 0; i < 4 && (r.net < 0 || !s.nets[r.net].demand); i++) { const p = s.planCrank(r); if (!p || !s.buildShaft('crank', p.x, p.y0, p.y1).ok) break; shafts++ }
      if (id === 'magma') { if (r.net >= 0) joined++; if (s.powered(s.rooms.get(ale.id)) > 0 && s.nets[r.net]?.demand) useful++; continue }
      const before = JSON.stringify([...s.rooms.values()].map(o => o.net)), p = s.planCrank(r)
      if (!p) { if (r.net < 0) odd++; continue }
      const t = s.tryCrank(p.x, p.y0, p.y1)
      if (JSON.stringify([...s.rooms.values()].map(o => o.net)) !== before || !t.links.some(l => l.o === r)) odd++
      if (!s.crankSpots(r).every(c => s.crankLinks(c.x, c.y, c.y).some(l => l.o === r))) odd++
      if (!s.buildShaft('crank', p.x, p.y0, p.y1).ok) { odd++; continue }
      if (r.net >= 0) turned++
    }
  }
  ok(engines > 20 && joined === engines, `a suggested crankshaft always reaches a Magma Engine (${joined} of ${engines})`)
  ok(useful === engines && shafts < engines * 2, `and following the suggestions puts its power to use (${useful} of ${engines}, with ${shafts} shafts)`)
  ok(wheels > 10 && turned === wheels && !odd, `and a Water Wheel (${turned} of ${wheels}), without disturbing anything else (${odd})`)
}
{ // crankshafts end to end
  const s = new Sim({ seed: 7 }); s.money = 1e6
  s.buildShaft('stairs', 30, 0, 4); s.buildShaft('crank', 20, 0, 2); s.buildShaft('crank', 20, 3, 5); s.buildShaft('crank', 21, 7, 9, true)
  const [a, b, c] = s.cranks; ok(a.net === b.net && c.net !== b.net, 'crankshafts end to end turn together, and ones that only come close do not')
}
{ // corridors
  const s = new Sim({ seed: 7 }); s.money = 1e6
  const clear = y => [...Array(20).keys()].every(i => s.softRock(24 + i, y)), y = [2, 3, 4].find(clear)
  for (const w of [1, 2, 3, 9]) {
    const t = new Sim({ seed: 7 }); t.money = 1e6; t.buildShaft('stairs', 30, 0, 4, true); t.build('dorm', 26, y, true); t.buildShaft('stairs', 32 + w, 0, 4, true)
    for (let i = 32; i < 32 + w; i++) t.dug[y * W + i] = 0   // an older colony, with its gaps still in
    t.rebuild()
    const near = t.seg[y * W + 27], far = () => t.seg[y * W + 32 + w]
    const g = t.gaps().find(g => g.y === y), c = t.check('corridor', 32 + (w >> 1), y), m = t.money
    ok(near !== far() && g?.w === w && c.ok && c.gap && c.w === w && c.cost === 8 * w, `a gap of ${w} can be opened`)
    t.build('corridor', 32 + (w >> 1), y); ok(t.seg[y * W + 27] === far() && !t.gaps().some(g => g.y === y) && m - t.money === 8 * w, 'and then it can be walked')
  }
  s.buildShaft('stairs', 30, 0, 4, true)
  const c = s.check('corridor', 38, y); ok(c.ok && !c.gap && c.x === 32 && c.w === 7, 'past the last tunnel it digs as far as you point')
  ok(!s.check('corridor', 30, y).ok && !s.check('corridor', 38, 9).ok, 'but not where it is open already, or where nobody can get to')
}
{ // new rooms and shafts open small gaps beside them
  const y = 3, same = (t, a, b) => t.seg[y * W + a] === t.seg[y * W + b]
  const fresh = () => { const t = new Sim({ seed: 7 }); t.money = 1e6; t.wonders = []; t.buildShaft('stairs', 30, 0, 4, true); return t }
  for (const w of [1, 3, 4]) for (const left of [true, false]) {   // the gap on the far side from the way in
    const t = fresh(), x = left ? 32 : 26, far = left ? 36 + w : 24 - w; t.buildShaft('stairs', far, 0, 4, true); for (let i = Math.min(far + 2, 32); i < Math.max(far, 30); i++) if (i < 30 || i > 31) t.dug[y * W + i] = 0
    t.rebuild(); const c = t.check('dorm', x, y), m = t.money; t.build('dorm', x, y)
    ok(c.ok && m - t.money === c.cost && c.cost === 600 + 8 * (4 + (w < 4 ? w : 0)) && same(t, x, far) === w < 4, `a room ${w < 4 ? 'opens' : 'leaves'} a gap of ${w} on its ${left ? 'right' : 'left'}, and the price says so`)
  }
  const t = fresh(); t.buildShaft('stairs', 39, 0, 4, true); for (let i = 32; i < 39; i++) t.dug[y * W + i] = 0; t.rebuild(); t.money = 640
  const c = t.check('dorm', 32, y); ok(c.ok && c.cost === 632 && c.warn && !c.joins.length, 'but it never stops a poor colony affording the room')
  const u = fresh(); for (const l of [2, 3, 4]) u.build('dorm', 32, l); const q = u.checkShaft('lift', 38, 0, 5), m = u.money; u.buildShaft('lift', 38, 0, 5)
  ok(q.joins.length === 3 && m - u.money === q.cost && [2, 3, 4].every(l => u.seg[l * W + 33] === u.seg[l * W + 38]), 'a lift opens onto the rooms close by on every level')
  const e = fresh(); e.build('dorm', 32, 4); const k = e.buildShaft('lift', 38, 0, 3).shaft, n = e.money, z = e.extendShaft(k, 0, 4); ok(z.ok && n - e.money === z.cost && e.seg[4 * W + 33] === e.seg[4 * W + 38], 'and so does one that is made longer')
  const v = fresh(); v.build('dorm', 32, y); const p = v.checkShaft('crank', 38, 0, 4); ok(!p.joins.length, 'a crankshaft beside one room digs nothing extra')
  v.buildShaft('stairs', 41, 0, 4, true); for (let l = 1; l < 5; l++) for (let i = 36; i < 41; i++) v.dug[l * W + i] = 0; v.rebuild(); v.buildShaft('crank', 38, 0, 4); ok(same(v, 33, 41), 'but one between two joins them')
  const h = fresh(); h.build('dorm', 32, y); h.buildShaft('crank', 38, 0, 4); ok(!h.gaps().length && h.check('corridor', 37, y).n === 2 && !h.check('corridor', 37, y).gap, 'rock beside a bare shaft is not a gap')
  h.buildShaft('stairs', 41, 0, 4, true); for (const i of [39, 40]) h.dug[y * W + i] = 0; h.rebuild()
  const f = h.gaps().find(g => g.y === y), b0 = h.money; h.build('corridor', 37, y); ok(f.x === 36 && f.w === 5 && f.wide === 2 && b0 - h.money === 32 && same(h, 33, 41), 'unless there is something beyond it, and then it opens both sides')
  const o = fresh(); o.build('dorm', 32, 2); o.build('dorm', 32, 3); o.buildShaft('stairs', 38, 0, 4, true); for (const l of [2, 3]) for (const i of [36, 37]) o.dug[l * W + i] = 0; o.rebuild()
  const all = o.openable(), b = o.money; o.openGaps(); ok(all.all === 2 && all.cost === 32 && b - o.money === 32 && !o.openable().all && o.gaps().length === 2, 'older small gaps can all be opened at once, and wide ones are left alone')
}
for (const kind of ['crank', 'lift', 'stairs', 'deep']) { // nothing that goes up and down stops anyone walking past
  const s = new Sim({ seed: 7 }); s.money = 1e6; s.rank = 6
  const y = 3, x = 40, w = { crank: 1, deep: 3 }[kind] || 2
  s.buildShaft('stairs', 34, 0, 4, true); s.buildShaft(kind, x, kind === 'deep' ? 0 : 1, 5, true); s.build('statue', x + w, y, true); for (let i = 36; i < x; i++) s.dig(i, y); s.rebuild()
  const r = [...s.rooms.values()][0], d = s.spawn('res', 'miner', 37, y), p = s.plan(d, x + w + 2, y)
  ok(!r.cut && p?.length === 1 && p[0].k === 'walk', `a ${kind} shaft does not block the way`)
  s.go(d, r, 1, 'rest'); let far = 0, rode = false; for (let i = 0; i < 200; i++) { s.step(.05); if (d.st === 'wait' || d.st === 'ride' || d.y !== y) rode = true; far = Math.max(far, d.x) }
  ok(far > x + w && !rode, 'and a dwarf strolls past it')
}
{ // repairs
  const s = new Sim({ seed: 7 }); s.money = 1e6
  s.buildShaft('stairs', 30, 0, 4); for (const y of [2, 3, 4]) s.build('dorm', 24, y)
  const l = [...s.rooms.values()]; run(s, 10); l.forEach(r => r.broken = 1)
  ok(s.repairable().list.length === 3 && s.repairable().cost === 3 * s.repairCost(l[0]), 'every wrecked room can be repaired at once')
  s.money = s.repairCost(l[0]) * 2 + 1
  const q = s.repairable(l[2]); ok(q.all === 3 && q.list.length === 2 && q.list[0] === l[2], 'or as many as the treasury allows, this one first')
  q.list.forEach(r => s.repair(r)); ok(s.money === 1 && l.filter(r => r.broken).length === 1, 'and the price is right')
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
