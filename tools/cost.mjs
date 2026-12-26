// What each pass costs on the card. node tools/cost.mjs [w] [h] [dpr] [generation]      GPU=nvidia|intel
import { browser, watchdog, quiet } from './browser.mjs'
const [w = 2560, h = 985, dpr = 1, gen = 7] = process.argv.slice(2), dog = watchdog(100), b = await browser(), c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr }), p = await c.newPage(); quiet(p)
await p.goto('http://127.0.0.1:5340/?watch=decent'); await p.waitForFunction('window.app && app.slide.t > .1', null, { timeout: 60000 })
const r = await p.evaluate(async (gen) => {
  const s = app.slide, gl = s.gl, q = gl.getExtension('EXT_disjoint_timer_query_webgl2'); app.run.gen = gen; ['sting', 'light', 'cilia', 'drum', 'nerve', 'ink'].forEach((o) => app.run.brood.add(o, 1)); app.run.start(); await new Promise((r) => setTimeout(r, 4500))
  if (!q) return null
  const names = new Map([...Object.entries(s.p), ...Object.entries(s.fluid.p)].map(([k, v]) => [v.p, k])), sum = {}, open = [], use = gl.useProgram.bind(gl); let act = null, cur = null
  const begin = (k) => { if (act === k) return; if (act) gl.endQuery(q.TIME_ELAPSED_EXT); act = k; if (k) { const z = gl.createQuery(); gl.beginQuery(q.TIME_ELAPSED_EXT, z); open.push([k, z]) } }
  gl.useProgram = (x) => { cur = names.get(x); use(x) }; for (const k of ['drawArrays', 'drawArraysInstanced']) { const d = gl[k].bind(gl); gl[k] = (...a) => { begin(cur); d(...a) } }
  const f = app.frame.bind(app); let n = 0, js = 0; app.frame = (d) => { const t = performance.now(); f(d); js += performance.now() - t; begin(null); n++ }
  while (n < 30) await new Promise((r) => setTimeout(r, 5))
  app.frame = f; for (const [k, z] of open) { for (let j = 0; j < 800 && !gl.getQueryParameter(z, gl.QUERY_RESULT_AVAILABLE); j++) await new Promise((r) => setTimeout(r, 2)); sum[k] = (sum[k] || 0) + gl.getQueryParameter(z, gl.QUERY_RESULT) / 1e6 / n }
  return { sum, js: js / n, size: [s.w, s.h], n: app.run.chains.map((c) => c.links.length) }
}, +gen)
if (!r) console.log('no clock'); else console.log(r.size.join(' x '), 'cells', r.n.join('+'), '|', Object.entries(r.sum).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  '), '| all', Object.values(r.sum).reduce((x, y) => x + y, 0).toFixed(1), 'ms, js', r.js.toFixed(1), 'ms')
await b.close(); clearTimeout(dog)
