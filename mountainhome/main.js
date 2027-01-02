// Input, panels and the main loop.
import { ROOMS, SHAFTS, CORRIDOR, CATS, RANKS, W, D, DAY, GATE, MONTHS, SEASONS, WONDERS, stratumAt } from './data.js'
import { Sim } from './sim.js'
import { View } from './render.js'
import { loadDwarves, loadPictures, forgetThumbs, thumb, face, propArt } from './art.js'
import { sound, setSound, soundOn } from './sound.js'
import * as pwa from './pwa.js'

let later = false   // the player has put off an update until they next come back

const $ = s => document.querySelector(s)
const SAVE = 'mountainhome-save'
const money = n => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('en-US')}☼`
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const items = Object.fromEntries([...Object.values(SHAFTS), CORRIDOR, ...Object.values(ROOMS)].map(i => [i.id, i]))

let sim = new Sim({ seed: 20 }), view, speed = 1, resume = 0, tab = '', tool = null, picked = null, playing = false, last = 0, tick = 0, saved = 0

// ---------- goals: the elder's running advice ----------
const has = t => sim.count(t) > 0
const shaftTo = (kind, n) => [...sim.shafts.values()].some(s => (!kind || s.kind === kind) && s.kind !== 'crank' && s.y1 >= n)
const GOALS = [
  { text: 'Carve a Stairwell or Mine Lift down from the gate', tab: 'move', done: () => shaftTo('', 1), gold: 300 },
  { text: 'Dig a Bunk Dormitory so settlers have beds', tab: 'home', done: () => has('dorm'), gold: 300 },
  { text: 'Plant a Mushroom Farm in the loam', tab: 'earth', done: () => has('shroom') || has('cereal'), gold: 300 },
  { text: 'Open a Food Hall', tab: 'trade', done: () => has('kitchen'), gold: 300 },
  { text: 'Open a Tavern. Sober dwarves are sad dwarves', tab: 'trade', done: () => has('tavern'), gold: 400 },
  { text: 'Raise a Windmill, then run a Crankshaft down beside it', tab: 'works', done: () => has('windmill') && sim.nets.some(n => n.supply > 0), gold: 500 },
  { text: 'Put a Brewery within 14 tiles of the Crankshaft', tab: 'trade', done: () => [...sim.rooms.values()].some(r => r.type === 'brewery' && sim.powered(r) > .3), gold: 600 },
  { text: 'Build a Mine Lift reaching level 6 or deeper', tab: 'move', done: () => shaftTo('lift', 6), gold: 500 },
  { text: 'Grow to 24 dwarves and become a Hamlet', tab: 'home', done: () => sim.rank >= 2, gold: 0 },
  { text: 'Cut stone in a Quarry and carve it at a Mason', tab: 'earth', done: () => has('quarry') && has('mason'), gold: 700 },
  { text: 'Give dwarves somewhere to relax', tab: 'fun', done: () => sim.needsMet('@fun'), gold: 500 },
  { text: 'Take in travellers with Inn Rooms and a Chamber Crew', tab: 'home', done: () => has('inn') && has('cleaner'), gold: 800 },
  { text: 'Find the underground river around levels 10–12', tab: 'move', done: () => sim.flags.river, gold: 800 },
  { text: 'Reach 70 dwarves and become a Village', tab: '', done: () => sim.rank >= 3, gold: 0 },
  { text: 'Dig a Great Hall below level 10 as a transfer stop', tab: 'works', done: () => [...sim.rooms.values()].some(r => r.type === 'hall' && r.y >= 10 && r.build <= 0), gold: 2000 },
  { text: 'Join the surface and the Great Hall with a Deep Lift', tab: 'move', done: () => [...sim.shafts.values()].some(s => s.kind === 'deep' && s.stops.length > 1), gold: 3000 },
  { text: 'Impress the Liaison and become a Town', tab: '', done: () => sim.rank >= 4, gold: 0 },
  { text: 'Break into a natural wonder and open it to visitors', tab: 'move', done: () => has('wonder'), gold: 4000 },
  { text: 'Strike the magma sea below level 45', tab: 'move', done: () => sim.flags.magma, gold: 8000 },
  { text: 'Reach 270 dwarves and become a City', tab: '', done: () => sim.rank >= 5, gold: 0 },
  { text: 'Build the Throne Hall and summon the monarch', tab: 'works', done: () => sim.rank >= 6, gold: 0 },
]
function goals() {
  let i = sim.flags.goal || 0
  while (GOALS[i]?.done()) { if (GOALS[i].gold) { sim.earn(GOALS[i].gold, 'other'); toast(`Done: ${GOALS[i].text}. +${money(GOALS[i].gold)}`, 'good'); sound('coin') } i++ }
  sim.flags.goal = i
  const g = GOALS[i], el = $('#goal')
  el.hidden = !g
  if (g) set(el, `<small>Elder's advice</small>${esc(g.text)}`)
}

