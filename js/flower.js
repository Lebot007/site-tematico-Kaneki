/* Higanbana (lírio-aranha) em 3D: 6 flores, 36 pétalas recurvadas e 42 estames,
   tudo calculado na GPU em duas chamadas de desenho. */
import { SHADE, Stage, camera, mesh, program, surface } from './gl.js';

const COMMON = `
layout(location=2) in vec2 uv; layout(location=3) in vec3 iD;
uniform mat4 uVP; uniform mat3 uRot; uniform float uB,uT,uA;
out vec3 vN,vP; out vec2 vUV; out float vSeed;
vec3 up=vec3(0.,1.,0.);
void floret(float phi,out vec3 a,out vec3 o){ vec3 r=vec3(cos(phi),0.,sin(phi)); a=normalize(r*(.35+.65*uB)+up*(1.05-.55*uB)); o=a*.16; }
`;
const PETAL_VS = COMMON + `
void main(){
  vec3 a,o; floret(iD.x,a,o);
  vec3 s=normalize(cross(a,up)),q=cross(s,a); vec3 p=cos(iD.y)*s+sin(iD.y)*q; vec3 b=cross(a,p);
  float u=uv.x,v=uv.y*2.-1.,sd=iD.z;
  float c=mix(.35,2.35+sd*.45,uB)+sin(uT*.9+sd*20.)*.10*uA, A0=mix(.10,.42,uB), L=(2.02+.30*sd)*mix(.62,1.,uB);
  float A=A0+c*u; vec3 P=o+L*(a*(sin(A)-sin(A0))+p*(cos(A0)-cos(A)))/c;
  vec3 T=cos(A)*a+sin(A)*p, N=-sin(A)*a+cos(A)*p;
  float w=.150*pow(sin(3.14159*pow(clamp(u*.965+.02,0.,1.),.72)),.8);
  float ruff=sin(u*26.+sd*30.+v*1.2)*.030*smoothstep(.12,.5,u)*v;
  P+=b*v*w+N*(ruff+v*v*w*.55);
  vN=uRot*normalize(N-b*v*.85+T*cos(u*26.+sd*30.)*v*.45); vP=uRot*(P-up*.55); vUV=vec2(u,v); vSeed=sd;
  gl_Position=uVP*vec4(vP,1.);
}`;
const STAMEN_VS = COMMON + `
void main(){
  vec3 a,o; floret(iD.x,a,o);
  vec3 s=normalize(cross(a,up)),q=cross(s,a); vec3 p=cos(iD.y)*s+sin(iD.y)*q;
  float u=uv.x,sd=iD.z,L=mix(1.05,1.62+sd*.28,uB);
  vec3 d=normalize(a+p*.40*uB), k=up*(.42+.25*sd)*uB+p*.12;
  float sway=sin(uT*1.3+sd*30.)*.05*uA;
  vec3 P=o+d*L*u+k*u*u+(s*sway+q*sway*.6)*u*u, T=normalize(d*L+2.*k*u);
  vec3 n=normalize(cross(T,vec3(.3,.2,.9))),m=cross(T,n);
  float an=smoothstep(.955,.97,u)*(1.-smoothstep(.985,1.,u)); float r=.0125*(1.-.35*u)+an*.036; if(u>.999) r=0.;
  float A=uv.y*6.2831853; vec3 D=cos(A)*n+sin(A)*m;
  vN=uRot*D; vP=uRot*(P-up*.55+D*r); vUV=vec2(u,2.); vSeed=sd; gl_Position=uVP*vec4(vP,1.);
}`;
const FS = `
#define SN 2
in vec3 vN,vP; in vec2 vUV; in float vSeed; out vec4 o; uniform vec3 uCam,uC; ${SHADE}
void main(){
  vec3 W=normalize(uCam-vP),N=normalize(vN); if(dot(N,W)<0.) N=-N;
  float d=dot(N,KEY),nv=max(dot(N,W),0.),st=step(1.5,vUV.y),u=vUV.x,v=abs(vUV.y);
  vec3 lo=uC*uC*.30+uC*.10,mid=uC*.82,hi=min(uC*1.05+.16,1.);
  float hand=vn(vec2(vUV.y*14.+vSeed*30.,u*4.));
  vec3 c=mix(lo,mid,ink(.10+(1.-u)*.42,d+(hand-.5)*.35)); c=mix(c,hi,ink(.66,d)*ink(.30,u));
  c=mix(c,lo,(1.-ink(.055,v))*(1.-st)*(1.-ink(.80,u))*.75);              /* nervura */
  c=mix(c,hi,ink(.86,v)*(1.-st)*ink(.18,u)*.8);                          /* borda clara */
  c=mix(c,mix(mid,hi,ink(.3,d)),st); c=mix(c,mix(lo,hi,ink(.55,d)),st*step(.955,u));
  c*=mix(.38,1.,smoothstep(-1.9,.7,vP.z));
  o=vec4(c,1.);
}`;

