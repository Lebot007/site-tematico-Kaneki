/* Ritual do 1000-7: lua vermelha, correntes, Kaneki e a centopeia no mesmo espaço 3D.
   A centopeia anda sobre um trilho com "chão" próprio (tangente + dorso), então sobe
   pela tela, dá voltas no corpo do Kaneki e sai na direção da câmera.

   Anatomia (Scolopendra): placas dorsais alternando longas e curtas, dois sulcos
   dorsais, forcípulas, antenas articuladas e o último par de pernas arrastado.
   Marcha: cada pé fica plantado num ponto do trilho e só depois é lançado adiante. */
import { V, SHADE, Stage, TUBE_N, TUBE_VS, camera, clamp, compile, context, mesh, program, smooth, spline, surface, texture, transport, tubeMesh, shadowMap, shadowSource } from './gl.js';

const SEG = 27, PITCH = 0.43, LEGS = SEG - 2, SN = 28, H = 10;
const LINK = 0.40, MAXLINK = 260;
export const DURATION = 8.6;

const INST_VS = `
layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec2 uv;
layout(location=3) in vec3 iP; layout(location=4) in vec3 iT; layout(location=5) in vec3 iU; layout(location=6) in vec3 iS; layout(location=7) in vec2 iD;
uniform mat4 uVP; uniform float uHull; out vec3 vN,vP,vL,vT; out vec2 vUV; flat out vec2 vD;
void main(){
  vec3 T=normalize(iT),R=normalize(cross(T,iU)),U=cross(R,T); mat3 M=mat3(R,U,T);
  vN=normalize(M*(nor/iS)); vP=iP+M*(pos*iS)+vN*uHull; vL=pos; vT=T; vUV=uv; vD=iD; gl_Position=uVP*vec4(vP,1.);
}`;

/* Quitina em traço de anime: placa negra, brilho recortado, margem carmim e brasa
   viva entre as placas. */
const SHELL_FS = `
#define SN 2
in vec3 vN,vP,vL,vT; in vec2 vUV; flat in vec2 vD; out vec4 o; uniform vec3 uCam; uniform float uT,uHull; ${SHADE}
void main(){
  vec3 W=normalize(uCam-vP),N=normalize(vN);
  if(uHull>0.){ if(dot(N,W)>0.) discard; o=vec4(.012,.0,.004,1.); return; }
  if(dot(N,W)<0.) N=-N;
  float a=vUV.x,t=vUV.y*2.-1.,at=abs(t); vec3 R0=normalize(cross(vT,N));
  float hand=vn(vec2(a*9.+vD.x*5.3,t*6.)),fine=vn(vec2(t*34.,a*5.+vD.x*11.));
  float g=(at-.34)/.034; N=normalize(N+R0*sign(t)*g*exp(-g*g)*.8);
  float ndl=dot(N,KEY)+(hand-.5)*.06,nv=max(dot(N,W),0.);
  vec3 c=mix(INK,WINE*.92,ink(.52,ndl)); c=mix(c,vec3(.36,.018,.055),ink(.80,ndl)*.75);
  /* margem lateral serrilhada, como carne aparecendo sob o casco */
  float m=at+(fine-.5)*.16-(1.-a)*.05; float mg=ink(.745,m);
  c=mix(c,mix(WINE*1.15,CRIM,ink(.12,ndl)),mg); c=mix(c,INK,(1.-ink(.028,abs(m-.745)))*.9);
  c=mix(c,CRIM*1.12,ink(.925,a)*(1.-ink(.985,a)));
  c=mix(c,INK*.6,(1.-ink(.40,abs(g)))*.85*(1.-mg));
  /* brilho de verniz: um losango nítido por placa */
  float sp=dot(N,normalize(KEY+W))-abs(a-.50)*.085; c=mix(c,SHINE,ink(.925,sp)*(1.-mg)*.95);
  c=mix(c,vec3(.62,.30,.36),ink(.890,sp)*(1.-ink(.925,sp))*(1.-mg)*.55);
  float pulse=.55+.45*sin(uT*6.-vD.x*.6); float seam=1.-ink(.235+.02*sin(t*9.+vD.x),a);
  c=mix(c,mix(vec3(.78,.02,.04),vec3(1.,.46,.24),pulse*(1.-smoothstep(.12,.22,a))),seam);
  float rim=ink(.66,1.-nv)*ink(.05,dot(N,normalize(vec3(.85,.25,-.2)))); c=mix(c,HOT,rim*.85);
  o=vec4(c*mix(.34,1.,smoothstep(-2.6,.2,vP.z)),1.);
}`;

