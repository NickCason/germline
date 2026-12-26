// The slide in darkfield: light comes from the side, so the empty water is dark and whatever is alive lights up along its edges.
// Lengths are in cells of the chain; x to the right, y down.

export const COMMON = `
uniform vec4 uView;        // from cells to the picture: scale x, y and shift
uniform float uT,uPx;      // time; cells to one pixel
const float TAU=6.2831853;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float hash1(float n){return fract(sin(n*127.1)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;mat2 m=mat2(.8,.6,-.6,.8);s+=a*noise(p);p=m*p*2.03;a*=.5;s+=a*noise(p);p=m*p*2.01;a*=.5;s+=a*noise(p);return s/.875;}
vec3 kind(float k){return k<.5?vec3(.42,1.,.10):k<1.5?vec3(1.,.46,.055):k<2.5?vec3(.07,.78,1.):k<3.5?vec3(1.,.13,.30):k<4.5?vec3(.46,.27,1.):vec3(.78,.86,.92);}
float gauss(float x,float w){return exp(-x*x/(w*w));}
`
export const QUADS = `vec4 place(vec2 w){return vec4(w*uView.xy+uView.zw,0.,1.);}`

// ---------------------------------------------------------------- a cell of the chain

export const CELL_V = `${COMMON}${QUADS}
layout(location=0) in vec4 a;   // where, heading, bend
layout(location=1) in vec4 b;   // half its length, half its width, kind, kind before
layout(location=2) in vec4 c;   // how far it has changed, how near it is to bursting, how much it is looked at, its own number
layout(location=3) in vec4 d;   // genes, walls, how uneasy it is, how much it is pointed at
out vec2 q;flat out vec4 vA,vB,vC,vD;
void main(){
  vec2 e=vec2(b.x,b.y)*(1.+c.y*.3)+.62,k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  e+=abs(a.w)*.5;q=k*e;vA=a;vB=b;vC=c;vD=d;
  float s=sin(a.z),o=cos(a.z);gl_Position=place(a.xy+vec2(o*q.x-s*q.y,s*q.x+o*q.y));
}`

