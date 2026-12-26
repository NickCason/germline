// What hatches: a young jellyfish as one sees it under the microscope, a star that beats. Its shape follows from what the egg had become; nothing about it is drawn by chance.
import { Program } from '../gl/gl.js'
import { COMMON, QUADS } from './shaders.js'

const { min, max, sin, cos, PI, exp, hypot, atan2, sqrt } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x))
const V = `${COMMON}${QUADS}uniform vec4 uA;out vec2 q;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=k*1.35;gl_Position=place(uA.xy+q*uA.w);}`
const F = `${COMMON}
uniform vec4 uA;            // where, turned how far, how large
uniform vec4 uB;            // rays, how far drawn in, how far unfolded, how sharp (0: far out of focus)
uniform vec4 uO1,uO2,uO3;   // organs: stinger, cilia, eater, light; drum, nerve, ink, jelly; gland, plain, how bright, its own number
uniform vec4 uK1,uK2;       // what got in: how much of each kind
in vec2 q;out vec4 o;
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
void main(){
  float t=uT,n=uB.x,c=uB.y,un=uB.z,soft=mix(.16,0.,uB.w),px=uPx/uA.w+soft;
  float ca=cos(uA.z),sa=sin(uA.z);vec2 p=vec2(ca*q.x+sa*q.y,-sa*q.x+ca*q.y);p*=1.+.012*sin(atan(p.y,p.x)*3.+t);
  float r=length(p),a=atan(p.y,p.x),s=TAU/n,ph=mod(a+s*.5,s)-s*.5;
  float open=mix(.35,1.,un)*(1.-.24*c),x=r*cos(ph)/open,y=r*sin(ph)/mix(1.,.86,c)/max(open,.6);
  // the disc and its arms, each ending in two lappets with a sense organ between them
  float thick=.055*min(uO2.w,2.),W=mix(.215,.115+thick*.5,smoothstep(.26,.62,x))+(.030+thick*.4)*smoothstep(.60,.84,x);W=min(W,sin(s*.5)*max(x,.05)*1.02);
  float arm=max(abs(y)-W,max(x-.87,-x)),lob=length(vec2(x-.905,abs(y)-.072-thick*.4))-(.078+thick*.35),disc=r/open-.47;
  float d=smin(smin(arm,lob,.085),disc,.09);d=max(d,-(length(vec2(x-1.02,y*1.25))-.058));d*=.92;
  float in_=smoothstep(px+.004,-px-.004,d),lamp=.80+.38*dot(p/max(r,1e-3),vec2(-.45,-.85));
  vec3 pale=vec3(.80,.93,1.),warm=vec3(1.,.74,.46),mine=normalize(pale*.9+warm*.55*uO3.x+vec3(1.,.40,.42)*.85*uO1.x+vec3(.35,.85,1.)*.9*uO1.y+vec3(1.,.42,.62)*.8*uO1.z+vec3(1.,.82,.38)*.9*uO1.w+vec3(.55,.62,1.)*.7*uO2.x+vec3(.40,.60,1.)*.9*uO2.y+vec3(.62,.30,1.)*.9*uO2.z+vec3(.55,.95,.95)*.7*uO2.w)*1.45;mine=max(mix(vec3(dot(mine,vec3(.33))),mine,2.6),.10);vec3 col=vec3(0.);
  vec3 ink=mix(vec3(1.,.42,.55),vec3(.52,.26,1.),clamp(uO2.z*.5,0.,1.));
  float e=1./(1.+soft*14.),w=.016+px;
  col+=mix(mine,vec3(1.),.25)*(gauss(d+.010,.010+px)*lamp*.62*e+gauss(d+.045,.018+px)*.13*e);
  col+=mine*in_*(.018+.060*exp(d*11.)+.020*noise(p*30.)+.02*smoothstep(.5,.1,r));
  // muscle: fine rings, stronger while it draws itself in
  col+=mine*in_*pow(.5+.5*cos(r/open*96.),3.)*smoothstep(.16,.34,r)*smoothstep(.70,.44,r/open)*(.035+.11*c)*e;
  // canals from the stomach to every arm, and between them
  float can=gauss(y,.010+px*.8)*smoothstep(.20,.26,x)*smoothstep(.90,.80,x),ph2=mod(a,s)-s*.5,y2=r*sin(ph2),can2=gauss(y2,.007+px*.7)*smoothstep(.2,.28,r/open)*smoothstep(.50,.42,r/open);
  float flow=.6+.4*sin(x*26.-t*5.);col+=mix(mine,vec3(.55,.75,1.),clamp(uO2.y*.5,0.,1.))*in_*(can*(.42+.55*uO2.y*flow)+can2*.30)*e;
  // the stomach: four horseshoes, in the colour of the ink and of the glands
  {float a4=mod(a+PI_4,TAU*.25)-TAU*.125;vec2 g=vec2(r*cos(a4),r*sin(a4))-vec2(.205,0.);float l=length(g),gap=smoothstep(-.3,.25,-g.x/max(l,1e-3)+.55),ring=gauss(l-.078,.022+px)*gap;
   col+=mix(mine,ink,.35+.6*clamp(uO2.z,0.,1.))*ring*(.75+.35*uO3.x)*e;col+=mix(mine,ink,.5)*smoothstep(.10,.03,l)*.10;}
  // the mouth: a cross; with eaters it grows frilled arms
  {float a4=mod(a,TAU*.25)-TAU*.125;float L=.13+.17*min(uO1.z,2.),x4=r*cos(a4+TAU*.0),y4=r*sin(a4);float f=y4+.018*sin(r*60.+t*3.)*min(uO1.z,1.);col+=mix(mine,vec3(1.,.55,.70),clamp(uO1.z*.6,0.,1.))*gauss(f,.016+.012*min(uO1.z,2.)+px)*smoothstep(L,L*.55,r)*(.55+.5*uO1.z)*e;}
  // light: every sense organ glows, and with light cells the whole rim
  {vec2 g=vec2(x-.885,y);float l=length(g);col+=vec3(1.,.90,.60)*(gauss(l,.024+px)*(.9+2.2*uO1.w)+gauss(l,.09)*.22*uO1.w)*(.8+.2*sin(t*2.6+floor((a+s*.5)/s)*1.7))*step(-.2,x)*e;
   if(uO2.x>0.)col+=vec3(.75,.82,1.)*(gauss(l-.045,.007+px*.7)+gauss(l-.070,.006+px*.7)*.6)*(1.1+.5*sin(t*3.))*in_*e;}
  // cilia: combs along the arms, that break light into its colours as they beat
  if(uO1.y>0.){float b=pow(.5+.5*sin(x*70.-t*9.),4.)*gauss(abs(y)-W*.62,.014+px)*smoothstep(.40,.5,x)*smoothstep(.90,.84,x);col+=(.45+.55*cos(x*11.-t*1.6+vec3(0.,2.1,4.2)))*b*min(uO1.y,2.)*1.25*in_*e;}
  // nerve: a ring that sparks
  if(uO2.y>0.){float g=gauss(r/open-.435,.009+px);col+=vec3(.62,.80,1.)*g*(.45+1.4*pow(.5+.5*sin(a*3.-t*6.),12.))*min(uO2.y,2.)*in_*e;}
  // what got in shines through as spots, each kind in its own colour
  {float m[6];m[0]=uK1.x;m[1]=uK1.y;m[2]=uK1.z;m[3]=uK1.w;m[4]=uK2.x;m[5]=uK2.y;for(int i=0;i<6;i++){if(m[i]<=0.)continue;float fi=float(i),R=.33+.052*fi,A=TAU/(n*2.)*(fi*.5+.25),pa=mod(a-A+s*.25,s*.5)-s*.25;vec2 g=vec2(r/open-R,r*sin(pa));float l=length(g);col+=kind(fi)*(gauss(l,.020+px)*1.6+gauss(l-.034,.007+px*.6)*.7)*in_*min(m[i],2.)*e;}}
  float al=in_*(.42+.10*min(uO2.w,2.))+gauss(d,w)*.3;
  col*=uO3.z;o=vec4(col*smoothstep(0.,.25,un),clamp(al,0.,1.)*uO3.z*smoothstep(0.,.25,un)*mix(.25,1.,uB.w));
}`.replace('PI_4', '.7853982')