// ---------- heads-up display ----------
const seenHtml = new WeakMap()
function set(el, html) { if (seenHtml.get(el) !== html) { seenHtml.set(el, html); el.innerHTML = html } }
const icons = {}
const icon = (n, ...a) => icons[n + a] ||= propArt(n, ...a).toDataURL()
function hud() {
  const pop = sim.pop, h = Math.floor(sim.hour), mood = sim.mood
  set($('#colony'), `<b>${esc(sim.name)}</b><span>${RANKS[sim.rank].name}, pop. ${pop}</span>`)
  set($('#money'), `<b class="${sim.money < 0 ? 'debt' : ''}">${money(sim.money)}</b><span>${MONTHS[sim.day % 12]}, yr ${1 + Math.floor(sim.day / 12)} · ${String(h).padStart(2, '0')}:${String(Math.floor(sim.hour * 6 % 6)).padEnd(2, '0')}</span>`)
  weddingNews()
  document.querySelectorAll('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.speed === speed))
  const bar = (v, img) => { const p = Math.max(-50, Math.min(50, v / 2)); return `<div><u><s style="background:${v > 0 ? '#8cd46a' : '#e2704a'};height:${Math.abs(p).toFixed(0)}%;${p > 0 ? 'bottom:50%' : 'top:50%'}"></s></u><img class="px" src="${img}" alt=""></div>` }
  const pw = sim.power, spare = pw.demand || pw.supply ? (pw.demand - pw.supply) / Math.max(pw.demand, pw.supply) * 100 : 0
  set($('#demand'), bar(sim.demand.home, icon('bed')) + bar(sim.demand.trade, icon('mug')) + bar(sim.demand.fun, icon('statue')) + bar(sim.demand.earth, icon('shroom')) + bar(spare, icon('gear')) +
    `<div><u><s style="background:hsl(${Math.max(0, (mood - 20) * 2)},65%,55%);bottom:0;height:${mood.toFixed(0)}%"></s></u><img class="px" src="${face('peasant')}" alt=""></div>`)
}
// ---------- weddings ----------
const venueName = r => r.type === 'wonder' ? WONDERS[r.kind].name : ROOMS[r.type].name
const lovers = () => [sim.wedding?.a, sim.wedding?.b].map(i => sim.person(i))
function weddingNews() {
  const el = $('#wedding'), w = sim.wedding, [a, b] = lovers()
  el.hidden = !a || !b
  if (el.hidden) return
  el.className = w.stage
  const [head, text] = { waiting: ['A wedding is waiting', `${a.name} and ${b.name}. Tap to choose when and where.`], gather: ['Guests are gathering', `${w.here} of ${w.guests?.length} guests are in place.`], vows: ['Exchanging vows', `${a.name} and ${b.name}`], feast: ['Just married!', 'Everyone is dancing.'] }[w.stage]
  set(el, `<img class="px" src="${icon('heart')}" alt=""><span><small>${head}</small>${esc(text)}</span>`)
}
function planWedding() {
  const w = sim.wedding, [a, b] = lovers()
  if (!a || !b) return
  const place = sim.rooms.get(w.room)
  if (place) { view.glide(place.x + place.w / 2, place.y); return }
  const list = sim.venues().map(r => ({ r, n: sim.guestsFor(r).length })).sort((p, q) => q.n - p.n)
  dialog(`<div class="couple"><img class="px" src="${face(a.spr)}" alt=""><img class="px" src="${icon('heart')}" alt=""><img class="px" src="${face(b.spr)}" alt=""></div>
    <h2>A wedding to plan</h2><p><b>${esc(a.name)}</b> and <b>${esc(b.name)}</b> wish to marry. They will wait as long as you like.</p>
    <p>Guests come from whoever is off duty and awake. No raiders, thieves or new fires will trouble you until it is over.</p>
    ${list.length ? `<h3>Hold it now at</h3>${list.map(({ r, n }) => `<button class="btn venue" data-venue="${r.id}">${venueName(r)}<span>Level ${r.y}<br>${n} ${n === 1 ? 'guest' : 'guests'} free</span></button>`).join('')}` : `<h3>They need somewhere to marry</h3><p>Dig a Great Hall${sim.rank < ROOMS.hall.rank ? ` once you are a ${RANKS[ROOMS.hall.rank].name}` : ', from the Works tab'}, or open a Natural Wonder to visitors.</p>`}
    <div class="acts"><button class="btn gold" data-close>Not yet</button></div>`)
}
function holdWedding(id) {
  const q = sim.startWedding(id)
  if (!q.ok) { toast(`${q.why}.`, 'bad'); return }
  cancel(); select(null); sound('bells'); view.glide(q.room.x + q.room.w / 2, q.room.y); hud()
}
$('#wedding').onclick = () => { sound('tap'); planWedding() }

function toast(text, tone = '', x, y) {
  const b = document.createElement('button')
  b.className = tone; b.textContent = text
  b.onclick = () => { if (x !== undefined) view.glide(x, y); b.remove() }
  $('#toasts').prepend(b)
  while ($('#toasts').children.length > 3) $('#toasts').lastChild.remove()
  setTimeout(() => b.remove(), 4200 + text.length * 45)
}

// ---------- building menu ----------
const TAB_ICON = { move: () => thumb('lift'), home: () => icon('bed'), trade: () => icon('mug'), fun: () => icon('statue'), earth: () => icon('shroom'), works: () => icon('gear') }
function tabs() {
  set($('#tabs'), CATS.map(c => `<button data-tab="${c.id}" class="${tab === c.id ? 'on' : ''}"><img class="px" src="${TAB_ICON[c.id]()}" alt="">${c.name}</button>`).join('') + `<button data-tab="lens" class="${view.lens ? 'on' : ''}"><img class="px" src="${icon('lantern')}" alt="">Views</button>`)
}
const priceOf = i => i.shaft ? i.base + (i.car || 0) + i.per * (i.start - 1) : i.cost
function cards() {
  const el = $('#cards')
  el.hidden = !tab || !!tool || !!picked
  if (el.hidden) return
  if (tab === 'lens') {
    set(el, [['', 'Plain view', 'lantern'], ['power', 'Power', 'gear'], ['mood', 'Happiness', 'bed'], ['noise', 'Noise', 'anvil'], ['lifts', 'Lift queues', 'stool']].map(([id, n, i]) => `<button data-lens="${id}" ${view.lens === id ? 'style="border-color:var(--gold)"' : ''}><div class="pic"><img class="px" src="${icon(i)}" alt=""></div><b>${n}</b></button>`).join(''))
    return
  }
  const list = Object.values(items).filter(i => i.cat === tab && !i.hidden).sort((a, b) => a.rank - b.rank)
  set(el, list.map(i => { const lock = i.rank > sim.rank, p = priceOf(i); return `<button data-item="${i.id}" class="${lock ? 'locked' : p > sim.money ? 'poor' : ''}"><div class="pic"><img class="px" src="${i.id === 'corridor' ? icon('block') : thumb(i.id)}" alt=""></div><b>${i.name}</b><span>${lock ? `At ${RANKS[i.rank].name}` : i.id === 'corridor' ? 'Per tile' : money(p)}</span></button>` }).join(''))
}
// Mark which ways a list runs on past its edge, so the style sheet can fade it and show arrows.
function edges() {
  for (const el of [$('#cards'), $('#sheet'), $('#dialog')]) {
    if (!el.offsetParent && !el.open) continue
    const across = el.id === 'cards', at = across ? el.scrollLeft : el.scrollTop
    const end = across ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight
    el.classList.toggle('before', at > 2); el.classList.toggle('after', at < end - 2)
  }
}
$('#shelf').addEventListener('click', e => {
  const b = e.target.closest('[data-more]')
  if (!b) return
  e.stopPropagation(); sound('tap')
  $('#cards').scrollBy({ left: b.dataset.more * $('#cards').clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' })
})
// An ordinary mouse wheel only turns one way, so let it run along the row.
$('#cards').addEventListener('wheel', e => {
  if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
  e.preventDefault(); $('#cards').scrollLeft += e.deltaY * (e.deltaMode ? 32 : 1)
}, { passive: false })
function openTab(id) { cancel(); picked = null; view.focus = null; $('#sheet').hidden = true; tab = tab === id ? '' : id; $('#cards').scrollLeft = 0; refresh() }
function refresh() { tabs(); cards(); placing(); inspect() }

// ---------- placing things ----------
function choose(id, room) {
  const i = items[id]
  if (i.rank > sim.rank) { toast(`${i.name}: ${i.text} Unlocks at ${RANKS[i.rank].name}.`); return }
  tool = { id, x: 0, y: 1, i, room: room?.id }
  if (i.shaft) { tool.len = i.start - 1; suggestShaft(room) } else suggest(view.x / 16, view.y / 32)
  sound('tap'); refresh(); showGhost()
}
// Offer the legal spot nearest to where the player is looking.
function suggest(cx, cy) {
  const i = tool.i, surface = i.where === 'surface'
  if (tool.id === 'corridor') return suggestGap(cx, cy)
  let best = null, score = Infinity
  for (let y = surface ? 0 : 1; y <= (surface ? 0 : D); y++) {
    if (!surface && !sim.levelOpen(y)) { if (tool.id !== 'hall' || !sim.levelDug(y)) continue }
    for (let x = 0; x <= W - i.w; x++) {
      const far = Math.abs(x + i.w / 2 - cx) + Math.abs(y - cy) * 3
      if (far >= score) continue
      const c = sim.check(tool.id, x, y)
      const fits = c.ok || c.why === 'Not enough ☼'
      if (!fits) continue
      const s = far + (c.joins || []).reduce((n, j) => n + j.x1 - j.x0, 0) + (c.warn ? 25 : 0)
      if (s < score) { score = s; best = { x, y } }
    }
  }
  tool.found = !!best
  if (best) Object.assign(tool, best)
  else { tool.x = Math.max(0, Math.min(W - i.w, Math.round(cx - i.w / 2))); tool.y = surface ? 0 : Math.max(1, Math.round(cy)) }
}
// Offer the handiest gap between two tunnels, or if the levels are all joined up, a little exploring.
function suggestGap(cx, cy) {
  let best = null, score = Infinity
  const offer = (x, y, w, mid) => { const s = Math.abs(mid - cx) + Math.abs(y - cy) * 3 + w; if (s < score) { score = s; best = { x, y } } }
  for (const g of sim.gaps()) for (let x = g.x; x < g.x + g.w; x++) if (!sim.wonderAt(x, g.y) && !sim.dug[g.y * W + x]) { offer(x, g.y, g.w, g.x + g.w / 2); break }
  if (!best) for (let y = 1; y <= D; y++) if (sim.levelOpen(y)) for (let x = 0; x < W; x++) { const c = sim.check('corridor', x, y); if (c.w === 4 && c.cost) offer(x, y, 4, x) }
  Object.assign(tool, best || { x: Math.max(0, Math.min(W - 1, Math.round(cx))), y: Math.max(1, Math.round(cy)) })
}
const tiles = n => `${n} ${n === 1 ? 'tile' : 'tiles'}`
function joined(g) { const n = (g.joins || []).reduce((n, j) => n + j.x1 - j.x0, 0); return n ? ` Includes ${tiles(n)} of corridor.` : '' }
function openAll() {
  const q = sim.openable(), n = q.list.length
  return q.all > 1 && n ? `<button class="btn small" style="margin-top:8px" data-do="open-all">${n < q.all ? `Open ${n} of ${q.all} small gaps` : `Open all ${n} small gaps`} · ${money(q.cost)}</button>` : ''
}
function corridorNote(g) {
  view.plan = { slots: [], links: [], gaps: sim.gaps() }
  if (g.why) return `<p class="bad">${g.why}</p>`
  const n = tiles(g.n)
  return g.gap ? `<p class="good">Opens this gap of ${n}, so dwarves can walk straight through.</p>` : `<p>Digs ${n} on from the tunnel. Tap further along to go further.</p>`
}
function suggestShaft(room) {
  // A crankshaft is most use beside something that turns it, or failing that something it could turn.
  if (tool.id === 'crank') {
    const far = ({ r, rank }) => rank * 1000 + Math.hypot(r.x + r.w / 2 - view.x / 16, (r.y - view.y / 32) * 2)
    for (const r of room ? [room] : sim.unpowered().sort((a, b) => far(a) - far(b)).slice(0, 12).map(o => o.r)) if (crankFor(r)) return
  }
  const at = Math.round(view.x / 16)
  // Keep the front gate in view: its arch takes the tiles either side of GATE.
  for (let r = 0; r < W; r++) for (const x of [at + r, at - r]) if ((x + tool.i.w <= GATE - 1 || x >= GATE + 7) && sim.checkShaft(tool.id, x, 0, tool.len).ok) { tool.x = x; tool.y = 0; return }
  tool.x = GATE; tool.y = 0
}
// Aim the crankshaft tool at a room. False if none could ever reach it.
function crankFor(r, x) {
  const p = sim.planCrank(r, x)
  if (p) { tool.x = p.x; tool.y = p.y0; tool.len = p.y1 - p.y0 }
  return !!p
}
const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]
// "Magma Engine, 3 rooms, 1 lift and 1 other crankshaft"
function reaches(links) {
  const of = k => links.filter(l => l.kind === k), out = [], uses = of('use'), names = {}
  for (const l of of('gen')) { const n = ROOMS[l.o.type].name; names[n] = (names[n] || 0) + 1 }
  for (const [n, c] of Object.entries(names)) out.push(c > 1 ? `${c} ${n}s` : n)
  if (uses.length) out.push(uses.length > 2 ? `${uses.length} rooms` : listed(uses.map(l => ROOMS[l.o.type].name)))
  for (const [k, n] of [['lift', 'lift'], ['crank', 'other crankshaft']]) { const c = of(k).length; if (c) out.push(`${c} ${n}${c > 1 ? 's' : ''}`) }
  return listed(out)
}
// What the map should show about power: where crankshafts could go, and what the one in hand touches.
function powerPlan(rooms, crank, links = []) {
  return { slots: rooms.flatMap(r => sim.crankSpots(r)), links, crank }
}
function crankNote(g) {
  // Started from one building, show only the spaces that reach it.
  const one = sim.rooms.get(tool.room), loose = one && one.net < 0 ? [one] : sim.loose(), t = sim.tryCrank(g.x, g.y0, g.y1), spots = loose.some(r => sim.crankSpots(r).length)
  view.plan = powerPlan(loose, { x: g.x, y0: g.y0, y1: g.y1 }, t.links)
  if (g.why) return `<p class="bad">${g.why}</p>`
  const what = reaches(t.links)
  if (!what) return `<p class="warn">Reaches nothing that makes or uses power.${spots ? ' Tap a green space instead.' : ''}</p>`
  if (!t.supply) return `<p class="warn">Reaches ${what}, but nothing that turns it yet.</p>`
  if (!t.demand) return `<p class="warn">Reaches ${what}. Nothing here uses its power yet, so carry it on with another crankshaft.</p>`
  return `<p class="${t.demand > t.supply ? 'warn' : 'good'}">Reaches ${what}. Makes ${Math.round(t.supply)} power, uses ${Math.round(t.demand)}.</p>`
}
function aim() {
  if (!tool) return null
  const i = tool.i
  if (i.shaft) { const c = sim.checkShaft(tool.id, tool.x, tool.y, tool.y + tool.len); return { ...c, id: tool.id, shaft: true, x: tool.x, y0: tool.y, y1: tool.y + tool.len, w: i.w } }
  const c = sim.check(tool.id, tool.x, tool.y)
  if (tool.id === 'corridor') return { ...c, id: tool.id, y: tool.y, h: 1 }
  return { ...c, id: tool.id, x: tool.x, y: tool.y, w: i.w, h: i.h }
}
function showGhost() {
  const g = view.ghost
  if (!g) return
  const y = g.shaft ? g.y0 : g.y, p = view.screen(g.x * 16 + g.w * 8, y * 32 + 16), r = view.el.getBoundingClientRect()
  if (p.x < 60 || p.x > r.width - 60 || p.y < 150 || p.y > r.height - dockHeight() - 50) view.glide(g.x + g.w / 2, y + (g.shaft ? 3 : 0))
}
const dockHeight = () => $('#dock').offsetHeight
function placing() {
  const el = $('#placing')
  el.hidden = !tool
  $('#tabs').hidden = !!tool
  view.ghost = aim(); view.plan = null
  if (!tool) return
  const g = view.ghost, i = tool.i
  if (i.power && !i.shaft || i.gen) view.plan = { slots: [], links: [], bands: true }
  const note = tool.id === 'crank' ? crankNote(g) : tool.id === 'corridor' ? corridorNote(g) : g.why ? `<p class="bad">${g.why}</p>` : g.warn ? `<p class="warn">${g.warn}</p>` : `<p>${tool.told ? 'Tap the map to move it.' : i.text}${joined(g)}</p>`
  set(el, `<div><h2>${i.name}${i.shaft ? ` · levels ${g.y0}–${g.y1}` : g.y ? ` · level ${g.y}` : ''}</h2>${note}${tool.id === 'corridor' ? openAll() : ''}</div><div class="row">${i.shaft ? '<button class="btn" data-do="shorter" aria-label="Shorter">−</button><button class="btn" data-do="longer" aria-label="Longer">+</button>' : ''}</div>
    <div class="row"><button class="btn" data-do="cancel">Done</button></div><div class="row"><button class="btn gold" data-do="build" ${g.ok ? '' : 'disabled'}>Dig · ${money(g.cost || 0)}</button></div>`)
}
function cancel() { tool = null; if (view) view.ghost = view.plan = null }
function commit() {
  const g = aim()
  if (!g?.ok) { sound('no'); placing(); return }
  const r = g.shaft ? sim.buildShaft(g.id, g.x, g.y0, g.y1) : sim.build(g.id, tool.x, g.y)
  if (!r.ok) return
  sound('dig'); view.float(`−${money(g.cost)}`, g.x + g.w / 2, g.shaft ? g.y0 : g.y, '#ffb09a')
  tool.told = true
  if (g.shaft || ['throne', 'station'].includes(g.id)) { cancel(); tab = '' }
  else { suggest(g.x + g.w * 1.5, g.y); requestAnimationFrame(showGhost) }
  sim.runPower(); goals(); refresh(); hud()
}

// ---------- inspecting ----------
function pick(wx, wy) {
  const x = Math.floor(wx / 16), y = Math.floor(wy / 32)
  let near = null, gap = 13
  for (const d of sim.dwarves) { if (d.st === 'in' && d.why === 'sleep') continue; const q = Math.hypot(d.x * 16 - wx, d.fy * 32 + 20 - wy); if (q < gap) { gap = q; near = d } }
  const at = y * W + x, inside = x >= 0 && x < W && y >= 0 && y <= D
  const room = inside && sim.rooms.get(sim.occ[at]) || [...sim.rooms.values()].find(r => r.type === 'windmill' && x >= r.x && x < r.x + 3 && y === -1)
  const shaft = inside && sim.shafts.get(sim.shaftAt[at])
  const wonder = inside && sim.wonderAt(x, y)
  // Tapping something twice reaches the dwarf standing in front of it.
  if (near && (!room && !shaft || picked && (picked.id === room?.id || picked.id === shaft?.id) || near.st === 'walk' && gap < 8)) return select({ dwarf: near.id })
  if (room) return select({ id: room.id })
  if (shaft) return select({ id: shaft.id })
  if (wonder?.found) return select({ wonder })
  if (inside && y > 0 && sim.seen[at]) {
    const s = stratumAt(y), seam = sim.seams.find(m => m.y === y && x >= m.x && x < m.x + m.w)
    const lake = sim.lake[at]
    if (seam || lake) toast(seam ? 'A gem seam! Dig a Gem Mine here.' : lake === 1 ? 'The underground river. Put Water Wheels in it.' : 'The magma sea. A Magma Engine can sit in it.', 'good')
    else if (!sim.dug[at]) toast(`${s.name}, level ${y}. Digging costs ${s.dig}☼ a tile.`)
  }
  select(null)
}
function select(p) {
  picked = p; tab = ''
  view.focus = p && !p.wonder ? { id: p.id, dwarf: p.dwarf, follow: !!p.dwarf } : null
  if (p) sound('tap')
  $('#sheet').scrollTop = 0; $('#sheet').dataset.sure = ''
  refresh()
}
const fact = (k, v) => `<span>${k} <b>${v}</b></span>`
const bar = v => `<div class="bar"><i style="width:${Math.max(2, Math.min(100, v)).toFixed(0)}%;background:hsl(${Math.max(0, Math.min(120, (v - 15) * 1.8)).toFixed(0)},60%,52%)"></i></div>`
const peopleRow = ids => { const l = ids.map(i => sim.dwarves.find(d => d.id === i)).filter(Boolean); return l.length ? `<div class="people">${l.slice(0, 12).map(d => `<button data-dwarf="${d.id}" aria-label="${esc(d.name)}"><img class="px" src="${face(d.spr)}" alt=""></button>`).join('')}</div>` : '' }
function inspect() {
  const el = $('#sheet')
  el.hidden = !picked || !!tool
  if (!tool) view.plan = null
  if (el.hidden) return
  const close = '<button class="close" data-do="close" aria-label="Close">×</button>'
  const gone = () => { picked = null; view.focus = null; el.hidden = true }
  const scrap = o => `<button class="btn small danger" data-do="scrap">${el.dataset.sure === String(o.id) ? `Really? +${money(Math.floor(o.spent * .4))}` : 'Demolish'}</button>`
  if (picked.wonder) {
    const w = picked.wonder, c = sim.check('wonder', w.x, w.y)
    return set(el, `${close}<div class="top"><div><h2>${WONDERS[w.kind].name}</h2><p>${ROOMS.wonder.text}</p>${c.ok ? '' : `<p class="bad">${c.why}</p>`}</div></div><div class="acts"><button class="btn gold" data-do="open-wonder" ${c.ok ? '' : 'disabled'}>Open to visitors · ${money(c.cost)}</button></div>`)
  }
  if (picked.dwarf) {
    const d = sim.dwarves.find(o => o.id === picked.dwarf)
    if (!d) return gone()
    const job = sim.rooms.get(d.job), home = sim.rooms.get(d.home), to = sim.rooms.get(d.dest)
    const doing = d.st === 'wait' ? `Waiting for a lift (${Math.round((sim.t - d.since) / 7.5 * 60)} min)` : d.st === 'ride' ? 'Riding a lift' : d.st === 'in' ? { work: 'Working', sleep: 'Asleep', rest: 'Resting at home' }[d.why] || `At the ${ROOMS[to?.type]?.name || 'door'}` : to ? `Heading to the ${ROOMS[to.type].name}` : 'Wandering'
    const mate = sim.person(d.mate)
    const who = d.kind === 'vis' ? 'Visitor' : d.kind === 'vip' ? 'Royal inspector' : d.child ? 'Child' : job ? `Works at the ${ROOMS[job.type].name}` : home?.type === 'noble' ? 'Noble' : 'Looking for work'
    return set(el, `${close}<div class="top"><img class="px" src="${face(d.spr)}" alt="" style="width:40px"><div><h2>${esc(d.name)}</h2><p>${who}. ${doing}.${mate ? ` ${d.wed ? 'Married' : 'Betrothed'} to ${esc(mate.name)}.` : ''}</p></div></div>
      <div class="facts">${d.kind === 'res' ? fact('Mood', Math.round(d.mood)) + fact('Food', Math.round(d.food)) + fact('Drink', Math.round(d.drink)) + fact('Fun', Math.round(d.fun)) : ''}${fact('Stress', Math.round(d.stress))}</div>
      ${d.thoughts.length ? `<p>Lately, they ${d.thoughts.slice(0, 3).map(t => esc(t.text)).join(', ')}.</p>` : ''}
      <div class="acts">${d.kind === 'res' ? '<button class="btn small" data-do="name">Name</button>' : ''}<button class="btn small ${view.focus?.follow ? 'sel' : ''}" data-do="follow">Follow</button>${home ? `<button class="btn small" data-room="${home.id}">Home</button>` : ''}${job ? `<button class="btn small" data-room="${job.id}">Workplace</button>` : ''}${mate ? `<button class="btn small" data-dwarf="${mate.id}">${d.wed ? 'Spouse' : 'Sweetheart'}</button>` : ''}${mate && !d.wed && sim.wedding?.stage === 'waiting' ? '<button class="btn small gold" data-do="wedding">Plan the wedding</button>' : ''}</div>`)
  }
  const s = sim.shafts.get(picked.id)
  if (s) {
    const k = SHAFTS[s.kind], p = Math.round(sim.powered(s) * 100)
    const riding = s.cars.reduce((n, c) => n + c.pax.length, 0), line = Object.values(s.q).reduce((n, q) => n + q.up.length + q.down.length, 0)
    const net = sim.nets[s.net], links = s.kind === 'crank' ? sim.crankLinks(s.x, s.y0, s.y1, s) : []
    if (s.kind === 'crank') view.plan = powerPlan([], s, links)
    let body = ''
    if (s.cars.length) {
      const up = sim.checkShaft(s.kind, s.x, s.y0 - 1, s.y1, s), down = sim.checkShaft(s.kind, s.x, s.y0, s.y1 + 1, s)
      body = `<div class="facts">${fact('Cars', `${s.cars.length}/${k.cars}`)}${fact('Typical wait', `${Math.round(s.wait / 7.5 * 60)} min`)}${fact('Riding', riding)}${fact('Queueing', line)}${fact('Power', p ? p + '%' : 'hand-cranked')}</div>
        ${s.kind === 'deep' && s.stops.length < 2 ? '<p class="bad">Needs a Great Hall on a level it passes. Until then it has nowhere to stop.</p>' : ''}
        <div class="acts"><button class="btn small gold" data-do="car+" ${s.cars.length >= k.cars || sim.money < k.car ? 'disabled' : ''}>Add car · ${money(k.car)}</button><button class="btn small" data-do="car-" ${s.cars.length < 2 ? 'disabled' : ''}>Remove car</button>
        <button class="btn small" data-do="up" ${up.ok ? '' : 'disabled'}>Extend up${up.ok ? ' · ' + money(up.cost) : ''}</button><button class="btn small" data-do="down" ${down.ok ? '' : 'disabled'}>Extend down${down.ok ? ' · ' + money(down.cost) : ''}</button></div>
        <div class="acts"><label>Idle cars wait</label>${[['top', 'At top'], ['spread', 'Spread out'], ['bottom', 'At bottom']].map(([v, n]) => `<button class="btn small ${s.park === v ? 'sel' : ''}" data-park="${v}">${n}</button>`).join('')}</div>
        ${s.kind === 'lift' ? `<p style="margin-top:10px">Tap a level to skip it.</p><div class="stops">${Array.from({ length: s.y1 - s.y0 + 1 }, (_, i) => s.y0 + i).map(y => `<button data-stop="${y}" class="${s.skip.includes(y) ? '' : 'on'}">${y || 'Gate'}</button>`).join('')}</div>` : ''}`
    } else {
      const up = sim.checkShaft(s.kind, s.x, s.y0 - 1, s.y1, s), down = sim.checkShaft(s.kind, s.x, s.y0, s.y1 + 1, s)
      body = `${s.kind === 'crank' ? `<div class="facts">${fact('Supply', Math.round(net?.supply || 0))}${fact('Demand', Math.round(net?.demand || 0))}</div>${net?.supply ? net.ratio < 1 ? '<p class="bad">Overloaded. Everything on this drive train runs slow.</p>' : '' : '<p class="bad">Nothing is turning it. Put a Windmill, Water Wheel or Magma Engine within 14 tiles.</p>'}<p>${links.length ? `Reaches ${reaches(links)}.` : 'Reaches nothing that uses power.'}</p>` : ''}
        <div class="acts"><button class="btn small" data-do="up" ${up.ok ? '' : 'disabled'}>Extend up${up.ok ? ' · ' + money(up.cost) : ''}</button><button class="btn small" data-do="down" ${down.ok ? '' : 'disabled'}>Extend down${down.ok ? ' · ' + money(down.cost) : ''}</button></div>`
    }
    return set(el, `${close}<div class="top"><img class="px" src="${thumb(s.kind)}" alt=""><div><h2>${k.name} · levels ${s.y0}–${s.y1}</h2><p>${k.text}</p></div></div>${body}<div class="acts">${scrap(s)}</div>`)
  }
  const r = sim.rooms.get(picked.id)
  if (!r) return gone()
  const k = ROOMS[r.type], f = []
  const unlinked = (k.power || k.gen) && r.net < 0, spots = unlinked ? sim.crankSpots(r) : []
  if (unlinked) view.plan = powerPlan([r])
  const fix = r.broken ? sim.repairable(r) : null
  let v = null
  if (r.build > 0) f.push(fact('Status', 'digging'))
  if (k.beds) { f.push(fact('Residents', `${r.tenants.length}/${k.beds}`), fact('Rent', money(k.rent * [.7, 1, 1.35][r.rent]) + ' each a day')); if (r.tenants.length) v = r.eval }
  if (k.guests) f.push(fact('Guests', `${r.tenants.length}/${k.guests}`), fact('Price', money(k.price * [.7, 1, 1.35][r.rent])))
  if (k.jobs) f.push(fact('Workers', `${r.staff.length}/${k.jobs}`))
  if (k.cap && k.need) { f.push(fact('Inside', `${r.inside}/${k.cap}`), fact('Visits today', r.visits), fact('Yesterday', r.last)) }
  if (k.make) f.push(fact('Made today', `${r.made} ${k.make[0]}`), fact('In store', Math.floor(sim.stock[k.make[0]])))
  if (k.use) f.push(fact(`${k.use[0][0].toUpperCase() + k.use[0].slice(1)} in store`, Math.floor(sim.stock[k.use[0]])))
  if (k.eat) f.push(fact(`${k.eat[0].toUpperCase() + k.eat.slice(1)} in store`, Math.floor(sim.stock[k.eat])))
  if (k.power) f.push(fact('Power', `${Math.round(sim.powered(r) * 100)}%`))
  if (k.gen) f.push(fact('Output', Math.round(r.out || 0)))
  const woe = r.fire > 0 ? 'It is on fire!' : r.broken ? 'Wrecked. Repair it to reopen.' : r.cut ? 'Dwarves cannot reach this. Join it to stairs or a lift.' : r.vermin ? 'Rats! Send a Chamber Crew.' : r.dirty ? 'Waiting to be cleaned by a Chamber Crew.' : k.power && r.net < 0 ? `No crankshaft within 14 tiles on this level.${spots.length ? ' One in any green space would reach it.' : ''}` : k.power && sim.powered(r) < .35 ? 'Not enough power on this drive train.' : k.gen && r.net < 0 ? spots.length ? 'No crankshaft nearby, so its power goes nowhere. One in any green space would reach it.' : 'Too far out for any crankshaft to reach, so its power goes nowhere.' : k.jobs && !r.staff.length && r.build <= 0 ? 'No workers yet. Add homes to attract more dwarves.' : r.idle === 'supplies' ? `Out of ${k.use[0]}.` : r.idle === 'full' ? 'The stockpile is full.' : r.loud ? 'Noisy neighbours are spoiling everyone\'s sleep.' : ''
  set(el, `${close}<div class="top"><img class="px" src="${thumb(r.type)}" alt=""><div><h2>${r.type === 'wonder' ? WONDERS[r.kind].name : k.name}${r.y ? ` · level ${r.y}` : ''}</h2>${woe ? `<p class="bad">${woe}</p>` : `<p>${k.text}</p>`}</div></div>
    ${f.length ? `<div class="facts">${f.join('')}</div>` : ''}${v !== null ? bar(v) : ''}${peopleRow([...r.tenants, ...r.staff])}
    ${r.play ? `<p style="margin-top:8px">Now showing: <b style="color:var(--text)">${esc(r.play.title)}</b>. ${sim.freshness(r) > .9 ? 'The crowds love it.' : sim.freshness(r) > .55 ? 'Audiences are thinning.' : 'Everyone has seen it.'}</p><div class="acts"><button class="btn small gold" data-do="play" ${sim.money < 900 ? 'disabled' : ''}>Commission a new play · ${money(900)}</button></div>` : ''}
    ${k.beds || k.guests || k.price ? `<div class="acts"><label>${k.beds ? 'Rent' : 'Prices'}</label>${['Low', 'Fair', 'High'].map((n, i) => `<button class="btn small ${r.rent === i ? 'sel' : ''}" data-rent="${i}">${n}</button>`).join('')}</div>` : ''}
    <div class="acts">${r.broken ? `<button class="btn small gold" data-do="repair" ${fix.list.length ? '' : 'disabled'}>Repair · ${money(sim.repairCost(r))}</button>${fix.all > 1 ? `<button class="btn small gold" data-do="repair-all" ${fix.list.length > 1 ? '' : 'disabled'}>${fix.list.length > 1 && fix.list.length < fix.all ? `Repair ${fix.list.length} of ${fix.all}` : `Repair all ${fix.all}`}${fix.list.length > 1 ? ` · ${money(fix.cost)}` : ''}</button>` : ''}` : ''}${spots.length ? '<button class="btn small gold" data-do="crank">Place a crankshaft</button>' : ''}${sim.wedding?.stage === 'waiting' && sim.canHost(r) ? '<button class="btn small gold" data-do="wedding">Plan a wedding</button>' : ''}${r.type === 'wonder' ? '' : scrap(r)}</div>`)
}

// ---------- the ledger ----------
function ledger() {
  const n = RANKS[sim.rank + 1], y = sim.yesterday, st = sim.stock
  const label = { hospital: 'Hospital' }
  const net = y.rent + y.inn + y.trade + y.fun + y.export + y.upkeep + y.imports + (y.tithe || 0)
  dialog(`<h2>${esc(sim.name)}</h2><p>${RANKS[sim.rank].name} of ${sim.pop} dwarves. ${SEASONS[Math.floor(sim.day % 12 / 3)]}, year ${1 + Math.floor(sim.day / 12)}. Average mood ${Math.round(sim.mood)}.${sim.wet ? ' Foul weather is keeping some visitors away.' : ''}</p>
    ${n ? `<h3>To become a ${n.name}</h3><ul><li class="${sim.pop >= n.pop ? 'done' : ''}">${n.pop} dwarves (now ${sim.pop})</li>${n.needs.map(([k, t]) => `<li class="${sim.needsMet(k) ? 'done' : ''}">${t[0].toUpperCase() + t.slice(1)}</li>`).join('')}</ul>` : '<h3>The monarch sits in your deepest hall. Dig on!</h3>'}
    <h3>Stockpiles</h3><table>${[['Food', st.food], ['Ale', st.ale], ['Stone', st.stone], ['Gems', st.gems], ['Crafts', st.goods]].map(([a, b]) => `<tr><td>${a}<td>${Math.floor(b)}`).join('')}</table>
    <h3>Yesterday's books</h3><table>${[['Rent', y.rent], ['Inn rooms', y.inn], ['Food, drink and market', y.trade], ['Leisure', y.fun], ['Crafts sold to caravans', y.export], ['Imported supplies', y.imports], ['Wages and upkeep', y.upkeep], ...(y.tithe ? [['The Crown\'s tithe', y.tithe]] : [])].map(([a, b]) => `<tr><td>${a}<td>${money(b)}`).join('')}<tr><td><b>Total</b><td><b class="${net < 0 ? 'badt' : 'good'}">${money(net)}</b></table>
    <h3>People</h3><table><tr><td>Looking for work<td>${sim.idlers()}<tr><td>Open jobs<td>${sim.openJobs()}<tr><td>Empty beds<td>${sim.vacancies().length}<tr><td>Visitors yesterday<td>${y.visitors}<tr><td>Married couples<td>${sim.dwarves.filter(d => d.kind === 'res' && d.wed).length / 2}<tr><td>Militia<td>${sim.militia()}<tr><td>Power used / made<td>${Math.round(sim.power.demand)} / ${Math.round(sim.power.supply)}</table>
    ${sim.dwarves.some(d => d.pet) ? `<h3>Dwarves you named</h3><div class="people">${sim.dwarves.filter(d => d.pet).slice(0, 24).map(d => `<button data-find="${d.id}" aria-label="${esc(d.name)}"><img class="px" src="${face(d.spr)}" alt=""></button>`).join('')}</div>` : ''}
    ${sim.artifacts.length ? `<h3>Artifacts</h3>${sim.artifacts.slice(-6).reverse().map(a => `<p><b>${a.title}</b>, a ${a.stuff} ${a.thing} by ${a.by}, worth ${money(a.value)}.</p>`).join('')}` : ''}
    <h3>Chronicle</h3><div class="log">${sim.log.slice(0, 14).map(l => `<p><b>${MONTHS[l.day % 12]}, yr ${1 + Math.floor(l.day / 12)}</b> ${esc(l.text)}</p>`).join('') || '<p>Nothing yet.</p>'}</div>
    <div class="acts"><button class="btn small gold" data-close>Back to the mountain</button><button class="btn small" data-backup>Back up</button><button class="btn small" data-sound>Sound: ${soundOn() ? 'on' : 'off'}</button>${pwa.served() ? `<button class="btn small ${pwa.ready() ? 'gold' : ''}" data-update>${pwa.label()}</button>` : ''}<button class="btn small" data-quit>Title screen</button></div>`)
}
function explainDemand() {
  const w = (v, a, b, c) => v > 25 ? a : v < -25 ? c : b, d = sim.demand
  dialog(`<h2>What the colony wants</h2><p>Bars rising in green mean build more. Orange bars mean you have plenty.</p><table>
    <tr><td>Homes<td>${w(d.home, 'More beds needed', 'Balanced', 'Plenty of beds')}<tr><td>Trade<td>${w(d.trade, 'More food halls, taverns and jobs', 'Balanced', 'Plenty')}<tr><td>Leisure<td>${w(d.fun, 'More places to relax', 'Balanced', 'Plenty')}<tr><td>Earth<td>${w(d.earth, 'More farms', 'Balanced', 'Plenty of harvest')}<tr><td>Power<td>${Math.round(sim.power.demand)} used of ${Math.round(sim.power.supply)}<tr><td>Mood<td>${Math.round(sim.mood)} of 100</table>
    <p>Long lift queues, noise, hunger and boredom all sour the mood. Use Views to find the cause.</p><div class="acts"><button class="btn gold" data-close>Right then</button></div>`)
}
let answer = null
function dialog(html, then) { const d = $('#dialog'); d.innerHTML = html; answer = then || null; if (!d.open) d.showModal(); d.scrollTop = 0 }
$('#dialog').addEventListener('click', e => {
  const b = e.target.closest('button'), d = $('#dialog')
  if (!b) { if (e.target === d && !answer) d.close(); return }
  if (b.dataset.backup !== undefined) return keepCopy(b)
  if (b.dataset.update !== undefined) return renew()
  if (b.dataset.sound !== undefined) { setSound(!soundOn()); b.textContent = `Sound: ${soundOn() ? 'on' : 'off'}`; return sound('coin') }
  if (b.dataset.find) { d.close(); select({ dwarf: +b.dataset.find }); return }
  if (b.dataset.venue) { d.close(); holdWedding(+b.dataset.venue); return }
  if (b.dataset.quit !== undefined) { save(); d.close(); return title() }
  if (b.dataset.fresh !== undefined) { d.close(); $('#resume').hidden = $('#fresh').hidden = true; $('#found').hidden = false; return }
  const f = answer; answer = null; d.close(); f?.(b.dataset.answer === 'yes')
})
$('#dialog').addEventListener('cancel', e => { if (answer) e.preventDefault() })

// ---------- events from the mountain ----------
function drain() {
  for (const e of sim.events.splice(0)) {
    const near = e.x === undefined || (() => { const p = view.screen(e.x * 16, e.y * 32); return p.x > -40 && p.x < innerWidth + 40 && p.y > 0 && p.y < innerHeight })()
    if (e.type === 'say') { toast(e.text, e.tone, e.x, e.y); sound(e.tone === 'bad' ? 'bad' : e.tone === 'good' ? 'good' : 'tap') }
    else if (e.type === 'coin') { if (near && e.n) view.float(`+${e.n}`, e.x, e.y) }
    else if (e.type === 'make') { if (near && speed < 5) view.float(`+${e.n} ${e.what}`, e.x, e.y, '#d6f0c0') }
    else if (e.type === 'ding') { if (near && speed < 5) sound('ding') }
    else if (e.type === 'done') { if (near) { view.burst(e.x, e.y, ['#e8dcc0', '#8d8883', '#ffe27a'], 12, .6); sound('done') } }
    else if (e.type === 'treasure' || e.type === 'artifact') view.burst(e.x, e.y, ['#ffe27a', '#f0bd3c', '#6fe0f0'], 34)
    else if (e.type === 'smash') view.burst(e.x, e.y, ['#7a4a22', '#8d8883', '#b5402f'], 30)
    else if (e.type === 'wonder') { view.glide(e.x, e.y); view.burst(e.x, e.y, ['#6fe0c8', '#e4c8ff', '#fff'], 40) }
    else if (e.type === 'love') sound('love')
    else if (e.type === 'vows') {   // slow down for the moment itself, then carry on as before
      sound('bells'); if (speed > 1) { resume = speed; speed = 1; hud() }
      if (!tool && !picked) view.glide(e.x, e.y)
    }
    else if (e.type === 'wed') { sound('wed'); view.burst(e.x, e.y, ['#f0607c', '#ffe27a', '#fff3f5', '#7fd8c0'], 60, 1.2) }
    else if (e.type === 'sleigh') view.sleigh = 9
    else if (e.type === 'rank') {
      sound('rank'); refresh(); pwa.protect()
      const won = e.rank === 6, open = Object.values(items).filter(i => i.rank === e.rank && !i.hidden).map(i => i.name)
      dialog(`<img class="px face" src="${face(won ? 'monarch' : 'herald')}" alt=""><h2>${won ? `Hail ${esc(sim.name)}, the Mountainhome!` : `${esc(sim.name)} is now a ${RANKS[e.rank].name}`}</h2><p>${won ? `From one gate in a hillside to a throne beside the magma. ${sim.pop} dwarves raise their mugs to you. The mountain is yours for as long as you care to dig.` : `The monarch sends ${money(RANKS[e.rank].bonus)} and new plans.`}</p>${open.length ? `<h3>You can now build</h3><p>${open.join(', ')}.</p>` : ''}<div class="acts"><button class="btn gold" data-close>${won ? 'Raise a mug' : 'Onward and downward'}</button></div>`)
    }
  }
  if (sim.ask && !$('#dialog').open) {
    const a = sim.ask
    sound('bad')
    dialog(`<img class="px face" src="${face('guard')}" alt=""><h2>${a.title}</h2><p>${esc(a.text)}</p><div class="acts"><button class="btn" data-answer="yes" ${sim.money < a.tribute ? 'disabled' : ''}>${a.yes}</button><button class="btn gold" data-answer="no">${a.no}</button></div>`, yes => { sim.answer(yes); hud() })
  }
}

// ---------- touch and mouse ----------
const fingers = new Map()
let drag = null
function pointers(el) {
  el.addEventListener('pointerdown', e => {
    if (!playing) return
    el.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    view.to = null
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; return }
    if (fingers.size > 2) return
    const p = view.world(e.clientX, e.clientY), g = view.ghost
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, grab: '' }
    if (g && !g.gap) {
      const slop = 20 * view.dpr / view.zoom, top = (g.shaft ? g.y0 : g.y - g.h + 1) * 32, bot = ((g.shaft ? g.y1 : g.y) + 1) * 32
      if (p.x > g.x * 16 - slop && p.x < (g.x + g.w) * 16 + slop) {
        if (g.shaft && Math.abs(p.y - bot) < slop) drag.grab = 'end'
        else if (g.shaft && Math.abs(p.y - top) < slop) drag.grab = 'start'
        else if (p.y > top - slop / 2 && p.y < bot + slop / 2) { drag.grab = 'move'; drag.dx = tool.id === 'corridor' ? .5 : p.x / 16 - g.x; drag.dy = Math.floor(p.y / 32) - (g.shaft ? g.y0 : g.y) }
      }
    }
  })
  el.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId)
    if (!f) return
    f.x = e.clientX; f.y = e.clientY
    if (drag?.pinch && fingers.size === 2) {
      const [a, b] = [...fingers.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
      const z = Math.round(drag.zoom * Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch)
      view.x -= (mx - drag.mx) * view.dpr / view.zoom; view.y -= (my - drag.my) * view.dpr / view.zoom
      drag.mx = mx; drag.my = my
      if (z !== view.zoom) view.zoomAt(z, mx, my); else view.clamp()
      return
    }
    if (!drag || drag.pinch) return
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return
    drag.moved = true
    if (drag.grab) {
      const p = view.world(e.clientX, e.clientY), y = Math.floor(p.y / 32), i = tool.i
      if (drag.grab === 'end') tool.len = Math.max(1, Math.min(i.max, D - tool.y, y - tool.y))
      else if (drag.grab === 'start') { const end = tool.y + tool.len, s = Math.max(0, Math.min(end - 1, Math.max(y, end - i.max))); tool.y = s; tool.len = end - s }
      else { tool.x = Math.max(0, Math.min(W - i.w, Math.round(p.x / 16 - drag.dx))); if (i.where !== 'surface') tool.y = Math.max(i.shaft ? 0 : 1, Math.min(i.shaft ? D - tool.len : D, y - drag.dy)) }
      placing(); return
    }
    view.x -= (e.clientX - drag.x) * view.dpr / view.zoom; view.y -= (e.clientY - drag.y) * view.dpr / view.zoom
    drag.x = e.clientX; drag.y = e.clientY
    if (view.focus?.follow) { view.focus.follow = false; inspect() }
    view.clamp()
  })
  const up = e => {
    if (!fingers.delete(e.pointerId)) return
    if (drag && !drag.pinch && !drag.moved && e.type === 'pointerup') tap(e.clientX, e.clientY)
    drag = fingers.size === 1 ? { x: [...fingers.values()][0].x, y: [...fingers.values()][0].y, sx: 0, sy: 0, moved: true, grab: '' } : null
  }
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  el.addEventListener('wheel', e => { e.preventDefault(); if (!playing) return; if (e.ctrlKey || !e.shiftKey && Math.abs(e.deltaY) >= 50 && !e.deltaX) view.zoomAt(view.zoom + (e.deltaY < 0 ? 1 : -1), e.clientX, e.clientY); else { view.x += (e.shiftKey ? e.deltaY : e.deltaX) * view.dpr / view.zoom; view.y += (e.shiftKey ? 0 : e.deltaY) * view.dpr / view.zoom; view.clamp() } }, { passive: false })
  for (const t of ['gesturestart', 'gesturechange', 'contextmenu']) document.addEventListener(t, e => e.preventDefault(), { passive: false })
}
function tap(cx, cy) {
  const p = view.world(cx, cy)
  if (!tool) return pick(p.x, p.y)
  const i = tool.i, y = Math.floor(p.y / 32)
  if (tool.id === 'crank') {
    // Tapping a building, or a green space beside it, aims a shaft that connects it.
    const x = Math.floor(p.x / 16), hit = y >= 0 && y <= D && x >= 0 && x < W && sim.rooms.get(sim.occ[y * W + x]), r = hit && (ROOMS[hit.type].gen || ROOMS[hit.type].power) ? hit : null
    const near = r || (sim.rooms.get(tool.room)?.net < 0 ? [sim.rooms.get(tool.room)] : sim.loose()).sort((a, b) => !!ROOMS[b.type].gen - !!ROOMS[a.type].gen).find(o => sim.crankSpots(o).some(s => s.x === x && s.y === y))
    if (near && crankFor(near, r ? undefined : x)) { if (r) tool.room = r.id; sound('tap'); placing(); return showGhost() }
  }
  if (i.shaft) { tool.x = Math.max(0, Math.min(W - i.w, Math.round(p.x / 16 - i.w / 2))); tool.y = Math.max(0, Math.min(D - tool.len, y)) }
  else {
    const x0 = Math.max(0, Math.min(W - i.w, Math.round(p.x / 16 - i.w / 2)))
    tool.y = i.where === 'surface' ? 0 : Math.max(1, Math.min(D, y)); tool.x = x0
    // Forgive a finger that lands a little to one side.
    for (const dx of [0, 1, -1, 2, -2, 3, -3]) if (sim.check(tool.id, x0 + dx, tool.y).ok) { tool.x = x0 + dx; break }
  }
  sound('tap'); placing()
}

