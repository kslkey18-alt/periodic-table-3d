/* 材质：全部由着色器计算，没有任何图片贴图。
   solid = 金属/矿物（程序化凹凸、晶粒、氧化斑、薄膜干涉色），glass / gas / liquid / glow / halo / diamond 见下。 */
window.PT = window.PT || {};
{
const M = PT.mat = {};
/* 全局共享的 uniform：照明强度、时间 */
const U = PT.U = { uLight: { value: 1 }, uTime: { value: 0 }, uNight: { value: 0 } };
const lin = c => Array.isArray(c) ? new THREE.Color().setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace) : new THREE.Color(c);
M.lin = lin;
const cache = new Map(), memo = (tag, o, f) => { const k = tag + JSON.stringify(o); let m = cache.get(k); if (!m) cache.set(k, m = f()); return m; };

const NOISE = `
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec4 nd(vec3 x){vec3 p=floor(x),w=fract(x),u=w*w*w*(w*(w*6.-15.)+10.),du=30.*w*w*(w*(w-2.)+1.);
float a=h13(p),b=h13(p+vec3(1,0,0)),c=h13(p+vec3(0,1,0)),d=h13(p+vec3(1,1,0)),e=h13(p+vec3(0,0,1)),f=h13(p+vec3(1,0,1)),g=h13(p+vec3(0,1,1)),h=h13(p+vec3(1));
float k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h;
return vec4(-1.+2.*(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z),
2.*du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y));}
`;
M.NOISE = NOISE;

/* 选项：color, metal, rough, bump(坡度), freq, rv(粗糙度起伏), str(各向拉伸，做车纹/拉丝),
   tint/ta/tf(氧化色/强度/频率), grain/ga(晶粒频率/起伏), film/fa/fv(膜厚 nm/强度/起伏), trans(透光感), vc(顶点色), both(双面) */
/* 白天是普通材质，关灯后自己微微发亮，用在细线上 */
M.lum = o => memo('l', o, () => { const m = M.solid({ color: o.base, metal: o.metal ?? 0, rough: o.rough ?? .5, bump: 0, emissive: o.color, ei: 1e-6 }), set = k => { m.emissiveIntensity = o.day + (o.night - o.day) * k; }; set(U.uNight.value); PT.nightFx.push(set); return m; });
M.solid = o => memo('s', o, () => {
  const m = new THREE.MeshStandardMaterial({ color: lin(o.color ?? 0xffffff), metalness: o.metal ?? 1, roughness: o.rough ?? .3, vertexColors: !!o.vc, side: o.both ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: o.env ?? ((o.metal ?? 1) > .5 ? 1 : .42) });
  if (o.emissive) { m.emissive = lin(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  const film = o.film !== undefined || o.fa, u = {
    uS0: { value: new THREE.Vector4(o.bump ?? 0, o.freq ?? 20, o.rv ?? 0, o.ta ?? 0) },
    uS1: { value: new THREE.Vector4(o.tf ?? 5, o.grain ?? 0, o.ga ?? 0, o.trans ?? 0) },
    uS2: { value: new THREE.Vector3(o.film ?? 0, o.fa ?? 0, o.fv ?? 0) },
    uStr: { value: new THREE.Vector3(...(o.str ?? [1, 1, 1])) }, uTint: { value: lin(o.tint ?? [.2, .15, .1]) }, uLight: U.uLight };
  m.defines = { ...m.defines, ...(o.grain ? { GRAIN: 1 } : {}), ...(film ? { FILM: 1 } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vOP;
#ifdef FILM
attribute float aFilm; varying float vFilm;
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
vOP=position;
#ifdef FILM
vFilm=aFilm;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOP; uniform mat3 normalMatrix; uniform vec4 uS0,uS1; uniform vec3 uS2,uStr,uTint; uniform float uLight;
#ifdef FILM
varying float vFilm;
#endif
${NOISE}`).replace('#include <normal_fragment_maps>', `
float ns=1./max(length(normalMatrix[0]),1e-6);
vec3 q0=vOP*uStr*uS0.y; float px=length(fwidth(q0));
vec4 n1=nd(q0+1.7),n2=nd(q0*2.17+7.3),n3=nd(q0*4.9+3.1);
float f1=1.-smoothstep(.35,1.1,px),f2=1.-smoothstep(.35,1.1,px*2.17),f3=1.-smoothstep(.35,1.1,px*4.9);
vec3 gv=normalMatrix*((n1.yzw*f1+n2.yzw*f2*.95+n3.yzw*f3*.9)*uStr)*ns; gv-=normal*dot(gv,normal);
normal=normalize(normal-uS0.x*gv);
#ifdef GRAIN
{vec3 gp=vOP*uS1.y,gb=floor(gp-.5),id=vec3(0.);float d0=9.;
for(int i=0;i<8;i++){vec3 c=gb+vec3(i&1,(i>>1)&1,(i>>2)&1),r=c+.15+.7*h33(c)-gp;float d=dot(r,r);if(d<d0){d0=d;id=c;}}
vec3 gr=h33(id+17.)*2.-1.;float gf=1.-smoothstep(.5,1.6,length(fwidth(gp)));
normal=normalize(normal+uS1.z*gf*(normalMatrix*gr)*ns);
roughnessFactor*=mix(1.,.75+.55*h13(id+3.),gf);diffuseColor.rgb*=mix(1.,.82+.3*h13(id+9.),gf);}
#endif
float nn=n1.x*.6*f1+n2.x*.4*f2;
roughnessFactor=clamp(roughnessFactor+uS0.z*nn+uS0.x*.25*(1.-f1),.03,1.);
if(uS0.w>0.){vec4 t1=nd(vOP*uS1.x+3.),t2=nd(vOP*uS1.x*2.7+9.);
float tq=mix(.62,-.62,uS0.w),tm=.92*smoothstep(tq-.2,tq+.2,t1.x*.62+t2.x*.38+n1.x*.12*f1);
diffuseColor.rgb=mix(diffuseColor.rgb,uTint*(1.+.25*nn),tm);roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.62),tm);metalnessFactor=mix(metalnessFactor,metalnessFactor*.45,tm);}
#ifdef FILM
{float c0=clamp(dot(normal,normalize(vViewPosition)),0.,1.),ct=sqrt(1.-(1.-c0*c0)/5.5);
float th=vFilm+uS2.x+uS2.z*(nn+.5*nd(vOP*3.1).x);
vec3 cs=cos(12.566*2.35*th*ct/vec3(620.,535.,452.));const float a=.40,b=.66;
vec3 R=(a*a+b*b+2.*a*b*cs)/(1.+a*a*b*b+2.*a*b*cs);
diffuseColor.rgb=mix(diffuseColor.rgb,R*1.25,uS2.y);}
#endif
`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{float c1=clamp(dot(normal,normalize(vViewPosition)),0.,1.);totalEmissiveRadiance+=diffuseColor.rgb*uS1.w*uLight*(.35+.65*(1.-c1));}`);
  };
  m.customProgramCacheKey = () => 'solid' + (o.grain ? 'g' : '') + (film ? 'f' : '');
  return m;
});