const HEAD_FS = `
#define SN 2
in vec3 vN,vP,vL,vT; in vec2 vUV; flat in vec2 vD; out vec4 o; uniform vec3 uCam; uniform float uT,uHull; ${SHADE}
void main(){
  vec3 W=normalize(uCam-vP),N=normalize(vN);
  if(uHull>0.){ if(dot(N,W)>0.) discard; o=vec4(.012,.0,.004,1.); return; }
  float hand=vn(vL.xz*5.),fine=vn(vL.xz*vec2(26.,5.)),ax=abs(vL.x);
  float ndl=dot(N,KEY)+(hand-.5)*.22,nv=max(dot(N,W),0.);
  vec3 c=mix(WINE*.8,CRIM*.80,ink(.40,ndl)); c=mix(c,vec3(.82,.06,.10),ink(.84,ndl)*.8);
  /* máscara negra que desce da nuca em ponta e sutura central */
  float mask=ax*1.25+(vL.z+.62)*.62+(fine-.5)*.14; c=mix(INK,c,ink(.36,mask));
  c=mix(c,INK,(1.-ink(.022,ax))*step(vL.z,.72));
  float sp=dot(N,normalize(KEY+W)); c=mix(c,SHINE,ink(.978,sp)*.95);
  /* olhos: fendas acesas sobre esclera negra */
  vec2 e=vec2(ax-.47,vL.z-.36); e=mat2(.80,.60,-.60,.80)*e; float sl=length(e/vec2(.115,.30))+max(e.x,0.)*1.2;
  vec2 e2=vec2(ax-.66,vL.z-.02); float dt=length(e2/vec2(.075,.095));
  if(vL.y>0.){ c=mix(c,vec3(.006,.0,.002),1.-ink(1.,min(sl*.78,dt*.72)));
    c=mix(c,vec3(1.,.07,.07),1.-ink(.66,sl)); c=mix(c,vec3(1.,.80,.62),1.-ink(.27,sl)); c=mix(c,vec3(1.,.10,.08),1.-ink(.72,dt)); }
  float rim=ink(.68,1.-nv)*ink(.05,dot(N,normalize(vec3(.85,.25,-.2)))); c=mix(c,HOT,rim*.85);
  o=vec4(c*mix(.34,1.,smoothstep(-2.6,.2,vP.z)),1.);
}`;

/* Pernas e forcípulas: um tubo por instância, com quadril, joelho, tornozelo e garra. */
const LIMB_VS = `
layout(location=2) in vec2 uv;
layout(location=3) in vec3 iA; layout(location=4) in vec3 iB; layout(location=5) in vec3 iC; layout(location=6) in vec3 iE; layout(location=7) in vec2 iD;
uniform mat4 uVP; uniform float uHull; out vec3 vN,vP; out vec2 vUV; flat out vec2 vD;
void main(){
  float f=uv.x*3.; int k=int(min(floor(f),2.)); float t=f-float(k);
  vec3 P[4]=vec3[4](iA,iB,iC,iE);
  vec3 a=P[k],b=P[k+1],d=normalize(b-a); vec3 pd=k>0?normalize(a-P[k-1]):d, nd=k<2?normalize(P[k+2]-b):d;
  vec3 T=normalize(mix(mix(normalize(pd+d),d,smoothstep(0.,.3,t)),normalize(d+nd),smoothstep(.7,1.,t)));
  vec3 C=mix(a,b,t); bool sick=iD.y<0.;
  if(sick){ float x=uv.x,y=1.-x; C=y*y*y*iA+3.*y*y*x*iB+3.*y*x*x*iC+x*x*x*iE; T=normalize(3.*y*y*(iB-iA)+6.*y*x*(iC-iB)+3.*x*x*(iE-iC)+1e-5); }
  vec3 n=normalize(cross(T,abs(T.z)<.9?vec3(0.,0.,1.):vec3(0.,1.,0.))),m=cross(T,n);
  float joint=(k<2&&!sick)?smoothstep(.62,.93,t)*(1.-smoothstep(.95,1.,t)*.6):0.;
  float r=iD.x*(mix(1.,.10,pow(uv.x,1.15))+joint*.20*(1.-uv.x*.5)); if(uv.x>.999) r=0.;
  float A=uv.y*6.2831853; vec3 D=cos(A)*n+sin(A)*m; vP=C+D*(r+uHull*step(uv.x,.985)); vN=D; vUV=vec2(uv.x,t); vD=iD; gl_Position=uVP*vec4(vP,1.);
}`;
const LIMB_FS = `
#define SN 2
in vec3 vN,vP; in vec2 vUV; flat in vec2 vD; out vec4 o; uniform vec3 uCam; uniform float uHull; ${SHADE}
void main(){
  vec3 W=normalize(uCam-vP),N=normalize(vN); if(uHull>0.){ if(dot(N,W)>0.) discard; o=vec4(.012,.0,.004,1.); return; }
  float u=vUV.x,sick=step(vD.y,-.5),ndl=dot(N,KEY),nv=max(dot(N,W),0.);
  vec3 c=mix(WINE*1.05,CRIM,ink(.10,ndl)); c=mix(c,vec3(.90,.085,.10),ink(.62,ndl));
  c=mix(c,INK,(1.-sick)*step(u,.67)*ink(.90,vUV.y));
  float claw=ink(mix(.735,.60,sick),u+ndl*.05); c=mix(c,mix(INK,vec3(.17,.02,.045),ink(.45,ndl)),claw);
  c=mix(c,SHINE,ink(.955,dot(N,normalize(KEY+W)))*ink(.06,vUV.y)*(1.-ink(.82,vUV.y))*.9);
  float rim=ink(.70,1.-nv)*ink(.1,dot(N,normalize(vec3(.85,.25,-.2)))); c=mix(c,HOT,rim*.7);
  o=vec4(c*mix(.34,1.,smoothstep(-2.6,.2,vP.z)),1.);
}`;