export const CELL_F = `${COMMON}
in vec2 q;flat in vec4 vA,vB,vC,vD;out vec4 o;
// What is inside: u, v from -1 to 1 along and across, p in cells. x: how bright the plastid, y: how white its grains.
vec2 inside(float k,vec2 p,float u,float v,float n,float t){
  if(k<.5){                                                    // Spirogyra: a green ribbon wound along the wall
    float f=n*TAU+t*.22,w=.15+.035*sin(u*31.+n*9.),y=.60*sin(u*4.4+f),z=.60*sin(u*4.4+f+3.1416),fr=cos(u*4.4+f);
    float a=smoothstep(w+.09,w-.03,abs(v-y))*(fr>0.?1.:.40),g=smoothstep(w+.09,w-.03,abs(v-z))*(fr>0.?.40:1.);
    float dots=exp(-60.*pow(fract((u+f*.12)*2.6)-.5,2.))*gauss(v-y,.13);
    return vec2(max(a,g),dots);
  }
  if(k<1.5){                                                   // Zygnema: two stars
    float s=p.x>0.?1.:-1.;vec2 c=p-vec2(s*.235,0.);float r=length(c),an=atan(c.y,c.x),R=.075+.155*pow(abs(cos(an*4.5+s*.7+n*9.+t*.13*s)),2.4);
    return vec2(smoothstep(R+.035,R-.025,r)*(1.15-.9*r),gauss(r,.055));
  }
  if(k<2.5){                                                   // Ulothrix: a band around the middle, open on one side
    float e=.36+.05*sin(v*3.+n*20.),m=smoothstep(e+.06,e-.04,abs(u)),open=smoothstep(.0,.16,abs(v-.62*sin(n*40.+t*.2))-.02);
    float edge=gauss(abs(u)-e+.05,.075),y=0.;for(int i=0;i<3;i++)y+=gauss(length(p-vec2((hash1(n*7.+float(i))-.5)*.26,(float(i)-1.)*.22)),.045);
    return vec2(m*mix(.35,1.,open)*(.62+.75*edge),y);
  }
  if(k<3.5){                                                   // Anabaena: a round thing in a round thing
    vec2 c=p-.03*vec2(sin(t*.4+n*50.),cos(t*.33+n*20.));float r=length(c);
    return vec2(smoothstep(.31,.26,r)*(.42+.35*smoothstep(.12,.29,r))+gauss(r-.275,.030)*.65+gauss(r,.10)*.9,gauss(length(c-vec2(-.09,-.10)),.05));
  }
  if(k>4.5){                                                   // Fragilaria: a diatom, a shell of glass with fine ribs
    float s=.5+.5*cos(p.x*52.),m=1.-.85*gauss(p.y,.085),c=smoothstep(.95,.80,abs(v))*smoothstep(1.,.86,abs(u));
    return vec2((s*s*.85+.12)*m*c,gauss(p.y,.022)*.75*c+gauss(length(p),.05)*.8);
  }
  vec2 g=p*8.2+n*31.;                                          // Oedogonium: a net
  float l=min(min(abs(fract(g.x+g.y*.577)-.5),abs(fract(g.x-g.y*.577)-.5)),abs(fract(g.y*1.155)-.5));
  float nu=gauss(length(p-vec2(.12*sin(n*77.),.05)),.115);
  return vec2(smoothstep(.21,.05,l)*.95*smoothstep(1.02,.8,abs(v))+nu*.75,nu*.6);
}
bool has(float g,float b){return mod(floor(g/b),2.)>.5;}
void main(){
  float k=vA.w,hx=vB.x,hy=vB.y,n=vC.w,t=uT,doom=vC.y,g=vD.x;
  vec2 p=q;
  if(abs(k)>.02){float R=1./k;vec2 w=vec2(q.x,R-q.y);float s=sign(R),l=length(w);p=vec2(atan(w.x*s,w.y*s)*R*s*s,R-s*l);}
  float swell=1.+doom*doom*.22;hx*=mix(1.,swell,.6);hy*=swell;
  p+=doom*.035*vec2(sin(t*91.+n*40.),cos(t*83.+n*70.));
  float tw=has(g,16.)?.20*gauss(p.x,.11):0.;                  // about to divide: a waist
  float X=abs(p.x)/hx,wide=hy*(1.-.07*X*X-.12*pow(min(X,1.2),8.)-tw)+.012*sin(p.x*9.+t*1.3+n*30.),r=min(.30,hx*.8);
  vec2 w=abs(p)-vec2(hx-r,wide-r);float d=length(max(w,0.))+min(max(w.x,w.y),0.)-r;
  vec2 nn=normalize(max(w,vec2(.0001))*sign(p)+1e-5);
  float u=p.x/hx,v=p.y/wide,aa=max(uPx*1.1,.012),in_=smoothstep(aa,-aa,d);
  // the kind, and while it is changing the new one runs through it from where it was hit
  float mk=vC.x>=1.?1.:smoothstep(.22,-.22,length(vec2(u*.9,v*.5-.4))-vC.x*2.1+.5+.35*(noise(p*7.+n*20.)-.5));
  vec3 A=kind(vB.z),B=kind(vB.w),C=mix(B,A,mk);vec2 S=mk>.99?inside(vB.z,p,u,v,n,t):mk<.01?inside(vB.w,p,u,v,n,t):mix(inside(vB.w,p,u,v,n,t),inside(vB.z,p,u,v,n,t),mk);
  float front=vC.x<1.?mk*(1.-mk)*4.:0.;
  float gr=noise(p*26.+vec2(n*90.,t*.35)),lamp=.80+.42*dot(nn,vec2(-.45,-.85));
  float rim=gauss(d+.022,.030)*lamp,rim2=gauss(d+.088,.034)*.34*lamp,deep=exp(min(d,0.)*5.2);
  vec3 pale=mix(C,vec3(1.),.42);
  vec3 col=in_*(C*(.045+.13*deep*deep+.05*gr*gr)+C*S.x*(.62+.30*gr)+mix(C,vec3(1.),.6)*S.y*.75+pale*step(.86,gr)*.10*deep);
  col+=pale*(rim*1.05+rim2);
  float al=in_*(.50+.32*S.x)+rim*.6;
  // what it has inherited
  if(vD.y>0.){float o1=gauss(d-.055,.022),o2=gauss(d-.135,.026);col+=vec3(.62,.80,1.)*(o1*.42+o2*.95*lamp+smoothstep(.15,.10,d)*smoothstep(.0,.05,d)*.10)*vD.y;al=max(al,o2*.6*vD.y);}
  if(has(g,32.)){float h=smoothstep(.40,.02,d)*smoothstep(-.01,.03,d);h*=h;col+=mix(C,vec3(.5,.9,1.),.5)*h*(.16+.34*fbm(p*3.+vec2(t*.3,n*9.)))+mix(C,vec3(.8,1.,1.),.6)*gauss(d-.30-.03*sin(p.x*7.+t+n*9.),.03)*.22;col+=vec3(1.)*smoothstep(.985,1.,noise(p*19.+t*.2))*h;}
  if(has(g,8.)){for(int i=0;i<3;i++){float fi=float(i),sd=p.y>0.?1.:-1.,s=(abs(p.y)-wide)/.42,x=(fi-1.)*.27-.13*s+.075*s*sin(s*5.5-t*15.+fi*1.7+n*30.+sd);if(s>0.&&s<1.)col+=pale*gauss(p.x-x,.018+uPx*.6)*(1.-s*.6)*.75;}}
  if(has(g,4.)){for(int i=0;i<4;i++){float fi=float(i),x=(fi-1.5)*.21,s=(abs(p.y)-wide)/.20;if(s>0.&&s<1.25)col+=vec3(1.,.86,.62)*(gauss(p.x-x-.05*s*s,.016+uPx*.5)*step(s,1.)*.8+gauss(length(vec2(p.x-x-.05,(s-1.)*.20)),.034)*1.1);}}
  if(has(g,16.))col+=pale*gauss(p.x,.014+uPx*.5)*in_*.7;
  if(has(g,2.)){float h=atan(p.y,p.x)*2.+t*2.2+n*9.;col+=.5*(.5+.5*cos(h+vec3(0.,2.1,4.2)))*rim*(.6+vD.z*1.6);col+=pale*gauss(d-.10-.05*sin(t*9.+n*50.),.03)*vD.z*.8;}
  if(has(g,64.)){float s=length(p-vec2(-.02,.06));col=mix(col,vec3(.012,.0,.02),smoothstep(.17,.12,s)*in_);col+=vec3(.85,.95,.10)*gauss(s-.165,.022)*in_*(.8+.3*sin(t*3.+n*20.));}
  col+=mix(A,vec3(1.),.6)*front*in_*mix(1.6,.22,vD.w);
  // looked at; about to burst
  float look=vC.z;col+=pale*look*(rim*1.9+in_*(.10+C*S.x*.5)+exp(-max(d,0.)*5.)*step(0.,d)*smoothstep(.60,.12,d)*.62);
  col=mix(col,mix(C,vec3(1.),.75)*(1.4+1.6*doom)*(in_*.75+rim),doom*doom*.85);al=mix(al,max(al,in_*.9),doom);
  o=vec4(col,clamp(al,0.,1.));
}`

