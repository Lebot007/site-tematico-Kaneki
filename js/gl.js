/* Mini motor WebGL2 do site. Sem dependências: só o que as três cenas usam
   (kagune do topo, higanbana e o ritual do 1000-7). */

export const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    add: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Catmull-Rom entre pontos de qualquer dimensão. u em 0..1. */
export function spline(pts, u, out = []) {
    const n = pts.length - 1, f = clamp(u) * n, i = Math.min(Math.floor(f), n - 1), t = f - i;
    const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, n)];
    const t2 = t * t, t3 = t2 * t;
    for (let k = 0; k < b.length; k++) {
        out[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
    }
    return out;
}

/** Projeção * visão. Em z = 0 a altura visível é exatamente `h` unidades. */
export function camera(aspect, h, eye, target, fov = 0.61) {
    const dist = h / 2 / Math.tan(fov / 2);
    const e = [eye[0], eye[1], dist + (eye[2] || 0)];
    const z = V.norm(V.sub(e, target)), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x);
    const f = 1 / Math.tan(fov / 2), near = dist * 0.12, far = dist * 3, q = 1 / (near - far);
    const p0 = f / aspect, p10 = (far + near) * q, p14 = 2 * far * near * q;
    const vt = [-V.dot(x, e), -V.dot(y, e), -V.dot(z, e)];
    const vp = new Float32Array([
        p0 * x[0], f * y[0], p10 * z[0], -z[0],
        p0 * x[1], f * y[1], p10 * z[1], -z[1],
        p0 * x[2], f * y[2], p10 * z[2], -z[2],
        p0 * vt[0], f * vt[1], p10 * vt[2] + p14, -vt[2]
    ]);
    return { vp, eye: e, dist };
}

/** Luz, ruído e tom compartilhados: é o que faz as três cenas parecerem um mundo só. */
export const SHADE = `
vec3 env(vec3 r){
  float soft = smoothstep(.25,.95,r.y);
  float strip = smoothstep(.80,.97,dot(r,normalize(vec3(-.62,.34,.70))));
  float back = smoothstep(.05,.95,dot(r,normalize(vec3(.85,-.05,-.35))));
  return vec3(.86,.84,.92)*(soft*.42+strip*1.5)+vec3(1.,.045,.035)*back*1.7+vec3(.030,.004,.009);
}
vec3 tone(vec3 c){
  c=max(c,vec3(0.)); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  return pow(clamp(c,0.,1.),vec3(1./2.2));
}
/* traço de anime: degrau com borda suavizada pelo próprio pixel */
float ink(float th,float x){ float w=max(fwidth(x),1e-4)*.9; return smoothstep(th-w,th+w,x); }
const vec3 KEY=vec3(-.424,.707,.566), INK=vec3(.030,.004,.012), WINE=vec3(.205,.010,.038), CRIM=vec3(.660,.030,.080), HOT=vec3(1.,.205,.190), SHINE=vec3(1.,.86,.86);
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
/* sombra de contato: distância até a espinha dorsal, deslocada pela luz conforme a altura */
float contact(vec3 p, vec4 s[SN], int stepN){
  float o=0.;
  for(int i=0;i<SN-1;i++){
    if((i+1)%stepN==0) continue;
    vec4 a=s[i],b=s[i+1]; float za=a.z-p.z,zb=b.z-p.z;
    if(za<0.&&zb<0.) continue;
    vec2 A=a.xy+vec2(.42,-.55)*za,B=b.xy+vec2(.42,-.55)*zb,d=B-A,q=p.xy-A;
    float t=clamp(dot(q,d)/max(dot(d,d),1e-5),0.,1.),z=max(mix(za,zb,t),0.),r=mix(a.w,b.w,t);
    o=max(o,(1.-smoothstep(r*.35,r*1.15+z*.55+.02,length(q-d*t)))*smoothstep(0.,.06,z)/(1.+z*.55));
  }
  return o;
}`;

const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';

function link(gl, vs, fs) {
    const mk = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, HEAD + src); gl.compileShader(s);
        return s;
    };
    const p = gl.createProgram(), a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
    return { p, a, b };
}

const early = new WeakMap();   // contexto -> programas adiantados por `compile`, achados pelo código-fonte
/** Compila em segundo plano. Perguntar o resultado cedo demais congela a página até a placa
    terminar; aqui todos vão de uma vez e a espera não trava. `program` depois só recolhe. */
