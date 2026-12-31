// Small synthesised noises. Nothing plays until the first tap, as phones require.
let ctx, on = true
try { on = localStorage.getItem('mountainhome-sound') !== 'off' } catch { /* private mode */ }
export const soundOn = () => on
export function setSound(v) { on = v; try { localStorage.setItem('mountainhome-sound', v ? 'on' : 'off') } catch { /* private mode */ } }
const lastAt = {}
function note(f, at, len, type = 'square', vol = .05, to = f) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len)
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len)
}
function crunch(at, len, vol, freq) {
  const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * len | 0, ctx.sampleRate), d = b.getChannelData(0), g = ctx.createGain(), f = ctx.createBiquadFilter()
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
  n.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol
  n.connect(f).connect(g).connect(ctx.destination); n.start(ctx.currentTime + at)
}
const SOUNDS = {
  tap: () => note(420, 0, .05, 'triangle', .06),
  no: () => note(150, 0, .14, 'square', .04, 110),
  dig: () => { for (let i = 0; i < 3; i++) { crunch(i * .13, .12, .35, 900); note(1900, i * .13, .05, 'triangle', .04, 1300) } },
  done: () => { note(520, 0, .09, 'triangle', .08); note(780, .08, .14, 'triangle', .08) },
  coin: () => { note(990, 0, .06, 'square', .025); note(1320, .06, .16, 'square', .025) },
  ding: () => note(1180, 0, .35, 'sine', .022),
  good: () => [523, 659, 784].forEach((f, i) => note(f, i * .08, .18, 'triangle', .07)),
  bad: () => { note(220, 0, .22, 'sawtooth', .04, 160); note(165, .18, .35, 'sawtooth', .04, 110) },
  smash: () => { crunch(0, .5, .5, 700); note(110, 0, .3, 'square', .04, 50) },
  love: () => [659, 784, 988, 1319].forEach((f, i) => note(f, i * .11, .4, 'sine', .06)),
  bells: () => [784, 659, 523, 392, 784, 659, 523, 392].forEach((f, i) => { note(f, i * .24, .9, 'sine', .07); note(f * 2.01, i * .24, .5, 'sine', .025) }),
  wed: () => [[523, 0, .3], [659, .2, .3], [784, .4, .5], [659, .8, .2], [784, 1, .2], [1047, 1.2, .9]].forEach(([f, a, l]) => { note(f, a, l, 'triangle', .08); note(f / 2, a, l, 'triangle', .05) }),
  rank: () => [392, 523, 659, 784, 659, 1047].forEach((f, i) => note(f, i * .13, .32, 'triangle', .09)),
}
export function sound(name) {
  if (!on || !SOUNDS[name]) return
  const now = performance.now()
  if (now - (lastAt[name] || 0) < (name === 'ding' ? 700 : 70)) return
  lastAt[name] = now
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); SOUNDS[name]() } catch { /* no audio here */ }
}
