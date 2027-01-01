// Installing, updating and looking after saves. Mountainhome and Drop Republic each carry a copy of this
// file, so that either folder works alone and offline. Keep the two the same: tests/pwa.test.js checks.
const has = typeof window !== 'undefined'
const ua = has ? navigator.userAgent : ''
const ios = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && has && navigator.maxTouchPoints > 1
const firefox = /Firefox\//.test(ua)
let offer = null, changed = () => {}
if (has) {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; changed() })
  addEventListener('appinstalled', () => { offer = null; changed() })
}

// ---------- installing ----------
export const installed = () => has && (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true)
// 'prompt' when the browser can do it for us, 'ios', 'mac' or 'android' when only the player can, '' when there is no way.
export function installable() {
  if (!has || installed()) return ''
  if (offer) return 'prompt'
  if (ios) return 'ios'
  if (firefox && /Android/.test(ua)) return 'android'
  if (/Macintosh/.test(ua) && /Version\/(1[7-9]|[2-9]\d).*Safari/.test(ua)) return 'mac'
  return ''
}
export const onInstallChange = f => { changed = f }
export async function install() { const o = offer; offer = null; if (o) { await o.prompt(); await o.userChoice } changed() }
export const steps = {
  ios: ['Tap the Share button. Some versions keep it under the ⋯ menu.', 'Choose Add to Home Screen, then Add.'],
  mac: ['Open the File menu in Safari.', 'Choose Add to Dock, then Add.'],
  android: ['Open the browser menu.', 'Choose Install, or Add app to Home screen.'],
}
// Apple gives an installed copy its own storage, so saves have to be carried across by hand.
export const startsEmpty = k => k === 'ios' || k === 'mac'

// ---------- saves ----------
// Ask the browser not to clear our storage. Firefox puts the question to the player, so it is asked rarely.
export async function protect() {
  try {
    if (!navigator.storage?.persist || await navigator.storage.persisted()) return
    if (firefox) { const k = 'storage-asked'; if (Date.now() - (+localStorage.getItem(k) || 0) < 30 * 864e5) return; localStorage.setItem(k, Date.now()) }
    await navigator.storage.persist()
  } catch { /* the backup file is the sure way */ }
}
export const pack = (app, data) => JSON.stringify({ app, backup: 1, saved: new Date().toISOString(), data })
// A backup may come from anybody, and its words end up on the page: nothing that could be markup gets through.
export function clean(v, depth = 0) {
  if (typeof v === 'string') return v.replace(/[<>`]/g, '').replace(/"/g, '”')
  if (!v || typeof v !== 'object') return v
  if (depth > 40) throw new Error('too deep')
  if (Array.isArray(v)) return v.map(x => clean(x, depth + 1))
  return Object.fromEntries(Object.entries(v).filter(([k]) => !/[<>"`]|^__proto__$/.test(k)).map(([k, x]) => [k, clean(x, depth + 1)]))
}
export function unpack(app, text) {
  let o
  try { o = JSON.parse(text) } catch { throw new Error('That file is not a backup.') }
  if (!o || typeof o !== 'object' || !o.app || !o.data || typeof o.data !== 'object') throw new Error('That file is not a backup.')
  if (o.app !== app) throw new Error('That backup belongs to another game.')
  if (o.backup !== 1) throw new Error('That backup comes from a newer version of the game.')
  try { return clean(o.data) } catch { throw new Error('That backup is damaged.') }
}
// Hands the player a file. Returns false if they thought better of it.
export async function backup(app, label, data) {
  const name = `${app}-${String(label).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'save'}-${new Date().toISOString().slice(0, 10)}.json`
  const file = new File([pack(app, data)], name, { type: 'application/json' })
  // Installed games on iPhone have no downloads, but they can share to Files.
  if (ios && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true } catch (e) { if (e.name === 'AbortError') return false }
  }
  const a = document.createElement('a'), url = URL.createObjectURL(file)
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  return true
}
// Asks for a file and returns what was in it, or null if none was chosen. Throws in words fit for the player.
export async function restore(app) {
  const i = document.createElement('input')
  i.type = 'file'; i.accept = '.json,application/json'; i.hidden = true; document.body.append(i)
  const file = await new Promise(ok => { i.onchange = () => ok(i.files[0]); i.addEventListener('cancel', () => ok(null)); i.click() })
  i.remove()
  if (!file) return null
  if (file.size > 2e7) throw new Error('That file is too big to be a backup.')
  return unpack(app, await file.text())
}

