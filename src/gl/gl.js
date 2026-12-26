// A thin layer over WebGL2: programs that know their own uniforms, textures, framebuffers. Nothing else.

export function context(canvas, { antialias = false, depth = false } = {}) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias,
    depth,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  })
  if (!gl) return null
  // Whole floats to draw into are wanted; where a browser only has halves they do, a little less exactly.
  if (!gl.getExtension('EXT_color_buffer_float')) {
    if (!gl.getExtension('EXT_color_buffer_half_float')) return null
    for (const k of ['r32f', 'rg32f', 'rgba32f']) FORMATS[k] = FORMATS[k.replace('32', '16')]
  }
  gl.getExtension('KHR_parallel_shader_compile')
  gl.getExtension('OES_texture_float_linear')
  gl.disable(gl.DITHER)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.bindVertexArray(gl.createVertexArray())
  return gl
}

const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp isampler2D;\n'

/** Compiles right away, looks at the result only when first used: a browser that can compile beside the page then does. */
export class Program {
  constructor(gl, vs, fs, name = '') {
    this.gl = gl
    this.name = name
    this.src = [vs, fs]
    const p = (this.p = gl.createProgram())
    this.sh = [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs]
    ].map(([t, s]) => {
      const h = gl.createShader(t)
      gl.shaderSource(h, HEAD + s)
      gl.compileShader(h)
      gl.attachShader(p, h)
      return h
    })
    gl.linkProgram(p)
    this.u = null
  }
  ready() {
    const e = this.gl.getExtension('KHR_parallel_shader_compile')
    return this.u || !e || this.gl.getProgramParameter(this.p, e.COMPLETION_STATUS_KHR)
  }
  link() {
    const { gl, p } = this,
      t0 = performance.now()
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const why = this.sh.map((h) => gl.getShaderInfoLog(h)).join('\n') + '\n' + gl.getProgramInfoLog(p)
      throw new Error(`program ${this.name}: ${why}`)
    }
    if (globalThis.__links) globalThis.__links.push([this.name, Math.round(performance.now() - t0)])
    this.sh.forEach((h) => gl.deleteShader(h))
    this.u = {}
    let unit = 0
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
    gl.useProgram(p)
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i),
        name = a.name.replace(/\[0\]$/, ''),
        l = gl.getUniformLocation(p, a.name),
        set = {
          [gl.FLOAT]: (v) => (a.size > 1 ? gl.uniform1fv(l, v) : gl.uniform1f(l, v)),
          [gl.FLOAT_VEC2]: (v) => gl.uniform2fv(l, v),
          [gl.FLOAT_VEC3]: (v) => gl.uniform3fv(l, v),
          [gl.FLOAT_VEC4]: (v) => gl.uniform4fv(l, v),
          [gl.INT]: (v) => gl.uniform1i(l, v),
          [gl.INT_VEC2]: (v) => gl.uniform2iv(l, v),
          [gl.INT_VEC3]: (v) => gl.uniform3iv(l, v),
          [gl.INT_VEC4]: (v) => gl.uniform4iv(l, v),
          [gl.FLOAT_MAT3]: (v) => gl.uniformMatrix3fv(l, false, v),
          [gl.FLOAT_MAT4]: (v) => gl.uniformMatrix4fv(l, false, v)
        }[a.type]
      if (set) this.u[name] = set
      else {
        const k = unit++
        gl.uniform1i(l, k)
        this.u[name] = (t) => {
          gl.activeTexture(gl.TEXTURE0 + k)
          gl.bindTexture(t.target, t.t)
        }
      }
    }
  }
  use(o) {
    if (!this.u) this.link()
    this.gl.useProgram(this.p)
    if (o) this.set(o)
    return this
  }
  set(o) {
    for (const k in o) {
      const f = this.u[k]
      if (f) f(o[k])
    }
    return this
  }
}

/** Waits until the browser has compiled them all, and leaves the page alone meanwhile. Whatever asks the card a question before that has to wait for every one of them. */
export async function compiled(programs, most = 15000) {
  const t = performance.now()
  while (performance.now() - t < most && programs.some((p) => !p.ready())) await new Promise((r) => setTimeout(r, 12))
}

