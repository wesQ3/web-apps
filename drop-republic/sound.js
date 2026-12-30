// Streamed music and a bank of short effects, both from audio/. Nothing plays before the first tap, as phones require.
const base = new URL('./audio/', import.meta.url)
let ctx, meta, bank, gM, gS, now = null, want = null
const tracks = {}, last = {}
const pref = k => { try { return localStorage.getItem('drop-republic-' + k) !== 'off' } catch { return true } }
const on = { music: pref('music'), sound: pref('sound') }
export const isOn = k => on[k]
export function toggle(k) { on[k] = !on[k]; try { localStorage.setItem('drop-republic-' + k, on[k] ? 'on' : 'off') } catch { /* private mode */ } if (ctx) { if (k === 'music') { gM.gain.setTargetAtTime(on.music ? .6 : 0, ctx.currentTime, .05); if (on.music && want) music(want) } else gS.gain.value = on.sound ? .55 : 0 } }
const decode = b => new Promise((ok, no) => { const p = ctx.decodeAudioData(b, ok, no); p?.catch?.(no) })   // the callback form suits every Safari
const get = async n => decode(await (await fetch(new URL(n, base))).arrayBuffer())
export function unlock() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return
    ctx = new A(); gM = ctx.createGain(); gS = ctx.createGain(); gM.gain.value = on.music ? .6 : 0; gS.gain.value = on.sound ? .55 : 0; gM.connect(ctx.destination); gS.connect(ctx.destination)
    meta = fetch(new URL('audio.json', base)).then(r => r.json()).catch(() => ({})); get('sfx.wav').then(b => bank = b).catch(() => {})
  }
  if (ctx.state !== 'running') ctx.resume?.()
}
addEventListener('pointerup', () => { if (ctx && ctx.state !== 'running') ctx.resume?.() }, true)
addEventListener('touchend', () => { if (ctx && ctx.state !== 'running') ctx.resume?.() }, true)
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume() })
function fade(t, to, s) { if (!t) return; const v = t.g.gain; v.cancelScheduledValues(ctx.currentTime); v.setValueAtTime(v.value, ctx.currentTime); v.linearRampToValueAtTime(to, ctx.currentTime + s); if (!to) t.src.stop(ctx.currentTime + s + .05) }
// Starts a looping track, fading out whatever is on. music(null) is silence.
export async function music(name) {
  want = name
  if (!ctx || now?.name === name) return
  if (!name) { fade(now, 0, .6); now = null; return }
  if (!on.music) return
  try {
    const buf = await (tracks[name] ||= get(name + '.mp3')), M = (await meta)[name] || {}
    if (want !== name || now?.name === name) return
    fade(now, 0, .7)
    const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; if (M.loop) { src.loop = true;[src.loopStart, src.loopEnd] = M.loop }
    src.connect(g).connect(gM); g.gain.value = 1; src.start(ctx.currentTime + (now ? .35 : .02), M.loop ? M.loop[0] : 0); now = { name, src, g }
    for (const k in tracks) if (k !== name && k !== 'watch') delete tracks[k]   // decoded audio is large
  } catch { delete tracks[name] }
}
// A one-off flourish over a hushed track.
export async function sting(name) {
  if (!ctx || !on.music) return
  try { const buf = await get(name + '.mp3'), src = ctx.createBufferSource(), v = now?.g.gain; src.buffer = buf; src.connect(gM); src.start(); if (v) { v.cancelScheduledValues(ctx.currentTime); v.setTargetAtTime(.12, ctx.currentTime, .08); v.setTargetAtTime(1, ctx.currentTime + buf.duration - 2, .8) } } catch { /* no sting */ }
}
export async function sfx(name, vol = 1, pan = 0, rate = 1) {
  if (!ctx || !bank || !on.sound || ctx.state !== 'running') return
  const t = ctx.currentTime, p = (await meta)[`sfx`]?.[name]; if (!p || t - (last[name] || 0) < .055) return
  last[name] = t; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bank; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g)
  if (pan && ctx.createStereoPanner) { const q = ctx.createStereoPanner(); q.pan.value = pan; g.connect(q).connect(gS) } else g.connect(gS)
  s.start(t, p[0], p[1])
}
