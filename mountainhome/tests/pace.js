// Lets the bot play and prints one line per day.  gjs -m tests/pace.js
import { Sim } from '../sim.js'
import { Bot } from './bot.js'
import { DAY } from '../data.js'
const out = globalThis.console?.log ? s => console.log(s) : s => print(s)
const s = new Sim({ seed: +(globalThis.process?.argv?.[2] || globalThis.ARGV?.[0]) || 4242 }), b = new Bot(s)
let day = -1, rank = 1, t0 = Date.now()
for (let i = 0; i < DAY * 60 * 20; i++) {
  if (i % 100 === 0) { b.play(); if (s.ask) s.answer(true) }
  s.step(1 / 20)
  if (s.rank !== rank) { rank = s.rank; out(`*** rank ${rank} on day ${s.day}`) }
  if (s.day !== day) { day = s.day
    const f = n => Math.round(n), y = s.yesterday
    out(`d${day} r${s.rank} ☼${f(s.money)} pop${s.pop} idle${s.idlers()} jobs${s.openJobs()} vac${s.vacancies().length} mood${f(s.mood)} wait${s.stats.wait.toFixed(1)} vis${y.visitors} | rent${y.rent} inn${y.inn} trade${f(y.trade)} fun${f(y.fun)} exp${y.export} up${y.upkeep} imp${y.imports} | food${f(s.stock.food)} ale${f(s.stock.ale)} st${f(s.stock.stone)} gd${f(s.stock.goods)} | dem ${Object.values(s.demand).map(f)} | pw ${f(s.power.demand)}/${f(s.power.supply)} rooms${s.rooms.size} cars${b.lifts.map(l => l.cars.length + ':' + l.wait.toFixed(0))}`) }
}
out(`${((Date.now() - t0) / 1000).toFixed(1)}s of computing`)
const seenLog = {}; for (const l of s.log) out(`  d${l.day} ${l.text}`)