export async function compile(gl, pairs) {
    const ext = gl.getExtension('KHR_parallel_shader_compile'); if (!ext) return;
    const list = new Map(pairs.map(([vs, fs]) => [vs + fs, link(gl, vs, fs)]));
    while ([...list.values()].some(({ p }) => !gl.isContextLost() && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 30));
    if (!gl.isContextLost()) early.set(gl, list);
}

export function program(gl, vs, fs) {
    const { p, a, b } = early.get(gl)?.get(vs + fs) || link(gl, vs, fs); early.get(gl)?.delete(vs + fs);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error('shader: ' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(p));
    }
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const name = gl.getActiveUniform(p, i).name;
        u[name.replace('[0]', '')] = gl.getUniformLocation(p, name);
    }
    return { p, u, use() { gl.useProgram(p); return u; } };
}

/** Malha indexada; `inst` = tamanhos dos atributos por instância (a partir do local 3). */
export function mesh(gl, { pos, nor, uv, idx }, inst, maxInst = 0) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const attr = (loc, data, size) => {
        if (!data) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    attr(0, pos, 3); attr(1, nor, 3); attr(2, uv, 2);
    let ib = null, floats = 0, data = null;
    if (inst) {
        floats = inst.reduce((a, b) => a + b, 0);
        data = new Float32Array(floats * maxInst);
        ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
        gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
        let off = 0;
        inst.forEach((size, i) => {
            gl.enableVertexAttribArray(3 + i);
            gl.vertexAttribPointer(3 + i, size, gl.FLOAT, false, floats * 4, off);
            gl.vertexAttribDivisor(3 + i, 1); off += size * 4;
        });
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return {
        data, floats,
        upload(n) { gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * floats); },
        draw(n) {
            gl.bindVertexArray(vao);
            if (inst) gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, n);
            else gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
        }
    };
}

/** Superfície paramétrica f(u,v) -> [x,y,z], com normais por diferença finita. */
export function surface(nu, nv, f, uvMap = (u, v) => [u, v]) {
    const pos = [], nor = [], uv = [], idx = [], e = 1e-3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const u = i / nu, v = j / nv, p = f(u, v);
        const du = V.sub(f(Math.min(u + e, 1), v), f(Math.max(u - e, 0), v));
        const dv = V.sub(f(u, Math.min(v + e, 1)), f(u, Math.max(v - e, 0)));
        pos.push(...p); nor.push(...V.norm(V.cross(du, dv))); uv.push(...uvMap(u, v));
        if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    return { pos, nor, uv, idx };
}

/** Tubo que segue uma curva enviada por uniform (tentáculos e antenas). */
export const TUBE_N = 28;
export const TUBE_VS = `
layout(location=2) in vec2 uv;
uniform mat4 uVP; uniform vec4 uP[${TUBE_N}]; uniform vec3 uN[${TUBE_N}]; uniform float uFlat,uRings,uRidge,uHull;
out vec3 vN,vP,vT; out vec2 vUV;
void main(){
  float f=uv.x*${TUBE_N - 1}.; int i=int(min(floor(f),${TUBE_N - 2}.)); float t=f-float(i),t2=t*t,t3=t2*t;
  vec4 a=uP[max(i-1,0)],b=uP[i],c=uP[i+1],d=uP[min(i+2,${TUBE_N - 1})];
  vec4 p=.5*(2.*b+(c-a)*t+(2.*a-5.*b+4.*c-d)*t2+(3.*b-a-3.*c+d)*t3);
  vec3 T=normalize((c-a+2.*(2.*a-5.*b+4.*c-d)*t+3.*(3.*b-a-3.*c+d)*t2).xyz+1e-5);
  vec3 n=mix(uN[i],uN[i+1],t); n=normalize(n-T*dot(n,T)); vec3 s=cross(T,n);
  float A=uv.y*6.2831853; vec3 dir=cos(A)*n*uFlat+sin(A)*s;
  float k=abs(fract(uv.y+.5)-.5)*2.; float r=max(p.w,0.)*(1.+uRidge*(fract(uv.x*uRings-k*.62)-.35)*(1.-uv.x*.5));
  vP=p.xyz+dir*(r+uHull*min(1.,p.w*30.)); vN=normalize(cos(A)*n+sin(A)*s*uFlat); vT=T; vUV=uv;
  gl_Position=uVP*vec4(vP,1.);
}`;

export function tubeMesh(gl, along, around) {
    const g = surface(along, around, (u, v) => [u, v, 0]);
    return mesh(gl, { uv: g.uv, idx: g.idx });
}