const FEELER_FS = `
#define SN 2
in vec3 vN,vP,vT; in vec2 vUV; out vec4 o; uniform vec3 uCam; uniform float uT,uMode,uHull; ${SHADE}
void main(){
  vec3 N=normalize(vN),W=normalize(uCam-vP); if(uHull>0.){ if(dot(N,W)>0.) discard; o=vec4(.012,.0,.004,1.); return; } vec3 c;
  if(uMode<.5){ float f=fract(vUV.x*17.),ndl=dot(N,KEY); c=mix(WINE,mix(CRIM,WINE*1.3,vUV.x),ink(.15,ndl)); c=mix(c,HOT,ink(.75,ndl)*(1.-vUV.x)*.8); c=mix(c,INK,1.-ink(.16,f)); }
  else { float pulse=.55+.45*sin(uT*6.-vUV.x*16.); c=mix(vec3(.46,.01,.03),vec3(1.,.30,.16),pulse); }
  o=vec4(c*mix(.34,1.,smoothstep(-2.6,.2,vP.z)),1.);
}`;

const CHAIN_FS = `
#define SN 2
in vec3 vN,vP,vL,vT; in vec2 vUV; flat in vec2 vD; out vec4 o; uniform vec3 uCam; ${SHADE}
void main(){
  vec3 N=normalize(vN),W=normalize(uCam-vP); float n=vn(vL.xz*6.+vD.x*3.7),m=vn(vL.yx*22.+vD.x);
  N=normalize(N+(vec3(n,m,n)-.5)*.35); vec3 R=reflect(-W,N); float nv=max(dot(N,W),0.),key=max(dot(N,normalize(vec3(-.45,.75,.62))),0.);
  float rust=smoothstep(.50,.78,n*.65+m*.35); vec3 metal=vec3(.17,.165,.175);
  vec3 c=mix(metal*(.10+key*.75)+env(R)*(.42+.6*pow(1.-nv,4.)),vec3(.16,.030,.014)*(.16+key*1.1)+env(R)*.05,rust);
  o=vec4(tone(c*mix(.30,1.,smoothstep(-3.5,1.2,vP.z))),1.);
}`;

const QUAD_VS = `
layout(location=2) in vec2 uv; uniform mat4 uVP; uniform vec4 uRect; uniform float uZ; out vec3 vP; out vec2 vUV;
void main(){ vP=vec3(uRect.xy+uv*uRect.zw,uZ); vUV=uv; gl_Position=uVP*vec4(vP,1.); }`;
const MOON_FS = `
#define SN 2
in vec3 vP; in vec2 vUV; out vec4 o; uniform float uK,uPx,uT; ${SHADE}
void main(){
  vec2 p=vUV*2.-1.; float r=length(p)*1.35; float R=uK;
  mat2 m=mat2(.7071,.7071,-.7071,.7071); vec2 g=fract(m*gl_FragCoord.xy/uPx)-.5; float dotr=length(g);
  float shade=smoothstep(.75,-1.05,p.y+p.x*.35)*.95+vn(p*3.+uT*.05)*.16;
  float ink=1.-smoothstep(shade*.62-.10,shade*.62,dotr);
  float disc=1.-smoothstep(R-.006,R+.002,r);
  vec3 c=mix(vec3(.80,.012,.045),vec3(.10,.0,.012),ink*step(.02,shade));
  float halo=exp(-max(r-R,0.)*3.6)*.42*step(R,r)*(1.-smoothstep(1.,1.34,r))*uK;
  float ring=(1.-smoothstep(.002,.006,abs(r-R*1.09)))*smoothstep(-.4,.7,sin(atan(p.y,p.x)*2.+1.1));
  float a=max(disc,ring*.9);
  o=vec4(c*disc+vec3(.93,.88,.85)*ring*.9*(1.-disc)+vec3(.62,.01,.03)*halo,min(1.,a+halo*.35));
}`;
const FIG_FS = `
#define SN 2
in vec3 vP; in vec2 vUV; out vec4 o; uniform sampler2D uTex,uMap; uniform float uG,uA,uT; ${SHADE}
void main(){
  vec2 q=vUV; float band=floor(q.y*26.); float j=(h21(vec2(band,floor(uT*18.)))-.5)*uG; q.x+=j*step(.55,h21(vec2(band,floor(uT*14.)+3.)))*.34;
  vec4 c=texture(uTex,q); float r=texture(uTex,q+vec2(.018*uG,0.)).r; c.r=mix(c.r,r,min(uG*2.,1.)*c.a);
  float a=c.a*uA*smoothstep(0.,.20,vUV.y); if(a<.004) discard;
  vec3 col=c.rgb/max(c.a,.01); col*=mix(vec3(.62,.36,.40),vec3(1.),smoothstep(.10,.62,vUV.y));
  col*=1.-.80*texture(uMap,vUV).r;
  o=vec4(col*a,a);
}`;

