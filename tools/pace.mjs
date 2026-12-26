// How long one whole picture takes, waited for, with single passes left out in turn. node tools/pace.mjs [w] [h] [dpr] [generation]
import { browser, watchdog, quiet } from './browser.mjs'
const [w = 1440, h = 820, dpr = 1, gen = 7] = process.argv.slice(2), dog = watchdog(100), b = await browser(), c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr }), p = await c.newPage(); quiet(p)
await p.goto('http://127.0.0.1:5340/?watch=decent'); await p.waitForFunction('window.app && app.slide.t > .1', null, { timeout: 60000 })
console.log(await p.evaluate(async (gen) => {
  const s = app.slide, gl = s.gl, f = app.frame.bind(app), px = new Uint8Array(4), sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
  app.frame = () => {}; app.run.gen = gen; ['sting', 'light', 'cilia', 'drum', 'nerve', 'ink'].forEach((o) => app.run.brood.add(o, 1)); app.run.start(); for (let i = 0; i < 150; i++) f(1 / 60); sync()
  const time = (n = 14) => { sync(); const t = performance.now(); for (let i = 0; i < n; i++) f(1 / 60); sync(); return (performance.now() - t) / n }, all = time(), out = []
  const use = gl.useProgram.bind(gl), names = new Map([...Object.entries(s.p), ...Object.entries(s.fluid.p)].map(([k, v]) => [v.p, k])), real = { drawArrays: gl.drawArrays.bind(gl), drawArraysInstanced: gl.drawArraysInstanced.bind(gl) }; let cur, skip
  gl.useProgram = (x) => { cur = names.get(x); use(x) }; for (const k in real) gl[k] = (...a) => { if (!skip.includes(cur)) real[k](...a) }
  for (const g of [['deep'], ['cell'], ['egg'], ['way'], ['last'], ['down', 'up'], ['push', 'stain', 'advect', 'curl', 'swirl', 'div', 'press', 'grad'], ['dust', 'dustStep'], ['head']]) { skip = g; out.push(g[0] + ' ' + (all - time(8)).toFixed(1)) }
  return `${s.w} x ${s.h}, ${app.run.chains.map((c) => c.links.length).join('+')} cells: ${all.toFixed(1)} ms a picture | saved by leaving out: ${out.join('  ')}`
}, +gen)); await b.close(); clearTimeout(dog)