// ---------------------------------------------------------------- the head: a thing with spikes, turning, the memory it carries glowing inside

export const HEAD_V = `${COMMON}${QUADS}uniform vec4 uA;out vec2 q;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=k*1.5;gl_Position=place(uA.xy+q*uA.w);}`
export const HEAD_F = `${COMMON}uniform vec4 uA,uB;uniform int uSpikes;in vec2 q;out vec4 o;     // uA: where, heading, size; uB: kind, anger, gone in, seed
void main(){
  float t=uT*(.5+uB.y*.9)+uB.w*9.,an=uA.z;vec2 dir=vec2(cos(an),sin(an)),p=q;float R=.60+.012*sin(uT*3.);
  vec3 C=kind(uB.x),col=vec3(0.);float r=length(p),d=r-R,al=0.;
  mat3 m;{float a=t*.9,b=.5+.35*sin(t*.37);float ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);m=mat3(ca,sa*sb,sa*cb,0.,cb,-sb,-sa,ca*sb,ca*cb);}
  for(int i=0;i<uSpikes;i++){                                  // spread evenly over a ball
    float fi=float(i),y=1.-(fi+.5)*2./float(uSpikes),s=sqrt(1.-y*y),f=fi*2.39996;vec3 v=m*vec3(cos(f)*s,y,sin(f)*s);
    float z=v.z,far=z<0.?.38:.75+.35*z;vec2 e=v.xy*(R+.27),b=v.xy*R*.92,g=e-b;float h=clamp(dot(p-b,g)/dot(g,g),0.,1.),l=length(p-b-g*h),kn=length(p-e);
    float vis=z<0.?smoothstep(-.02,.05,d):1.;
    col+=mix(vec3(1.,.80,.62),C,.35)*far*vis*(gauss(l,.022+uPx*.6)*.55+gauss(kn-.052,.026)*.85+gauss(kn,.035)*.7);al=max(al,vis*far*smoothstep(.09,.04,kn)*.8);
  }
  float in_=smoothstep(.02,-.02,d),z=sqrt(max(0.,1.-r*r/(R*R)));vec2 s2=p/(.45+.55*z);
  float skin=fbm(s2*4.2+vec2(t*.7,-t*.3)),cell=abs(fract(s2.x*2.6+s2.y*1.5+t*.4)-.5)+abs(fract(s2.x*-2.6+s2.y*1.5)-.5);
  col+=in_*(mix(vec3(.16,.09,.07),C*.35,.45)*(.30+.9*skin)*(.35+.65*z)+vec3(1.,.72,.55)*smoothstep(.12,.0,abs(cell-.5))*.05);
  // the coiled thread it wants to leave with you
  {vec2 c=p*1.05;float a=atan(c.y,c.x),l=length(c),sp=abs(fract(l*6.5-a/TAU*1.-uT*.12)-.5);col+=C*in_*smoothstep(.20,.02,sp)*smoothstep(.43,.30,l)*(1.25+.5*sin(uT*2.+a*3.));}
  float lamp=.8+.45*dot(normalize(p+1e-5),vec2(-.45,-.85));col+=mix(vec3(1.,.86,.72),C,.25)*gauss(d+.012,.030)*lamp*1.1;
  // it knows where it is going
  vec2 f=p-dir*R*.55;float ey=length(f-vec2(0.));col=mix(col,vec3(.004),smoothstep(.17,.13,ey)*in_);col+=mix(vec3(1.,.35,.12),vec3(1.,.9,.6),.25+.5*uB.y)*gauss(length(f-dir*.045),.055)*(1.2+uB.y*2.)*in_;col+=vec3(1.,.7,.5)*gauss(ey-.165,.018)*in_*.6;
  col+=mix(vec3(1.,.25,.1),C,.4)*exp(-max(d,0.)*4.5)*step(0.,d)*(.03+.16*uB.y);
  al=max(al,in_*.93);o=vec4(col,al)*(1.-uB.z);
}`

