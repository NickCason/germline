// The water on the slide: a thin sheet that whirls. Everything alive pushes it, and it carries dust, colour and shreds along.
import { Program, texture, target, bind, QUAD } from '../gl/gl.js'

const SPLAT_V = `
layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;
uniform vec4 uBox;out vec2 q;flat out vec4 vB,vC;
void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vB=b;vC=c;gl_Position=vec4(((a.xy+q*a.z*2.2)*uBox.zw+uBox.xy),0.,1.);}`
// b: push along x and y, push outwards, whirl
const PUSH_F = `in vec2 q;flat in vec4 vB,vC;out vec4 o;void main(){float r=dot(q,q)*4.84,w=exp(-r);o=vec4(vB.xy*w+q*2.2*vB.z*w+vec2(-q.y,q.x)*2.2*vB.w*w,0.,0.);}`
const STAIN_F = `in vec2 q;flat in vec4 vB,vC;out vec4 o;void main(){float r=dot(q,q)*4.84;o=vC*exp(-r*1.3);}`
const ADVECT_F = `uniform sampler2D uV,uQ;uniform vec2 uUnit;uniform float uDt,uKeep;in vec2 vUv;out vec4 o;
void main(){vec2 v=texture(uV,vUv).xy,p=vUv-v*uUnit*uDt;v=texture(uV,(p+vUv)*.5).xy;p=vUv-v*uUnit*uDt;o=texture(uQ,p)*uKeep;}`
const CURL_F = `uniform sampler2D uV;in vec2 vUv;out vec4 o;void main(){vec2 e=1./vec2(textureSize(uV,0));o=vec4(.5*(texture(uV,vUv+vec2(e.x,0.)).y-texture(uV,vUv-vec2(e.x,0.)).y-texture(uV,vUv+vec2(0.,e.y)).x+texture(uV,vUv-vec2(0.,e.y)).x));}`
const SWIRL_F = `uniform sampler2D uV,uC;uniform float uDt,uSwirl;in vec2 vUv;out vec4 o;void main(){vec2 e=1./vec2(textureSize(uV,0));float l=abs(texture(uC,vUv-vec2(e.x,0.)).x),r=abs(texture(uC,vUv+vec2(e.x,0.)).x),d=abs(texture(uC,vUv-vec2(0.,e.y)).x),u=abs(texture(uC,vUv+vec2(0.,e.y)).x),c=texture(uC,vUv).x;vec2 g=vec2(r-l,u-d);g/=length(g)+1e-4;o=vec4(texture(uV,vUv).xy+vec2(g.y,-g.x)*c*uSwirl*uDt,0.,0.);}`
const DIV_F = `uniform sampler2D uV;in vec2 vUv;out vec4 o;void main(){vec2 e=1./vec2(textureSize(uV,0));o=vec4(.5*(texture(uV,vUv+vec2(e.x,0.)).x-texture(uV,vUv-vec2(e.x,0.)).x+texture(uV,vUv+vec2(0.,e.y)).y-texture(uV,vUv-vec2(0.,e.y)).y));}`
const PRESS_F = `uniform sampler2D uP,uD;in vec2 vUv;out vec4 o;void main(){vec2 e=1./vec2(textureSize(uP,0));o=vec4(.25*(texture(uP,vUv+vec2(e.x,0.)).x+texture(uP,vUv-vec2(e.x,0.)).x+texture(uP,vUv+vec2(0.,e.y)).x+texture(uP,vUv-vec2(0.,e.y)).x-texture(uD,vUv).x));}`
const GRAD_F = `uniform sampler2D uP,uV;in vec2 vUv;out vec4 o;void main(){vec2 e=1./vec2(textureSize(uP,0));o=vec4(texture(uV,vUv).xy-.5*vec2(texture(uP,vUv+vec2(e.x,0.)).x-texture(uP,vUv-vec2(e.x,0.)).x,texture(uP,vUv+vec2(0.,e.y)).x-texture(uP,vUv-vec2(0.,e.y)).x),0.,0.);}`

