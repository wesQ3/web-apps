// The screens. Rules live in sim.js; this file asks questions, shows answers and passes orders along.
import { Sim, dist } from './sim.js'
import { TECHS, TECH_IDS, TECH_MAX, techCost, HULLS, HULL_IDS, HULL_NAMES, HULL_BLURB, BUILDINGS, buildingCost, FACTIONS, FOES, LEVELS, SIZES, SHAPES, DOCTRINES, HONOUR_STEPS, MARKS, climate, rangeAt } from './data.js'
import { BATTLES } from './names.js'
import { MISSIONS, missionOptions, medals, randomMission } from './campaign.js'
import { story, works, MANUAL } from './news.js'
import { load, pic, canvas, paintBall } from './art.js'
import * as heads from './heads.js'
import { explain, groups, tally as tallied, tooFar, reach, ly, cap as upper } from './facts.js'
import { MapView } from './view.js'
import { Stage } from './stage.js'
import { drawTitle } from './title.js'
import { unlock, music, sting, sfx, toggle, isOn } from './sound.js'
import * as pwa from './pwa.js'

const $ = s => document.querySelector(s), N = v => Math.round(v).toLocaleString('en'), sign = v => (v >= 0 ? '+' : '−') + N(Math.abs(v)), clamp = (v, a, b) => v < a ? a : v > b ? b : v
const many = (n, w) => `${N(n)} ${w}${Math.round(n) === 1 ? '' : 's'}`
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('drop-republic-' + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem('drop-republic-' + k, JSON.stringify(v)) } catch { /* private mode */ } }, drop(k) { try { localStorage.removeItem('drop-republic-' + k) } catch { /* private mode */ } } }
const profile = Object.assign({ medals: {}, wins: 0, fights: 'ask' }, store.get('profile', {}))
const keep = () => store.set('profile', profile)
const setup = Object.assign({ size: 'medium', shape: 'cloud', level: 'recruit', foes: ['vermilion', 'ballot'] }, store.get('setup', {}))

let later = false
let S = null, view, sheet = null, sel = null, tab = 'world', order = null, busy = false, stage = null, fast = 1, fact = null, unread = 0, page = 'press', drawn = null, tipOff = '', openHull = null, selFleet = null
const low = $('#low'), high = $('#high')

