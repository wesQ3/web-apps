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
// Calls ready() when a new version has been fetched and will be used from the next load on.
export function serve(ready) {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return
  const sw = navigator.serviceWorker, had = sw.controller
  sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    // An installed game can stay open for days, so look again whenever it comes back into view.
    let last = Date.now()
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); reg.update().catch(() => {}) } })
  }).catch(() => {})
  sw.addEventListener('controllerchange', () => { if (had) ready() })
}