// ---------------------------------------------------------------- your egg: soft cells pressed against each other in a coat of jelly

export const EGG_V = `${COMMON}${QUADS}uniform vec4 uEgg;out vec2 q;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=k*(uEgg.z+1.5);gl_Position=place(uEgg.xy+q);}`
export const EGG_F = `${COMMON}
uniform vec4 uEgg;                 // where, radius of the coat, how much of the coat is left
uniform vec4 uC[16],uD[16];        // each cell: where, radius, what it is; lost, numb, just acting, how grown
uniform vec4 uTags;                // the tag that is loaded, the next one, how far reloaded, aim
uniform vec4 uBore;                // where something is boring, how much; how much of a lost cell is still its own
uniform vec4 uLook;                // cilia, coats, beat of the heart, fear
uniform int uCells;
in vec2 q;out vec4 o;
void main(){
  float t=uT,R=uEgg.z,al=0.;vec3 col=vec3(0.);float ang=atan(q.y,q.x),r=length(q);
  // the coat
  vec2 bo=uBore.xy;float dent=uBore.z*exp(-dot(q-bo,q-bo)*2.2);
  float wob=.045*sin(ang*3.+t*.7)+.03*sin(ang*5.-t*1.1)+.02*sin(ang*8.+t*1.7)*(1.+uLook.w*2.),dc=r-(R+wob)+dent*.55,thick=.16+.17*(uLook.y-1.);
  float left=clamp(uEgg.w,0.,1.),lamp=.72+.42*dot(q/max(r,1e-4),vec2(-.45,-.85));
  vec3 jelly=mix(vec3(1.,.45,.22),vec3(.72,.90,1.),smoothstep(.15,.7,left));
  float jin=smoothstep(uPx*1.5,-uPx*1.5,dc);
  col+=jelly*(gauss(dc+.02,.028)*.85*lamp+gauss(dc+.02+thick,.045)*.28*lamp+jin*.020*(1.+2.*fbm(q*1.6+t*.05)))*(.35+.65*left);
  for(int i=1;i<int(uLook.y+.5);i++)col+=jelly*gauss(dc+.02+.17*float(i),.022)*.42*lamp;
  col+=jelly*jin*gauss(dc,.30)*.05;al=jin*.32;
  // the fringe of cilia: a wave runs around it
  {float N=floor(62.+uLook.x*14.),a=(ang/TAU+.5)*N,id=floor(a),f=fract(a)-.5,s=(r-(R+wob))/(.30+.20*min(uLook.x,1.));if(s>0.&&s<1.){float ph=id*TAU/N*7.-t*(5.+4.*uLook.x),b=(.42*sin(ph)*s*s+.18*sin(ph-1.)*s)*(1.+.6*uLook.x);col+=vec3(.80,.93,1.)*gauss((f-b)*TAU*R/N,.016+uPx*.55)*(1.-s*.75)*(.16+.55*min(uLook.x,1.));}}
  // the cells: the nearest and the next nearest skin
  float d1=9.,d2=9.;int near=0;vec2 pn=vec2(0.);
  for(int i=0;i<uCells;i++){vec4 c=uC[i];vec2 p=q-c.xy;float gro=uD[i].w,w=1.+.035*sin(atan(p.y,p.x)*3.+t*1.3+float(i)*2.)*(1.+uD[i].z*3.),d=length(p)-c.z*gro*w;if(d<d1){d2=d1;d1=d;near=i;pn=p;}else if(d<d2)d2=d;}
  float skin=max(d1,(d1-d2)*.5),in_=smoothstep(uPx*1.2,-uPx*1.2,skin);
  vec4 c=uC[near],s=uD[near];float rr=c.z*s.w,l=length(pn),n=hash1(float(near)*3.7+1.),org=c.w,beat=1.+uLook.z*.12;
  vec3 mine=vec3(1.,.80,.52),tint=mine;
  if(org>.5&&org<1.5)tint=vec3(1.,.62,.30);if(org>1.5&&org<2.5)tint=vec3(1.,.42,.36);if(org>2.5&&org<3.5)tint=vec3(.55,.90,1.);if(org>3.5&&org<4.5)tint=vec3(1.,.55,.72);
  if(org>4.5&&org<5.5)tint=vec3(1.,.96,.62);if(org>5.5&&org<6.5)tint=vec3(.70,.80,1.);if(org>6.5&&org<7.5)tint=vec3(.72,1.,.72);if(org>7.5&&org<8.5)tint=vec3(.72,.42,1.);if(org>8.5&&org<9.5)tint=vec3(.75,.92,1.);
  float own=s.x>0.?uBore.w:1.;                                                         // a captive gives in bit by bit
  if(own<1.)tint=mix(tint,kind(s.x-1.)*.8+.05,.9*(1.-own));
  float gn=noise(q*17.+n*50.+t*.15),dp=exp(min(skin,0.)*3.4),li=.78+.40*dot(normalize(pn+1e-5),vec2(-.45,-.85));
  vec3 e=tint*(.050+.17*dp*dp+.06*gn*gn)*in_;
  e+=mix(tint,vec3(1.),.45)*(gauss(skin+.022,.032)*li*.95+gauss(skin+.10,.04)*.22*li);
  vec2 nu=pn-vec2(cos(n*30.),sin(n*30.))*rr*.16;float nl=length(nu)/rr;                // its nucleus
  if(own<1.){                                                                          // lost: what got in is coiled up inside
    float a=atan(nu.y,nu.x),sp=abs(fract(nl*5.-a/TAU-t*.08)-.5);e+=kind(s.x-1.)*smoothstep(.17,.02,sp)*smoothstep(.75,.5,nl)*in_*1.05*(1.-own);
  }
  if(own>0.){
    vec3 was=e;
    e+=mix(tint,vec3(1.),.25)*(smoothstep(.36,.31,nl)*(.20+.16*gn)+gauss(nl-.335,.030)*.45+gauss(nl,.09)*.45)*in_*(org<.5?1.:.8);
    if(org<.5||(org>.5&&org<1.5)){                                                      // gland and plain
      if(org>.5){                                                                      // the loaded tag glows in the first gland, the next one waits beside it
        if(near==0){float re=smoothstep(0.,1.,uTags.z),go=uTags.x,nx=uTags.y;vec3 k1=go<-.5?.75+.25*cos(t*4.+vec3(0.,2.,4.)+l*6.):kind(go),k2=nx<-.5?vec3(.9):kind(nx);
          float a=length(pn)/rr;e=e*(1.-.75*smoothstep(.62,.5,a));e+=k1*(smoothstep(.50*re+.02,.50*re-.06,a)*(.85+.4*gn)+gauss(a-.50*re,.05)*1.3)*beat;vec2 w=pn-vec2(cos(uTags.w+2.7),sin(uTags.w+2.7))*rr*.70;e+=k2*(gauss(length(w)/rr,.13)*1.2);}
        else e+=tint*gauss(nl-.18,.07)*.9*in_;
      }
    }
    if(org>1.5&&org<2.5){float a=atan(pn.y,pn.x),sp=abs(fract(l/rr*3.6+a/TAU+s.z)-.5);e+=vec3(1.,.72,.58)*smoothstep(.13,.01,sp)*smoothstep(.80,.6,l/rr)*in_*.9;}          // stinger: a coiled thread
    if(org>2.5&&org<3.5)e+=tint*in_*.5*pow(.5+.5*sin(atan(pn.y,pn.x)*9.+t*6.),4.)*smoothstep(.45,.9,l/rr);                                                              // cilia
    if(org>3.5&&org<4.5){vec2 w=pn/rr;float m=length(w*vec2(1.,1.6)-vec2(.1,.05));e=mix(e,vec3(.02,.0,.01),smoothstep(.42,.34,m)*in_*.9);e+=tint*gauss(m-.42,.05)*1.1*in_;}                    // eater: a mouth
    if(org>4.5&&org<5.5)e+=vec3(1.,.95,.70)*(gauss(l/rr,.30)*1.6*(.8+.2*sin(t*2.3)+s.z*4.)+gauss(l/rr-.55,.06)*.4)*in_;                                                      // light
    if(org>5.5&&org<6.5){float a=l/rr;e+=tint*(gauss(a-.25,.04)+gauss(a-.48,.04)*.8+gauss(a-.70,.04)*.6)*(.7+s.z*2.)*in_;}                                               // drum: rings, like a hearing stone
    if(org>6.5&&org<7.5){float a=atan(pn.y,pn.x),b=abs(sin(a*2.5+n*9.+.6*sin(l*9.)));e+=tint*smoothstep(.16,.0,b*l/rr)*smoothstep(.95,.2,l/rr)*in_*(.9+.5*sin(t*5.-l*12.));}                      // nerve: branches
    if(org>7.5&&org<8.5)e+=vec3(.55,.22,1.)*(smoothstep(.55,.72,fbm(pn*5.2/rr+n*40.+.15*sin(t*.4)))*1.1+gauss(nl-.36,.05)*.4)*in_;                                                                         // ink: grains
    if(org>8.5&&org<9.5)e+=tint*(gauss(l/rr-.62,.10)*.25+gauss(length(pn/rr-vec2(-.3,-.35)),.16)*.5)*in_;                                                                // jelly
    e=mix(was,e,own);
  }
  e*=mix(1.,.30+.12*sin(t*20.),clamp(s.y,0.,1.));e*=beat;
  col=col*(1.-in_*.72)+e*step(d1,.6);al=max(al,in_*.86);
  col+=mine*exp(-max(skin,0.)*1.7)*(1.-in_)*.028*beat*jin;
  o=vec4(col,al);
}`