/* 玻璃：按菲涅耳与镜面反射亮度算不透明度，背面与正面各一次 */
const glassMat = (o, back) => {
  const m = new THREE.MeshStandardMaterial({ color: lin(o.color ?? [.55, .62, .6]), metalness: 0, roughness: o.rough ?? .04, transparent: true, depthWrite: false, side: back ? THREE.BackSide : THREE.FrontSide, envMapIntensity: o.env ?? 1.15 });
  const u = { uG: { value: new THREE.Vector2(o.a ?? .035, o.edge ?? .42) }, uLight: U.uLight };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uG; uniform float uLight;').replace('#include <opaque_fragment>', `
float gv=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),ge=pow(1.-gv,2.6);
float ga=clamp(uG.x+uG.y*ge,0.,1.);vec3 gs=totalSpecular*${back ? '.55' : '1.'};
float gA=clamp(ga+max(gs.r,max(gs.g,gs.b)),0.,1.);
gl_FragColor=vec4((gs+diffuse*(.25+.55*uLight)*ga)/max(gA,.001),gA);`);
  };
  m.customProgramCacheKey = () => 'glass' + back; return m;
};
M.glass = (o = {}) => memo('g', o, () => [glassMat(o, true), glassMat(o, false)]);
M.liquid = o => memo('l', o, () => { const m = new THREE.MeshStandardMaterial({ color: lin(o.color), metalness: 0, roughness: .05, transparent: true, opacity: o.a ?? .8, depthWrite: false }); if (o.e) { m.emissive = lin(o.color); m.emissiveIntensity = o.e; } return m; });

/* 以下发光类材质直接输出显示色（不经过色调映射），并用普通透明混合，深浅背景上都看得清颜色 */
const VS = 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', disp = c => new THREE.Vector3(...lin(c).toArray().map(x => Math.pow(x, 1 / 2.2)));
/* 有色气体：按视线穿过的厚度（≈ N·V）做比尔–朗伯吸收；e=1 表示自己发光，不随环境变暗 */
M.gas = o => memo('a', o, () => new THREE.ShaderMaterial({
  uniforms: { c: { value: disp(o.color) }, k: { value: o.k ?? 1 }, e: { value: o.e ?? 0 }, uLight: U.uLight }, transparent: true, depthWrite: false, vertexShader: VS,
  fragmentShader: 'uniform vec3 c;uniform float k,e,uLight;varying vec3 n,v;void main(){float d=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c*mix(.25+.75*uLight,1.,e),1.-exp(-k*d));}' }));
/* 辉光放电：发光芯 + 外层柔光壳 */
M.glow = o => memo('w', o, () => new THREE.ShaderMaterial({
  uniforms: { c: { value: disp(o.color) }, i: { value: 1 }, w: { value: o.white ?? .55 } }, vertexShader: VS,
  fragmentShader: 'uniform vec3 c;uniform float i,w;varying vec3 n,v;void main(){float d=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(mix(c*(.80+.2*d),vec3(1.),w*d*d)*i,1.);}' }));
M.aura = o => memo('u', o, () => new THREE.ShaderMaterial({
  uniforms: { c: { value: disp(o.color) }, i: { value: o.i ?? .6 }, p: { value: o.p ?? 2.2 } }, transparent: true, depthWrite: false, vertexShader: VS,
  fragmentShader: 'uniform vec3 c;uniform float i,p;varying vec3 n,v;void main(){float d=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c,pow(d,p)*i);}' }));
/* 朝向镜头的径向柔光（着色器算出的圆形渐变，不是贴图）；puff=雾气 */
M.halo = o => memo('h', o, () => new THREE.ShaderMaterial({
  uniforms: { c: { value: disp(o.color) }, i: { value: o.i ?? 1 }, p: { value: o.p ?? 2 }, uLight: U.uLight }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 q;void main(){q=position.xy;float s=length(modelMatrix[0].xyz);vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*s;gl_Position=projectionMatrix*p;' + (o.puff ? '' : `p.z+=s*${(o.fwd ?? .8).toFixed(3)};vec4 f=projectionMatrix*p;gl_Position.z=f.z/f.w*gl_Position.w;`) + '}',   /* 深度往前挪一点，光晕就不会被发光物自己切开 */
  fragmentShader: `uniform vec3 c;uniform float i,p,uLight;varying vec2 q;void main(){float d=max(0.,1.-length(q));gl_FragColor=vec4(c${o.puff ? '*(.3+.7*uLight)' : ''},pow(d,p)*i);}` }));

/* 钻石：几何体是 73 个刻面的凸多面体，片元里拿这些平面做光线追踪（折射、全反射、色散） */
M.diamond = planes => {
  const P = planes.map(p => new THREE.Vector4(...p));
  return new THREE.ShaderMaterial({
    uniforms: { pl: { value: P }, env: PT.envCube, uLight: U.uLight }, defines: { NP: P.length },
    vertexShader: 'varying vec3 o,n,e;void main(){o=position;n=normal;mat3 m=mat3(modelMatrix);float s=dot(m[0],m[0]);e=(transpose(m)*(cameraPosition-modelMatrix[3].xyz))/s;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec4 pl[NP];uniform samplerCube env;uniform mat4 modelMatrix;uniform float uLight;varying vec3 o,n,e;
vec3 L(vec3 d){vec3 w=normalize(mat3(modelMatrix)*d);vec3 c=textureCube(env,vec3(-w.x,w.yz)).rgb;
vec3 a=abs(w);float s=step(.93,fract(sin(dot(floor(w*7.),vec3(12.9,78.2,37.7)))*4375.5));return c*(.25+.75*uLight)+s*3.2*smoothstep(.1,.6,w.y)*(.3+.7*uLight);}
void main(){vec3 v=normalize(o-e),N=normalize(n);float c0=max(0.,-dot(v,N)),F=.172+.828*pow(1.-c0,5.);
vec3 col=L(reflect(v,N))*F,T=vec3(1.-F),p=o,d=refract(v,N,1./2.417);
for(int b=0;b<7;b++){float t=1e9;vec3 m=vec3(0.);for(int i=0;i<NP;i++){float q=dot(pl[i].xyz,d);if(q>1e-5){float s=(pl[i].w-dot(pl[i].xyz,p))/q;if(s>1e-4&&s<t){t=s;m=pl[i].xyz;}}}
if(t>1e8)break;p+=d*t;vec3 r=refract(d,-m,2.417);
if(dot(r,r)>0.){float c=dot(r,m),f=.172+.828*pow(1.-c,5.);vec3 A=refract(d,-m,2.407),B=refract(d,-m,2.451);
col+=T*(1.-f)*vec3(L(dot(A,A)>0.?A:r).r,L(r).g,L(dot(B,B)>0.?B:r).b);T*=f;}
d=reflect(d,-m);if(max(T.r,max(T.g,T.b))<.02)break;}
col+=T*L(d)*.5;gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
};
PT.envCube = { value: null };

/* 摄影棚环境：几个柔光箱 + 深色旗板，供金属反射 */
PT.makeEnv = renderer => {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(20, 32, 24), c = new Float32Array(g.attributes.position.count * 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20, k = y > 0 ? .30 + .28 * y : .30 + .16 * y; c[i * 3] = k * (1 + .05 * y); c[i * 3 + 1] = k; c[i * 3 + 2] = k * (1.03 - .03 * y); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, i, t = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(t[0] * i, t[1] * i, t[2] * i, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(9, 6, 0, 11, -4, 6.5); panel(3, 11, -12, 5, 2, 7.5, [.94, .98, 1.05]); panel(5, 8, 12, 5, 1, 3.6, [1.06, 1, .92]); panel(14, 2.2, 0, 4.2, -13, 5); panel(9, 3, 3, 6, 13, 2.6);
  panel(4, 9, -8, 3, -11, .02); panel(4, 9, 9, 3, -10, .02); panel(5, 6, -9, 3, 10, .03); panel(20, 5, 0, -3.4, 12, .05);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(s, .012).texture; pm.dispose();
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(.1, 50, rt), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cc.update(renderer, s); renderer.toneMapping = tm;
  PT.envCube.value = rt.texture; return env;
};
}