/* ---------- geometria ---------- */
function plateGeometry() {
    const W = (a) => (0.76 + 0.24 * smooth(0, 0.36, a)) * (1 - 0.07 * smooth(0.82, 1, a));
    return surface(13, 20, (u, v) => {
        const t = v * 2 - 1, at = Math.abs(t), a = Math.min(u / 0.88, 1), rim = clamp((u - 0.88) / 0.12);
        const y = 0.98 * Math.pow(Math.max(0, 1 - Math.pow(at, 2.7)), 0.56) * (0.66 + 0.34 * smooth(0, 0.45, a)) + 0.07 * smooth(0.7, 1, a);
        const spike = Math.pow(at, 6) * smooth(0.30, 1, a);
        return [t * W(a) * (1 + 0.24 * spike), y - rim * 0.16 + spike * 0.10, 0.5 - a * 1.16 - spike * 0.62 + rim * 0.05];
    }, (u, v) => [Math.min(u / 0.88, 1), v]);
}
function headGeometry() {
    return surface(18, 20, (u, v) => {
        const la = (u - 0.5) * Math.PI, lo = v * Math.PI * 2, c = Math.cos(la);
        const z = Math.sin(la), x = c * Math.sin(lo), y = c * Math.cos(lo);
        const nape = smooth(-0.15, -0.72, z), snout = smooth(-0.1, 1, z);
        return [x * (1 - 0.40 * snout) * (1 + 0.34 * nape), y > 0 ? y * (1 - 0.35 * snout) : y * 0.5, z * (1 + 0.16 * snout) - Math.pow(Math.abs(x), 3) * 0.30 * nape];
    });
}
function linkGeometry() {
    const s = 0.34, R = 0.30, r = 0.092;       // elo alongado: meia-reta, raio, espessura
    return surface(20, 7, (u, v) => {
        const p = u * 4; let cx, cz, nx, nz;
        const arc = (th, oz) => { nx = Math.cos(th); nz = Math.sin(th); cx = nx * R; cz = oz + nz * R; };
        if (p < 1) { nx = 1; nz = 0; cx = R; cz = -s + 2 * s * p; }
        else if (p < 2) arc((p - 1) * Math.PI, s);
        else if (p < 3) { nx = -1; nz = 0; cx = -R; cz = s - 2 * s * (p - 2); }
        else arc(Math.PI + (p - 3) * Math.PI, -s);
        const b = -v * Math.PI * 2;
        return [cx + nx * Math.cos(b) * r, Math.sin(b) * r, cz + nz * Math.cos(b) * r];
    });
}

/* ---------- trilho ---------- */
/* `C` é a escala da centopeia: 1 em tela larga, menor em tela estreita para ela caber
   inteira. O trilho é calculado em unidades dela; `C` volta a multiplicar no envio. */
