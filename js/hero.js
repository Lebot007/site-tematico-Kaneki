/* Topo: quatro tentáculos rinkaku atravessam as letras do nome.
   As letras viram um plano dentro da mesma cena, por isso a kagune passa por trás
   e pela frente delas de verdade, com sombra de contato. O <h2> continua no HTML. */
import { V, SHADE, Stage, TUBE_N, TUBE_VS, camera, clamp, mesh, program, smooth, spline, texture, transport, tubeMesh, shadowMap } from './gl.js';

const SN = 48, PER = 12;   // 4 tentáculos x 12 amostras para a sombra

/* Pontos de controle: x em meias-larguras do nome, y em alturas da letra, z em alturas. */
const ARMS = [
    { r: 1.0, ph: 0.0, p: [[0.10, -2.7, -1.5], [-0.24, -1.2, -1.3], [-0.56, 0.35, -0.95], [-0.86, 1.02, -0.15], [-0.80, 0.52, 0.62], [-0.60, -0.10, 0.72], [-0.66, -0.80, 0.42]] },
    { r: 0.92, ph: 1.9, p: [[0.12, -2.7, -1.6], [0.30, -1.1, -1.4], [0.26, 0.50, -1.0], [0.08, 1.16, -0.1], [-0.13, 0.66, 0.62], [-0.10, -0.12, 0.66], [0.06, -0.74, 0.30]] },
    { r: 1.05, ph: 3.6, p: [[0.16, -2.7, -1.5], [0.60, -1.3, -1.3], [1.00, -0.25, -0.8], [1.12, 0.85, -0.2], [0.88, 1.06, 0.5], [0.66, 0.42, 0.72], [0.78, -0.42, 0.5]] },
    { r: 0.86, ph: 5.1, p: [[0.06, -2.7, -1.8], [-0.48, -1.75, -1.6], [-1.02, -1.15, -1.1], [-1.24, -0.25, -0.6], [-1.10, 0.75, -0.5], [-1.22, 1.55, -0.7]] }
];

const ARM_FS = `
#define SN ${SN}
in vec3 vN,vP,vT; in vec2 vUV; out vec4 o;
uniform vec3 uCam; uniform float uT,uS,uH,uRings,uHull; ${SHADE}
void main(){
  vec3 N=normalize(vN),T=normalize(vT),W=normalize(uCam-vP); float a=smoothstep(0.,uH*.16,gl_FragCoord.y);
  float far=mix(.30,1.,smoothstep(-1.5*uS,.1*uS,vP.z));
  if(uHull>0.){ if(dot(N,W)>0.) discard; o=vec4(vec3(.012,.0,.004)*a,a); return; }
  float u=vUV.x,k=abs(fract(vUV.y+.5)-.5)*2.; float s=u*uRings-k*.62,f=fract(s),id=floor(s);
  float hand=vn(vec2(u*150.,vUV.y*26.)),grain=vn(vec2(u*420.,vUV.y*70.));
  N=normalize(N+T*(f-.40)*.75);
  float ndl=dot(N,KEY)+(hand-.5)*.34,nv=max(dot(N,W),0.);
  float tip=smoothstep(.66,.90,u+(hand-.5)*.10);
  vec3 lo=mix(WINE*.72,INK,tip),mid=mix(CRIM*.74,WINE,tip),hi=mix(vec3(.80,.055,.095),CRIM*.8,tip);
  vec3 c=mix(lo,mid,ink(.18,ndl)); c=mix(c,hi,ink(.63,ndl)*ink(.34,f));
  c=mix(c,lo*.55,ink(.80,f+(grain-.5)*.16)*.85);
  c=mix(c,INK,1.-ink(.075,f));
  float pulse=.5+.5*sin(uT*2.2-u*14.);
  c+=vec3(1.,.10,.08)*smoothstep(.17,.075,f)*ink(.075,f)*(.35+.65*pulse)*(1.-tip);
  float sp=dot(N,normalize(KEY+W)); c=mix(c,SHINE,ink(.968,sp)*ink(.22,f)*(1.-ink(.70,f))*.92);
  float rim=ink(.70,1.-nv)*ink(.10,dot(N,normalize(vec3(.9,.1,-.3)))); c=mix(c,HOT,rim*.9);
  o=vec4(c*far*a,a);
}`;

