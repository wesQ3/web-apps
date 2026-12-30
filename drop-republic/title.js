// The title picture: a world, a fleet, a sunrise and two people who have not read the small print.
import { draw, img, canvas, paintBall } from './art.js'
let disc, dx, dd, last = -1
const R = 150, falls = Array.from({ length: 9 }, (_, i) => ({ x: (i * .137 + .08) % 1, t: i * .61, s: .5 + i % 3 * .25 }))
const FLEET = [['dread', .30, .43, .5, 1], ['destroyer', .08, .36, .72, 1], ['destroyer', .74, .37, .6, 1], ['transport', .5, .49, .85, 1], ['frigate', .9, .46, 1.1, 1], ['transport', .16, .5, .8, 1], ['frigate', .62, .33, 1.2, 1]]
export function drawTitle(c, w, h, t, menu, list) {
  const wide = w > h * 1.1, cx = wide ? w * .32 : w / 2
  const n = img('neb-sky'), o = t * 3 % 512 | 0; for (let x = -o; x < w; x += 512) for (let y = 0; y < h; y += 512) c.drawImage(n, x, y)
  // Dawn behind the planet, in flat bands: there was never enough colour for a smooth one.
  const py = wide ? h * .98 : h * .72, sun = { x: cx + 74, y: py - R * .86 }, pulse = 1 + Math.sin(t * .8) * .03
  for (const [r, a] of [[250, .05], [180, .07], [125, .1], [84, .16], [50, .3], [24, .75]]) { c.fillStyle = `rgba(255,${150 + (250 - r) * .4 | 0},${70 + (250 - r) * .6 | 0},${a})`; c.beginPath(); c.arc(sun.x, sun.y, r * pulse, 0, 7); c.fill() }
  c.save(); c.translate(sun.x, sun.y); c.globalAlpha = .1; c.fillStyle = '#ffd9a0'; const far = Math.max(420, w); for (let i = 0; i < 14; i++) { c.rotate(.4488); const k = .5 + .5 * Math.sin(t * .5 + i * 2.1); c.beginPath(); c.moveTo(0, 0); c.lineTo(far, (-.0286 - .038 * k) * far); c.lineTo(far, (.0286 + .038 * k) * far); c.fill() } c.restore()
  if (!disc) { disc = canvas(R * 2, R * 2); dx = disc.getContext('2d'); dd = dx.createImageData(R * 2, R * 2) }
  if (t - last > .1 || t < last) { last = t; paintBall(dd.data, R, 'terran', t / 80); dx.putImageData(dd, 0, 0) }
  c.drawImage(disc, Math.round(cx - R), Math.round(py - R))
  c.strokeStyle = '#ffdca8'; c.globalAlpha = .55; c.beginPath(); c.arc(cx, py, R, -1.35, -.55); c.stroke(); c.globalAlpha = 1
  for (const [k, x, y, v] of FLEET) { const X = ((x + t * .006 * v) % 1.3 - .15) * w; draw(c, 'republic.' + k, X, (wide ? y * .9 : y) * h + Math.sin(t * .7 + x * 20) * 2) }
  for (const f of falls) { const a = (t * .22 * f.s + f.t) % 1.6; if (a > 1) continue; const X = Math.round((f.x + a * .06) * w), Y = Math.round((wide ? .3 : .42) * h + a * h * .42); c.fillStyle = '#ffb45a'; c.globalAlpha = .7 * (1 - a); for (let i = 1; i < 9; i++) c.fillRect(X - i * .5 | 0, Y - i * 3, 1, 2); c.globalAlpha = 1; c.fillStyle = '#fff2c8'; c.fillRect(X, Y, 2, 3) }
  const foot = wide ? h + 44 : menu ? h - 120 : h + 18, L = wide ? w * .32 : w / 2
  draw(c, 'hero.flag', L - 34, foot - (wide ? 24 : 30)); draw(c, 'hero.salute', L - 68, foot + 6); draw(c, 'hero.port', L + 66, foot)
  // Ground everything in shadow so the menu reads.
  for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(8,13,24,${menu && !wide ? .3 : .09})`; c.fillRect(0, h - (menu && !wide ? 150 + (8 - i) * 11 : (8 - i) * 14), w, h) }
  if (list) return   // the setup lists need the whole height, and half a logo is worse than none
  const l = img('logo'), s = wide ? 1 : w >= 330 ? 1 : .9; c.drawImage(l, Math.round((wide ? w * .72 : w / 2) - l.width * s / 2), Math.round(wide ? h * .07 : h * .08), l.width * s, l.height * s)
}