// ---------------------------------------------------------------- small things in flight: tags, shreds, threads

/** a: where, heading, size; b: kind, life 0..1, sort, seed. Sorts: 0 a tag, 1 a shred of skin, 2 a grain, 3 a ring that spreads, 4 a glint, 5 a call */
export const BIT_V = `${COMMON}${QUADS}layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 q;flat out vec4 vB;flat out float vS;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=k;vB=b;vS=a.w;float s=sin(a.z),o=cos(a.z);gl_Position=place(a.xy+vec2(o*k.x-s*k.y,s*k.x+o*k.y)*a.w);}`
export const BIT_F = `${COMMON}in vec2 q;flat in vec4 vB;flat in float vS;out vec4 o;
void main(){
  float px=uPx/vS,l=vB.y,r=length(q),f=1.-l;vec3 C=vB.x<-.5?.7+.3*cos(uT*9.+vec3(0.,2.,4.)):kind(vB.x),W=mix(C,vec3(1.),.55),col=vec3(0.);
  if(vB.z<.5){                                                // a phage: a many-sided head, a neck, thin legs
    vec2 p=q*1.25;float an=atan(p.y,p.x-.42),h=length(p-vec2(.42,0.))*cos(mod(an+.5236,1.0472)-.5236),d=h-.30;
    col+=C*smoothstep(.02,-.02,d)*1.5+W*gauss(d,.05+px)*1.5;col+=W*gauss(p.y,.045+px)*smoothstep(-.42,-.36,p.x)*smoothstep(.16,.10,p.x)*.9;
    for(int i=0;i<4;i++){float s=i<2?1.:-1.,k=mod(float(i),2.);vec2 g=p-vec2(-.36,0.);float x=-g.x,y=g.y*s,c=.62*sqrt(max(x+.05,0.))*(1.+k*.5)-k*.05;if(x>-.05&&x<.42)col+=W*gauss(y-c,.035+px)*.8;}
    col+=C*exp(-r*r*3.4)*.35;
  }else if(vB.z<1.5){float d=abs(length(q-vec2(-.55,0.))-1.05)-.0;float e=smoothstep(.75,.35,abs(q.y));col+=W*gauss(d,.07+px)*e*f*1.5+C*gauss(d-.10,.10)*e*f*.5;}
  else if(vB.z<2.5)col+=mix(C,vec3(1.),.35)*(exp(-r*r*9.)*1.9+gauss(r-.5,.12)*.25)*f;
  else if(vB.z<3.5){float R=1.-pow(1.-l,2.2);col+=W*gauss(r-R*.92,.035+.05*f)*f*f*1.2+C*smoothstep(R,R*.4,r)*f*f*.10;}
  else if(vB.z>4.5){float R=mix(.42,.95,1.-f*f);col+=vec3(1.,.86,.62)*gauss(r-R,.028+px)*f*f*smoothstep(0.,.12,l)*.55;}
  else col+=W*(gauss(q.x,.03+px)*gauss(q.y,.5)+gauss(q.y,.03+px)*gauss(q.x,.5)+exp(-r*r*14.))*sin(l*3.14159)*1.3;
  o=vec4(col*smoothstep(1.,.86,max(abs(q.x),abs(q.y))),0.);
}`

