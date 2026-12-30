// How the broods and the rebels run their side. They pay the same prices as the Republic and follow the same rules.
import { HULLS, LEVELS, BUILDINGS, TECH_IDS } from './data.js'
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

const HABITS = {
  republic: { focus: { guns: 3, shields: 2, suits: 2, range: 1, speed: 1, mini: 1, radical: 1 }, war: .55, line: ['frigate', 'destroyer', 'destroyer', 'dread'] },
  vermilion: { focus: { guns: 3, suits: 3, speed: 1, range: 1, shields: 1 }, war: .62, line: ['frigate', 'destroyer', 'frigate', 'destroyer', 'dread'] },
  ochre: { focus: { range: 3, speed: 3, guns: 2, suits: 1 }, war: .5, line: ['frigate', 'frigate', 'frigate', 'destroyer'] },
  viridian: { focus: { shields: 3, guns: 2, suits: 2, mini: 1, range: 1 }, war: .42, line: ['destroyer', 'fort', 'destroyer', 'dread'] },
  ballot: { focus: { guns: 2, shields: 2, range: 2, radical: 2, speed: 1, suits: 1 }, war: .5, line: ['frigate', 'destroyer', 'destroyer'] },
  carthage: { focus: { mini: 3, guns: 2, shields: 2, range: 2, speed: 1 }, war: .42, line: ['destroyer', 'dread', 'frigate', 'destroyer'] },
  quiet: { focus: { shields: 3, guns: 2, mini: 1, range: 1, suits: 1 }, war: .4, line: ['fort', 'destroyer', 'dread', 'destroyer'] },
}