function buildTrack(hw, K, C, slim) {
    const s = K.h / 8.4, X = (x) => K.x + x * s, Y = (y) => K.y + y * s, Z = (z) => z * Math.max(s, 0.75);
    const front = [0, 0.1, 1];
    const inside = (x) => clamp(x, -hw * 0.8, hw * 0.8);
    /* tela em pé: cruza por baixo, enrola no corpo e sai por cima, sobre a lua, sempre dentro do quadro */
    const pts = slim ? [
        [-hw - 9 * C, -0.6, 0.6, ...front], [-hw - 3 * C, -0.9, 0.7, ...front], [-hw * 0.62, -1.7, 0.9, ...front], [-hw * 0.34, -3.0, 1.0, ...front],
        [hw * 0.12, -3.75, 1.2, 0, 0, 1], [inside(X(1.7)), -3.0, 1.2, 0.3, 0, 1], [inside(X(2.35)), Y(-0.9), Z(0.1), 1, 0, 0.1],
        [X(0.4), Y(-0.5), Z(-1.5), 0, 0, -1], [inside(X(-2.35)), Y(0.0), Z(-0.1), -1, 0, 0.1], [X(-0.5), Y(0.05), Z(1.4), -0.1, 0, 1],
        [inside(X(2.2)), Y(0.9), Z(0.6), 1, 0.2, 0.5], [inside(X(1.9)), Y(2.9), Z(-1.1), 0.5, 0.5, -0.8], [X(-0.5), Y(4.1), Z(-0.8), 0, 1, 0.2],
        [-hw * 0.58, 2.3, 0.1, -0.3, 0.3, 1], [-hw * 0.52, 3.4, 0.5, ...front], [hw * 0.05, 3.9, 0.7, ...front], [hw * 0.6, 3.3, 0.8, ...front],
        [hw + 2 * C, 3.0, 0.9, ...front], [hw + 8 * C, 3.2, 0.9, ...front], [hw + 18 * C, 3.4, 0.9, ...front]
    ] : [
        [-hw - 9 * C, -4.6, 0.6, ...front], [-hw - 3 * C, -3.6, 0.7, ...front], [-hw * 0.72, -1.5, 0.9, ...front],
        [Math.min(-hw * 0.34, X(-4.6)), -0.6, 0.8, ...front], [Math.min(-hw * 0.06, X(-3.5)), -2.8, 0.7, ...front],
        [X(-1.9), Y(-2.9), Z(1.25), -0.25, 0, 1], [X(0.5), Y(-2.1), Z(1.6), 0.1, 0, 1], [X(2.35), Y(-1.2), Z(0.25), 1, 0, 0.1],
        [X(0.4), Y(-0.6), Z(-1.5), 0, 0, -1], [X(-2.35), Y(0.0), Z(-0.1), -1, 0, 0.1], [X(-0.5), Y(0.15), Z(1.55), -0.1, 0, 1],
        [X(2.2), Y(1.0), Z(0.6), 1, 0.2, 0.5], [X(1.9), Y(2.9), Z(-1.1), 0.5, 0.5, -0.8], [X(-0.6), Y(4.2), Z(-0.9), 0, 1, 0],
        [X(-2.9), Y(3.5), Z(0.9), -0.4, 0.5, 1], [X(-4.6), Y(1.7), 2.6, 0, 0.2, 1],
        [Math.min(-hw * 0.45, X(-5)), 0.0, 4.6 * C, 0, 0.3, 1], [-hw * 1.1, -2.0, 6.6 * C, 0, 0.3, 1], [-hw - 6 * C, -4.5, 8.2 * C, 0, 0.3, 1], [-hw - 16 * C, -7, 9 * C, 0, 0.3, 1]
    ];
    for (const q of pts) { q[0] /= C; q[1] /= C; q[2] /= C; }
    const M = 900, pos = [], arc = [0], up = [];
    for (let i = 0; i <= M; i++) {
        const q = spline(pts, i / M, []); pos.push([q[0], q[1], q[2]]); up.push(V.norm([q[3], q[4], q[5]]));
        if (i) arc.push(arc[i - 1] + Math.hypot(...V.sub(pos[i], pos[i - 1])));
    }
    const total = arc[M];
    let hint = 0;
    function at(d) {
        if (d <= 0) return frame(0, 0, d);
        if (d >= total) return frame(M - 1, 1, d - total);
        let i = hint; if (arc[i] > d || arc[i + 1] < d) { let lo = 0, hi = M; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (arc[m] <= d) lo = m; else hi = m; } i = lo; }
        hint = i; return frame(i, (d - arc[i]) / (arc[i + 1] - arc[i] || 1), 0);
    }
    function frame(i, t, extra) {
        const a = pos[i], b = pos[i + 1], T = V.norm(V.sub(pos[Math.min(i + 3, M)], pos[Math.max(i - 2, 0)]));
        const p = V.add(V.mix(a, b, t), T, extra);
        let U = V.mix(up[i], up[i + 1], t); U = V.norm(V.add(U, T, -V.dot(U, T)));
        return { p, T, U, R: V.cross(T, U) };
    }
    return { at, total };
}

const SHADERS = {
    shell: [INST_VS, SHELL_FS], skull: [INST_VS, HEAD_FS], chain: [INST_VS, CHAIN_FS], limbP: [LIMB_VS, LIMB_FS],
    feeler: [TUBE_VS, FEELER_FS], moon: [QUAD_VS, MOON_FS], fig: [QUAD_VS, FIG_FS]
}, CAST = { count: SN, w: 208, h: 256 };