/** A thread between two points, thrown and drawn back. */
export const THREAD_V = `${COMMON}${QUADS}layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 q;flat out vec4 vB;flat out float vL;
void main(){float s=float(gl_VertexID>>1),e=float(gl_VertexID&1)*2.-1.;vec2 d=a.zw-a.xy;float l=length(d);d/=max(l,1e-4);q=vec2(s*l,e*.5);vL=l;vB=b;gl_Position=place(a.xy+d*s*l+vec2(-d.y,d.x)*e*.5);}`
export const THREAD_F = `${COMMON}in vec2 q;flat in vec4 vB;flat in float vL;out vec4 o;
void main(){float s=q.x/vL,w=.10*sin(q.x*3.+uT*30.)*sin(s*3.1416)*vB.y;float d=abs(q.y-w);vec3 C=vec3(vB.z,vB.w,.6);o=vec4(mix(C,vec3(1.),.4)*(gauss(d,.022+uPx*.7)*1.6+gauss(d,.12)*.25)*(1.-vB.y)*step(s,vB.x),0.);}`

/** One piece of a trailing thread of a medusa. b: how far along, brightness, warmth, sharpness */
export const STRAND_F = `${COMMON}in vec2 q;flat in vec4 vB;flat in float vL;out vec4 o;
void main(){float w=mix(.10,.013,vB.w)+uPx*.6,d=gauss(q.y,w),b=.5+.5*pow(.5+.5*sin(q.x*40.+vB.x*60.),6.);o=vec4(vec3(1.,mix(.55,.92,vB.z),mix(.50,1.,vB.z))*d*(.12+.34*vB.x)*b*vB.y,0.);}`