$('#dock').addEventListener('click', e => {
  const b = e.target.closest('button')
  if (!b) return
  const d = b.dataset, s = picked && sim.shafts.get(picked.id), r = picked && sim.rooms.get(picked.id)
  if (d.tab) { sound('tap'); return openTab(d.tab) }
  if (d.item) return choose(d.item)
  if (d.lens !== undefined) { view.lens = d.lens; return refresh() }
  if (d.dwarf) return select({ dwarf: +d.dwarf })
  if (d.room) { const o = sim.rooms.get(+d.room); if (o) { view.glide(o.x + o.w / 2, o.y); select({ id: o.id }) } return }
  if (d.rent) { r.rent = +d.rent; return inspect() }
  if (d.park) { s.park = d.park; return inspect() }
  if (d.stop !== undefined) { const y = +d.stop; if (s.skip.includes(y)) s.skip = s.skip.filter(v => v !== y); else if (s.stops.length > 2) s.skip.push(y); sim.rebuild(); return inspect() }
  const act = {
    cancel() { cancel() }, build: commit, close() { select(null) },
    longer() { tool.len = Math.min(tool.i.max, D - tool.y, tool.len + 1) }, shorter() { tool.len = Math.max(1, tool.len - 1) },
    'car+'() { if (sim.addCar(s).ok) sound('done') }, 'car-'() { sim.removeCar(s) },
    up() { sim.extendShaft(s, s.y0 - 1, s.y1); sound('dig') }, down() { sim.extendShaft(s, s.y0, s.y1 + 1); sound('dig') },
    name() {
      const o = sim.dwarves.find(q => q.id === picked.dwarf)
      if (!o) return
      dialog(`<h2>Name this dwarf</h2><p>Named dwarves wear a gold mark and are listed in your ledger.</p><input id="nick" maxlength="26" value="${esc(o.name)}" autocomplete="off" aria-label="Name"><div class="acts"><button class="btn gold" data-answer="yes">Save name</button><button class="btn" data-answer="no">Cancel</button></div>`, yes => { const v = nick.trim(); if (yes && v) { o.name = v; o.pet = true; inspect() } })
      let nick = o.name; $('#nick').oninput = e => nick = e.target.value
    },
    play() { const q = sim.newPlay(r); if (q.ok) sound('rank') },
    wedding: planWedding,
    follow() { view.focus.follow = !view.focus.follow }, repair() { if (sim.repair(r).ok) sound('done') },
    'repair-all'() {
      const q = sim.repairable(r), n = q.list.filter(o => sim.repair(o).ok).length
      if (!n) return
      sound('done'); view.float(`−${money(q.cost)}`, r.x + r.w / 2, r.y, '#ffb09a')
      toast(n < q.all ? `Repaired ${n} of ${q.all} rooms. There is not enough ☼ for the rest.` : `Repaired all ${n} rooms.`, 'good')
    },
    'open-all'() {
      const q = sim.openGaps()
      if (!q.list.length) return
      sound('dig'); view.float(`−${money(q.cost)}`, view.ghost.x, view.ghost.y, '#ffb09a')
      toast(q.list.length < q.all ? `Opened ${q.list.length} of ${q.all} small gaps. There is not enough ☼ for the rest.` : `Opened all ${q.all} small gaps.`, 'good')
      suggest(tool.x, tool.y); goals()
    },
    crank() { picked = null; view.focus = null; choose('crank', r) },
    'open-wonder'() { const w = picked.wonder, q = sim.build('wonder', w.x, w.y); if (q.ok) { select({ id: q.room.id }); sound('rank') } },
    scrap() { const el = $('#sheet'), o = s || r; if (el.dataset.sure === String(o.id)) { sim.demolish(o); sound('smash'); select(null) } else el.dataset.sure = String(o.id) },
  }[d.do]
  act?.(); refresh(); hud()
})
$('#speed').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { resume = 0; speed = +b.dataset.speed; sound('tap'); hud() } })
$('#colony').onclick = ledger
$('#demand').onclick = explainDemand
$('#goal').onclick = () => { const g = GOALS[sim.flags.goal || 0]; if (g?.tab && tab !== g.tab) openTab(g.tab); else if (!g?.tab) ledger() }
addEventListener('keydown', e => {
  if (!playing || $('#dialog').open || e.target.tagName === 'INPUT') return
  const move = { ArrowLeft: [-32, 0], ArrowRight: [32, 0], ArrowUp: [0, -32], ArrowDown: [0, 32] }[e.key]
  if (move) { view.x += move[0]; view.y += move[1]; view.clamp() }
  else if (e.key === 'Escape') { if (tool) cancel(); else { picked = null; view.focus = null; tab = '' } refresh() }
  else if (e.key === 'Enter' && tool && e.target.tagName !== 'BUTTON') commit()
  else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); resume = 0; speed = speed ? 0 : 1; hud() }
  else if ('123'.includes(e.key)) { resume = 0; speed = [1, 3, 8][e.key - 1]; hud() }
  else if (e.key === '+' || e.key === '=') view.zoomAt(view.zoom + 1, innerWidth / 2, innerHeight / 2)
  else if (e.key === '-') view.zoomAt(view.zoom - 1, innerWidth / 2, innerHeight / 2)
})

