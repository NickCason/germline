// Whoever has the old game on their home screen: do they get the new one by themselves? Serves the old build, visits it, then serves the new one at the same address and comes back.
// node tools/upgrade.mjs <folder with the old build> <folder with the new build>      BROWSER=firefox|chromium
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { browser, watchdog } from './browser.mjs'
const [old, now] = process.argv.slice(2).map((p) => path.resolve(p)), dog = watchdog(100)
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' }
let root = old
const s = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname)
  if (!p.startsWith('/germline/')) return r.writeHead(404).end()
  p = path.join(root, p.slice(10) || 'index.html')
  fs.readFile(p, (e, d) => (e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': T[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }).end(d)))
}).listen(5347, '127.0.0.1')
const b = await browser(), c = await b.newContext({ viewport: { width: 390, height: 760 } }), url = 'http://localhost:5347/germline/'
const what = (p) => p.evaluate(() => (window.app?.slide ? 'the new game' : document.body.innerText.includes('Start run') ? 'the old game' : 'neither: ' + document.body.innerText.slice(0, 60)))
let p = await c.newPage(); await p.goto(url); await p.waitForTimeout(3500); console.log('first visit:', await what(p), '| worker', await p.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state || 'none'))
await p.evaluate(() => localStorage.setItem('something-of-the-old', '1')); await p.close(); root = now
for (let i = 1; i <= 3; i++) { p = await c.newPage(); await p.goto(url); await p.waitForTimeout(4000); console.log(`opened again (${i}):`, await what(p)); await p.close() }
await b.close(); s.close(); clearTimeout(dog)