// ---------------------------------------------------------------- the empty water, and what lies in it out of focus

export const DEEP_F = `${COMMON}uniform sampler2D uDye,uV;uniform vec4 uField;uniform vec3 uEye,uTint;uniform vec2 uGaze;uniform float uGrain;in vec2 vUv;out vec4 o;
void main(){
  vec2 p=(vUv-.5)*uField.xy*vec2(1.,-1.)/uEye.z+uEye.xy,duv=(p-uField.zw)/uField.xy+.5;p*=mix(1.,uEye.z,.35);float rr=length(p/uField.xy)*2.;
  vec2 far=p*.16+uGaze*.35,b=vec2(fbm(far*1.1+3.),fbm(far*1.1+17.));
  float mist=fbm(far*1.7+b*1.6+uT*.008),mist2=fbm(p*.42-b*2.+uT*.012+9.);
  vec3 c=vec3(.0014,.0024,.0038)*(.4+1.9*mist*mist)+vec3(.0040,.0028,.0016)*mist2*mist2*mist2;
  // tissue of something larger, far below the plane in focus
  {vec2 g=p*uGrain+uGaze*.2+.35*b,i=floor(g),f=g-i;float m=9.,m2=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 k=vec2(float(x),float(y)),h=vec2(hash(i+k),hash(i+k+7.3));h=.5+.36*sin(uT*.05+TAU*h);float d=length(k+h-f);if(d<m){m2=m;m=d;}else if(d<m2)m2=d;}
   c+=vec3(.0030,.0058,.0078)*gauss(m2-m,.12)*(.2+1.3*mist*mist)+vec3(.0040,.0032,.0018)*gauss(m,.16)*.5;}
  vec4 d=texture(uDye,duv);vec2 v=texture(uV,duv).xy;
  c*=uTint;c+=d.rgb*(.16+.30*d.rgb)+vec3(.004,.007,.009)*min(length(v)*.10,1.);
  o=vec4(c,1.);
}`

/** The groove: what the chain has worn into the film on the glass. */
export const WAY_V = `${COMMON}${QUADS}layout(location=0) in vec4 a;out vec3 v;void main(){v=vec3(a.z,a.w,0.);gl_Position=place(a.xy);}`
export const WAY_F = `${COMMON}uniform vec4 uWay;in vec3 v;out vec4 o;    // v: across -1..1, along; uWay: length, head, fear, shown
void main(){float s=v.y,a=abs(v.x),n=fbm(vec2(s*.8,v.x*1.5)),e=gauss(a-.80,.10)*(.45+.8*n),in_=smoothstep(.95,.6,a),ahead=smoothstep(uWay.y-1.,uWay.y+2.,s),near=smoothstep(uWay.x-26.,uWay.x,s);
  float film=pow(fbm(vec2(s*1.6,v.x*2.2+7.)),2.)*in_;vec3 c=vec3(.35,.50,.58)*(e*.021+film*.005)*mix(.35,1.,ahead);
  float pulse=gauss(fract(s*.055-uT*.35)-.5,.16);c+=mix(vec3(.45,.60,.66),vec3(1.,.28,.12),near*uWay.z)*(e*.035+in_*.006)*pulse*ahead*(.6+2.6*near*uWay.z);
  o=vec4(c*uWay.w*smoothstep(uWay.x-.6,uWay.x-3.2,s),0.);}`

/** Dust, carried by the water. Each grain has its own depth; out of focus it is a disc. */
export const DUST_STEP_F = `uniform sampler2D uP,uV;uniform vec2 uUnit;uniform float uDt,uT;in vec2 vUv;layout(location=0) out vec4 o;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec4 p=texture(uP,vUv);float z=p.z;vec2 v=texture(uV,p.xy).xy*mix(1.,.35,abs(z));v+=.10*vec2(sin(uT*.21+vUv.x*40.),cos(uT*.17+vUv.y*50.));p.xy+=v*uUnit*uDt;
  if(p.x<-.03||p.x>1.03||p.y<-.05||p.y>1.05)p.xy=vec2(h(vUv+fract(uT)),h(vUv.yx+fract(uT*1.3)));o=p;}`