export function createFlower(canvas, fx) {
    const stage = new Stage(canvas, (gl) => {
        const ribbon = surface(30, 5, (u, v) => [u, v, 0]), tube = surface(26, 5, (u, v) => [u, v, 0]);
        const petals = mesh(gl, { uv: ribbon.uv, idx: ribbon.idx }, [3], 36), stamens = mesh(gl, { uv: tube.uv, idx: tube.idx }, [3], 42);
        let p = 0, s = 0;
        for (let f = 0; f < 6; f++) {
            const phi = f / 6 * Math.PI * 2;
            for (let k = 0; k < 6; k++) petals.data.set([phi, (k + 0.5) / 6 * Math.PI * 2, (f * 7 + k * 3) % 11 / 11], 3 * p++);
            for (let k = 0; k < 7; k++) stamens.data.set([phi, k / 7 * Math.PI * 2 + f, (f * 5 + k * 4) % 13 / 13], 3 * s++);
        }
        petals.upload(36); stamens.upload(42);
        return { petal: program(gl, PETAL_VS, FS), stamen: program(gl, STAMEN_VS, FS), petals, stamens };
    });
    if (!stage.gl) return null;
    const state = { bloom: 0, spin: 0, color: [1, 0.18, 0.18], tx: 0, ty: 0 };
    let t = 0, yaw = 0, sx = 0, sy = 0;
        return {
        stage, state,
        frame(dt) {
            if (!stage.ok || !stage.visible) return;
            const gl = stage.gl; stage.begin();
            t += dt; yaw += dt * (0.22 * (0.35 + 0.65 * fx.amp) + state.spin);
            const k = 1 - Math.exp(-dt * 4); sx += (state.tx - sx) * k; sy += (state.ty - sy) * k;
            const pitch = 0.92 + sy * 0.38 * fx.amp + Math.sin(t * 0.5) * 0.05 * fx.amp, roll = sx * -0.42 * fx.amp;
            const cy = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
            /* R = Rz(roll) * Rx(pitch) * Ry(yaw), em colunas */
            const m = [[cy, sp * syw, -cp * syw], [0, cp, sp], [syw, -sp * cy, cp * cy]];
            const rot = new Float32Array(m.flatMap(([x, y, z]) => [cr * x - sr * y, sr * x + cr * y, z]));
            const cam = camera(stage.w / stage.h, 5.3, [0, 0, 0], [0, 0, 0]);
            const { petal, stamen, petals, stamens } = stage.res;
            for (const [prog, msh, n] of [[petal, petals, 36], [stamen, stamens, 42]]) {
                const u = prog.use();
                gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniformMatrix3fv(u.uRot, false, rot); gl.uniform3fv(u.uCam, cam.eye);
                gl.uniform3f(u.uC, state.color[0], state.color[1], state.color[2]);
                gl.uniform1f(u.uB, state.bloom); gl.uniform1f(u.uT, t); gl.uniform1f(u.uA, fx.amp);
                msh.draw(n);
            }
        }
    };
}