// ---------- saving, starting, looping ----------
function save() { if (!playing) return; try { localStorage.setItem(SAVE, JSON.stringify(sim.save())); saved = performance.now() } catch { if (!save.warned) { save.warned = true; toast('This browser will not let the game save.', 'bad') } } }
function stored() { try { return JSON.parse(localStorage.getItem(SAVE)) } catch { return null } }
function title() {
  playing = false
  cancel(); picked = null; tab = ''; view.focus = null; view.lens = ''; $('#toasts').innerHTML = ''
  document.body.className = 'titled'
  const s = stored()
  $('#found').hidden = !!s; $('#resume').hidden = $('#fresh').hidden = $('#backup').hidden = !s
  if (s) $('#resume').textContent = `Return to ${s.name}`
  view.zoom = Math.max(2, Math.round(view.dpr * 1.3)); view.x = (GATE + 3) * 16; view.y = 30; view.clamp()
  updates()
}
function begin(s) {
  cancel(); picked = null; tab = ''; view.focus = null
  sim = s; playing = true; speed = 1; resume = 0; last = performance.now(); saved = last
  document.body.className = ''
  view.chunks.clear()
  view.zoom = Math.max(2, Math.round(view.dpr * 1.35)); view.x = (GATE + 3) * 16; view.y = 90; view.clamp()
  refresh(); goals(); hud(); save()
}
$('#found').onsubmit = e => {
  e.preventDefault(); $('#name').blur(); sound('rank')
  begin(new Sim({ name: $('#name').value.trim() || 'Gaterim', seed: Date.now() % 1e9 }))
  toast('Drag to look around, pinch to zoom, tap anything to inspect it.')
  toast(`${sim.name} is founded. Strike the earth!`, 'good')
}
$('#resume').onclick = () => { const s = stored(); if (s) { sound('good'); try { begin(Sim.load(s)); pwa.protect() } catch (err) { console.error(err); toast('That save could not be read.', 'bad') } } }
$('#fresh').onclick = () => dialog(`<h2>Abandon the old colony?</h2><p>Founding a new colony replaces ${esc(stored()?.name || 'the old one')} for good.</p><div class="acts"><button class="btn" data-close>Keep it</button><button class="btn gold" data-fresh>Found a new one</button></div>`)
// ---------- backups and installing ----------
async function keepCopy(b) {
  const s = playing ? sim.save() : stored()
  if (!s) return
  try { if (await pwa.backup('mountainhome', s.name, s) && b) b.textContent = 'Backed up' } catch (err) { console.error(err); if (b) b.textContent = 'Could not back up' }
}
$('#backup').onclick = e => keepCopy(e.currentTarget)
$('#restore').onclick = async () => {
  const sorry = text => dialog(`<h2>Nothing was loaded</h2><p>${esc(text)}</p><div class="acts"><button class="btn gold" data-close>All right</button></div>`)
  let s, t
  try { s = await pwa.restore('mountainhome') } catch (err) { return sorry(err.message) }
  if (!s) return
  // Live in it for a moment before trusting it with the only save.
  try { t = Sim.load(structuredClone(s)); for (let i = 0; i < 40; i++) t.step(.05); if (!Number.isFinite(t.money) || !RANKS[t.rank]) throw new Error('bad save') } catch (err) { console.error(err); return sorry('That backup is damaged.') }
  const old = stored(), about = (n, r, p, d) => `<b>${esc(n)}</b>, ${RANKS[r].name} of ${p}, year ${1 + Math.floor(d / 12)}`
  const put = () => { try { localStorage.setItem(SAVE, JSON.stringify(s)) } catch { return sorry('This browser will not let the game save.') } title(); sound('good') }
  if (!old) return put()
  dialog(`<h2>Replace your colony?</h2><p>The backup holds ${about(s.name, t.rank, t.pop, t.day)}.</p><p>It takes the place of ${about(old.name, RANKS[old.rank] ? old.rank : 1, old.dwarves?.length || 0, Math.floor((old.t || 0) / DAY))}, which will be gone for good unless you back it up.</p><div class="acts"><button class="btn gold" data-answer="yes">Replace it</button><button class="btn" data-backup>Back up first</button><button class="btn" data-answer="no">Cancel</button></div>`, yes => { if (yes) put() })
}
const offerInstall = () => { $('#install').hidden = !pwa.installable() }
pwa.onInstallChange(offerInstall); offerInstall()
$('#install').onclick = () => {
  const k = pwa.installable()
  if (k === 'prompt') return pwa.install()
  const s = pwa.startsEmpty(k) && stored()
  dialog(`<h2>Install Mountainhome</h2><p>It opens full screen and plays without a connection.</p><ol>${pwa.steps[k].map(t => `<li>${t}</li>`).join('')}</ol>${s ? `<h3>Take ${esc(s.name)} with you</h3><p>The installed copy starts with no saves of its own. Back up here first, then choose Load a backup in the new copy.</p>` : ''}<div class="acts">${s ? '<button class="btn gold" data-backup>Back up</button>' : ''}<button class="btn" data-close>Close</button></div>`)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else last = performance.now() })