export function think(S, P) {
  const me = P.id, own = S.planets.filter(p => p.owner === me); if (!own.length) return
  const H = HABITS[P.f], ai = P.ai, lv = LEVELS.find(l => l.id === S.level), early = S.turn < 12
  P.focus = { range: 0, speed: 0, guns: 0, shields: 0, mini: 0, suits: 0, radical: 0, ...H.focus }
  // Lessons learned: a side that keeps losing battles puts more into guns and armour.
  if ((ai.fear || 1) > 1.3) { P.focus.guns++; P.focus.shields += 2 }
  P.budget = { save: early ? 45 : 60, tech: early ? 20 : 24, colony: P.metal > 220 ? 10 : early ? 35 : 22 }
  for (const p of own) { const h = S.hab(p); p.fund = P.metal < 30 && p.metal > 10 ? 'both' : h > .3 && h < .85 && P.metal > 120 ? 'terra' : 'both' }
  for (const k of Object.keys(HULLS)) if (S.stale(me, k) >= (P.cr > 500 ? 2 : 4)) S.design(me, k, S.newest(me, k))
  ai.fear = Math.max(1, (ai.fear || 1) - .012)

  const enemies = p => p.owner >= 0 && p.owner !== me
  const mine = S.fleets.filter(f => f.owner === me), docked = mine.filter(f => f.at != null)
  const heading = id => mine.some(f => f.to === id)
  const near = p => Math.min(...own.map(q => dist(p, q)))
  const value = p => { const h = S.hab(p, me); return h > 0 ? h * p.size / 14 + p.metal / 45 : p.metal > 90 ? p.metal / 70 + h : -1 }
  const threat = p => { let v = 0; for (const f of S.fleets) if (f.owner !== me && (f.at === p.id || f.to === p.id && dist(f, p) < f.speed * 2.5)) v += S.power(f).v; return v }

  // Settle: every ark goes to the best empty world it can reach.
  for (const f of docked) for (const s of f.ships.filter(s => s.k === 'colony')) {
    const go = S.planets.filter(p => p.owner < 0 && !heading(p.id) && value(p) > .8 && S.inRange(me, [s], p) && !(ai.burnt?.[p.id] > S.turn - 9) && !S.fleets.some(g => g.at === p.id && g.owner !== me && S.power(g).gun))
      .sort((a, b) => value(b) - dist(b, f) * .22 - value(a) + dist(a, f) * .22)[0]
    if (go) S.send(f, [s.id], go, 0)
  }
  for (const f of docked) for (const s of f.ships.filter(s => s.k === 'scout')) { const l = S.planets.filter(p => p.id !== f.at && S.inRange(me, [s], p)); if (l.length && S.rand() < .3) S.send(f, [s.id], S.pick(l), 0) }

  // Old hulls are worth more as metal.
  if (P.metal < 300) for (const f of docked) if (S.planet(f.at)?.owner === me && threat(S.planet(f.at)) <= 0) { const T = P.tech, old = f.ships.filter(s => s.k !== 'scout' && T.guns + T.shields - s.guns - s.shields + (HULLS[s.k].range ? T.range - s.range : 0) >= 7).slice(0, 4); if (old.length) S.scrap(me, f, old.map(s => s.id)) }
  // Build.
  const arks = docked.reduce((n, f) => n + f.ships.filter(s => s.k === 'colony').length, 0) + own.reduce((n, p) => n + p.queue.filter(q => q.k === 'colony').length, 0) + mine.filter(f => f.at == null && f.ships.some(s => s.k === 'colony')).length
  const ark = [{ ...S.blueprint(me, 'colony') }], open = S.planets.filter(p => p.owner < 0 && value(p) > .8 && !heading(p.id) && S.inRange(me, ark, p) && !(ai.burnt?.[p.id] > S.turn - 9)).length
  while (P.metal < 90 && P.cr > 260 + S.drive(me).cr * 1.2 && S.saucepans(me));
  const yards = own.filter(p => p.foundry && !S.blockaded(p)).sort((a, b) => S.yard(b) - S.yard(a))
  const warships = mine.reduce((n, f) => n + S.power(f).v, 0)
  const foes = S.planets.filter(enemies)
  const front = p => foes.length ? Math.min(...foes.map(q => dist(p, q))) : 99
  for (const p of own) {
    if (p.queue.length > 2) continue
    const danger = threat(p), guard = S.guard(p)
    if (danger > guard.v * .8 && P.metal > 20) { if (!S.build(me, p, 'fort')) S.build(me, p, 'battery'); continue }
    if (p.pop > 26 && p.foundry < (p.pop > 55 ? 3 + (S.turn > 40) : 1) && P.cr > 180 + 120 * p.foundry && p.queue.length < 1) { S.build(me, p, 'foundry'); continue }
    if (p.pop > 12 && P.cr > 150 && p.queue.length < 1) { const near = front(p) < 13; if (p.battery < (near ? 2 : 1) + (S.turn > 45)) { S.build(me, p, 'battery'); continue } if (p.barracks < (near ? 2 : p.home ? 2 : 1)) { S.build(me, p, 'barracks'); continue } }
  }
  if (open > arks && arks < 2 && yards[0]?.queue.length < 3) for (const y of yards.sort((a, b) => b.pop - a.pop)) if (S.build(me, y, 'colony')) break
  const saving = open > arks && arks < 1 && early ? S.cost(me, 'colony') : { cr: 0, metal: 0 }

  if (S.turn < (S.tweak.calm || 0)) return
  // War: pick one target at a time, gather until the odds are right, then go.
  const need = lv.aggro * (ai.fear || 1) * (S.players[me].kind === 'bug' ? .92 : 1.05)
  const reach = [{ ...S.blueprint(me, 'destroyer') }], lift = S.troopLift(me)
  const plan = foes.filter(p => S.inRange(me, reach, p)).map(p => { const g = S.guard(p); return { p, g, v: (value(p) + 2.5 + p.pop / 22) / (1 + g.v / 60 + g.ground / 9) - near(p) * .05 - (ai.burnt?.[p.id] > S.turn - 14 ? .9 : 0) } }).sort((a, b) => b.v - a.v)[0]
  const wantTroops = plan ? Math.ceil(plan.g.ground * need * .95 / lift + 1) : 0
  const carry = mine.reduce((n, f) => n + S.carry(me, f.ships), 0) + own.reduce((n, p) => n + p.queue.filter(q => q.k === 'transport').length * 4, 0)
  const shareWar = Math.min(.9, H.war + S.turn / 160)
  for (const y of yards) {
    if (y.queue.length > 2) continue
    let k = plan && carry < wantTroops && warships > plan.g.v * .7 ? 'transport' : S.pick(H.line)
    if (k === 'fort' && S.forts(y) > 1) k = 'destroyer'
    if (k === 'dread' && P.metal < S.price(me, 'dread').metal) k = 'destroyer'
    if (k === 'destroyer' && P.metal < S.price(me, 'destroyer').metal) k = 'frigate'
    const c = S.price(me, k)
    if (P.cr - c.cr > saving.cr && P.metal - c.metal > saving.metal && (warships < 60 || S.rand() < shareWar + .3)) S.build(me, y, k)
  }
  if (!plan) { ai.goal = null } else if (ai.goal !== plan.p.id && !(ai.goal && ai.since > S.turn - 9 && S.planet(ai.goal).owner !== me)) { ai.goal = plan.p.id; ai.since = S.turn }
  const goal = ai.goal && S.planet(ai.goal)
  if (goal && goal.owner !== me && goal.owner >= 0) {
    const base = own.filter(p => !S.blockaded(p)).sort((a, b) => dist(a, goal) - dist(b, goal))[0]
    if (base) {
      // Gather spare warships and loaded transports at the base.
      for (const f of S.fleets.filter(f => f.owner === me && f.at != null && f.at !== base.id)) {
        const p = S.planet(f.at), home = p.owner === me
        if (home && threat(p) > 0) continue
        if (!home && p.id === goal.id) continue
        if (home) S.embark(f, 99)
        const go = f.ships.filter(s => ['frigate', 'destroyer', 'dread', 'transport'].includes(s.k) && S.inRange(me, [s], base)); if (!go.length) continue
        if (home && p.home && go.length > 1 && S.turn > 8) go.splice(go.findIndex(s => HULLS[s.k].gun), 1)
        S.send(f, go.map(s => s.id), base)
      }
      const f = S.fleetAt(me, base.id)
      if (f) {
        const go = f.ships.filter(s => ['frigate', 'destroyer', 'dread', 'transport'].includes(s.k) && S.inRange(me, [s], goal)), g = S.guard(goal), v = S.power({ owner: me, ships: go }).v
        S.embark(f, 99)
        const troops = Math.min(f.troops, S.carry(me, go)), enough = troops * lift > g.ground * need * .9
        if (go.length && threat(base) <= 0 && v > Math.max(8, g.v * need) && (enough || v > g.v * need * 2.4 + 60) && !S.send(f, go.map(s => s.id), goal, troops)) ai.since = S.turn
      }
    }
  }
  // Fleets above a world they cannot take: bring them home if a stronger force is on the way or there is nothing left to do.
  for (const f of S.fleets.filter(f => f.owner === me && f.at != null)) {
    const p = S.planet(f.at); if (p.owner === me) continue
    if (p.owner < 0 || S.power(f).gun === 0) { const b = own.sort((a, c) => dist(a, p) - dist(c, p))[0]; if (!f.ships.some(s => s.k === 'colony')) S.send(f, f.ships.map(s => s.id), b) }
  }
}
export function foreignDrop(S, f, p, odds) { return odds > (S.players[f.owner].kind === 'bug' ? .95 : 1.1) }