export class Medusa {
  /** o: { organs: {name: how many}, knows: {kind: how often}, seed }; most: how far it unfolds, for one that has not hatched. */
  constructor(o) {
    Object.assign(this, { ...o, x: 0, y: 0, a: 0.2, size: 4.1, t: 0, open: 0, most: o.most || 1, beat: 0, sharp: 1, bright: 1, vx: 0, vy: 0, way: o.seed % 6.28 })
    const g = (k) => o.organs[k] || 0
    this.rays = 6 + (o.seed % 3) + min(2, g('jelly')) + (g('drum') ? 1 : 0)
    this.threads = Array.from({ length: this.rays * (1 + min(2, g('sting'))) }, (_, i) => ({ i, n: 9 + 5 * min(3, g('sting')), p: null }))
    this.u = { uO1: [g('sting'), g('cilia'), g('eater'), g('light')], uO2: [g('drum'), g('nerve'), g('ink'), g('jelly')], uK1: [0, 1, 2, 3].map((k) => o.knows[k] || 0), uK2: [o.knows[4] || 0, o.knows[5] || 0, 0, 0] }
  }
  step(dt, fluid, here = true) {
    const big = this.size / 4.1
    this.t += dt
    if (this.to !== undefined) this.bright += (this.to - this.bright) * (1 - exp(-dt * 4))
    this.open = min(this.most, this.open + dt * 0.32)
    const T = 1.9, f = (this.t % T) / T, was = this.beat
    this.beat = f < 0.26 ? sin((f / 0.26) * PI * 0.5) : exp(-(f - 0.26) * 4.6)                                  // it draws itself in quickly and opens slowly
    const push = max(0, this.beat - was) / max(dt, 1e-3)
    this.way += sin(this.t * 0.23 + this.seed) * dt * 0.35
    this.vx += cos(this.way) * push * dt * 0.42 * big; this.vy += sin(this.way) * push * dt * 0.42 * big
    const d = exp(-dt * 0.8); this.vx *= d; this.vy *= d
    if (this.home) { this.vx += (this.home[0] - this.x) * dt * 0.10; this.vy += (this.home[1] - this.y) * dt * 0.10 }
    this.x += this.vx * dt; this.y += this.vy * dt; this.a += dt * (0.05 + 0.05 * sin(this.t * 0.17))
    const R = this.size * (0.35 + 0.65 * this.open) * (1 - 0.24 * this.beat)
    if (fluid && here) for (let i = 0; i < this.rays; i++) { const b = this.a + (i / this.rays) * 2 * PI, k = (push * 1.3 - 0.35) * this.open; fluid.stir(this.x + cos(b) * R * 0.9, this.y + sin(b) * R * 0.9, max(0.3, big), { px: cos(b) * k * dt * 34 * big, py: sin(b) * k * dt * 34 * big }) }
    // the threads hang from between the arms and lag behind
    const L = 0.34 * this.size / 4
    for (const h of this.threads) {
      const b = this.a + ((h.i + 0.5) / this.threads.length) * 2 * PI, x = this.x + cos(b) * R * 0.52, y = this.y + sin(b) * R * 0.52
      if (!h.p) h.p = Array.from({ length: h.n }, (_, k) => ({ x: x + cos(b) * k * 0.02, y: y + sin(b) * k * 0.02, u: 0, v: 0 }))
      h.p[0].x = x; h.p[0].y = y
      for (let k = 1; k < h.n; k++) {
        const p = h.p[k], q = h.p[k - 1], w = sin(this.t * 1.7 - k * 0.55 + h.i * 1.9) * 0.55
        p.u += (cos(b) * (1.1 + push * 0.3) - sin(b) * w) * dt * 2.2; p.v += (sin(b) * (1.1 + push * 0.3) + cos(b) * w) * dt * 2.2; const e = exp(-dt * 2.6); p.u *= e; p.v *= e; p.x += p.u * dt; p.y += p.v * dt
        const dx = p.x - q.x, dy = p.y - q.y, l = hypot(dx, dy) || 1e-3, m = L * this.open; if (l > m) { p.x = q.x + (dx / l) * m; p.y = q.y + (dy / l) * m }
      }
    }
  }
  static program(gl) { return new Program(gl, V, F, 'medusa') }
  draw(gl, prog, common) {
    prog.use(common).set({ ...this.u, uA: [this.x, this.y, this.a, this.size], uB: [this.rays, this.beat, this.open, this.sharp], uO3: [this.organs.gland || 1, this.organs.plain || 0, this.bright, this.seed % 97] })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  /** Its threads as pieces of line: x, y, x, y, how far along, brightness, colour. */
  *lines() { for (const h of this.threads) if (h.p) for (let k = 1; k < h.n; k++) yield [h.p[k - 1].x, h.p[k - 1].y, h.p[k].x, h.p[k].y, 1 - k / h.n, this.bright * this.sharp * this.open, this.organs.sting ? 0.62 : 0.86] }
}

/** Every creature gets a name of its own: the first half from what it is most, the second from what got in. */
export function name({ organs, knows, seed }) {
  const top = Object.entries(organs).filter(([k]) => k !== 'plain').sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), pick = (a) => a[seed % a.length]
  const first = { sting: ['Acantha', 'Cnidella', 'Lancea'], cilia: ['Pectina', 'Undula', 'Iridella'], eater: ['Vorella', 'Gulosa', 'Labrea'], light: ['Lucerna', 'Phaniella', 'Candela'], drum: ['Tympana', 'Pulsella', 'Tonella'], nerve: ['Neurella', 'Vigila', 'Mentha'], ink: ['Melania', 'Atramella', 'Umbrella'], jelly: ['Gelida', 'Vitrella', 'Crassa'], gland: ['Aurantia', 'Ephyra', 'Stellaria'] }
  const kinds = Object.keys(knows).map(Number), last = ['spirogyrae', 'zygnemae', 'ulothricis', 'anabaenae', 'oedogonii', 'fragilariae']
  return `${pick(first[top[0]?.[0]] || first.gland)} ${kinds.length === 0 ? 'immaculata' : kinds.length > 2 ? 'versicolor' : last[kinds.at(-1)]}`
}
