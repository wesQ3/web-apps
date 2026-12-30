// Plain answers to "what does that number do?", and the names of ship designs.
import { dist } from './sim.js'
import { HULLS, HULL_IDS, HULL_NAMES, FACTIONS } from './data.js'
const N = v => Math.round(v).toLocaleString('en'), many = (n, w) => `${N(n)} ${w}${Math.round(n) === 1 ? '' : 's'}`
export const cap = t => t[0].toUpperCase() + t.slice(1)
export const ly = v => v.toFixed(1) + ' ly'
// Two distances side by side: a second decimal when one would make them look equal.
const both = (a, b) => { const k = a.toFixed(1) === b.toFixed(1) ? 2 : 1; return [a.toFixed(k) + ' ly', b.toFixed(k) + ' ly'] }

// ---------- designs ----------
export const hullName = (k, mark = 1, n = 1) => `${HULL_NAMES.republic[k].split(' ').pop()}${n > 1 ? 's' : ''}${mark > 1 ? ` Mk ${mark}` : ''}`
// Ships sorted into hulls and designs, newest design first. `key` names one such group.
export function groups(S, ships) {
  const G = new Map(); for (const s of ships) { const m = S.mark(0, s), key = s.k + ':' + m; if (!G.has(key)) G.set(key, { key, k: s.k, mark: m, ships: [] }); G.get(key).ships.push(s) }
  const l = [...G.values()].sort((a, b) => HULL_IDS.indexOf(a.k) - HULL_IDS.indexOf(b.k) || b.mark - a.mark)
  for (const g of l) { g.n = g.ships.length; g.mixed = l.some(o => o !== g && o.k === g.k); g.name = (n = g.n) => hullName(g.k, g.mark, n) + (g.mixed && g.mark === 1 ? ' Mk 1' : '') }
  return l
}
export const tally = (S, ships) => groups(S, ships).map(g => `${g.n} ${g.name()}`).join(', ')
export const reach = (S, s) => S.stats1(0, s).range

// ---------- distance ----------
// What it would take for one hull to go d light-years from a colony.
function cure(S, k, d) {
  const lv = S.rangeNeeded(k, d), T = S.me().tech.range, b = S.blueprint(0, k)
  return !lv ? 'cannot be made to reach' : b.range >= lv ? 'new ones will reach' : T >= lv ? `redraw it with Range ${lv} in the shipyard` : `needs Range ${lv}, and research is at ${T}`
}
// Why a fleet cannot make the trip, and which of the ships here could.
export function tooFar(S, go, to, docked) {
  const near = S.nearest(0, to); if (!near) return { say: 'There is no colony to set out from.', able: [] }
  const slow = groups(S, go).filter(g => reach(S, g.ships[0]) + .01 < near.d), kinds = new Set(go.map(s => s.k)), able = docked.filter(s => HULLS[s.k].speed && kinds.has(s.k) && reach(S, s) + .01 >= near.d)
  const [d] = both(near.d, reach(S, slow[0].ships[0]))
  return { able, say: `<b class="gold">${to.name}</b> is <b class="bad">${d}</b> from ${near.p.name}, our closest colony. ` + slow.map(g => `${cap(g.name())} ${g.n > 1 ? 'reach' : 'reaches'} ${both(reach(S, g.ships[0]), near.d)[0]}${able.some(s => s.k === g.k) ? '' : ': ' + cure(S, g.k, near.d)}.`).join(' ') + (able.length ? ' A fleet goes only as far as its shortest-ranged ship.' : '') }
}
function distance(S, p) {
  const near = S.nearest(0, p); if (!near) return ''
  const rows = HULL_IDS.filter(k => HULLS[k].speed).map(k => { const b = S.blueprint(0, k), r = reach(S, b), ok = r + .01 >= near.d, l = groups(S, [b])[0], [a] = both(r, near.d); return `<li><span class="${ok ? 'good' : 'bad'}">${ok ? 'Yes' : 'No'}</span> ${cap(l.name())}, ${a}${ok ? '' : `: ${cure(S, k, near.d)}`}</li>` }).join('')
  return `<p>${near.d.toFixed(1)} light-years from ${near.p.name}, our closest colony. A ship can go anywhere within its range of <b>any</b> of our colonies, so settling something nearer helps as much as research. Can our designs reach it?</p><ul>${rows}</ul>`
}

