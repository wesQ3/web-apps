// The comparison page: every technique plays the same three parts in the same frame.
import { load, paint, count } from './lowpoly.js'
const $ = s => document.querySelector(s), dpr = window.devicePixelRatio || 1
const CAST = {
  marshal: ['Sky Marshal', 'Senate', 'The veterans vote', 'Service guarantees citizenship. Choose the doctrine that wins the ballot, and choose it well.'],
  sergeant: ['Sergeant', 'Field manual', 'Would you like to know more?', 'Ships win you the sky, trooper. Only boots on the ground take planets!'],
  anchor: ['Newsreader', 'Newsnet', 'Bugs repelled', 'Good news from the frontier tonight: the only good bug is a dead bug, and there are plenty of good bugs.']
}
const WAYS = [
  { id: 'inked', name: 'A. Inked', note: 'Bold outlines, flat colour and one hard shadow, after Scott Pilgrim. Blinks and talks.', sheet: 'inked.png' },
  { id: 'painted', name: 'B. Painted', note: 'Realistic light in short ramps of picked colours, after Star Ocean. Blinks and talks.', sheet: 'painted.png' },
  { id: 'codec', name: 'C. PlayStation bust', note: 'Low-poly 3D after Metal Gear Solid: wobbling corners, swimming textures, dithered colour. Turns, blinks and talks.', live: true },
  { id: 'cartridge', name: 'D. Cartridge bust', note: 'Low-poly 3D after GoldenEye: half the triangles and a face stretched over them as a small, smeared picture. The head moves and the face stays put.', live: true },
  { id: 'current', name: 'In the game now', note: 'For comparison.', sheet: 'current.png' }
]
let who = 'marshal'
const near = px => Math.max(1, Math.round(px * dpr)) / dpr, k = near(1.5), H = 112 * k, img = {}
document.documentElement.style.setProperty('--h', H + 'px')
$('#who').innerHTML = Object.entries(CAST).map(([id, c]) => `<button data-who="${id}">${c[0]}</button>`).join('')
$('#list').innerHTML = WAYS.map(w => `<section id="${w.id}"><h2>${w.name}</h2><p>${w.note}</p><div class="plate"><button class="cast"><span class="live"></span><canvas></canvas><span class="bug"></span></button><p class="say"></p></div></section>`).join('')
for (const w of WAYS) { w.el = $('#' + w.id); w.btn = w.el.querySelector('.cast'); w.cv = w.el.querySelector('canvas'); w.cx = w.cv.getContext('2d'); w.next = 1 + Math.random() * 3; w.yaw = 0; w.seen = true; w.said = 1e9; w.key = '' }
function fit() {
  for (const w of WAYS) {
    const q = w.live ? near(1) : w.id === 'current' ? near(1.6) : k; w.q = q; w.W = w.live ? Math.ceil(Math.min(w.btn.clientWidth, 420) / q / 2) * 2 : w.id === 'current' ? 80 : 160; w.H = w.live ? Math.round(H / q) : w.id === 'current' ? 91 : 112
    if (w.cv.width !== w.W || w.cv.height !== w.H) { w.cv.width = w.W; w.cv.height = w.H }
    w.cv.style.width = w.W * q + 'px'; w.cv.style.height = w.H * q + 'px'; w.cv.style.marginLeft = -Math.round(w.W * q / 2 * dpr) / dpr + 'px'; w.key = ''
  }
}
const speak = w => { w.said = now() }
const now = () => performance.now() / 1000
function pick(id) {
  who = id; for (const b of $('#who').children) b.setAttribute('aria-pressed', b.dataset.who === id)
  for (const w of WAYS) { w.el.querySelector('.live').textContent = CAST[id][1]; w.el.querySelector('.bug').textContent = CAST[id][2]; w.btn.setAttribute('aria-label', `${CAST[id][0]}, ${w.name}: speak`); w.yaw = 0; w.typed = -1; w.key = ''; speak(w) }
}
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
function frame(w, t) {
  const text = CAST[who][3], n = Math.max(0, Math.min(text.length, Math.floor((t - w.said) * 26))), talk = n < text.length
  if (n !== w.typed) { w.typed = n; const p = w.el.querySelector('.say'); p.textContent = text.slice(0, n); const rest = document.createElement('span'); rest.textContent = text.slice(n); p.append(rest) }
  if (t > w.next + .13) w.next = t + 1.6 + Math.random() * 3.4
  // Mouths follow the letters, held for a tenth of a second the way limited animation does it.
  const c = talk ? text[Math.floor(n / 3) * 3 + 1] || ' ' : ' ', mouth = /[aoAOuU!]/.test(c) ? 2 : /[a-zA-Z]/.test(c) && !/[mbpMBP]/.test(c) ? 1 : 0, shut = t > w.next && !mouth, row = Object.keys(CAST).indexOf(who)
  if (w.live) {
    const m = calm ? 0 : 1, busy = talk ? 1 : .35; w.yaw += w.held ? 0 : (0 - w.yaw) * .08; const face = w.id === 'codec'
    paint(w.cx, `${w.id}.${who}`, { yaw: .26 + w.yaw + m * (.10 * Math.sin(t * .7) + busy * .05 * Math.sin(t * 2.3)), pitch: .02 + m * busy * .05 * Math.sin(t * 3.1 + 1), roll: m * .02 * Math.sin(t * .9), turn: w.yaw, mouth: face ? ['rest', 'half', 'open'][mouth] : 'rest', shut: face && shut }, VIEW[who]); return
  }
  const f = w.id === 'current' ? 0 : shut ? 3 : mouth, key = who + f; if (key === w.key || !img[w.id]) return; w.key = key
  w.cx.clearRect(0, 0, w.W, w.H); w.cx.drawImage(img[w.id], w.id === 'current' ? row * 80 : f * w.W, w.id === 'current' ? 0 : row * w.H, w.W, w.H, 0, 0, w.W, w.H)
}
const VIEW = { marshal: { zoom: .5, y: -.09 }, sergeant: { zoom: .5, y: -.09 }, anchor: { zoom: .59, y: -.24 } }
let last = 0
function loop(ms) { requestAnimationFrame(loop); if (ms - last < 45) return; last = ms; const t = now(); for (const w of WAYS) if (w.seen) frame(w, t) }
$('#who').onclick = e => { const b = e.target.closest('button'); if (b) pick(b.dataset.who) }
for (const w of WAYS) {
  let from = null, moved = false
  w.btn.onclick = () => { if (!moved) speak(w); moved = false }
  if (w.live) { w.btn.onpointerdown = e => { from = e.clientX - w.yaw * 90; moved = false; w.held = true }; w.btn.onpointermove = e => { if (!w.held) return; const y = Math.max(-1.3, Math.min(1.3, (e.clientX - from) / 90)); if (Math.abs(y - w.yaw) > .03 || moved) { if (!moved) w.btn.setPointerCapture(e.pointerId); moved = true; w.yaw = y } }; w.btn.onpointerup = w.btn.onpointercancel = () => { w.held = false } }
}
WAYS.forEach(w => (w.io = new IntersectionObserver(([e]) => { w.seen = e.isIntersecting })).observe(w.btn))
addEventListener('resize', fit)
fit(); pick(who); requestAnimationFrame(loop)
for (const w of WAYS) if (w.sheet) { const i = new Image(); i.onload = () => { img[w.id] = i }; i.src = w.sheet }
load().then(() => { for (const w of WAYS) if (w.live) w.el.dataset.tris = count(`${w.id}.${who}`) }, e => { for (const w of WAYS) if (w.live) w.el.querySelector('.say').textContent = `The 3D portraits could not start: ${e.message}` })
