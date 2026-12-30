// Takes the still pictures of the busts (art/faces.png) with the game's own renderer. Needs Playwright.
//     node tools/busts/shoot.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path')
const root = path.join(__dirname, '../..'), kind = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html' }
const server = http.createServer((q, a) => { if (q.url === '/') return a.setHeader('Content-Type', 'text/html'), a.end('<!doctype html>'); const f = path.join(root, path.normalize(q.url)); fs.readFile(f, (e, d) => { if (e) { a.statusCode = 404; return a.end() } a.setHeader('Content-Type', kind[path.extname(f)] || 'image/png'); a.end(d) }) })
server.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage()
  try {
    await p.goto(`http://127.0.0.1:${server.address().port}/`)
    const url = await p.evaluate(async () => {
      const { load, paint } = await import('/heads.js'), { FACES } = await import('/art.js'); await load()
      const out = document.createElement('canvas'), one = document.createElement('canvas'), x = one.getContext('2d'); out.width = 64 * FACES.length; out.height = one.width = one.height = 64
      FACES.forEach((k, i) => { const bug = i > 6; if (!paint(x, k, { yaw: bug ? .2 : .26, pitch: .02, jaw: .08 }, bug ? { top: 1.35, foot: -1.35, wide: 2.7 } : { top: .92, foot: -1.42, wide: 2 })) throw new Error('could not draw ' + k); out.getContext('2d').drawImage(one, i * 64, 0) })
      return out.toDataURL()
    })
    fs.writeFileSync(path.join(root, 'art/faces.png'), Buffer.from(url.split(',')[1], 'base64')); console.log('art/faces.png written')
  } finally { await b.close(); server.close() }
})