const MOST = 512
export class Fluid {
  static programs(gl) {
    const P = (f, n) => new Program(gl, QUAD, f, n)
    return { push: new Program(gl, SPLAT_V, PUSH_F, 'push'), stain: new Program(gl, SPLAT_V, STAIN_F, 'stain'), advect: P(ADVECT_F, 'advect'), curl: P(CURL_F, 'curl'), swirl: P(SWIRL_F, 'swirl'), div: P(DIV_F, 'div'), press: P(PRESS_F, 'press'), grad: P(GRAD_F, 'grad') }
  }
  constructor(gl, programs = Fluid.programs(gl)) {
    this.gl = gl; this.p = programs
    this.vao = gl.createVertexArray(); this.buf = gl.createBuffer(); this.data = new Float32Array(MOST * 12); this.n = 0
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1) }
    gl.bindVertexArray(null)
  }
  /** The field in cells, and how finely the water is worked out. */
  shape(W, H, grid = 7, dye = 2.5) {
    const { gl } = this, w = Math.round(W * grid / 8) * 8, h = Math.round(H * grid / 8) * 8
    this.free()
    this.W = W; this.H = H
    const two = (w, h, f) => { const t = [0, 1].map(() => texture(gl, w, h, f, { linear: true })); return { t, f: t.map((x) => target(gl, [x])), swap() { this.t.reverse(); this.f.reverse() } } }
    this.v = two(w, h, 'rg16f'); this.pr = two(w, h, 'r16f'); this.dye = two(Math.round(w * dye), Math.round(h * dye), 'rgba16f'); this.div = two(w, h, 'r16f'); this.curl = two(w, h, 'r16f')
    for (const x of [this.v, this.pr, this.dye]) for (const f of x.f) { bind(gl, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
    this.box = [0, 0, 2 / W, 2 / H]
  }
  free() { const { gl } = this; for (const x of [this.v, this.pr, this.dye, this.div, this.curl]) if (x) { x.t.forEach((t) => gl.deleteTexture(t.t)); x.f.forEach((f) => gl.deleteFramebuffer(f.f)) } }
  /** Something happens at x, y: a push along (px, py), outwards, a whirl, and a stain. Cells per second. */
  stir(x, y, r, { px = 0, py = 0, out = 0, whirl = 0, stain = null } = {}) {
    if (this.n >= MOST) return
    this.data.set([x, y, r, 0, px, py, out, whirl, ...(stain || [0, 0, 0]), 0], this.n++ * 12)
  }
  _draw() { this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4) }
  step(dt) {
    const { gl, p, v, pr, dye } = this, unit = [1 / this.W, 1 / this.H], cells = v.t[0].w / this.W
    if (this.n) {
      gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * 12)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      bind(gl, v.f[0]); p.push.use({ uBox: this.box }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n)
      bind(gl, dye.f[0]); p.stain.use({ uBox: this.box }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n)
      gl.disable(gl.BLEND); gl.bindVertexArray(null); this.n = 0
    }
    bind(gl, this.curl.f[0]); p.curl.use({ uV: v.t[0] }); this._draw()
    bind(gl, v.f[1]); p.swirl.use({ uV: v.t[0], uC: this.curl.t[0], uDt: dt, uSwirl: 9 }); this._draw(); v.swap()
    bind(gl, v.f[1]); p.advect.use({ uV: v.t[0], uQ: v.t[0], uUnit: unit, uDt: dt, uKeep: Math.exp(-dt * 0.9) }); this._draw(); v.swap()
    bind(gl, this.div.f[0]); p.div.use({ uV: v.t[0] }); this._draw()
    p.press.use({ uD: this.div.t[0] })
    for (let i = 0; i < 14; i++) { bind(gl, pr.f[1]); p.press.set({ uP: pr.t[0] }); this._draw(); pr.swap() }
    bind(gl, v.f[1]); p.grad.use({ uP: pr.t[0], uV: v.t[0] }); this._draw(); v.swap()
    bind(gl, dye.f[1]); p.advect.use({ uV: v.t[0], uQ: dye.t[0], uUnit: unit, uDt: dt, uKeep: Math.exp(-dt * 0.8) }); this._draw(); dye.swap()
  }
}