const WORD_VS = `
layout(location=2) in vec2 uv; uniform mat4 uVP; uniform vec4 uRect; out vec3 vP; out vec2 vUV;
void main(){ vP=vec3(uRect.xy+uv*uRect.zw,0.); vUV=uv; gl_Position=uVP*vec4(vP,1.); }`;
const WORD_FS = `
#define SN 2
in vec3 vP; in vec2 vUV; out vec4 o;
uniform sampler2D uTex,uMap; uniform vec4 uRect; uniform float uS; ${SHADE}
void main(){
  float a=texture(uTex,vUV).a; if(a<.004) discard;
  float y=vUV.y; vec3 c=mix(vec3(.60,.545,.52),vec3(.93,.90,.87),smoothstep(.12,.72,y));
  c*=.965+.05*vn(vP.xy/uS*vec2(150.,9.));
  vec2 m=texture(uMap,vUV).rg; float glow=m.g;
  c=mix(c,c*vec3(1.,.10,.10),glow*.55);
  c*=1.-.86*m.r;
  o=vec4(pow(c,vec3(1./1.15))*a,a);
}`;

const ASH_VS = `
layout(location=2) in vec2 uv; layout(location=3) in vec4 iD;
uniform mat4 uVP; uniform vec3 uBox; uniform float uT,uS; out vec2 vQ; out float vA;
void main(){
  float y=fract(iD.y+uT*(.010+iD.w*.020)); float z=(iD.z-.35)*2.6*uS;
  vec3 p=vec3((iD.x*2.-1.+sin(uT*(.2+iD.w*.4)+iD.z*40.)*.05)*uBox.x*1.15,(y*2.-1.)*uBox.y*1.15,z);
  float r=uS*(.006+.020*iD.w*iD.w), A=uT*(.4+iD.w)+iD.x*9.; vec2 q=uv*2.-1.; q.y*=.45+.5*abs(sin(A*1.3));
  vQ=uv*2.-1.; vA=sin(3.14159*y)*(.35+.65*iD.w);
  gl_Position=uVP*vec4(p+vec3(mat2(cos(A),sin(A),-sin(A),cos(A))*q*r,0.),1.);
}`;
const ASH_FS = `in vec2 vQ; in float vA; out vec4 o; void main(){ float d=1.-smoothstep(.55,1.,length(vQ)); float a=d*vA; o=vec4(vec3(.95,.10,.07)*a,a*.8); }`;