const FORMATS = {
  r8: ['R8', 'RED', 'UNSIGNED_BYTE'],
  rg8: ['RG8', 'RG', 'UNSIGNED_BYTE'],
  rgba8: ['RGBA8', 'RGBA', 'UNSIGNED_BYTE'],
  srgba8: ['SRGB8_ALPHA8', 'RGBA', 'UNSIGNED_BYTE'],
  r16f: ['R16F', 'RED', 'HALF_FLOAT'],
  rg16f: ['RG16F', 'RG', 'HALF_FLOAT'],
  rgba16f: ['RGBA16F', 'RGBA', 'HALF_FLOAT'],
  r11f: ['R11F_G11F_B10F', 'RGB', 'HALF_FLOAT'],
  r32f: ['R32F', 'RED', 'FLOAT'],
  rg32f: ['RG32F', 'RG', 'FLOAT'],
  rgba32f: ['RGBA32F', 'RGBA', 'FLOAT']
}

/** opts: linear, repeat, mips, data, d (depth: a 3D texture) */
export function texture(gl, w, h, format, opts = {}) {
  const [i, f, t] = FORMATS[format].map((n) => gl[n]),
    target = opts.d ? gl.TEXTURE_3D : gl.TEXTURE_2D,
    tex = { t: gl.createTexture(), target, w, h, d: opts.d || 0, format }
  gl.bindTexture(target, tex.t)
  const levels = opts.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1
  if (opts.d) gl.texStorage3D(target, levels, i, w, h, opts.d)
  else gl.texStorage2D(target, levels, i, w, h)
  if (opts.data) gl.texSubImage2D(target, 0, 0, 0, w, h, f, t, opts.data)
  const min = opts.linear ? (opts.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR) : gl.NEAREST,
    wrap = opts.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, min)
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, opts.linear ? gl.LINEAR : gl.NEAREST)
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap)
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap)
  if (opts.d) gl.texParameteri(target, gl.TEXTURE_WRAP_R, wrap)
  if (opts.data && opts.mips) gl.generateMipmap(target)
  return tex
}

/** Fills a texture anew from an array. */
export function upload(gl, tex, data) {
  const [, f, t] = FORMATS[tex.format].map((n) => gl[n])
  gl.bindTexture(tex.target, tex.t)
  gl.texSubImage2D(tex.target, 0, 0, 0, tex.w, tex.h, f, data instanceof Float32Array ? gl.FLOAT : t, data) // (a half float picture takes whole ones too)
}

/** A framebuffer over textures (or [texture, layer] pairs of 3D ones), with an optional depth buffer. */
export function target(gl, colours, depth = null) {
  const f = gl.createFramebuffer(),
    list = [].concat(colours[0] && colours[0].t ? colours : colours)
  gl.bindFramebuffer(gl.FRAMEBUFFER, f)
  list.forEach((c, i) => {
    if (Array.isArray(c)) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, c[0].t, 0, c[1])
    else if (c.rb) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, c.rb)
    else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.t, 0)
  })
  if (depth) {
    if (depth.rb) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth.rb)
    else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.t, 0)
  }
  gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
  const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
  if (s !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer incomplete: 0x' + s.toString(16))
  const a = Array.isArray(list[0]) ? list[0][0] : list[0]
  return { f, w: a.w, h: a.h }
}

export function bind(gl, t, w, h) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null)
  gl.viewport(0, 0, w ?? t.w, h ?? t.h)
}

export const QUAD = `out vec2 vUv;void main(){vUv=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(vUv*2.-1.,0.,1.);}`

/** Reads a small float texture back without stalling: the numbers arrive a frame or two later. */
export class Readback {
  constructor(gl, w, h) {
    Object.assign(this, { gl, w, h, n: w * h * 4, ring: [], free: [] })
  }
  request(fbo, tag) {
    const { gl } = this
    if (this.ring.length > 3) return
    const b = this.free.pop() || gl.createBuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.f)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b)
    gl.bufferData(gl.PIXEL_PACK_BUFFER, this.n * 4, gl.STREAM_READ)
    gl.readPixels(0, 0, this.w, this.h, gl.RGBA, gl.FLOAT, 0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    this.ring.push({ b, tag, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) })
    gl.flush()
  }
  /** Calls back for everything that has arrived, oldest first. */
  poll(fn) {
    const { gl } = this
    while (this.ring.length) {
      const r = this.ring[0]
      if (gl.getSyncParameter(r.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return
      gl.deleteSync(r.sync)
      const out = new Float32Array(this.n)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.b)
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
      this.free.push(r.b)
      this.ring.shift()
      fn(out, r.tag)
    }
  }
}
