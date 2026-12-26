// Presses, drags and types whatever there is, in any order, and tells of each error and of what led to it. node tools/monkey.mjs [seed] [actions] [w] [h] [touch]
import { browser, watchdog } from './browser.mjs'
const [seed = 1, count = 220, w = 1100, h = 700, touch = 0] = process.argv.slice(2).map(Number), dog = watchdog(+(process.env.CAP || 280)), b = await browser()
let s = seed
const rnd = (n) => { s = (s * 48271) % 2147483647; return n ? s % n : s / 2147483647 }
const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch }), p = await c.newPage(), did = [], seen = new Map(), states = new Set()
p.on('pageerror', (e) => { const k = String(e.stack || e).split('\n').slice(0, 2).join(' '); if (!seen.has(k)) seen.set(k, did.slice(-6)) })
p.on('console', (m) => { if (m.type() === 'error' && !seen.has(m.text())) seen.set(m.text(), did.slice(-6)) })
await p.goto(process.env.URL || 'http://127.0.0.1:5340/')
await p.evaluate(() => { localStorage['germline.family'] = JSON.stringify([1, 2, 3].map((i) => ({ seed: i * 7919, organs: { gland: 1, sting: i, light: 1, jelly: i % 2 }, knows: { [i]: 1 }, gen: 10, name: 'Lucerna ' + i }))) }); await p.reload() // a family, so that its page is among what it sees
await p.waitForFunction('window.app && app.slide.t > .1', null, { timeout: 60000 })
await p.evaluate(() => { app.run.gen = 9; app.run.start() }) // near the end, so that a hatching is among what it sees
const spot = (r) => p.evaluate((r) => {
  const L = app.run.chains.flatMap((c) => c.links.filter((l) => l.vis && l.s > 2))
  if (!L.length) return null
  const l = L[Math.floor(r * L.length)], [u, v] = app.slide.over(l.vis.x, l.vis.y)
  return [u * innerWidth, v * innerHeight]
}, r)
for (let i = 0; i < count; i++) {
  states.add(await p.evaluate(() => app.run.state + (app.buds ? '+buds' : '') + (app.slide.album ? '+family' : '') + (document.getElementById('page').hidden ? '' : '+page')))
  const what = rnd(20)
  if (what < 9) {
    const [x, y] = (await spot(rnd())) || [rnd(w), rnd(h)]
    did.push(`tap ${x | 0},${y | 0}`)
    if (touch) await p.touchscreen.tap(Math.max(1, Math.min(w - 1, x)), Math.max(1, Math.min(h - 1, y))).catch(() => {})
    else await p.mouse.click(x, y).catch(() => {})
  } else if (what < 13) {
    const all = await p.$$('button, #scale'), e = all[rnd(Math.max(1, all.length))]
    if (e) { did.push('"' + ((await e.textContent().catch(() => '')) || 'scale').slice(0, 24) + '"'); await e.click({ timeout: 900, force: true }).catch(() => {}) }
  } else if (what < 15) {
    const k = [' ', '1', '2', '3', 'Escape', 'Enter', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp'][rnd(10)]
    did.push('key ' + k); await p.keyboard.press(k).catch(() => {})
  } else if (what < 16) {
    const W = 340 + rnd(1300), H = 320 + rnd(700)
    did.push(`window ${W} x ${H}`); await p.setViewportSize({ width: W, height: H })
  } else if (what < 18) {
    did.push('everyone bursts'); await p.evaluate(() => { if (app.run.state === 'chain') app.run.chains.forEach((c) => c.links.length && c.burst(0, c.links.length - 1, 'eaten', 1)) })
  } else { did.push('wait'); await p.waitForTimeout(600 + rnd(2600)) }
  await p.waitForTimeout(30 + rnd(260))
}
console.log(`seed ${seed}: ${count} actions, states ${[...states].join(', ')}; ${seen.size} errors, gl ${await p.evaluate('app.slide.gl.getError()')}`)
for (const [e, x] of seen) console.log('\n' + e.slice(0, 500) + '\n   after: ' + x.join('  >  '))
await b.close(); clearTimeout(dog); process.exitCode = seen.size ? 1 : 0