/** Normais por transporte paralelo: o tubo não torce sobre si mesmo. */
export function transport(P, N, count = TUBE_N) {
    let n = null;
    for (let i = 0; i < count; i++) {
        const a = Math.max(i - 1, 0) * 4, b = Math.min(i + 1, count - 1) * 4;
        const T = V.norm([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]]);
        if (!n) n = Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0];
        n = V.norm(V.add(n, T, -V.dot(n, T)));
        N[i * 3] = n[0]; N[i * 3 + 1] = n[1]; N[i * 3 + 2] = n[2];
    }
}

export function texture(gl, source, old) {
    const t = old || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
}

/** Sombra de contato (r) e brilho (g) num mapa pequeno: a conta por segmento sai do
    pixel da tela, que passa a fazer uma leitura de textura só. */
export const shadowSource = ({ count, step = 99, glow = false }) => [`
layout(location=2) in vec2 uv; uniform vec4 uRect; out vec3 vP; void main(){ vP=vec3(uRect.xy+uv*uRect.zw,0.); gl_Position=vec4(uv*2.-1.,0.,1.); }`, `
#define SN ${count}
in vec3 vP; out vec4 o; uniform vec4 uSh[SN]; uniform float uS; ${SHADE}
void main(){ float g=0.;
  ${glow ? `for(int i=0;i<SN-1;i++){ if((i+1)%${step}==0) continue;
    vec4 A=uSh[i],B=uSh[i+1]; vec2 d=B.xy-A.xy,q=vP.xy-A.xy; float t=clamp(dot(q,d)/max(dot(d,d),1e-5),0.,1.);
    float z=abs(mix(A.z,B.z,t)); g=max(g,(1.-smoothstep(0.,uS*.34,length(q-d*t)))*(1.-smoothstep(0.,uS*.9,z))); }` : 'g=uS*0.;'}
  o=vec4(contact(vP,uSh,${step}),g,0.,1.); }`];
export function shadowMap(gl, { w = 320, h = 160, ...cast }) {
    const pass = program(gl, ...shadowSource(cast)), quad = mesh(gl, { uv: [0, 0, 1, 0, 0, 1, 1, 1], idx: [0, 1, 2, 2, 1, 3] }), tex = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return {
        render(rect, points, s = 1) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
            const u = pass.use(); gl.uniform4fv(u.uRect, rect); gl.uniform4fv(u.uSh, points); if (u.uS) gl.uniform1f(u.uS, s);
            quad.draw(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        },
        bind(loc) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(loc, 1); }
    };
}

/** Qualidade global: o governador de FPS baixa a resolução do 3D, nunca o vídeo. */
export const quality = { scale: 1 };
const coarse = matchMedia('(pointer: coarse)').matches;

export const context = (canvas) => canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });

/** Base das cenas: contexto, tamanho, perda de contexto e visibilidade. */
export class Stage {
    constructor(canvas, build, { maxDpr = 1.5, watch = true, budget = 3.2e6 } = {}) {
        this.canvas = canvas; this.build = build; this.budget = budget; this.maxDpr = coarse ? Math.min(maxDpr, 1.4) : maxDpr;
        this.visible = !watch; this.w = this.h = 0; this.ok = false;
        const gl = context(canvas);
        if (!gl) return;
        this.gl = gl;
        const setup = () => {
            try { this.res = build(gl, this); this.ok = true; } catch (e) { this.ok = false; console.warn('[3d]', e); }
            this.w = 0;
            canvas.dispatchEvent(new Event(this.ok ? 'gl:ready' : 'gl:fail'));
        };
        setup();
        canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; canvas.dispatchEvent(new Event('gl:fail')); });
        canvas.addEventListener('webglcontextrestored', setup);
        this.box = [canvas.clientWidth, canvas.clientHeight];
        new ResizeObserver(() => { this.box = [canvas.clientWidth, canvas.clientHeight]; }).observe(canvas);
        if (watch) new IntersectionObserver((es) => { this.visible = es[es.length - 1].isIntersecting; }, { rootMargin: '60px' }).observe(canvas);
    }
    /** Prepara o quadro. Devolve true quando o tamanho mudou. */
    begin() {
        const gl = this.gl, area = this.box[0] * this.box[1] || 1;
        /* teto de pixels: 4K e telas densas não multiplicam o custo */
        const dpr = Math.min(devicePixelRatio || 1, this.maxDpr, Math.sqrt(this.budget / area)) * quality.scale;
        const w = Math.max(1, Math.round(this.box[0] * dpr)), h = Math.max(1, Math.round(this.box[1] * dpr));
        const changed = w !== this.w || h !== this.h;
        if (changed) { this.canvas.width = this.w = w; this.canvas.height = this.h = h; }
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
        return changed;
    }
}