// ---------- worlds ----------
// p is the world, s what we last saw of it. Everything here is worked out by the rules themselves, never copied from them.
export function explain(S, p, s, k) {
  if (k === 'distance') return distance(S, p)
  const mine = p.owner === 0, I = FACTIONS.republic.ideal, F = S.forecast(0)
  const as = q => { const w = { ...p, id: -1, owner: 0, t: s.t, foundry: mine ? p.foundry : 0, ...q }; w.pop = S.maxPop(w, 0); return { pop: w.pop, cr: S.income(w), keep: -S.income({ ...w, pop: 0 }) } }
  const now = as({}), folk = v => N(v * 1000), pay = v => `${N(v)} cr`
  const verdict = (best, want) => now.cr < 0 ? `Full, this world would <b class="bad">cost ${pay(-now.cr)}</b> a turn; at ${want} it would earn ${pay(best.cr)}.` : `Full, this world earns <b class="gold">${pay(now.cr)}</b> a turn; at ${want} it would earn ${pay(best.cr)}.`
  if (k === 'temp') {
    const d = I.t - s.t, best = as({ t: I.t }); if (Math.abs(d) < .5) return `<p>Exactly the ${I.t}° our people like. Temperature costs this world nothing.</p>`
    const w = mine ? S.warm(p, F.share) : 0, dear = now.keep > best.keep + .5 ? ` Keeping people alive here costs ${pay(now.keep)} a turn, against ${pay(best.keep)} at ${I.t}°.` : ''
    const plan = !mine ? 'If we settle it, colony funds can change the temperature.' : w > .05 ? `Colony funds are ${d > 0 ? 'warming' : 'cooling'} it ${Math.min(w, Math.abs(d)).toFixed(1)}° a turn: about ${many(Math.ceil(Math.abs(d) / w), 'turn')} to go.` : 'Set colony funds to Both or Terraform to fix it.'
    return `<p>Our people like ${I.t}°, so this is too ${d > 0 ? 'cold' : 'hot'}. It limits how many can live here: <b class="gold">${folk(now.pop)}</b>, against ${folk(best.pop)} at ${I.t}°. People pay the taxes. ${verdict(best, I.t + '°')}${dear}</p><p>Mines and shipyards do not mind the weather. ${plan}</p>`
  }
  if (k === 'gravity') { const best = as({ g: I.g }); return Math.abs(p.g - I.g) < .05 ? '<p>Just what our people are used to. Gravity costs this world nothing.</p>' : `<p>Our people like ${I.g} g, so this is too ${p.g > I.g ? 'heavy' : 'light'}. There is room for <b class="gold">${folk(now.pop)}</b>, against ${folk(best.pop)} at ${I.g} g. ${verdict(best, I.g + ' g')} Nothing changes gravity.</p>` }
  if (k === 'metal') { const m = mine ? S.dig(p, F.share) : 0; return `<p>${N(s.metal)} left in the ground, and it does not grow back. ${!mine ? 'It is ours to mine if we hold the world.' : m > .05 ? `Colony funds are digging up ${m.toFixed(1)} a turn. The less is left, the slower it comes.` : s.metal < .5 ? 'This mine is finished.' : 'Set colony funds to Both or Mine to dig it up.'}</p>` }
  if (k === 'people') return mine ? `<p>${folk(p.pop)} people of the ${folk(now.pop)} this world has room for. They multiply until it is full. ${now.pop < p.size * .98 ? `Room is limited by temperature and gravity: tap those to see how much.` : ''} More people means more income, and a bigger militia if anyone lands.</p>` : `<p>${folk(s.pop)} when we last looked. A large population means more income for them, and more militia to meet our landing.</p>`
  if (k === 'income') { const q = { ...p, id: -1 }, keep = -S.income({ ...q, pop: 0 }), v = S.income(p); return `<p>${folk(p.pop)} people pay ${pay(S.income(q) + keep)} a turn${p.foundry ? `, including ${p.foundry * 8}% from the foundry` : ''}. Running the colony costs ${pay(keep)}.${S.blockaded(p) ? ' <span class="bad">The blockade cuts taxes to under half.</span>' : ''} ${v < now.cr - .5 ? `It will earn about ${pay(now.cr)} when it is full, if nothing else changes.` : 'It is about as full as it gets.'}</p>` }
  if (k === 'troops') return `<p>${p.barracks ? `The barracks train ${many(p.barracks + (S.has(0, 'service') ? 1 : 0), 'regiment')} a turn, up to ${S.housing(p)}.` : 'There are no barracks here, so nobody is trained.'} Regiments defend this world, or board drop transports and take somebody else’s.</p>`
  return ''
}
