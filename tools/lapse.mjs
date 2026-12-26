// A whole line in the real page, as fast as this machine can: a player made of code taps, chooses, raises the egg. Tells of every error. node tools/lapse.mjs [player] [until generation] [w] [h]
import { browser, watchdog, quiet } from './browser.mjs'
const [player = 'sharp', until = 13, w = 640, h = 360] = process.argv.slice(2), dog = watchdog(+(process.env.CAP || 280)), b = await browser(), p = await b.newPage({ viewport: { width: +w, height: +h } }), bad = []
p.on('pageerror', (e) => bad.push(String(e.stack || e).slice(0, 400))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !bad.includes(m.text()) && bad.length < 12 && bad.push(m.text().slice(0, 300)))
await p.goto((process.env.URL || 'http://127.0.0.1:5340/') + '?watch=' + player); await p.waitForFunction('window.app && app.slide.t > .1', null, { timeout: 30000 })
await p.evaluate(() => { const real = app.frame.bind(app); app.frame = () => {}; window.fast = async (n) => { for (let i = 0; i < n; i++) { real(1 / 60); if (i % 20 === 19) await new Promise((r) => setTimeout(r, 0)) } } })
let last = '', lines = 0; const t0 = Date.now()
for (;;) {
  const s = await p.evaluate(async () => { await window.fast(120); const g = document.querySelector('#page:not([hidden]) .go'), r = app.run, o = { gen: r.gen, state: r.state, alive: r.brood.healthy, organs: r.brood.cells.filter((c) => !c.lost).map((c) => c.organ).join(' '), burst: r.burst, best: r.best, news: r.strain.news?.gene || '', vigour: +r.strain.vigour.toFixed(2), n: r.chains.map((c) => c.links.length).join('+'), says: document.getElementById('caption').innerText.slice(0, 90), page: document.querySelector('#page h2')?.innerText || '', button: g?.innerText || '' }; if (g) g.click(); return o })
  const key = s.gen + s.state + s.page; if (key !== last) { console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s  gen ${s.gen} ${s.state.padEnd(8)} ${s.n.padEnd(7)} alive ${s.alive}  vigour ${s.vigour}  ${s.organs}  | ${s.page || s.says}`); last = key }
  if (s.button === 'Begin a new line') lines++
  if (s.gen >= +until || lines > 1 || (Date.now() - t0) / 1000 > (+(process.env.CAP || 280)) - 15) break
}
await p.screenshot({ path: 'shots/lapse.png' }); console.log(bad.length ? 'ERRORS\n' + bad.join('\n') : 'no errors', '| gl', await p.evaluate('app.slide.gl.getError()')); await b.close(); clearTimeout(dog)