export async function createRitual(canvas, figure, fx) {
    const ahead = context(canvas); if (ahead) await compile(ahead, [...Object.values(SHADERS), shadowSource(CAST)]);
    const stage = new Stage(canvas, (gl) => {
        const quad = { uv: [0, 0, 1, 0, 0, 1, 1, 1], idx: [0, 1, 2, 2, 1, 3] }, rig = [3, 3, 3, 3, 2];
        const limb = surface(24, 7, (u, v) => [u, v, 0]);
        return {
            ...Object.fromEntries(Object.entries(SHADERS).map(([k, src]) => [k, program(gl, ...src)])),
            plates: mesh(gl, plateGeometry(), rig, SEG), head: mesh(gl, headGeometry(), rig, 1), links: mesh(gl, linkGeometry(), rig, MAXLINK),
            limbs: mesh(gl, { uv: limb.uv, idx: limb.idx }, [3, 3, 3, 3, 2], LEGS * 2 + 4), tube: tubeMesh(gl, 60, 8), quad: mesh(gl, quad),
            map: shadowMap(gl, CAST), tex: figure.naturalWidth ? texture(gl, figure) : null
        };
    }, { watch: false, budget: 1.7e6 });
    if (!stage.gl) return null;

    const P = new Float32Array(TUBE_N * 4), N = new Float32Array(TUBE_N * 3), shadow = new Float32Array(SN * 4);
    let running = false, t = 0, track = null, layout = null, onEnd = null;

    function plan() {
        const aspect = stage.box[0] / stage.box[1], hw = H / 2 * aspect, slim = aspect < 0.9;
        const h = slim ? 6.9 : Math.min(8.7, H * 0.87), w = h * 684 / 825;
        const K = { h, w, x: slim ? hw - w * 0.42 : hw - w * 0.5 - Math.min(0.5, hw * 0.05), y: -5 + h / 2 };
        const C = clamp(0.30 + 0.105 * hw, 0.52, 1);
        layout = { aspect, hw, K, slim, C }; track = buildTrack(hw, K, C, slim);
    }

    const legData = (o, a, b, c, e, r, k) => { const d = stage.res.limbs.data; d.set(a, o); d.set(b, o + 3); d.set(c, o + 6); d.set(e, o + 9); d[o + 12] = r; for (let i = 0; i < 13; i++) d[o + i] *= layout.C; d[o + 13] = k; };

    function centipede(head) {
        const C = layout.C, { plates, limbs, head: hd } = stage.res, F = plates.floats, G = limbs.floats, amp = fx.amp;
        const spine = [];
        for (let i = 0; i <= SEG; i++) {
            const s = head - (i + 0.9) * PITCH, f = track.at(s), wob = Math.sin(t * 7 - i * 0.55) * 0.055 * (0.3 + i / SEG) * (0.4 + 0.6 * amp);
            f.p = V.add(f.p, f.R, wob); f.s = s; spine.push(f);
        }
        const H0 = track.at(head); H0.p = V.add(H0.p, H0.R, Math.sin(t * 5.2) * 0.06);
        const size = (i) => { const u = i / SEG; return (0.80 + 0.20 * smooth(0, 0.16, u)) * (1 - 0.46 * smooth(0.55, 1, u)); };

        for (let i = 0; i < SEG; i++) {
            const f = spine[i], prev = i ? spine[i - 1].p : H0.p, T = V.norm(V.sub(prev, spine[i + 1].p)), k = size(i), long = i % 2 ? 1.10 : 0.90;
            const p = V.add(f.p, f.U, 0.02 * k), o = i * F, d = plates.data;
            d.set(p, o); d.set(T, o + 3); d.set(f.U, o + 6); d[o + 9] = 0.40 * k; d[o + 10] = 0.215 * k; d[o + 11] = PITCH * long * 1.06; d[o + 12] = i; d[o + 13] = 0;
            for (const j of [0, 1, 2, 9, 10, 11]) d[o + j] *= C;
        }
        plates.upload(SEG);
        hd.data.set([...V.add(H0.p, H0.U, 0.03), ...H0.T, ...H0.U, 0.40, 0.19, 0.56, 0, 1]); for (const j of [0, 1, 2, 9, 10, 11]) hd.data[j] *= C;
        hd.upload(1);

        /* pernas: apoio (pé parado no mundo) em 62% do ciclo, lançamento no resto */
        const stride = 1.35, duty = 0.62; let n = 0;
        for (let i = 0; i < LEGS; i++) {
            const f = spine[i + 1], k = size(i + 1), lean = 0.26 - 0.62 * (i / LEGS);
            for (const side of [-1, 1]) {
                const off = i * 0.135 + (side > 0 ? 0.5 : 0), q = f.s / stride + off, c = Math.floor(q), ph = q - c;
                const stand = (m) => (m + duty / 2 - off) * stride + lean;
                let foot, lift = 0;
                const plant = (m) => { const g = track.at(stand(m)); return V.add(V.add(g.p, g.R, side * 1.24 * k), g.U, -0.22); };
                if (ph < duty) foot = plant(c);
                else { const e = smooth(0, 1, (ph - duty) / (1 - duty)); foot = V.mix(plant(c), plant(c + 1), e); lift = Math.sin(e * Math.PI) * 0.26; }
                foot = V.add(foot, f.U, lift);
                const hip = V.add(V.add(f.p, f.R, side * 0.30 * k), f.U, -0.02);
                let dir = V.sub(foot, hip); const len = Math.hypot(...dir), max = 1.52 * k; if (len > max) { dir = V.add([0, 0, 0], dir, max / len); foot = V.add(hip, dir); }
                const knee = V.add(V.add(V.add(hip, dir, 0.34), f.U, 0.30 * k), f.R, side * 0.06), ankle = V.add(V.add(V.add(hip, dir, 0.76), f.U, 0.15 * k + lift * 0.2), f.R, side * 0.07);
                legData(n++ * G, hip, knee, ankle, foot, 0.062 * k, i);
            }
        }
        /* último par: longo, arrastado e aberto em pinça */
        const tail = spine[SEG], tk = size(SEG), bk = V.add([0, 0, 0], tail.T, -1);
        for (const side of [-1, 1]) {
            const sw = Math.sin(t * 3.1 + side) * 0.10, a = V.add(tail.p, tail.R, side * 0.12), g = (b, r, u) => V.add(V.add(V.add(a, bk, b), tail.R, side * r + sw * b), tail.U, u);
            legData(n++ * G, a, g(0.55, 0.75, 0.22), g(1.35, 0.85, 0.12), g(2.10, 0.10 + 0.14 * Math.sin(t * 2.3), -0.06), 0.125 * tk, -1);
        }
        /* forcípulas: mordem no ritmo do avanço */
        const bite = 0.5 + 0.5 * Math.sin(t * 6.5);
        for (const side of [-1, 1]) {
            const g = (z, r, u) => V.add(V.add(V.add(H0.p, H0.T, z), H0.R, side * r), H0.U, u);
            legData(n++ * G, g(-0.30, 0.26, -0.10), g(0.10, 0.92 + 0.12 * bite, -0.08), g(0.86, 0.66 + 0.22 * bite, -0.12), g(1.10, 0.02 + 0.20 * bite, -0.14), 0.135, -1);
        }
        limbs.upload(n);

        for (let i = 0; i < SN; i++) { const f = i ? spine[Math.min(i - 1, SEG)] : H0; shadow.set(f.p, i * 4); shadow[i * 4 + 3] = 0.44 * size(Math.max(i - 1, 0)); for (let j = 0; j < 4; j++) shadow[i * 4 + j] *= C; }
        return { spine, H0, n, size };
    }

    function chains(open, shut) {
        const { links } = stage.res, { hw, K } = layout, F = links.floats, d = links.data;
        const hub = (x, y, z = -0.55) => [K.x + x * K.h / 8.4, K.y + y * K.h / 8.4, z];
        const list = [
            [[-hw - 1.6, 6.4, -1.6], hub(-1.0, -0.4), 0.5, 0.00], [[hw + 1.6, 6.2, -1.2], hub(1.3, 0.6), 0.25, 0.10],
            [[-hw - 1.6, -3.4, -1.4], hub(-1.2, -1.6), 0.7, 0.18], [[hw * 0.10, 7.0, -2.2], hub(0.0, 0.2, -0.8), 0.3, 0.07],
            [[-hw * 0.35, 6.8, 2.6], [-hw - 2.2, -1.2, 3.2], 0.5, 0.14]
        ];
        let n = 0;
        list.forEach(([A, B, sag, delay], c) => {
            const e = clamp((open - delay) / 0.55), k = 1 - Math.pow(1 - e, 4), out = clamp((shut - delay * 1.4) / 0.9), full = Math.hypot(...V.sub(B, A));
            const reach = k * (1 - out * out * 0.98); if (reach < 0.02) return;
            const wob = Math.exp(-Math.max(0, open - delay - 0.35) * 2.6) * 0.75 * fx.amp + 0.05 + out * 0.8;
            const at = (u) => {
                const p = V.mix(A, B, u), b = Math.sin(Math.PI * Math.min(u / reach, 1));
                p[1] -= b * (sag * 0.55 + out * 2.8) + b * Math.sin(t * 17 + c * 2 - u * 9) * wob * 0.34; p[0] += b * Math.cos(t * 13 + c + u * 7) * wob * 0.16; p[2] += b * Math.sin(t * 11 + c) * wob * 0.4;
                return p;
            };
            const count = Math.min(Math.floor(full * reach / LINK), 58);
            for (let i = 0; i < count && n < MAXLINK; i++) {
                const u = reach - i * LINK / full, p = at(u), T = V.norm(V.sub(at(u + 0.012), at(u - 0.012))), s = V.norm(V.cross(T, [0.13, 0.2, 1])), U = i % 2 ? s : V.cross(T, s), o = n++ * F;
                d.set(p, o); d.set(T, o + 3); d.set(U, o + 6); d[o + 9] = d[o + 10] = 0.46; d[o + 11] = 0.46; d[o + 12] = i + c * 9; d[o + 13] = 0;
            }
        });
        links.upload(n); return n;
    }

    function feeler(prog, points, radius, mode) {
        const gl = stage.gl, tmp = [];
        for (let i = 0; i < TUBE_N; i++) { const v = i / (TUBE_N - 1); spline(points, v, tmp); P[i * 4] = tmp[0]; P[i * 4 + 1] = tmp[1]; P[i * 4 + 2] = tmp[2]; P[i * 4 + 3] = radius(v); }
        for (let i = 0; i < TUBE_N * 4; i++) P[i] *= layout.C;
        transport(P, N); gl.uniform4fv(prog.uP, P); gl.uniform3fv(prog.uN, N); gl.uniform1f(prog.uMode, mode); stage.res.tube.draw();
        if (!mode) { gl.uniform1f(prog.uHull, 0.02 * layout.C); stage.res.tube.draw(); gl.uniform1f(prog.uHull, 0); }
    }

    const api = {
        stage,
        get running() { return running; },
        start(cb) {
            if (!stage.ok || running) return false;
            if (!stage.res.tex && figure.naturalWidth) stage.res.tex = texture(stage.gl, figure);
            stage.box = [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight];
            plan(); t = 0; running = true; onEnd = cb; return true;
        },
        /** Compila e desenha um quadro invisível: o primeiro clique não engasga. */
        warm() { if (!stage.ok || running) return; plan(); running = true; t = 3; api.frame(0); running = false; stage.begin(); },
        frame(dt) {
            if (!running || !stage.ok) return;
            const gl = stage.gl, R = stage.res; t += dt;
            if (t >= DURATION) { running = false; stage.begin(); onEnd?.(); return; }
            const was = layout.aspect; stage.begin(); if (Math.abs(was - stage.box[0] / stage.box[1]) > 0.01) plan();
            const { hw, K, aspect, slim } = layout, amp = fx.amp;

            /* câmera: aproxima de leve e treme no impacto das correntes */
            const kick = Math.exp(-Math.max(0, t - 0.42) * 6) * (t > 0.42 ? 1 : 0) * 0.16 * amp, drift = Math.sin(t * 0.7) * 0.45 * amp;
            const eye = [drift + Math.sin(t * 61) * kick, 0.25 * amp + Math.cos(t * 53) * kick, -0.9 * smooth(0.6, 5.5, t) * amp];
            const cam = camera(aspect, H, eye, [drift * 0.35, 0, 0]);
            const common = (u) => { gl.uniformMatrix4fv(u.uVP, false, cam.vp); if (u.uCam) gl.uniform3fv(u.uCam, cam.eye); if (u.uT) gl.uniform1f(u.uT, t); return u; };

            const run = clamp((t - 0.45) / 7.6), body = SEG * PITCH, head = 7 + (track.total - 7 + body * 0.35) * (run * 0.86 + 0.14 * run * run * run);
            const c = centipede(head);
            const shut = Math.max(0, t - 6.3), leave = smooth(6.45, 7.45, t), came = 1 - Math.pow(1 - clamp((t - 0.35) / 0.95), 4);
            const figX = K.x - K.w / 2 + (1 - came) * (K.w + 1.5) + leave * leave * (K.w + 2);
            R.map.render([figX, -5.05, K.w, K.h], shadow); stage.begin();
            let u;
            /* lua */
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
            const mr = slim ? 5.0 : 6.6, mx = K.x - (slim ? 0.3 : 1.7);
            u = common(R.moon.use()); gl.uniform4f(u.uRect, mx - mr, 0.5 - mr, mr * 2, mr * 2); gl.uniform1f(u.uZ, -4);
            gl.uniform1f(u.uK, Math.max(0.001, (1 - Math.pow(1 - clamp((t - 0.1) / 0.9), 4)) * (1 - smooth(6.7, 7.6, t)))); gl.uniform1f(u.uPx, Math.max(4, stage.h / 150)); R.quad.draw();

            /* centopeia: arranca, percorre e acelera na saída */
            gl.disable(gl.BLEND); gl.depthMask(true);
            /* cada peça é desenhada duas vezes: corpo e contorno de tinta (casco invertido) */
            const inked = (u, draw, w = 0.026) => { gl.uniform1f(u.uHull, 0); draw(); gl.uniform1f(u.uHull, w * layout.C); draw(); };
            u = common(R.shell.use()); inked(u, () => R.plates.draw(SEG));
            u = common(R.skull.use()); inked(u, () => R.head.draw(1));
            u = common(R.limbP.use()); inked(u, () => R.limbs.draw(c.n), 0.022);
            u = common(R.feeler.use()); gl.uniform1f(u.uHull, 0); gl.uniform1f(u.uRidge, 0); gl.uniform1f(u.uFlat, 0.62);
            feeler(u, [c.H0.p, ...c.spine.map((f) => V.add(f.p, f.U, -0.02))], (v) => 0.29 * c.size(v * SEG), 1);
            gl.uniform1f(u.uFlat, 1);
            for (const side of [-1, 1]) {
                const g = (z, r, up) => V.add(V.add(V.add(c.H0.p, c.H0.T, z), c.H0.R, side * r), c.H0.U, up), a = Math.sin(t * 5 + side * 1.3), b = Math.sin(t * 3.7 + side * 2.1);
                feeler(u, [g(0.42, 0.13, 0.06), g(0.74, 0.32, 0.24), g(1.05, 0.66 + a * 0.10, 0.30 + b * 0.08), g(1.55, 1.02 + a * 0.22, 0.20 + b * 0.18), g(1.95, 1.50 + a * 0.36, 0.02 + b * 0.24)], (v) => 0.052 * (1 - v * 0.72), 0);
            }

            const links = chains(t - 0.05, shut);
            if (links) { u = common(R.chain.use()); gl.uniform1f(u.uHull, 0); R.links.draw(links); }

            /* Kaneki por último: a transparência cobre o que ficou atrás, a profundidade preserva o que está na frente */
            if (R.tex) {
                gl.enable(gl.BLEND); gl.depthMask(false);
                const pulse = (a, d) => (t > a && t < a + d ? 1 : 0), glitch = (pulse(0.5, 0.55) + pulse(3.1, 0.22) * 0.7 + pulse(6.35, 0.35)) * (amp > 0.6 ? 1 : 0);
                u = common(R.fig.use()); gl.uniform4f(u.uRect, figX, -5.05, K.w, K.h); gl.uniform1f(u.uZ, 0); gl.uniform1f(u.uA, came * (1 - leave)); gl.uniform1f(u.uG, glitch);
                R.map.bind(u.uMap); gl.bindTexture(gl.TEXTURE_2D, R.tex); R.quad.draw();
            }
        }
    };
    /* congelar num instante: usado nos testes visuais */
    api.seek = (s) => { if (!running) { plan(); running = true; } t = s; api.frame(0); };
    return api;
}
