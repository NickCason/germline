// Pictures of the page itself. node tools/shot.mjs name w h dpr mobile "js; js" waits... (each wait in ms gives a picture; the bot plays if js says app.bot=...)
import { browser, watchdog, quiet } from './browser.mjs'
const [name, w, h, dpr, mob, js = '', ...waits] = process.argv.slice(2), dog = watchdog(100), b = await browser(), c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, isMobile: mob === '1', hasTouch: mob === '1' }), p = await c.newPage(); quiet(p)
await p.goto((process.env.URL || 'http://127.0.0.1:5340/') + (process.env.Q || '')); await p.waitForFunction('window.app && app.slide.t > .2', null, { timeout: 30000 })
if (js) console.log(JSON.stringify(await p.evaluate(js)))
let i = 0; for (const t of waits) { await p.waitForTimeout(+t); await p.screenshot({ path: `shots/${name}-${i++}.png` }) }
console.log(await p.evaluate(() => JSON.stringify({ state: app.run.state, gen: app.run.gen, n: app.run.chains.map((c) => c.links.length), err: app.slide.gl.getError() }))); await b.close(); clearTimeout(dog)