// ---------- updating ----------
// An installed game on iPhone is resumed far more often than it is loaded, has no reload button, and is not
// reliably told when its service worker changes. So the page compares its own version with the live one itself.
let running = '', latest = '', state = '', stuck = false, told = () => {}, last = 0, looking = null
const number = v => +(/\d+$/.exec(v)?.[0] || 0)
const set = s => { state = s; told() }
const pause = ms => new Promise(ok => setTimeout(ok, ms))
const tried = v => { try { if (v) sessionStorage.setItem('update-tried', v); return sessionStorage.getItem('update-tried') === latest } catch { return true } }
async function live() {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000)
  try { const r = await fetch('sw.js', { cache: 'no-store', signal: c.signal }); return r.ok && /cacheName ?= ?'([^']+)'/.exec(await r.text())?.[1] || '' } catch { return '' } finally { clearTimeout(t) }
}
// Wait for the new files to be stored and in charge. Counted in turns, not by the clock, which runs on while we are asleep.
async function fetched() {
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return false
  await reg.update().catch(() => {})
  for (let i = 0; i < 180; i++) {
    if (!reg.installing && !reg.waiting && reg.active?.state === 'activated' && await caches.has(latest)) return true
    if (i === 20 && !reg.installing && !reg.waiting) await reg.update().catch(() => {})
    await pause(500)
  }
  return false
}
// Look for a new version, at most every five minutes unless the player asked.
export function look(asked) {
  if (!running || looking || state === 'ready' && !asked) return looking
  if (!asked && Date.now() - last < 3e5) return null
  last = Date.now()
  return looking = (async () => {
    if (asked) set('checking')
    const v = await live()
    if (!v) { if (asked) set('offline'); else last = 0 }
    else if (number(v) <= number(running)) set('current')
    else { latest = v; set('getting'); stuck = !await fetched().catch(() => false); set(stuck && !await live() ? 'offline' : 'ready') }
  })().finally(() => { looking = null })
}
export const ready = () => state === 'ready'
export const label = () => ({ checking: 'Checking…', getting: 'Downloading the update…', ready: 'Update now', current: `Version ${number(running)} is the newest`, offline: 'No connection. Try again' })[state] || `Version ${number(running)} · Check for updates`
// Load the new version. If that has been tried and did not take, clear the stored files and fetch them afresh. Saves are kept elsewhere.
export async function update() {
  if ((stuck || tried()) && await live()) {
    await (await navigator.serviceWorker.getRegistration())?.unregister()
    const mine = running.replace(/\d+$/, '')
    for (const k of await caches.keys()) if (k.startsWith(mine) && /^\d+$/.test(k.slice(mine.length))) await caches.delete(k)
  }
  tried(latest); location.reload()
}
// The same, for when nothing would be interrupted. Only once for each version, so it can never go round in circles.
export function settle() { if (ready() && !stuck && !tried()) { tried(latest); location.reload() } }
// What a button marked as the update button does.
export const press = () => ready() ? update() : look(true)
// `version` must match the cacheName in sw.js. changed() is called whenever label() or ready() may have changed.
export function serve(version, changed) {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return
  running = version; told = changed
  const sw = navigator.serviceWorker
  sw.register('sw.js', { updateViaCache: 'none' }).catch(() => {}).then(() => look())
  sw.addEventListener('controllerchange', () => { last = 0; look() })
  const back = () => { if (!document.hidden) { look(); if (ready()) told() } }
  document.addEventListener('visibilitychange', back)
  for (const e of ['pageshow', 'focus', 'online']) addEventListener(e, back)
  setInterval(back, 6e5)
  told()
}
export const served = () => !!running