export const DUST_V = `${COMMON}uniform sampler2D uP;uniform vec4 uField;uniform float uSize;out vec2 q;flat out vec3 vE;
void main(){ivec2 s=textureSize(uP,0);int i=gl_InstanceID;vec4 p=texelFetch(uP,ivec2(i%s.x,i/s.x),0);vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=k;float z=p.z,r=.022+.020*p.w+abs(z)*abs(z)*.30;
  float w=max(r,uPx*.9);vE=vec3(min(.55,.0008/(r*r))*(.15+p.w*p.w)*step(.28,hash1(p.w*91.7))*(.7+.3*sin(uT*(.5+p.w)+p.w*60.)),abs(z),p.w);vec2 c=(p.xy-.5)*uField.xy+uField.zw;gl_Position=vec4((c+k*w)*uView.xy+uView.zw,0.,1.);}`
export const DUST_F = `in vec2 q;flat in vec3 vE;out vec4 o;void main(){float r=length(q),d=mix(exp(-r*r*3.5),smoothstep(1.,.88,r)*(.55+.55*smoothstep(.6,.95,r)),smoothstep(.12,.35,vE.y));o=vec4(mix(vec3(.75,.88,1.),vec3(1.,.85,.62),vE.z)*vE.x*d*.55,0.);}`

// ---------------------------------------------------------------- light that spills, and the way to the screen

export const DOWN_F = `uniform sampler2D uS;uniform float uFirst;in vec2 vUv;out vec4 o;
void main(){vec2 e=1./vec2(textureSize(uS,0));vec3 a=texture(uS,vUv+e*vec2(-1.,-1.)).rgb,b=texture(uS,vUv+e*vec2(1.,-1.)).rgb,c=texture(uS,vUv+e*vec2(-1.,1.)).rgb,d=texture(uS,vUv+e*vec2(1.,1.)).rgb,m=texture(uS,vUv).rgb,s;
  if(uFirst>.5){vec4 w=1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(d.r,max(d.g,d.b))));s=(a*w.x+b*w.y+c*w.z+d*w.w)/dot(w,vec4(1.));}else s=(a+b+c+d)*.125+m*.5;o=vec4(s,1.);}`
export const UP_F = `uniform sampler2D uS,uB;uniform float uK;in vec2 vUv;out vec4 o;
void main(){vec2 e=1./vec2(textureSize(uB,0));vec3 s=texture(uB,vUv).rgb*4.;s+=(texture(uB,vUv+vec2(e.x,0.)).rgb+texture(uB,vUv-vec2(e.x,0.)).rgb+texture(uB,vUv+vec2(0.,e.y)).rgb+texture(uB,vUv-vec2(0.,e.y)).rgb)*2.;s+=texture(uB,vUv+e).rgb+texture(uB,vUv-e).rgb+texture(uB,vUv+vec2(e.x,-e.y)).rgb+texture(uB,vUv+vec2(-e.x,e.y)).rgb;o=vec4(texture(uS,vUv).rgb+s/16.*uK,1.);}`
/** Four looks a little apart: no trace of the coarser pixels. */
export const COPY_F = `uniform sampler2D uS;in vec2 vUv;out vec4 o;void main(){vec2 e=.75/vec2(textureSize(uS,0));o=vec4(.25*(texture(uS,vUv+vec2(e.x,.4*e.y)).rgb+texture(uS,vUv+vec2(-.4*e.x,e.y)).rgb+texture(uS,vUv+vec2(-e.x,-.4*e.y)).rgb+texture(uS,vUv+vec2(.4*e.x,-e.y)).rgb),1.);}`
export const LAST_F = `uniform sampler2D uS,uB;uniform vec4 uIris;uniform vec2 uHeart;uniform vec3 uFlash;uniform float uT,uAsp,uDim;in vec2 vUv;out vec4 o;     // uIris: middle, radius, softness of the field stop
void main(){
  vec2 p=vUv-.5,e=p*dot(p,p)*.0055;vec3 c=vec3(texture(uS,vUv-e).r,texture(uS,vUv).g,texture(uS,vUv+e).b)+vec3(texture(uB,vUv-e*2.).r,texture(uB,vUv).g,texture(uB,vUv+e*2.).b)*.17;
  c*=uDim;
  vec2 q=(vUv-uIris.xy)*vec2(uAsp,1.);float r=length(q)/uIris.z,l=dot((vUv-uHeart)*vec2(uAsp,1.),(vUv-uHeart)*vec2(uAsp,1.));c+=uFlash*(1.6*exp(-l*24.)+.26*exp(-l*6.));       // a flash comes from the egg, and the dark around it stays dark
  float in_=smoothstep(1.+uIris.w,1.-uIris.w,r);
  c*=mix(1.,.40,smoothstep(.25,.78,length(p*vec2(1.,1.))))*in_;c+=vec3(.5,.24,.07)*exp(-pow((r-1.)/.006,2.))*.10*step(uIris.z,1.9);
  c=max(c,0.);c=c*(1.+c*.05)/(1.+c*.62);                      // a soft shoulder: light colours turn white late
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(.4166667))-.055,step(.0031308,c));
  o=vec4(c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.008,1.);
}`