addEventListener('pagehide', save)

function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(.1, (now - last) / 1000 || 0)
  last = now
  if (playing && !$('#dialog').open && speed) {
    let left = dt * speed
    while (left > 1e-4 && !sim.ask) { const s = Math.min(.05, left); sim.step(s); left -= s }
  }
  if (playing) drain()
  if (resume && !sim.wedding?.room) { if (speed === 1) speed = resume; resume = 0; hud() }
  view.pad.bottom = playing ? dockHeight() : 0
  view.draw(sim, dt)
  edges()
  tick += dt
  if (playing && tick > .25) { tick = 0; hud(); goals(); if (picked) inspect(); if (tool) placing(); else if (tab) cards(); if (now - saved > 15000) save() }
}
async function start() {
  view = new View($('#map'))
  await loadDwarves()
  pointers(view.el)
  addEventListener('resize', () => view.resize())
  loadPictures(() => { forgetThumbs(); view.chunks.clear(); refresh() })
  title(); requestAnimationFrame(frame)
  // For tinkering from the console and for automated play tests.
  window.mountainhome = { get sim() { return sim }, get view() { return view }, begin, Sim, choose, commit, select, set speed(v) { speed = v } }
}
start()

// ---------- updates ----------
function updates() {
  for (const b of document.querySelectorAll('[data-update]')) { b.hidden = !pwa.served(); if (b.textContent !== pwa.label()) b.textContent = pwa.label(); b.classList.toggle('gold', pwa.ready()) }
  $('#newer').hidden = !pwa.ready() || later
  if (pwa.ready() && !playing && !$('#dialog').open && !$('#found').contains(document.activeElement)) pwa.settle()
}
function renew() { if (playing) save(); pwa.press() }
$('#extras').addEventListener('click', e => { if (e.target.closest('[data-update]')) renew() })
$('#newer').addEventListener('click', e => { if (e.target.closest('[data-later]')) { later = true; updates() } else renew() })
document.addEventListener('visibilitychange', () => { if (document.hidden) later = false })
pwa.serve('mountainhome-v10', updates)
