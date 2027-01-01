// Run with:  node tests/pwa.test.js
import fs from 'node:fs'
import { pack, unpack, clean } from '../pwa.js'
import { Sim } from '../sim.js'
let bad = 0
const ok = (v, what) => { if (!v) bad++; console.log(`${v ? 'ok  ' : 'FAIL'} ${what}`) }
const fails = (f, re) => { try { f(); return false } catch (e) { return re.test(e.message) } }
const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8')
ok(read('../pwa.js') === read('../../drop-republic/pwa.js'), 'both games carry the same pwa.js')
const s = new Sim({ seed: 7, name: "Urist's Hold" }); s.buildShaft('stairs', 30, 0, 4); s.build('dorm', 24, 3); for (let i = 0; i < 3600; i++) s.step(.05)
const saved = JSON.parse(JSON.stringify(s.save()))
ok(JSON.stringify(unpack('mountainhome', pack('mountainhome', saved))) === JSON.stringify(saved), 'a colony survives the round trip untouched')
ok(fails(() => unpack('mountainhome', 'hello'), /not a backup/) && fails(() => unpack('mountainhome', '[]'), /not a backup/) && fails(() => unpack('mountainhome', 'null'), /not a backup/), 'other files are refused')
ok(fails(() => unpack('mountainhome', pack('drop-republic', {})), /another game/), 'so are backups of other games')
const evil = clean(JSON.parse('{"a":"<img src=x onerror=alert(1)>","b":["\\" onclick=\\"x"],"<b>":1,"__proto__":{"x":1}}'))
ok(!/[<>"`]/.test(evil.a + evil.b[0]) && Object.keys(evil).join() === 'a,b' && evil.x === undefined, 'markup in a backup is disarmed')
for (const [dir, id] of [['../', 'mountainhome'], ['../../drop-republic/', 'drop-republic']]) {
  const files = read(dir + 'sw.js'); ok([...read(dir + 'main.js').matchAll(/from '\.\/(.+?)'/g)].every(([, f]) => files.includes(`'${f}'`)), `${id} keeps every module for offline play`)
}
for (const [dir, id, re] of [['../', 'mountainhome', /pwa\.serve\('(.+?)'/], ['../../drop-republic/', 'drop-republic', /pwa\.serve\('(.+?)'/], ['../../stillwater/', 'stillwater', /release=(\d+)/]]) {
  const page = re.exec(read(dir + (id === 'stillwater' ? 'index.html' : 'main.js')))?.[1], live = /cacheName ?= ?'(.+?)'/.exec(read(dir + 'sw.js'))?.[1]
  ok(live && (page === live || `${id}-v${page}` === live), `${id} knows its own version (${live})`)
}
if (bad) process.exitCode = 1
