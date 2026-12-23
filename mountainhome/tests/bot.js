// A simple overseer that plays by the demand meters. Used to check pacing.
// Columns kept clear for shafts.
const KEEP = [[22, 25], [32, 34], [40, 41], [44, 46], [14, 15], [50, 51]]
import { ROOMS, SHAFTS, RANKS, W, stratumAt } from '../data.js'
export class Bot {
  constructor(sim) { this.s = sim; this.lifts = []; this.fails = {} }
  // First spot on a level for a room, searching outward from the lifts.
  spot(id, levels) {
    const s = this.s
    for (const y of levels) for (let k = 0; k < W; k++) for (const x of [32 + k, 32 - k]) {
      if (KEEP.some(([a, b]) => x <= b && x + ROOMS[id].w > a) && !['throne', 'station', 'theater', 'hall', 'onsen', 'wheel'].includes(id)) continue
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
      this.crank = s.buildShaft('crank', 24, 0, 8).shaft
      this.bands = [[2, 15]]
      this.put('windmill', [0]); this.put('dorm', [3]); this.put('dorm', [3]); this.put('shroom', [1]); this.put('tavern', [2]); this.put('kitchen', [2])
      return
    }
    for (const r of s.rooms.values()) if (r.broken) s.repair(r)
    for (const l of [...this.lifts, ...(this.deep ? [this.deep] : [])]) if (l.wait > 6 && l.cars.length < 6 && s.money > 2500) { s.addCar(l); l.wait = 4 }
    for (const [i, [a, b]] of this.bands.entries()) {
      const mine = this.lifts.filter(l => l.y0 >= a - 2 && l.y1 <= b)
      if (mine.length && mine.length < 4 && mine.every(l => l.wait > 6 && l.cars.length > 4) && s.money > 5000) {
        const y0 = i ? a : 0, x = [40, 22, 44, 18, 48, 14, 52, 10].find(x => s.checkShaft('lift', x, y0, b).ok); if (x !== undefined) this.lifts.push(s.buildShaft('lift', x, y0, b).shaft)
      }
    }
    const l = this.lifts[0]
    if (s.pop > 30 && l.y1 < 15 && s.money > 2500) s.extendShaft(l, l.y0, 15)
    if (this.crank.y1 < 15 && s.pop > 30 && s.money > 2500) s.extendShaft(this.crank, 0, 15)
    // The deep game: an express to a Great Hall, then local lifts and a crankshaft from there.
    if (s.rank >= 3 && !this.deep && s.money > 24000) { const x = [44, 32, 50, 14].find(x => s.checkShaft('deep', x, 0, 46).ok); if (x !== undefined) { this.deep = s.buildShaft('deep', x, 0, 46).shaft; this.dx = x } }
    if (this.deep && this.bands.length < 3) {
      const [a, b, h] = this.bands.length === 1 ? [16, 31, 20] : [33, 46, 38]
      if ((a === 16 || s.rank >= 4) && s.money > 15000) {
        const hall = this.put('hall', [h, h + 1, h - 1])
        if (hall) {
          const xs = [this.dx + 13, this.dx - 13, this.dx + 16, this.dx - 16, this.dx + 5, this.dx - 5]
          const x = xs.find(x => s.checkShaft('lift', x, a, b).ok); if (x !== undefined) this.lifts.push(s.buildShaft('lift', x, a, b).shaft)
          const c = xs.map(v => v + 3).find(x => s.checkShaft('crank', x, 0, b).ok || s.checkShaft('crank', x, 10, b).ok); if (c !== undefined) (s.buildShaft('crank', c, 0, b).ok || s.buildShaft('crank', c, 10, b))
          this.bands.push([a, b])
        }
      }
    }
    const low = this.bands.slice(1).flatMap(([a, b]) => range(a, b)), any = range(4, 15).concat(low)
    if (s.power.demand > s.power.supply * .85) if (this.put('windmill', [0]) || this.put('wheel', [s.river.y])) return
    const next = RANKS[s.rank + 1]
    if (next) for (const [n] of next.needs) if (ROOMS[n] && !this.all(n) && n !== 'wonder') { if (this.put(n, n === 'throne' ? [46, 45] : any)) return; if (s.pop > next.pop * .6 && s.money < ROOMS[n].cost * 1.6) return }
    for (const w of s.wonders) if (w.found && !this.all('wonder')) s.build('wonder', w.x, w.y)
    if (s.rank >= 4 && !this.all('wonder')) for (const w of s.wonders) if (!w.found && s.levelOpen(w.y)) for (let x = 0; x < W - 4; x++) if (Math.abs(x - w.x) < 12 && s.check('corridor', x, w.y).ok) { s.build('corridor', x, w.y); return }
    if (s.rank >= 2) for (const [n, k] of [['inn', 2 + s.rank * 2], ['cleaner', s.rank - 1], ['barracks', s.rank - 1]]) if (this.all(n) < k && this.put(n, any)) return
    const d = s.demand
    const least = ids => ids.filter(i => ROOMS[i].rank <= s.rank).sort((a, b) => this.all(a) - this.all(b))
    for (const [k, v] of Object.entries(d).sort((a, b) => b[1] - a[1])) {
      if (v < 8) break
      if (k === 'home') for (const i of [this.all('apt') < this.all('dorm') ? 'apt' : 'dorm']) if (this.put(i, range(6, 15).concat(low, [5, 4, 3, 2]))) return
      if (k === 'trade') for (const i of least(['kitchen', 'tavern', 'brewery', 'mason', 'market', 'weaver', 'carpenter', 'gemsetter'])) if (this.put(i, range(2, 12).concat(low))) return
      if (k === 'fun') for (const i of least(['statue', 'fountain', 'library', 'sauna', 'onsen', 'theater'])) if (this.put(i, range(3, 14).concat(low))) return
      if (k === 'earth') for (const i of ['cereal', 'shroom']) if (this.put(i, range(1, 5).concat(range(27, 31)))) return
    }
    if (s.stock.stone < 20 && this.all('quarry') < 1 + this.all('mason')) this.put('quarry', range(6, 12))
  }
}
