// A plain Republic player for balance runs: node tests/bot.js [games] [size] [level] [foes]
import { Sim, dist } from '../sim.js'
import { think } from '../ai.js'
import { FOES } from '../data.js'
// The bot borrows the enemy's own planner, with middling habits.
export function botTurn(S) {
  const P = S.me(); if (!S.planets.some(p => p.owner === 0)) return
  const f = P.f; P.f = 'republic'; think(S, P); P.f = f
  P.focus = { range: 1, speed: 1, guns: 3, shields: 2, mini: 1, suits: 2, radical: 1 }
  while (S.votes() > 0) S.adopt(S.ballot()[0])
}
if (globalThis.process?.argv[1]?.endsWith('bot.js')) {
  const [, , games = 12, size = 'medium', level = 'trooper', nf = 2] = process.argv
  let won = 0; const t0 = Date.now(); let slow = 0, turns = 0
  for (let i = 0; i < +games; i++) {
    const foes = Array.from({ length: +nf }, (_, j) => FOES[(i + j * 3) % FOES.length])
    const S = new Sim({ seed: 1000 + i * 77, size, level, foes, shape: ['cloud', 'spiral', 'ring', 'lanes'][i % 4] })
    while (!S.over && S.turn < 220) { botTurn(S); const a = Date.now(); S.endTurn(); slow = Math.max(slow, Date.now() - a); turns++ }
    won += !!S.over?.won
    const at = n => S.stats.history[n]?.join('/') || '-'
    console.log(`${foes.join('+').padEnd(20)} ${S.over ? S.over.won ? 'WON ' : 'lost' : 'open'} t${S.turn} | t10 ${at(9)} t25 ${at(24)} t50 ${at(49)} t100 ${at(99)} end ${at(S.stats.history.length - 1)} | cr ${S.me().cr | 0} metal ${S.me().metal | 0} net ${S.forecast(0).net | 0} | tech ${Object.values(S.me().tech).join('')} vs ${Object.values(S.players[1].tech).join('')} | hon ${S.me().honour} btl ${S.stats.battles}`)
  }
  console.log(`won ${won}/${games}, ${(Date.now() - t0) / turns | 0} ms a turn, slowest ${slow}`)
}
