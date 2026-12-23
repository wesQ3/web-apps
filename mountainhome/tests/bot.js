// A simple overseer that plays by the demand meters. Used to check pacing.
import { ROOMS, SHAFTS, RANKS, W, stratumAt } from '../data.js'
export class Bot {
  constructor(sim) { this.s = sim; this.lifts = []; this.fails = {} }
  // First spot on a level for a room, searching outward from the lifts.
  spot(id, levels) {
    const s = this.s
    for (const y of levels) for (let k = 0; k < W; k++) for (const x of [32 + k, 32 - k]) {
      const c = s.check(id, x, y); if (c.ok) return { x, y }
      this.fails[id + ':' + c.why] = (this.fails[id + ':' + c.why] || 0) + 1
    }
  }
  put(id, levels) {
    if (ROOMS[id].rank > this.s.rank || this.s.money < ROOMS[id].cost * 1.15 + 300) return false
    const p = this.spot(id, levels); return p ? this.s.build(id, p.x, p.y).ok : false
  }
  all(id) { return [...this.s.rooms.values()].filter(r => r.type === id).length }
  play() {
    const s = this.s, range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
    if (!this.lifts.length) {
      s.buildShaft('stairs', 26, 0, 3); this.lifts.push(s.buildShaft('lift', 36, 0, 8).shaft)
      s.buildShaft('crank', 24, 0, 8)
      this.put('windmill', [0]); this.put('dorm', [3]); this.put('dorm', [3]); this.put('shroom', [1]); this.put('tavern', [2]); this.put('kitchen', [2])
      return
    }
    for (const r of s.rooms.values()) if (r.broken) s.repair(r)
    for (const l of this.lifts) if (l.wait > 6 && l.cars.length < 6 && s.money > 1500) { s.addCar(l); l.wait = 4 }
    if (this.lifts.every(l => l.wait > 6 && l.cars.length > 4) && s.money > 4000) {
      const x = [22, 40, 18, 44, 14, 48].find(x => s.checkShaft('lift', x, 0, 15).ok); if (x) this.lifts.push(s.buildShaft('lift', x, 0, 15).shaft)
    }
    const l = this.lifts[0]
    if (s.pop > 30 && l.y1 < 15 && s.money > 2500) s.extendShaft(l, l.y0, 15)
    const crank = [...s.shafts.values()].find(c => c.kind === 'crank'); if (crank.y1 < 15 && s.pop > 30 && s.money > 2500) s.extendShaft(crank, 0, 15)
    if (s.power.demand > s.power.supply * .85) if (this.put('windmill', [0])) return
    const next = RANKS[s.rank + 1]
    if (next) for (const [n] of next.needs) if (ROOMS[n] && !this.all(n) && n !== 'wonder') { if (this.put(n, range(4, 15))) return; if (s.pop > next.pop * .7) return }
    if (s.rank >= 2) for (const [n, k] of [['inn', 2 + s.rank * 2], ['cleaner', s.rank - 1], ['barracks', s.rank - 1]]) if (this.all(n) < k && this.put(n, range(4, 15))) return
    const d = s.demand
    const best = Object.entries(d).sort((a, b) => b[1] - a[1])[0]
    if (best[1] < 8) return
    const least = ids => ids.filter(i => ROOMS[i].rank <= s.rank).sort((a, b) => this.all(a) - this.all(b))
    if (best[0] === 'home') { for (const i of [this.all('apt') < this.all('dorm') ? 'apt' : 'dorm']) if (this.put(i, range(6, 15).concat([5, 4, 3, 2]))) return }
    if (best[0] === 'trade') { for (const i of least(['kitchen', 'tavern', 'brewery', 'mason', 'market', 'weaver', 'carpenter', 'gemsetter'])) if (this.put(i, range(2, 12))) return }
    if (best[0] === 'fun') { for (const i of least(['statue', 'fountain', 'library', 'sauna', 'onsen', 'theater'])) if (this.put(i, range(3, 14))) return }
    if (best[0] === 'earth') { for (const i of ['cereal', 'shroom']) if (this.put(i, range(1, 7))) return }
    if (s.stock.stone < 20 && this.all('quarry') < 1 + this.all('mason')) this.put('quarry', range(6, 12))
  }
}