// ---------- small pieces ----------
const cost = (c, P = S.me()) => `<span class="cost"><span class="${P.cr < c.cr ? 'lack' : ''}">${N(c.cr)}</span><span class="m ${P.metal < c.metal ? 'lack' : ''}">${N(c.metal)}</span></span>`
const pips = (n, max, q = 0) => `<span class="pips" aria-label="${n} of ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'f' : i < n + q ? 'q' : ''}"></i>`).join('')}</span>`
const step = (act, arg, v, lo, hi) => `<span class="step"><button class="btn" data-act="${act}" data-arg="${arg}" data-d="-1" ${v <= lo ? 'disabled' : ''} aria-label="Fewer">−</button><output>${v}</output><button class="btn" data-act="${act}" data-arg="${arg}" data-d="1" ${v >= hi ? 'disabled' : ''} aria-label="More">+</button></span>`
const globe = (p, r = 30) => { const s = S.seen[p.id]; return `<div class="globe"><canvas data-ball="${s ? climate({ ...p, t: s.t }) : ''}" width="${r * 2}" height="${r * 2}" style="left:${32 - r}px;top:${36 - r}px;width:${r * 2}px;height:${r * 2}px"></canvas></div>` }
const hullPic = k => pic('republic.' + k)
const plan = () => S.players[0]
const odds = r => r > 2.4 ? ['Overwhelming', 'good'] : r > 1.4 ? ['Good', 'good'] : r > .95 ? ['Even', 'gold'] : r > .6 ? ['Poor', 'bad'] : ['Suicidal', 'bad']
const rank = () => MARKS[Math.min(MARKS.length - 1, Math.floor(Object.values(profile.medals).reduce((a, b) => a + b, 0) / 4.5))]

// ---------- heads-up display ----------
function hud() {
  const P = plan(), F = S.forecast(0), g = S.goal(), lim = S.mission?.limit
  $('#hud').innerHTML = `<div class="bar"><button data-act="sheet" data-arg="treasury"><span class="num gold">${N(P.cr)} cr</span><small class="num ${F.net < 0 ? 'bad' : ''}">${sign(F.save)} a turn</small></button><button data-act="sheet" data-arg="treasury"><span class="num">${N(P.metal)} metal</span><small class="num">${sign(F.metal)} a turn</small></button><div class="goal"><small>Turn ${S.turn}${lim ? ` of ${lim}` : ''}</small><span>${g.text}${g.need > 1 ? ` <b class="gold num">${N(g.now)}/${N(g.need)}</b>` : ''}</span></div><button class="menu" data-act="sheet" data-arg="menu" aria-label="Menu"><i></i><i></i><i></i></button></div>`
  const votes = S.votes() > 0
  $('#dock').innerHTML = [['worlds', 'Worlds', 'icon.pop'], ['fleets', 'Fleets', 'icon.speed'], ['science', 'Science', 'icon.radical'], ['designs', 'Shipyard', 'icon.foundry'], ['log', 'Log', 'icon.news']].map(([k, n, i]) => `<button data-act="sheet" data-arg="${k}" class="${sheet === k ? 'sel' : ''}">${pic(i)}${n}${k === 'log' && unread ? `<b class="badge">${unread}</b>` : ''}</button>`).join('') + `<button class="end" data-act="${votes ? 'vote' : 'end'}" ${busy ? 'disabled' : ''}><span style="margin:auto">${votes ? 'Cast vote' : 'End turn'}</span></button>`
}
// What happened this turn floats past under the bar and fades by itself. The log keeps all of it.
const airborne = () => $('#wire>.toast')   // news, not the update notice
function notify(l) {
  const w = $('#wire'), show = l.slice(0, l.length > 4 ? 3 : 4), more = l.length - show.length
  w.innerHTML = [...show, ...(more ? [{ title: `${more} more in the log`, tone: 'info' }] : [])].map(e => `<button class="toast ${e.tone}" data-act="log">${e.title}</button>`).join('')
  w.querySelectorAll('.toast').forEach((e, i) => setTimeout(() => { e.classList.add('out'); setTimeout(() => { e.remove(); ticker() }, 450) }, 3600 + i * 700 + (show[i]?.big ? 1800 : 0)))
}
let said = {}
function ticker() {
  if (!S || airborne()) return
  let tip = !order && !busy ? advice() : null
  // After the first few turns he says a thing once, gives you time to read it, and gets out of the way.
  if (tip && S.turn > 3) { if (tip !== said.tip) { said = { tip, turn: S.turn, at: Date.now() }; setTimeout(ticker, 12000) } else if (S.turn > said.turn || Date.now() - said.at > 11500) tip = null }
  $('#wire').innerHTML = (pwa.ready() && !later ? '<div class="newer"><button class="toast good" data-act="update">A new version is ready. Tap to save and update.</button><button class="toast" data-act="later">Later</button></div>' : '') + (tip ? `<button class="advice" data-act="tip"><span class="face">${pic('face.sergeant')}</span><span class="grow">${tip}</span></button>` : '')
}
// The sergeant explains, but only what matters right now, and only to recruits.
function beyond() { const l = S.planets.filter(p => S.seen[p.id]?.owner > 0); return l.length && l.every(p => S.nearest(0, p)?.d > Math.max(...['frigate', 'destroyer'].map(k => reach(S, S.blueprint(0, k)))) + .01) }
function advice() {
  if (S.over || sheet === 'log' || S.turn > 30 || !(S.mission?.id <= 3 || S.mission == null && S.level === 'recruit')) return null
  const P = plan(), mine = S.planets.filter(p => p.owner === 0), docked = S.fleets.filter(f => f.owner === 0 && f.at != null), ark = docked.find(f => f.ships.some(s => s.k === 'colony')), flying = S.fleets.some(f => f.owner === 0 && f.at == null && f.ships.some(s => s.k === 'colony')), making = mine.some(p => p.queue.some(q => q.k === 'colony'))
  let t = null
  if (ark && sel !== ark.at) t = `Listen up, recruit! A colony ark is parked at ${S.planet(ark.at).name}. Tap that world.`
  else if (ark) t = 'Now tap Send fleet, pick the ark and choose a world with a green arc under it.'
  else if (flying && S.turn < 6) t = 'The ark is on its way. While it flies, tap your home world, open Build and order something. Then End turn.'
  else if (!making && mine.length < 4 && S.canBuild(0, S.planets.find(p => p.home === 0), 'colony') === '') t = 'We need more worlds! Tap your home world, open Build and order another colony ark.'
  else if (making && S.turn < 12) t = 'The yard is building an ark. End turns until it is ready, and send your scouts somewhere unmapped.'
  else if (P.tech.guns + P.tech.shields > 5 && S.stale(0, 'frigate') > 3 && S.turn < 26) t = 'The eggheads have new toys. Open Shipyard and redraw a hull to use them.'
  else if (S.turn > 7 && beyond()) t = 'The enemy is out of range. Tap their world, then tap Distance to see what it takes to get there.'
  else if (S.turn > 9 && S.turn < 30 && S.planets.some(p => S.seen[p.id]?.owner > 0)) t = 'That is an enemy world. Warships to clear the sky, transports to take the ground. Bring more than you think you need.'
  return t && t !== tipOff ? t : null
}

// ---------- the lower panel ----------
function draw() {
  if (!S) return
  if (sheet === 'log') unread = 0
  hud(); ticker(); $('#sheet').hidden = !sheet; view.sel = sel; view.selFleet = selFleet
  const p = sheet === 'planet' && S.planet(sel), near = p && p.owner !== 0 && S.nearest(0, p); view.leash = near ? { from: near.p, to: p, d: near.d } : null
  if (!sheet) { drawn = null; return }
  const el = $('#sheet'), key = sheet + (sheet === 'planet' ? sel + tab : '') + (order ? 'o' : ''), top = key === drawn ? el.scrollTop : 0; drawn = key
  el.innerHTML = `<button class="x" data-act="close" aria-label="Close">×</button>` + ({ planet, worlds, fleets, science, treasury, designs, menu, send, fleet, log }[sheet] || (() => ''))()
  el.classList.toggle('log', sheet === 'log'); if (sheet === 'log') heads.show(el.querySelector('.cast'), el.querySelector('.said')?.textContent)
  el.scrollTop = top; el.querySelectorAll('canvas[data-ball]').forEach(globeDraw)
}
function globeDraw(cv) {
  const r = cv.width / 2, x = cv.getContext('2d'); if (!cv.dataset.ball) { x.fillStyle = '#0d1524'; x.beginPath(); x.arc(r, r, r - 1, 0, 7); x.fill(); x.strokeStyle = '#51617a'; x.stroke(); return }
  const d = x.createImageData(r * 2, r * 2); paintBall(d.data, r, cv.dataset.ball, view.t / 26); x.putImageData(d, 0, 0)
}
const suits = p => { const h = S.hab(p, 0); return h > .75 ? ['Paradise', 'good'] : h > .5 ? ['Pleasant', 'good'] : h > .15 ? ['Harsh', 'gold'] : h > -.35 ? ['Outpost only', 'bad'] : ['Hostile', 'bad'] }
function planet() {
  const p = S.planet(sel), s = S.seen[p.id], mine = p.owner === 0, f = S.fleetAt(0, p.id); if (!s) return `<header>${globe(p)}<div class="grow"><h2>${p.name}</h2><p class="dim">Unmapped. Send a scout to look at it.</p></div></header><div class="stats">${far(p)}</div>${why(p, s)}${sendRow(f)}`
  const o = s.owner >= 0 ? FACTIONS[S.players[s.owner].f] : null, age = S.turn - s.turn, [say, tone] = suits({ ...p, t: s.t }), ideal = FACTIONS.republic.ideal
  const head = `<header>${globe(p)}<div class="grow"><h2>${p.name}</h2><p>${o ? `<span style="color:${o.color}">${o.name}</span>` : 'Unclaimed'}${age > 1 ? `<span class="dim">, last seen ${age} turns ago</span>` : ''}</p><p class="${tone}">${say}${mine || !o ? `<span class="dim"> for our people, room for ${N(S.maxPop({ ...p, t: s.t }, 0) * 1000)}</span>` : ''}</p></div></header>`
  const stats = `<div class="stats">${tile('temp', 'Temperature', `<span class="${Math.abs(s.t - ideal.t) < 25 ? 'good' : Math.abs(s.t - ideal.t) < 60 ? 'gold' : 'bad'}">${N(s.t)} °C</span>`)}${tile('gravity', 'Gravity', `<span class="${Math.abs(Math.log(p.g)) < .4 ? 'good' : Math.abs(Math.log(p.g)) < .8 ? 'gold' : 'bad'}">${p.g.toFixed(1)} g</span>`)}${tile('metal', 'Metal', N(s.metal))}${s.owner >= 0 ? tile('people', 'People', N(s.pop * 1000)) : ''}${mine ? tile('income', 'Income', `<span class="${S.income(p) < 0 ? 'bad' : ''}">${sign(S.income(p))} cr</span>`) + tile('troops', 'Regiments', `${p.troops}<span class="dim">/${S.housing(p)}</span>`) : far(p)}</div>${why(p, s)}`
  if (!mine) return head + stats + boots(p, s, f) + intel(p, s) + sendRow(f)
  const t = tab === 'build' ? build(p) : world(p)
  return head + stats + sendRow(f) + `<div class="tabs"><button class="btn ${tab !== 'build' ? 'on' : ''}" data-act="tab" data-arg="world">Colony</button><button class="btn ${tab === 'build' ? 'on' : ''}" data-act="tab" data-arg="build">Build${p.queue.length ? ` (${p.queue.length})` : ''}</button></div>` + t
}
// Every figure can be tapped for what it means here.
const tile = (k, n, v) => `<button data-act="fact" data-arg="${k}" class="${fact === k ? 'on' : ''}" aria-expanded="${fact === k}"><small>${n}</small>${v}</button>`
const far = p => { const n = S.nearest(0, p); return n ? tile('distance', 'Distance', ly(n.d)) : '' }
const why = (p, s) => { const t = fact && (s || fact === 'distance') && explain(S, p, s, fact); return t ? `<div class="why">${t}</div>` : '' }
function intel(p, s) {
  if (s.owner < 0 && !s.fleets?.length) return ''
  const g = s.guard, fl = s.fleets.map(f => `<div class="item"><span class="ic">${pic(`${S.players[f.owner].f}.destroyer`)}</span><span class="grow">${Object.entries(f.ships).map(([k, n]) => `${n} ${HULL_NAMES[S.players[f.owner].kind][k].toLowerCase()}`).join(', ')}</span></div>`).join('')
  return (s.owner > 0 ? `<p style="margin-top:8px">Batteries ${pips(s.battery, 5)} Barracks ${pips(s.barracks, 4)}<br><span class="dim">About ${many(Math.max(1, Math.round(s.troops + s.pop / 24)), 'regiment')} dug in${p.brain ? '. Something is thinking down there' : ''}.</span></p>` : '') + fl
}
// A fleet overhead is not a flag in the ground. Says what is missing, if anything is.
function boots(p, s, f) {
  if (!f || f.at !== p.id) return ''
  const has = k => f.ships.some(x => x.k === k), t = s.owner > 0
    ? f.troops ? '' : has('transport') ? 'The drop tubes are empty. Load regiments at one of our colonies and come back.' : 'This fleet has no drop troopers. Bring regiments in a drop transport to take this world and hold it.'
    : has('colony') ? '' : f.troops ? 'There is nobody here to fight. It takes a colony ark to settle an empty world, and then these troopers can hold it.' : 'Nobody holds a world from orbit. Send a colony ark to settle this one, and drop troopers to keep it.'
  return t && `<div class="boots">${pic('icon.troops')}<p><b>Only boots on the ground take planets!</b> ${t}</p></div>`
}
const sendRow = f => f ? `<p class="small" style="margin-top:10px">In orbit: ${tally(f.ships)}${f.troops ? `, ${many(f.troops, 'regiment')}` : ''}</p><div class="row wrap" style="margin-top:5px"><button class="btn red grow" data-act="sendfrom" data-arg="${f.id}">Send fleet <span class="num">(${many(f.ships.length, 'ship')})</span></button>${S.planet(f.at).owner > 0 ? `<button class="btn" data-act="hold" data-arg="${f.id}">${f.hold ? 'Blockading' : 'Bombarding'}</button>` : ''}</div>` : ''
function world(p) {
  const F = S.forecast(0), w = S.warm(p, F.share), m = S.dig(p, F.share), ideal = FACTIONS.republic.ideal.t, d = Math.abs(p.t - ideal), fund = [['both', 'Both'], ['terra', 'Terraform'], ['mine', 'Mine'], ['none', 'Nothing']]
  const say = [w > .05 ? `${Math.min(w, d).toFixed(1)}° better` : '', m > .05 ? `${m.toFixed(1)} metal` : ''].filter(Boolean).join(' and ')
  return `<div class="row between"><span>Colony funds</span><span class="dim">${say ? say + ' a turn' : 'nothing to do'}</span></div><div class="seg" style="margin:5px 0 4px">${fund.map(([k, n]) => `<button class="btn ${p.fund === k ? 'on' : ''}" data-act="fund" data-arg="${k}">${n}</button>`).join('')}</div>` + Object.entries(BUILDINGS).map(([k, B]) => {
    const q = p.queue.filter(x => x.k === k).length, lv = p[k] + q, full = lv >= B.max, c = buildingCost(k, lv), why = S.canBuild(0, p, k)
    return `<div class="item"><span class="ic s">${pic('icon.' + k)}</span><span class="grow">${B.name} ${pips(p[k], B.max, q)}<br><span class="small">${B.blurb}</span></span><button class="btn" data-act="build" data-arg="${k}" ${why ? 'disabled' : ''}>${full ? 'Full' : cost(c)}</button></div>`
  }).join('') + queue(p)
}
const queue = p => p.queue.length ? `<h3>In the yard</h3><div class="queue">${p.queue.map((q, i) => `<button data-act="cancel" data-arg="${i}">${BUILDINGS[q.k]?.name || HULL_NAMES.republic[q.k] + (S.mark(0, { ...q.ship }) > 1 ? ' Mk ' + S.mark(0, { ...q.ship }) : '')}<br><span class="dim">${many(S.eta(p, i), 'turn')}, tap to cancel</span></button>`).join('')}</div>` : ''
const mk = k => { const m = S.mark(0, S.blueprint(0, k)); return m > 1 ? ` Mk ${m}` : '' }
function build(p) {
  return queue(p) + HULL_IDS.map(k => { const c = S.price(0, k), why = S.canBuild(0, p, k), t = Math.max(1, Math.ceil((p.queue.reduce((n, q) => n + q.left, 0) + S.cost(0, k).cr) / S.yard(p))); return `<div class="item"><span class="ic">${hullPic(k)}</span><span class="grow">${HULL_NAMES.republic[k]}${mk(k)}<br><span class="small">${why && !/credits|metal/.test(why) ? why : `${many(t, 'turn')}${c.proto ? ', prototype price' : ''}`}</span></span><button class="btn" data-act="build" data-arg="${k}" ${why ? 'disabled' : ''}>${cost(c)}</button></div>` }).join('')
}
function worlds() {
  const l = S.planets.filter(p => p.owner === 0).sort((a, b) => b.pop - a.pop)
  return `<h2>Worlds</h2>` + l.map(p => `<button class="item" data-act="go" data-arg="${p.id}"><span class="globe" style="width:40px;height:40px"><canvas data-ball="${climate(p)}" width="36" height="36" style="left:2px;top:2px;width:36px;height:36px"></canvas></span><span class="grow">${p.name}${S.blockaded(p) ? ' <span class="bad">blockaded</span>' : ''}<br><span class="small num">${N(p.pop * 1000)} people, ${N(p.t)}°, ${N(p.metal)} metal left</span></span><span class="num ${S.income(p) < 0 ? 'bad' : 'good'}">${sign(S.income(p))}<br><span class="small">${p.queue.length ? `${p.queue.length} queued` : 'yard idle'}</span></span></button>`).join('')
}
const tally = ships => tallied(S, ships)
function fleets() {
  const l = S.fleets.filter(f => f.owner === 0)
  return `<h2>Fleets</h2>${l.length ? '' : '<p class="dim" style="margin-top:8px">No ships. Order some from a world with a foundry.</p>'}` + l.map(f => { const p = S.planet(f.at ?? f.to), n = f.at == null ? Math.max(1, Math.ceil(dist(f, p) / f.speed - .001)) : 0; return `<button class="item" data-act="${n ? 'seefleet' : 'go'}" data-arg="${n ? f.id : p.id}"><span class="ic">${hullPic([...f.ships].sort((a, b) => HULLS[b.k].cr - HULLS[a.k].cr)[0].k)}</span><span class="grow">${n ? `To ${p.name}, ${many(n, 'turn')}` : `${p.owner === 0 ? 'At' : 'Above'} ${p.name}`}<br><span class="small">${tally(f.ships)}${f.troops ? `, ${many(f.troops, 'regiment')}` : ''}</span></span></button>` }).join('')
}
function fleet() {
  const f = S.fleets.find(f => f.id === selFleet); if (!f || f.at != null) return ''
  const p = S.planet(f.to), P = S.players[f.owner], F = FACTIONS[P.f], n = Math.max(1, Math.ceil(dist(f, p) / f.speed - .001))
  return `<header><div class="ic">${pic(`${P.f}.destroyer`)}</div><div class="grow"><h2>${f.owner ? 'Enemy fleet' : 'Fleet under way'}</h2><p><span style="color:${F.color}">${F.name}</span></p><p>${f.owner ? `${many(f.ships.length, 'ship')}, heading for ${p.name}.` : `${tally(f.ships)}. Reaches ${p.name} in ${many(n, 'turn')}.`}</p></div></header>`
}

// ---------- the log ----------
const LOG = 100   // turns kept
function log() {
  const l = [...(S.log || [])].reverse(), top = l[0]?.turn === S.turn ? l[0].items[0] : null
  const line = e => { const act = e.p ? `data-act="go" data-arg="${e.p}"` : e.go ? `data-act="sheet" data-arg="${e.go}"` : '', tag = act ? 'button' : 'div'; return `<${tag} class="entry ${e.tone}" ${act}><b>${e.title}</b>${e.text ? `<br><span class="small">${e.text}</span>` : ''}</${tag}>` }
  return cast({ face: 'anchor', tone: top?.tone, title: top ? top.title : 'All quiet on every front' }) + `<p class="said">${top ? top.text || 'More on this story as it develops.' : 'Nothing to report this turn. Citizens are advised to enjoy it.'}</p>` + l.map(t => `<h3>Turn ${t.turn}</h3>${t.items.map(line).join('')}`).join('')
}

// ---------- sending ships ----------
// Orders count ships by design, so old and new ones can go separate ways.
const chosen = () => { const f = S.fleets.find(f => f.id === order.fleet); return groups(S, f.ships).flatMap(g => [...g.ships].sort((a, b) => b.hp - a.hp).slice(0, order.n[g.key] || 0)) }
function send() {
  const f = S.fleets.find(f => f.id === order.fleet), from = S.planet(f.at), go = chosen(), to = order.to && S.planet(order.to), cap = S.carry(0, go), here = from.owner === 0 ? from.troops : 0
  order.troops = Math.min(order.troops, cap, f.troops + here)
  const rows = groups(S, f.ships).map(g => { const hurt = g.ships.filter(s => s.hp < .95).length, q = S.stats1(0, g.ships[0]), move = HULLS[g.k].speed; return `<div class="item"><span class="ic">${hullPic(g.k)}</span><span class="grow">${upper(g.name(1))}<br><span class="small">${move ? `${g.n} here, range ${ly(q.range)}` : 'stays put'}${hurt ? `, ${hurt} damaged` : ''}</span></span>${move ? step('ships', g.key, order.n[g.key] || 0, 0, g.n) : `<span class="dim">${g.n}</span>`}</div>` }).join('')
  const men = cap ? `<div class="item"><span class="ic">${pic('icon.troops', 1)}</span><span class="grow">Regiments aboard<br><span class="small">${here + f.troops - order.troops} stay behind, room for ${cap}</span></span>${step('men', '', order.troops, 0, Math.min(cap, f.troops + here))}</div>` : ''
  let say = 'Tap a bright world to choose where they go.', ok = false, instead = ''
  if (!go.length) say = 'Choose some ships.'
  else if (to) {
    const n = S.trip(0, go, from, to), s = S.seen[to.id]; ok = S.inRange(0, go, to)
    if (!ok) { const far = tooFar(S, go, to, f.ships); say = far.say; if (far.able.length) instead = `<button class="btn wide" style="margin-bottom:8px" data-act="reach">Send only ${tally(far.able)}</button>` }
    else {
      say = `<b class="gold">${to.name}</b>, ${ly(dist(from, to))}, ${many(n, 'turn')} away.`
      if (s?.owner > 0 || s?.fleets?.length) { const v = S.power({ owner: 0, ships: go }).v, w = s.guard?.v || Math.max(0, ...s.fleets.map(f => f.v)), [a, ta] = w < 1 ? ['Unopposed', 'good'] : odds(v / w); say += ` Orbit: <span class="${ta}">${a}</span>.`; if (order.troops && s.guard) { const [b, tb] = odds(order.troops * S.troopLift(0) / Math.max(.3, s.guard.ground)); say += ` Ground: <span class="${tb}">${b}</span>.` } } else if (go.some(q => q.k === 'colony')) { const [b, tb] = s ? suits({ ...to, t: s.t }) : ['Unmapped', 'gold']; say += s?.owner === 0 ? ' Already ours.' : ` For settlers: <span class="${tb}">${b}</span>.` }
    }
  }
  return `<div class="row between" style="padding-right:44px"><h2>Fleet at ${from.name}</h2></div><p style="margin:8px 0">${say}</p>${instead}<div class="row"><button class="btn red grow" data-act="launch" ${ok && go.length ? '' : 'disabled'}>Launch</button>${from.owner === 0 ? `<button class="btn" data-act="scrap" ${go.length ? '' : 'disabled'}>Scrap</button>` : ''}<button class="btn" data-act="allships">${go.length ? 'None' : 'All'}</button></div>${rows}${men}`
}
function aim() {
  if (!order) { view.aim = null; return }
  const f = S.fleets.find(f => f.id === order.fleet), go = chosen(), to = order.to && S.planet(order.to)
  view.aim = { from: S.planet(f.at), to, near: to && S.nearest(0, to), ok: to && go.length && S.inRange(0, go, to), range: go.length ? S.fleetRange(0, go) : 0, can: p => p.id === f.at || go.length && S.inRange(0, go, p) }
}
function startSend(id) {
  const f = S.fleets.find(f => f.id === id), n = {}
  // An ark or a scout usually travels alone; everything else travels together.
  const G = groups(S, f.ships), lone = f.ships.some(s => s.k === 'colony') ? 'colony' : f.ships.every(s => ['scout', 'fort'].includes(s.k)) ? 'scout' : null
  if (lone) n[G.find(g => g.k === lone)?.key] = 1; else for (const g of G) if (HULLS[g.k].speed && g.k !== 'scout' && g.k !== 'colony') n[g.key] = g.n
  const p = S.planet(f.at), go = G.flatMap(g => g.ships.slice(0, n[g.key] || 0))
  order = { fleet: id, n, to: null, troops: Math.min(S.carry(0, go), f.troops + (p.owner === 0 ? p.troops : 0)) }; sheet = 'send'; aim(); draw(); lookAt(p)
}

// ---------- science, money, designs ----------
function science() {
  const P = plan(), F = S.forecast(0)
  return `<h2>Science</h2><p class="dim" style="margin:4px 0">${N(F.tech)} credits a turn. Give a field more weight to hurry it along.</p>` + TECH_IDS.map(t => { const lv = P.tech[t], max = lv >= TECH_MAX, g = S.insight(0, t, F.tech), n = g > 0 ? Math.ceil((techCost(lv) - P.prog[t]) / g) : 0; return `<div class="item"><span class="ic s">${pic('icon.' + t)}</span><span class="grow">${TECHS[t].name} <span class="gold num">${lv}</span> <span class="small">${max ? 'complete' : n ? many(n, 'turn') : 'no funds'}</span><div class="meter"><i style="width:${max ? 100 : clamp(P.prog[t] / techCost(lv) * 100, 0, 100)}%"></i></div><span class="small">${TECHS[t].blurb}</span></span>${step('focus', t, P.focus[t], 0, 5)}</div>` }).join('')
}
function treasury() {
  const P = plan(), F = S.forecast(0), b = P.budget, sum = b.save + b.tech + b.colony, d = S.drive(0), next = HONOUR_STEPS.find(v => v > P.honour), pc = k => Math.round(b[k] / sum * 100)
  const bar = (k, n, out) => `<div class="field" style="margin-top:4px"><div class="row between"><span>${n} <span class="gold num" id="pc-${k}">${pc(k)}%</span></span><span class="num dim" id="out-${k}">${out}</span></div><input type="range" min="0" max="100" value="${pc(k)}" data-bud="${k}" aria-label="${n}"></div>`
  return `<h2>Treasury</h2><p style="margin:6px 0"><span class="num">Colonies ${sign(F.gross)}, fleet upkeep ${sign(-F.up)}, surplus <b class="${F.net < 0 ? 'bad' : 'good'}">${sign(F.net)}</b></span></p>${bar('save', 'Savings', `${N(F.save)} cr`)}${bar('tech', 'Science', `${N(F.tech)} cr`)}${bar('colony', 'Colony work', `${N(F.colony)} cr`)}
  <div class="item"><span class="ic s">${pic('icon.metal')}</span><span class="grow">Saucepan drive<br><span class="small">Citizens donate cookware: ${d.metal} metal. The price climbs with each drive this turn.</span></span><button class="btn" data-act="drive" ${P.cr < d.cr ? 'disabled' : ''}><span class="cost"><span>${N(d.cr)}</span></span></button></div>
  <h3>Citizenship</h3><p>${N(P.honour)} honour${next ? `, next vote at ${next}` : ''}.</p><div class="meter"><i style="background:var(--gold);width:${next ? clamp(P.honour / next * 100, 0, 100) : 100}%"></i></div>${P.doctrines.map(k => `<p style="margin-top:8px"><span class="gold">${DOCTRINES[k].name}.</span> ${DOCTRINES[k].text}</p>`).join('')}`
}
function designs() {
  const P = plan()
  return `<h2>Shipyard</h2><p class="dim" style="margin:4px 0">Ships are built to these designs until you redraw them. The first of a new design costs double. Ships already built keep the design they were built to.</p>` + HULL_IDS.map(k => {
    const b = S.blueprint(0, k), c = S.cost(0, k), st = S.stale(0, k), H = HULLS[k], open = openHull === k, q = S.stats1(0, open ? draft : b)
    const m = S.mark(0, b), m2 = open ? S.mark(0, { ...draft, k }) : m, old = groups(S, S.afloat(0).filter(s => s.k === k)).filter(g => g.mark !== m)
    const facts = [H.gun ? `gun ${N(q.gun)}` : '', `hull ${N(q.hp)}`, H.range ? `range ${ly(q.range)}` : '', H.speed ? `speed ${ly(q.speed)} a turn` : ''].filter(Boolean).join(', ')
    const dial = (t, n, lo, hi) => `<div class="row between" style="margin-top:4px"><span>${n}</span>${step('dial', t, openHull && draft[t], lo, hi)}</div>`
    const dc = open ? S.cost(0, k, { ...draft }) : c
    return `<div class="item"><span class="ic">${hullPic(k)}</span><span class="grow">${HULL_NAMES.republic[k]}${open ? ` <span class="gold">Mk ${m2}</span>` : mk(k)}${S.isNew(0, k) && !open ? ' <span class="gold">new</span>' : ''}<br><span class="small num">${facts}${old.length ? `<br>In service: ${old.map(g => `${g.n} older Mk ${g.mark}`).join(', ')}` : ''}</span></span><button class="btn ${st > 0 && !open ? 'on' : ''}" data-act="hull" data-arg="${k}">${open ? 'Close' : 'Redraw'}</button></div>` + (open ? `<div style="padding:0 0 12px"><p class="small">${HULL_BLURB[k]}</p>${H.gun ? dial('guns', 'Weapons', 1, P.tech.guns) : ''}${dial('shields', 'Shields', 1, P.tech.shields)}${H.range ? dial('range', 'Range', 1, P.tech.range) + dial('speed', 'Speed', 1, P.tech.speed) : ''}${dial('mini', 'Miniaturisation', 0, P.tech.mini - 1)}<div class="row" style="margin-top:8px"><button class="btn" data-act="newest">Best of everything</button><button class="btn red grow" data-act="adopt" ${m2 === m ? 'disabled' : ''}>${m2 === m ? 'Nothing changed' : `Adopt Mk ${m2} ${cost(dc)}`}</button></div></div>` : '')
  }).join('')
}
let draft = {}
function menu() {
  const g = S.goal()
  return `<h2>${S.mission?.name || (S.mission?.id ? MISSIONS[S.mission.id - 1].name : 'Free posting')}</h2><p style="margin:6px 0">${g.text}${S.mission?.limit ? `, before turn ${S.mission.limit}` : ''}. <span class="dim">Turn ${S.turn}, ${LEVELS.find(l => l.id === S.level).name} difficulty.</span></p><div class="stats">${S.players.filter(P => P.id).map(P => `<div><small style="color:${FACTIONS[P.f].color}">${FACTIONS[P.f].short}</small>${P.alive ? `${S.planets.filter(p => S.seen[p.id]?.owner === P.id).length} known` : 'destroyed'}</div>`).join('')}</div><h3>Battles</h3><div class="seg">${[['ask', 'Ask me'], ['watch', 'Always command'], ['auto', 'Always resolve']].map(([k, n]) => `<button class="btn ${profile.fights === k ? 'on' : ''}" data-act="fights" data-arg="${k}">${n}</button>`).join('')}</div><h3>Sound</h3><div class="row"><button class="btn grow ${isOn('music') ? 'on' : ''}" data-act="audio" data-arg="music">Music ${isOn('music') ? 'on' : 'off'}</button><button class="btn grow ${isOn('sound') ? 'on' : ''}" data-act="audio" data-arg="sound">Effects ${isOn('sound') ? 'on' : 'off'}</button></div><div class="row wrap halves" style="margin-top:14px"><button class="btn grow" data-act="manual">Field manual</button><button class="btn grow" data-act="backup">Back up</button>${updater('grow')}<button class="btn grow" data-act="quit">Save and leave</button></div>`
}

// ---------- pop-ups ----------
let answer = null
const modal = html => { $('#modal').innerHTML = `<div class="plate">${html}</div>`; $('#modal').hidden = false; $('#modal').scrollTop = 0; heads.show($('#modal .cast'), $('#modal .body p')?.textContent) }
const shut = () => { $('#modal').hidden = true; $('#modal').innerHTML = '' }
const ask = html => new Promise(ok => { answer = v => { answer = null; shut(); ok(v) }; modal(html) })
const cast = (e, live = 'Newsnet') => `<div class="cast ${e.tone === 'bad' ? 'bad' : ''}" data-face="${e.face}">${pic('face.' + e.face, 2.5)}<span class="live">${live}</span><h2 class="bug">${e.title}</h2></div>`
async function vote() {
  while (S.votes() > 0) { const k = await ask(`${cast({ face: 'marshal', title: 'The veterans vote' }, 'Senate')}<div class="body"><p>Service guarantees citizenship. Choose the doctrine that wins the ballot. It lasts for the rest of the war.</p>${S.ballot().map(k => `<button class="pickd" data-act="answer" data-arg="${k}"><b>${DOCTRINES[k].name}</b>${DOCTRINES[k].text}</button>`).join('')}</div>`); S.adopt(k); sfx('medal') }
  save(); draw()
}
// Every world we take is named after a battle, and the commander on the spot chooses which.
async function christen(news = []) {
  const out = []
  for (const p of S?.nameless() || []) {
    const was = p.name, won = news.some(e => e.k === 'ground' && e.p === p.id)
    const name = await ask(`${cast({ face: won ? 'sergeant' : 'marshal', title: `${was} is ours` }, 'Ministry of Names')}<div class="body"><p>${won ? 'A target number will not do for a world we bled for.' : 'A number will not do for a world with our flag on it.'} The Republic names its worlds after great battles. Which will it be, commander?</p>${S.honours(p).map(n => `<button class="pickd" data-act="answer" data-arg="${n}"><b>${n}</b>${BATTLES[n]}</button>`).join('')}</div>`)
    if (S.christen(p, name)) { sfx('medal'); out.push({ tone: 'good', face: 'anchor', title: `${was} is now ${name}`, text: `Named for the battle: ${BATTLES[name]}.`, p: p.id }) }
    save(); draw()
  }
  return out
}
function manual() { modal(`${cast({ face: 'sergeant', title: 'Would you like to know more?' }, 'Field manual')}<div class="body">${MANUAL.map(([t, i, x]) => `<div class="row" style="align-items:flex-start"><span style="width:${i.startsWith('face') ? 64 : 34}px;flex:none;overflow:hidden;max-height:64px">${pic(i, i.startsWith('face') ? 1 : 1.2)}</span><p class="grow"><span class="gold">${t}</span><br>${x}</p></div>`).join('')}<button class="btn red" data-act="shut">Close</button></div>`) }

// ---------- battle ----------
async function fight({ battle: b, a, b: d }) {
  const p = S.planet(b.planet), mine = b.mine, foe = FACTIONS[S.players[mine ? a : d].f], space = b.type === 'space', count = i => space ? b.units.filter(u => u.side === i && !u.battery).length : Math.round(b.total[i] / 3), guns = b.units.some(u => u.battery)
  let watch = profile.fights === 'watch'
  if (profile.fights === 'ask') {
    sfx('alarm'); const them = 1 - mine, what = i => space ? many(count(i), 'ship') + (i === 1 && guns ? ' and batteries' : '') : many(count(i), 'regiment')
    watch = await ask(`${cast({ face: space ? 'marshal' : 'sergeant', title: space ? `Contact at ${p.name}` : mine ? `Landing on ${p.name}` : `Dropping on ${p.name}`, tone: mine ? 'bad' : '' }, 'Live')}<div class="body"><p>${what(mine)} of ours against ${what(them)} of ${foe.name}.</p><div class="row"><button class="btn red grow" data-act="answer" data-arg="1">Take command</button><button class="btn grow" data-act="answer" data-arg="">Resolve</button></div></div>`)
  }
  if (watch) await play(b, p, a, d)
  if (!b.over) { b.sides[mine].auto = true; b.run() }
}
function play(b, p, a, d) {
  const f = [S.players[a].f, S.players[d].f].map(k => ({ f: k, kind: FACTIONS[k].kind, name: FACTIONS[k].short, c: FACTIONS[k].color })), mine = b.mine, space = b.type === 'space'
  b.sides[mine].auto = false; $('#battle').hidden = false; music('contact'); fast = 1
  let armed = false, done
  const full = [0, 1].map(i => space ? b.units.filter(u => u.side === i).reduce((n, u) => n + u.max, 0) : b.total[i]), now = i => space ? b.units.reduce((n, u) => n + (u.side === i && !u.gone ? u.hp : 0), 0) : b.units.reduce((n, u) => n + (u.side === i && u.hp > 0 && !u.gone ? u.slots : 0), 0) + b.pool[i].reduce((n, q) => n + q.slots, 0) + (i ? 0 : b.saved)
  const bars = () => { $('#btop').innerHTML = [0, 1].map(i => `<div style="--c:${f[i].c}"><span>${i === mine ? 'Us' : f[i].name}</span><div class="meter"><i style="width:${clamp(now(i) / full[i] * 100, 0, 100)}%"></i></div></div>`).join('') }
  const ammo = () => space ? b.nukes[mine] : mine ? 0 : b.strikes
  const keys = () => { const out = space ? b.flee[mine] : b.leaving; $('#bbot').innerHTML = b.over ? '' : `<p class="tip">${out ? 'Pulling out' : armed ? 'Tap where it should land' : space ? 'Tap an enemy to focus fire' : mine ? 'The garrison is fighting' : ammo() ? 'Tap the field for an orbital strike' : 'Hold the line'}</p>${ammo() && !out ? `<button class="btn red ${armed ? 'on' : ''}" data-act="arm">${space ? 'Torpedo' : 'Strike'} (${ammo()})</button>` : ''}<button class="btn" data-act="flee" ${out || !space && mine ? 'disabled' : ''}>${space ? 'Withdraw' : 'Retrieval'}</button><button class="btn" data-act="fast">Speed ×${fast}</button><button class="btn" data-act="skip">Skip</button>` }
  stage = new Stage($('#arena'), b, { factions: f, climate: climate(p), mine, onPick: ({ x, y, unit }) => {
    if (b.over || (space ? b.flee[mine] : b.leaving)) return
    if (space && armed && b.order(mine, 'nuke', { x, y })) armed = false
    else if (space && unit) { b.order(mine, 'focus', unit.id); sfx('ok', .6) } else if (!space && !mine && b.strikes > 0) b.order(0, 'strike', { x, y })
    keys()
  } })
  stage.keys = keys; stage.bars = bars; bars(); keys()
  stage.act = { arm() { if (space) { armed = !armed; sfx('tap') } else b.order(0, 'strike'); keys() }, flee() { b.order(mine, 'withdraw'); sfx('no'); keys() }, fast() { fast = fast === 1 ? 2 : fast === 2 ? 4 : 1; keys() }, skip() { b.sides[mine].auto = true; b.run(); stage.finish() } }
  return new Promise(ok => { done = async () => {
    if (stage.closing) return; stage.closing = true; bars(); $('#bbot').innerHTML = ''; const won = b.winner === mine, fled = space ? b.flee[mine] : b.leaving; sting(won ? 'won' : 'lost'); await new Promise(r => setTimeout(r, 500))
    const lost = i => space ? b.units.filter(u => u.side === i && !u.battery && u.hp <= 0).length : Math.max(0, Math.round((b.total[i] - now(i)) / 3))
    await ask(`${cast({ face: space ? 'marshal' : 'sergeant', tone: won ? 'good' : 'bad', title: won ? 'Victory' : fled ? 'Withdrawn' : 'Defeat' }, p.name)}<div class="body"><p>${many(lost(mine), space ? 'ship' : 'regiment')} lost, ${N(lost(1 - mine))} of theirs destroyed.</p><button class="btn red" data-act="answer" data-arg="1">Carry on</button></div>`)
    $('#battle').hidden = true; stage = null; music('watch'); ok()
  }; stage.finish = done })
}
const askDrop = v => { const [t, c] = odds(v.odds), p = v.p; return ask(`${cast({ face: 'sergeant', title: `Orbit clear at ${p.name}` }, 'Live')}<div class="body"><p>${many(v.f.troops, 'regiment')} in the tubes, about ${many(Math.max(1, Math.round(p.troops + S.militia(p) * .62)), 'regiment')} dug in below. Odds: <span class="${c}">${t}</span>.${S.goal().p === p.id && S.mission?.goal.k === 'brain' ? ' The brain bug must be taken alive.' : ''}</p><div class="row"><button class="btn red grow" data-act="answer" data-arg="1">Drop</button><button class="btn grow" data-act="answer" data-arg="">Stay in orbit</button></div></div>`) }

// ---------- turns and games ----------
async function endTurn() {
  if (busy || S.over) return
  busy = true; sheet = null; order = null; selFleet = null; aim(); $('#wire').innerHTML = ''; sfx('turn'); draw(); view.remember(); await new Promise(r => setTimeout(r, 30))
  const known = new Set(S.players.filter(P => P.alive).map(P => P.id)), g = S.playTurn(); let r = g.next()
  while (!r.done) { const v = r.value; if (v.battle) { await fight(v); r = g.next() } else r = g.next(!!await askDrop(v)) }
  const wire = S.news.filter(e => e.k !== 'built').map(e => ({ ...story(S, e), raw: e })).filter(e => e.title); const w = works(S, S.news.filter(e => e.k === 'built')); wire.push(...w)
  const weight = e => e.big ? 2 : e.raw && e.raw.k !== 'arrive' ? 1 : 0; wire.sort((a, b) => weight(b) - weight(a)); if (w.length) sfx('built', .6)
  // Written down as told: the names and flags may have changed by the time anyone looks it up.
  if (wire.length) S.log = [...(S.log || []), { turn: S.turn, items: wire.map(({ raw, ...e }) => e) }].slice(-LOG)
  unread = wire.length; busy = false; save(); draw()
  if (S.over) return finish()
  if (wire.some(e => e.sting)) sting('news')
  // The naming says for itself that a world was settled or taken, so those stories go to the log alone.
  const named = await christen(S.news), told = new Set(named.map(e => e.p))
  if (named.length) { if (S.log?.at(-1)?.turn !== S.turn) S.log = [...(S.log || []), { turn: S.turn, items: [] }]; S.log.at(-1).items.push(...named); unread += named.length; save(); draw() }
  if (S.votes() > 0) await vote()
  notify([...named, ...wire.filter(e => !e.vote && !(told.has(e.p) && ['settle', 'ground'].includes(e.raw?.k)))]); ticker()
}
const save = () => { if (S && !S.over) store.set('save', { sim: S.save(), name: S.name }) }
async function finish() {
  const w = S.over.won, id = S.mission?.id, m = id ? MISSIONS[id - 1] : null, got = m && w ? medals(m, S.over.turn) : 0
  store.drop('save'); if (w) { profile.wins++; if (m) profile.medals[id] = Math.max(profile.medals[id] || 0, got) } keep(); if (w) pwa.protect(); sting(w ? 'won' : 'lost')
  const T = S.stats, why = w ? m ? `${m.name} is complete.` : S.goal().landslide ? 'Seven worlds in ten fly our flag. The rest have asked for application forms.' : 'The last enemy of the Republic is gone. We will have to find some more.' : S.over.why === 'late' ? 'Time has run out. The Senate has reassigned your parking space.' : S.over.why === 'goal' ? S.mission?.goal.k === 'brain' ? 'The brain bug is dead. We needed it alive.' : 'The world we had to keep is lost.' : 'Our last world has fallen. The Republic will remember you, once it has finished evacuating.'
  const k = await ask(`${cast({ face: w ? 'marshal' : 'anchor', tone: w ? 'good' : 'bad', title: w ? 'Mission accomplished' : 'Mission failed' })}<div class="body">${got ? `<div class="row" style="justify-content:center">${pic('icon.honour', 2).repeat(got)}</div>` : ''}<p>${why}</p><div class="stats"><div><small>Turns</small>${S.over.turn}</div><div><small>Battles won</small>${T.won}/${T.battles}</div><div><small>Ships destroyed</small>${T.kills}</div><div><small>Ships lost</small>${T.lost}</div><div><small>Worlds taken</small>${T.taken}</div><div><small>Honour</small>${N(plan().honour)}</div></div><div class="row"><button class="btn red grow" data-act="answer" data-arg="on">${w && m && id < MISSIONS.length ? 'Next mission' : 'Continue'}</button>${w ? '' : '<button class="btn grow" data-act="answer" data-arg="again">Try again</button>'}</div></div>`)
  const again = k === 'again' && S.opts; S = null; if (again) return begin(again); toTitle(m ? 'campaign' : 'main')
}
function begin(o) { S = new Sim(o); S.opts = o; enter(); if (o.brief) modal(`${cast({ face: o.boss || 'marshal', title: o.name }, 'Orders')}<div class="body"><p>${o.brief}</p><p class="gold">${S.goal().text}${S.mission?.limit ? `, before turn ${S.mission.limit}` : ''}.</p><button class="btn red" data-act="shut">Everybody drops</button></div>`) }
function enter() { document.body.className = ''; for (const i of ['#hud', '#dock', '#wire']) $(i).hidden = false; sheet = null; sel = null; order = null; selFleet = null; fact = null; unread = 0; said = {}; busy = false; view.aim = null; $('#wire').innerHTML = ''; view.pad = { t: 70, b: 66 }; view.resize(); view.open(S); music('watch'); save(); draw() }
function mission(i) { const m = MISSIONS[i]; begin({ ...missionOptions(m), name: `${m.id}. ${m.name}`, brief: m.brief, boss: ['marshal', 'sergeant'][i % 2] }) }

// ---------- title ----------
function toTitle(p = 'main') { S = null; page = p; document.body.className = 'titled'; $('#sheet').hidden = true; music('title'); titlePage() }
const chips = (k, l) => `<div class="chips">${l.map(([v, n]) => `<button class="btn ${(Array.isArray(setup[k]) ? setup[k].includes(v) : setup[k] === v) ? 'on' : ''}" data-act="set" data-arg="${k}:${v}">${n}</button>`).join('')}</div>`
let roll = null
function titlePage() {
  const s = store.get('save', null), t = $('#title'), back = '<button class="btn" data-act="page" data-arg="main">Back</button>'
  t.innerHTML = page === 'press' ? `<button class="press" data-act="page" data-arg="main"><span>Tap to enlist</span></button>`
    : page === 'main' ? `<div class="menu2">${s ? '<button class="btn red" data-act="resume">Continue</button>' : ''}<button class="btn ${s ? '' : 'red'}" data-act="page" data-arg="campaign">Campaign</button><button class="btn" data-act="page" data-arg="posting">Free posting</button><div class="row"><button class="btn grow" data-act="manual">Field manual</button><button class="btn" data-act="audio" data-arg="music">${isOn('music') ? 'Music on' : 'Music off'}</button></div><div class="extras">${pwa.installable() ? '<button class="btn" data-act="install">Install</button>' : ''}${s || profile.wins ? '<button class="btn" data-act="backup">Back up</button>' : ''}<button class="btn" data-act="restore">Load backup</button></div>${updater()}</div>`
    : page === 'campaign' ? `<div class="scroll plate"><div class="row between"><h2>${rank()}</h2>${back}</div><p class="dim" style="margin:6px 0">Every medal counts towards promotion.</p>${MISSIONS.map((m, i) => { const got = profile.medals[m.id] || 0, open = !i || profile.medals[MISSIONS[i - 1].id]; return `<button class="mission" data-act="mission" data-arg="${i}" ${open ? '' : 'disabled'}><span class="no">${m.id}</span><span class="grow" style="flex:1">${m.name}<br><span class="small">${open ? `${m.foes.length > 1 && m.foes[0] === m.foes[1] ? 'Two swarms of ' + FACTIONS[m.foes[0]].short : m.foes.map(f => FACTIONS[f].short).join(', ')}, ${LEVELS.find(l => l.id === m.level).name}` : 'Finish the mission before'}</span></span><span class="row" style="gap:1px">${got ? pic('icon.honour').repeat(got) : ''}</span></button>` }).join('')}</div>`
    : `<div class="scroll plate"><div class="row between"><h2>Free posting</h2>${back}</div><div class="field"><label>Difficulty</label>${chips('level', LEVELS.map(l => [l.id, l.name]))}<p class="small" style="margin-top:5px">${LEVELS.find(l => l.id === setup.level).blurb}</p></div><div class="field"><label>Map</label>${chips('size', Object.entries(SIZES).map(([k, v]) => [k, `${v.name} (${v.n})`]))}</div><div class="field"><label>Shape</label>${chips('shape', Object.entries(SHAPES))}</div><div class="field"><label>Enemies, up to ${SIZES[setup.size].foes}</label>${chips('foes', FOES.map(f => [f, FACTIONS[f].short]))}</div><button class="btn red wide" style="margin-top:14px" data-act="skirmish">Deploy</button><button class="btn wide" style="margin-top:8px" data-act="random">Random mission</button></div>`
}

// ---------- backups and installing ----------
const note = (t, x) => modal(`${cast({ face: 'sergeant', title: t }, 'Records')}<div class="body"><p>${x}</p><button class="btn red" data-act="shut">Close</button></div>`)
async function backup() {
  save(); const s = store.get('save', null)
  try { if (await pwa.backup('drop-republic', s?.name || 'record', { save: s && { name: s.name, sim: JSON.parse(s.sim) }, profile, setup })) sfx('ok') } catch (e) { console.error(e); note('No backup was made', 'This browser would not hand over the file.') }
}
// Medals are only ever added to. A war in the backup replaces the one in progress, after asking.
async function restore() {
  let d; try { d = await pwa.restore('drop-republic') } catch (e) { return note('Nothing was loaded', e.message) }
  if (!d) return
  let war = null
  if (d.save) try { const sim = JSON.stringify(d.save.sim), t = new Sim({ save: sim }); t.forecast(0); t.goal(); t.votes(); t.planets.forEach(p => t.planet(p.id)); if (!t.players[0] || !Number.isFinite(t.turn)) throw new Error('bad save'); war = { sim, name: String(d.save.name || ''), turn: t.turn } } catch (e) { console.error(e); return note('Nothing was loaded', 'That backup is damaged.') }
  if (war && store.get('save', null)) {
    const k = await ask(`${cast({ face: 'marshal', title: 'Replace the war in progress?' }, 'Records')}<div class="body"><p>The backup holds ${war.name || 'a war'}, turn ${war.turn}. It takes the place of the war you are fighting now. Your medals stay either way.</p><div class="row wrap"><button class="btn red grow" data-act="answer" data-arg="yes">Replace it</button><button class="btn grow" data-act="answer" data-arg="">Keep mine</button></div><button class="btn" data-act="backup">Back up mine first</button></div>`)
    if (!k) war = null
  }
  if (war) store.set('save', { sim: war.sim, name: war.name })
  const p = d.profile || {}
  for (const m of MISSIONS) { const n = Math.min(3, Math.floor(+p.medals?.[m.id] || 0)); if (n > (profile.medals[m.id] || 0)) profile.medals[m.id] = n }
  profile.wins = Math.max(profile.wins, Math.floor(+p.wins || 0)); if (['ask', 'watch', 'auto'].includes(p.fights)) profile.fights = p.fights
  keep(); sfx('medal'); titlePage()
}
async function install() {
  const k = pwa.installable(); if (!k) return
  if (k === 'prompt') return pwa.install()
  const mine = pwa.startsEmpty(k) && (store.get('save', null) || profile.wins)
  modal(`${cast({ face: 'sergeant', title: 'Install Drop Republic' }, 'Records')}<div class="body"><p>It opens full screen and plays without a connection.</p><ol class="steps">${pwa.steps[k].map(t => `<li>${t}</li>`).join('')}</ol>${mine ? '<p>The installed copy starts with a clean record. Back up here first, then choose Load backup in the new copy.</p>' : ''}<div class="row">${mine ? '<button class="btn red grow" data-act="backup">Back up</button>' : ''}<button class="btn grow" data-act="shut">Close</button></div></div>`)
}
pwa.onInstallChange(() => { if (view && !S && page === 'main') titlePage() })

// ---------- updates ----------
const updater = (c = '') => pwa.served() ? `<button class="btn ${c} ${pwa.ready() ? 'red' : ''}" data-act="update">${pwa.label()}</button>` : ''
function updates() {
  for (const b of document.querySelectorAll('.btn[data-act="update"]')) { b.textContent = pwa.label(); b.classList.toggle('red', pwa.ready()) }
  if (!pwa.ready()) return
  if (S) return ticker()
  if ((page === 'press' || page === 'main') && $('#modal').hidden) pwa.settle()
}
document.addEventListener('visibilitychange', () => { if (document.hidden) later = false })

// ---------- what buttons do ----------
const P0 = () => S.planet(sel)
const ACT = {
  sheet(k) { if (k === 'log') $('#wire').innerHTML = ''; order = null; aim(); selFleet = null; sheet = sheet === k ? null : k; sfx(sheet ? 'open' : 'tap', .6); draw() },
  close() { order = null; aim(); sheet = null; sel = null; selFleet = null; sfx('tap'); draw() },
  tab(k) { tab = k; sfx('tap'); draw() }, end: endTurn, vote, log() { order = null; aim(); selFleet = null; sheet = 'log'; $('#wire').innerHTML = ''; sfx('open', .6); draw() }, fact(k) { fact = fact === k ? null : k; sfx('tap'); draw(); $('.why')?.scrollIntoView({ block: 'nearest' }) },
  tip() { tipOff = advice(); draw() },
  shut() { shut(); sfx('tap'); if (S) draw() },
  go(id) { select(S.planet(+id)) }, seefleet(id) { const f = S.fleets.find(f => f.id === +id); selFleet = f.id; sheet = 'fleet'; sel = null; draw(); view.look(f, 160) },
  build(k) { if (S.build(0, P0(), k)) { sfx('cash', .7); save() } else sfx('no'); draw() }, cancel(i) { S.cancel(0, P0(), +i); sfx('no', .6); save(); draw() }, fund(k) { P0().fund = k; sfx('tap'); save(); draw() },
  sendfrom(id) { sfx('open', .6); startSend(+id) }, hold(id) { const f = S.fleets.find(f => f.id === +id); f.hold = !f.hold; sfx('tap'); save(); draw() },
  ships(k, d) { order.n[k] = clamp((order.n[k] || 0) + d, 0, 999); if (k.startsWith('transport')) order.troops = 99; sfx('tap'); aim(); draw() }, men(_, d) { order.troops = Math.max(0, order.troops + d); sfx('tap'); draw() },
  allships() { const f = S.fleets.find(f => f.id === order.fleet), any = chosen().length; order.n = {}; if (!any) for (const g of groups(S, f.ships)) if (HULLS[g.k].speed) order.n[g.key] = g.n; if (!any) order.troops = 99; sfx('tap'); aim(); draw() },
  reach() { const f = S.fleets.find(f => f.id === order.fleet), { able } = tooFar(S, chosen(), S.planet(order.to), f.ships); order.n = Object.fromEntries(groups(S, able).map(g => [g.key, g.n])); sfx('ok', .6); aim(); draw() },
  launch() { const f = S.fleets.find(f => f.id === order.fleet), from = S.planet(f.at), to = S.planet(order.to), ids = chosen().map(s => s.id); if (from.owner === 0) S.embark(f, order.troops - f.troops); const e = S.send(f, ids, to, order.troops); if (e) { sfx('no'); return } sfx('launch', .8); order = null; aim(); sheet = null; sel = null; save(); draw() },
  async scrap() { const f = S.fleets.find(f => f.id === order.fleet), go = chosen(); if (await ask(`<div class="body"><h2>Scrap ${many(go.length, 'ship')}?</h2><p>${tally(go)}. The yard keeps the metal; the crews get a certificate.</p><div class="row"><button class="btn red grow" data-act="answer" data-arg="1">Scrap</button><button class="btn grow" data-act="answer" data-arg="">Keep</button></div></div>`)) { S.scrap(0, f, go.map(s => s.id)); sfx('boom', .5); order = null; aim(); sheet = null; save(); draw() } },
  focus(t, d) { const F = plan().focus; F[t] = clamp(F[t] + d, 0, 5); sfx('tap'); save(); draw() }, drive() { S.saucepans(0) ? sfx('built', .8) : sfx('no'); save(); draw() },
  hull(k) { openHull = openHull === k ? null : k; if (openHull) { const { k: _, proto, ...b } = S.blueprint(0, k); draft = { k, ...b } } sfx('tap'); draw() }, dial(t, d) { draft[t] += d; sfx('tap'); draw() }, newest() { draft = { k: openHull, ...S.newest(0, openHull) }; sfx('tap'); draw() }, adopt() { S.design(0, openHull, draft); openHull = null; sfx('ok'); save(); draw() },
  fights(k) { profile.fights = k; keep(); sfx('tap'); draw() }, audio(k) { unlock(); toggle(k); sfx('tap'); S ? draw() : titlePage() }, manual() { sfx('open', .6); manual() }, backup, restore, install, update() { save(); pwa.press() }, later() { later = true; ticker() }, quit() { save(); sfx('tap'); toTitle() },
  answer(v) { sfx('ok', .7); answer?.(v) },
  page(k) { unlock(); if (page === 'press') music('title'); sfx('ok'); page = k; titlePage() }, resume() { const s = store.get('save', null); try { S = new Sim({ save: s.sim }); sfx('turn'); enter(); christen(); pwa.protect() } catch (e) { console.error(e); S = null; toTitle(); note('That war would not open', 'The save is still here. Back it up before you start another war, which would replace it.') } }, mission(i) { sfx('turn'); mission(+i) },
  set(a) { const [k, v] = a.split(':'); if (k === 'foes') { const l = setup.foes; setup.foes = l.includes(v) ? l.length > 1 ? l.filter(f => f !== v) : l : [...l, v].slice(-SIZES[setup.size].foes) } else { setup[k] = v; setup.foes = setup.foes.slice(0, SIZES[setup.size].foes) } store.set('setup', setup); sfx('tap'); const e = $('#title .scroll'), y = e.scrollTop; titlePage(); $('#title .scroll').scrollTop = y },
  skirmish() { sfx('turn'); begin({ size: setup.size, shape: setup.shape, level: setup.level, foes: setup.foes }) },
  random() { const m = randomMission(Math.random, FOES); sfx('turn'); begin({ ...m, level: setup.level, mission: { goal: m.goal, name: m.name }, brief: `Your posting has come through. Opposition: ${m.foes.map(f => FACTIONS[f].name).join(', ')}. ${FACTIONS[m.foes[0]].blurb}` }) },
  arm() { stage?.act.arm() }, flee() { stage?.act.flee() }, fast() { stage?.act.fast(); sfx('tap') }, skip() { stage?.act.skip() },
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-act]'); if (!b || b.disabled) return; unlock(); if (busy && !answer && !stage && b.dataset.act !== 'shut') return; ACT[b.dataset.act]?.(b.dataset.arg, +b.dataset.d || 0) })
document.addEventListener('input', e => {
  const k = e.target.dataset?.bud; if (!k) return
  // Moving one bar takes from the other two in proportion, as the old cowboys did it.
  const b = plan().budget, v = +e.target.value, rest = ['save', 'tech', 'colony'].filter(x => x !== k), sum = rest.reduce((n, x) => n + b[x], 0); for (const x of rest) b[x] = sum ? b[x] / sum * (100 - v) : (100 - v) / 2; b[k] = v
  const F = S.forecast(0); for (const x of ['save', 'tech', 'colony']) { const i = document.querySelector(`[data-bud=${x}]`); if (x !== k) i.value = Math.round(b[x]); $('#pc-' + x).textContent = Math.round(b[x]) + '%'; $('#out-' + x).textContent = N(F[x]) + ' cr' } hud()
})
document.addEventListener('change', e => { if (e.target.dataset?.bud) { save(); draw() } })
addEventListener('keydown', e => { if (!S || busy || stage || !$('#modal').hidden) { if (e.key === 'Escape' && !answer && !$('#modal').hidden) ACT.shut(); return } if (e.key === 'Escape') ACT.close(); if (e.key === 'e' || e.key === 'Enter' && document.activeElement === document.body) S.votes() > 0 ? vote() : endTurn() })
document.addEventListener('gesturestart', e => e.preventDefault())
let lastTouch = 0; document.addEventListener('touchend', e => { const t = Date.now(); if (t - lastTouch < 320 && !e.target.closest('button,input')) e.preventDefault(); lastTouch = t }, { passive: false })

function select(p) { if (sel !== p.id) fact = null; sel = p.id; selFleet = null; order = null; aim(); sheet = 'planet'; draw(); lookAt(p) }
// Centres the map on a world in whatever room the sheet leaves.
function lookAt(p) { const side = innerWidth > innerHeight && innerHeight < 560; view.look(p, side ? 0 : Math.min($('#sheet').offsetHeight, innerHeight * .56), side ? Math.min(innerWidth * .46, 420) : 0) }
function tapped(p) {
  if (busy || !$('#modal').hidden) return
  if (!p) { if (order) return; if (sheet) ACT.close(); return }
  if (order) { if (p.size == null || p.id === S.fleets.find(f => f.id === order.fleet).at) return; order.to = p.id; sfx('ok', .6); aim(); draw(); return }
  if (p.size == null) { selFleet = p.id; sel = null; sheet = 'fleet'; sfx('tap'); draw(); return }
  sfx('tap'); if (sel !== p.id) tab = 'world'; select(p)
}

// ---------- the clock ----------
let was = 0, clock = 0, lite = 0
function frame(t) {
  requestAnimationFrame(frame)
  const dt = Math.min(.1, (t - was) / 1000); if (dt < .03 && !stage) return; was = t; clock += dt   // 30 frames a second is plenty for the map, and kinder to the battery
  if (stage) { stage.tick(dt, fast); if ((lite += dt) > .15) { lite = 0; stage.bars() } if (stage && stage.b.over && !stage.closing) stage.finish(); return }
  if (S) { view.draw(dt); if ((lite += dt) > .12) { lite = 0; document.querySelectorAll('#sheet canvas[data-ball]').forEach(globeDraw) } } else { const w = low.width, h = low.height; drawTitle(low.getContext('2d'), w, h, clock, page !== 'press', page === 'campaign' || page === 'posting') }
}
const fit = () => { if (!view) return; view.resize(); if (!S) { const k = Math.max(1, Math.floor(Math.min(innerWidth / 380, innerHeight / 380))); low.width = Math.round(innerWidth / k); low.height = Math.round(innerHeight / k) } stage?.resize() }
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250)); addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => { if (document.hidden) save() })

async function boot() {
  $('#title').innerHTML = '<div class="bar2"><i style="width:4%"></i></div>'; document.body.className = 'titled'
  try { heads.load().catch(e => console.warn('No 3D portraits:', e)); await Promise.all([load(k => { $('.bar2 i').style.width = 4 + k * 96 + '%' }), document.fonts.load('18px Jersey'), document.fonts.load('18px Ops')]) } catch (e) { $('#title').innerHTML = `<div class="scroll plate"><h2>The Republic is not available</h2><p style="margin:8px 0">Some files did not load. Check your connection and try again.</p><button class="btn red" onclick="location.reload()">Reload</button></div>`; console.error(e); return }
  view = new MapView(low, high, tapped); fit(); titlePage(); requestAnimationFrame(frame)
  pwa.serve('drop-republic-v7', updates)
}
Object.defineProperty(window, 'dropRepublic', { get: () => ({ S, view, stage, draw, select, ACT }) })   // for poking at in the console
boot()