export function createHero(canvas, title, fx) {
    const ASH = 64;
    const stage = new Stage(canvas, (gl) => {
        const quad = { uv: [0, 0, 1, 0, 0, 1, 1, 1], idx: [0, 1, 2, 2, 1, 3] };
        const ash = mesh(gl, quad, [4], ASH);
        for (let i = 0; i < ASH * 4; i++) ash.data[i] = Math.random();
        ash.upload(ASH);
        return {
            arm: program(gl, TUBE_VS, ARM_FS), word: program(gl, WORD_VS, WORD_FS), dust: program(gl, ASH_VS, ASH_FS),
            map: shadowMap(gl, { count: SN, step: PER, glow: true, w: 384, h: 160 }), tube: tubeMesh(gl, 210, 14), plane: mesh(gl, quad), ash, tex: null
        };
    });
    if (!stage.gl) return null;

    const P = ARMS.map(() => new Float32Array(TUBE_N * 4)), N = ARMS.map(() => new Float32Array(TUBE_N * 3));
    const shadow = new Float32Array(SN * 4), tmp = [];
    const state = { grow: 0, scroll: 0 }, ptr = { x: 0, y: 0, sx: 0, sy: 0 };
    let word = null, dirty = true, t = 0;

    /* Rasteriza o nome com a mesma fonte, tamanho e posição do <h2>. */
    function raster() {
        const cs = getComputedStyle(title), fs = parseFloat(cs.fontSize), box = title.getBoundingClientRect(), host = canvas.getBoundingClientRect();
        const pad = fs * 0.12, dpr = Math.min(devicePixelRatio || 1, 2), cv = document.createElement('canvas');
        const w = box.width + pad * 2, h = box.height + pad * 2, k = Math.min(dpr, 3000 / w);
        cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
        const c = cv.getContext('2d'); c.scale(k, k);
        c.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`; c.fillStyle = '#fff';
        if ('letterSpacing' in c) c.letterSpacing = cs.letterSpacing;
        const m = c.measureText(title.textContent), asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
        c.fillText(title.textContent, pad, pad + (box.height - asc - desc) / 2 + asc);
        stage.res.tex = texture(stage.gl, cv, stage.res.tex);
        const W = host.width / 100, H = host.height / 100;
        word = {
            fs: fs / 100, W, H,
            cx: (box.left + box.width / 2 - host.left) / 100 - W / 2, cy: H / 2 - (box.top + box.height / 2 - host.top) / 100,
            hw: box.width / 200, rect: [(box.left - pad - host.left) / 100 - W / 2, H / 2 - (box.bottom + pad - host.top) / 100, w / 100, h / 100]
        };
        dirty = false;
    }

    function pose() {
        const amp = fx.amp, s = word.fs;
        ARMS.forEach((arm, k) => {
            const p = P[k], g = clamp(state.grow * 1.25 - k * 0.08);
            const reach = g * (1 - state.scroll * 0.55);
            for (let i = 0; i < TUBE_N; i++) {
                const v = i / (TUBE_N - 1), u = v * reach; spline(arm.p, u, tmp);
                const w = u * u, a = arm.ph;
                let x = word.cx + tmp[0] * word.hw, y = word.cy + tmp[1] * s * 0.78, z = tmp[2] * s;
                x += (Math.sin(t * 0.72 + a + u * 4.2) * 0.115 + Math.sin(t * 1.31 + a * 2 + u * 7) * 0.035) * s * w * amp;
                y += (Math.cos(t * 0.63 + a * 1.4 + u * 3.6) * 0.10 + Math.sin(t * 1.13 + a + u * 8) * 0.03) * s * w * amp;
                z += Math.sin(t * 0.81 + a + u * 3) * 0.10 * s * w * amp;
                x += ptr.sx * 0.20 * s * w * amp; y += ptr.sy * 0.16 * s * w * amp;
                z += state.scroll * s * 1.6 * w; y += state.scroll * s * 0.5 * w;
                p[i * 4] = x; p[i * 4 + 1] = y; p[i * 4 + 2] = z;
                p[i * 4 + 3] = arm.r * s * 0.098 * Math.pow(1 - v, 0.62) * (1 + 0.16 * Math.sin(v * 9 + a - t * 0.9 * amp)) * smooth(0, 0.12, g) + 0.001;
            }
            transport(p, N[k]);
            for (let i = 0; i < PER; i++) {
                const j = Math.round((0.12 + 0.88 * i / (PER - 1)) * (TUBE_N - 1)) * 4, o = (k * PER + i) * 4;
                shadow[o] = p[j]; shadow[o + 1] = p[j + 1]; shadow[o + 2] = p[j + 2]; shadow[o + 3] = p[j + 3];
            }
        });
    }

    canvas.addEventListener('gl:ready', () => { dirty = true; });
    return {
        stage, state, ptr,
        refresh() { dirty = true; },
        frame(dt) {
            if (!stage.ok || !stage.visible) return;
            const gl = stage.gl;
            if (stage.begin() || dirty) raster();
            t += dt * (0.45 + 0.55 * fx.amp);
            const k = 1 - Math.exp(-dt * 3.2);
            ptr.sx += (ptr.x - ptr.sx) * k; ptr.sy += (ptr.y - ptr.sy) * k;
            pose();
            const cam = camera(word.W / word.H, word.H, [ptr.sx * 0.55 * fx.amp, ptr.sy * 0.35 * fx.amp, 0], [0, 0, 0]);
            const { arm, word: wp, dust, tube, plane, ash, tex, map } = stage.res;
            map.render(word.rect, shadow, word.fs); stage.begin();

            let u = arm.use();
            gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uCam, cam.eye);
            gl.uniform1f(u.uT, t); gl.uniform1f(u.uFlat, 0.8); gl.uniform1f(u.uS, word.fs); gl.uniform1f(u.uH, stage.h);
            gl.uniform1f(u.uRings, 30); gl.uniform1f(u.uRidge, 0.24);
            ARMS.forEach((_, i) => {
                gl.uniform4fv(u.uP, P[i]); gl.uniform3fv(u.uN, N[i]);
                gl.uniform1f(u.uHull, 0); tube.draw(); gl.uniform1f(u.uHull, word.fs * 0.0085); tube.draw();
            });

            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
            u = wp.use();
            gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform4fv(u.uRect, word.rect); map.bind(u.uMap); gl.uniform1f(u.uS, word.fs);
            gl.bindTexture(gl.TEXTURE_2D, tex); plane.draw();

            u = dust.use();
            gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3f(u.uBox, word.W / 2, word.H / 2, 1); gl.uniform1f(u.uT, t); gl.uniform1f(u.uS, word.fs);
            ash.draw(Math.round(ASH * (0.35 + 0.65 * fx.amp)));
        }
    };
}
