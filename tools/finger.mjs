// A finger on a phone: pressed a little beside a good spot, held, let go. What has lit up has to burst. node tools/finger.mjs [w] [h]
import { browser, watchdog, quiet } from './browser.mjs'
const [w = 390, h = 760] = process.argv.slice(2).map(Number), dog = watchdog(110), b = await browser(), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await c.newPage(); quiet(p)
await p.goto('http://127.0.0.1:5340/'); await p.waitForFunction('window.app && app.slide.t > .2'); const t = await c.newCDPSession(p), touch = (type, x, y) => t.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
await touch('touchStart', w / 2, h * 0.75); await touch('touchEnd'); await p.evaluate(() => { app.run.gen = 3; app.run.start() }); await p.waitForFunction('!app.run.chains[0].rolling', null, { timeout: 15000 }); await p.waitForTimeout(500)
let good = 0
for (let k = 0; k < 6; k++) {
  const s = await p.evaluate(() => { let best = null; for (const c of app.run.chains) c.links.forEach((l, i) => { const n = app.run.foresee(c.lane, i).flat().length; if (l.s > 4 && n && l.vis && (!best || n > best.n)) { const [u, v] = app.slide.over(l.vis.x, l.vis.y); best = { n, x: u * innerWidth, y: v * innerHeight } } }); return best }); if (!s) { await p.waitForTimeout(400); continue }
  const before = await p.evaluate('app.run.burst'), a = k * 2.1; await touch('touchStart', s.x + 11 * Math.cos(a), s.y + 11 * Math.sin(a)); await p.waitForTimeout(170); if (k === 1) await p.screenshot({ path: 'shots/finger.png' }); const lit = await p.evaluate('app.target()?.n || 0'); await touch('touchEnd'); await p.waitForTimeout(500); await p.waitForFunction('!app.run.flights.length && !app.queued && app.run.chains.every((c) => c.links.every((l) => !l.doom && !l.open))', null, { timeout: 7000 }).catch(() => console.log('still going on')); const got = (await p.evaluate('app.run.burst')) - before; if (lit && got >= lit) good++; console.log(`lit up ${lit}, burst ${got}`)
}
console.log(good, 'of 6'); await b.close(); clearTimeout(dog)
