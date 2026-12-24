/* 三维场景：搪瓷底座、标本摆放、展台、镜头、拾取和渲染循环。
   PT.makeScene(canvas, on) 返回一组方法；on 里是界面传进来的回调。 */
window.PT = window.PT || {};
PT.CAT = {
  ak: ['碱金属', '#cf3f2b'], ae: ['碱土金属', '#e8912a'], tm: ['过渡金属', '#0f7480'], pt: ['贫金属', '#36789f'], ml: ['类金属', '#f0bf32'], nm: ['非金属', '#2450b4'],
  hl: ['卤素', '#7245ad'], ng: ['稀有气体', '#25272e'], la: ['镧系', '#c8516d'], ac: ['锕系', '#84304a'], uk: ['性质未知', '#6e737b'],
};
PT.makeScene = (canvas, on) => {
const K = PT.kit, M = PT.mat, U = PT.U, D = PT.data, { TAU } = K, DEG = Math.PI / 180, V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
const still = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches, small = Math.min(innerWidth, innerHeight) < 560 || (touch && (navigator.deviceMemory || 4) <= 4), Q = small ? 0 : 1;

/* ---------- 渲染器、灯光、背景 ---------- */
const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .5, 160); scene.environment = PT.makeEnv(R);
const FLOOR = -.5, STEP = .14, STY = 1.02, sun = new THREE.DirectionalLight(0xffffff, 1.25), map = window.PT_SH || Math.min(R.capabilities.maxTextureSize, small ? 2048 : 4096);
sun.castShadow = true; sun.shadow.mapSize.set(map, map); sun.shadow.bias = -.0004; sun.shadow.normalBias = .012; scene.add(sun, sun.target);
const backMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, r: { value: 1 } },
  vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
  fragmentShader: 'uniform vec3 a,b;uniform float r;varying vec2 p;void main(){float d=length((p-vec2(0.,.12))*vec2(min(r,1.6)/1.6,1.));float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;gl_FragColor=vec4(mix(a,b,smoothstep(.15,1.45,d))+n/255.,1.);}' });
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backMat); backdrop.frustumCulled = false; backdrop.renderOrder = -10; backdrop.material.transparent = false; scene.add(backdrop);
const ground = new THREE.PlaneGeometry(240, 240), shade = new THREE.Mesh(ground, new THREE.ShadowMaterial({ opacity: .2 }));
shade.rotation.x = -Math.PI / 2; shade.position.y = FLOOR; shade.renderOrder = -1; shade.receiveShadow = true; scene.add(shade);

/* ---------- 118 个位置 ---------- */
const PZ = 1.3, OX = 9.5, OZ = 5.4, CZ = -.225, LIP = 15;
const items = D.map(e => {
  const f = e.cat === 'la' ? 57 : e.cat === 'ac' ? 89 : 0, col = f ? 3 + e.z - f : e.g, row = f ? (f === 57 ? 8 : 9) : e.p;
  return { e, z: e.z, col, row, x: col - OX, zz: (row - 1) * PZ + (f ? .35 : 0) - OZ, y0: (9 - row) * STEP, lift: 0, goal: 0, hov: 0, pop: 0, top: .6, wide: .37, holder: null, away: false };
});
const byCell = new Map(items.map(i => [i.col + ',' + i.row, i]));
const holes = [{ col: 3, row: 6, cat: 'la', t: '镧系', n: '57–71' }, { col: 3, row: 7, cat: 'ac', t: '锕系', n: '89–103' }];

/* 底座：平台 + 朝向观众的斜面，斜面上是立体文字 */
const block = (w, zb, zt, zf, h, b, a) => K.poly([[1, 0, 0, w], [-1, 0, 0, w], [0, 1, 0, 0], [0, -1, 0, h], [0, 0, -1, zb], [0, 0, 1, zf], [0, Math.cos(a * DEG), Math.sin(a * DEG), zt * Math.sin(a * DEG)]], b);
const uLift = Array.from({ length: 30 }, () => new THREE.Vector4(0, 0, 0, 0));
const topShade = (m, cx, cz, soft, cut) => { m.onBeforeCompile = s => { s.uniforms.uNight = U.uNight; if (m.userData.spot) s.uniforms.uSpot = m.userData.spot;
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${m.userData.spot ? 'uniform vec4 uSpot;\n#define aGlow uSpot' : 'attribute vec4 aGlow;'}\nvarying vec4 vG;varying vec3 vQ;varying float vT;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvQ=position;vG=aGlow;vT=step(.99,normal.y);${cut ? `transformed.y=max(transformed.y,${FLOOR.toFixed(3)}-instanceMatrix[3].y);` : ''}`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vG;varying vec3 vQ;varying float vT;uniform float uNight;').replace('#include <color_fragment>', `#include <color_fragment>\nvec2 qd=vQ.xz-vec2(${cx.toFixed(3)},${cz.toFixed(3)});float q2=dot(qd,qd)*${soft.toFixed(3)};diffuseColor.rgb*=mix(.5,1.,uNight)*(1.-vT*vG.a*.42*exp(-q2*1.5));`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vG.rgb*vT*exp(-q2)*mix(.10,.62,uNight);'); }; m.customProgramCacheKey = () => 'top' + cx + cz + soft + cut + !!m.userData.spot; return m; };
const plinthMat = topShade(new THREE.MeshStandardMaterial({ roughness: .34, metalness: 0, envMapIntensity: .3, toneMapped: false }), 0, CZ, 8.5, true);
const nP = items.length + holes.length, plinthGeo = block(.47, .62, .16, .62, 3.4, .014, LIP), glow = new THREE.InstancedBufferAttribute(new Float32Array(nP * 4), 4); plinthGeo.setAttribute('aGlow', glow);
const plinths = new THREE.InstancedMesh(plinthGeo, plinthMat, nP); plinths.castShadow = plinths.receiveShadow = true; plinths.frustumCulled = false; scene.add(plinths);
const catCol = c => new THREE.Color(PT.CAT[c][1]), GREY = new THREE.Color('#9da0a1'), GREYN = new THREE.Color('#3a3d42'), tmpC = new THREE.Color(), tmpM = new THREE.Matrix4();
items.forEach((it, i) => { it.col0 = catCol(it.e.cat); it.dim = 0; it.lift = it.y0; uLift[i >> 2].setComponent(i & 3, it.lift); plinths.setMatrixAt(i, tmpM.makeTranslation(it.x, it.lift, it.zz)); plinths.setColorAt(i, it.col0); });
holes.forEach((h, i) => { h.x = h.col - OX; h.zz = (h.row - 1) * PZ - OZ; h.y = (9 - h.row) * STEP - .26; plinths.setMatrixAt(items.length + i, tmpM.makeTranslation(h.x, h.y, h.zz)); plinths.setColorAt(items.length + i, catCol(h.cat)); });

/* 立体文字：全部合成一个网格，用元素序号去查各自的升降量 */
const darkText = c => c === 'ml' || c === 'ae';
const lipM = (x, y, z, a = LIP) => K.mat(x, y, z, (a - 90) * DEG).multiply(K.mat(0, 0, .001));
{ const L = [], id = []; const put = (s, size, x, y, al, base, k, dark) => { const g = K.text(s, size, .012, al, Q ? 3 : 2); L.push({ g, m: base.clone().multiply(K.mat(x, y, 0)), col: dark ? [.012, .010, .006] : [.95, .95, .93] }); id.push([k, g.attributes.position.count]); };
  for (const it of items) { const b = lipM(it.x, -.0616, it.zz + .39), k = it.z - 1, d = darkText(it.e.cat); put(it.z, .165, -.405, .104, 0, b, k, d); put(it.e.s, .315, -.41, -.178, 0, b, k, d); put(it.e.zh, .29, .415, -.142, 1, b, k, d); }
  for (const h of holes) { const b = lipM(h.x, h.y + .002, h.zz - .14, 0); put(h.t, .36, 0, .02, .5, b, 119, false); put(h.n, .19, 0, -.24, .5, b, 119, false); }
  const g = K.merge(L), a = new Float32Array(g.attributes.position.count); let v = 0; for (const [k, n] of id) { a.fill(k, v, v + n); v += n; } g.setAttribute('aId', new THREE.BufferAttribute(a, 1));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, envMapIntensity: .6, toneMapped: false });
  m.onBeforeCompile = s => { s.uniforms.uLift = { value: uLift }; s.uniforms.uNight = U.uNight; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aId;uniform vec4 uLift[30];').replace('#include <begin_vertex>', '#include <begin_vertex>\n{int i=int(aId+.5);transformed.y+=uLift[i/4][i%4];}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.86,.66),uNight*(1.-step(.3,diffuseColor.r)));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uNight*.30;'); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); }

/* ---------- 展台 ---------- */
const SC = [3.2, 2.5, 2.5], SX = -2, SZ = -4.5, GAP = 3.3, slotX = i => SX + [-3.35, 0, 3.3][i], spot = { value: new THREE.Vector4(0, 0, 0, 0) };
const stageMat = topShade(Object.assign(new THREE.MeshStandardMaterial({ roughness: .34, metalness: 0, envMapIntensity: .3, toneMapped: false }), { userData: { spot } }), -3.35, 0, .8);
const stageGeo = K.merge([{ g: block(2.48, .76, .66, .98, .76, .012, 24), m: K.mat(0, 0, 0, 0, 0, 0, 2) }]), stage = new THREE.Mesh(stageGeo, stageMat); stage.position.set(SX, STY, SZ); stage.castShadow = stage.receiveShadow = true; scene.add(stage);
const slots = [0, 1, 2].map(i => { const g = new THREE.Group(); g.position.set(slotX(i), STY, SZ); g.scale.setScalar(SC[i]); scene.add(g); return g; });
const plateMat = c => c ? PM.dark : PM.light, PM = { light: new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: .5, envMapIntensity: .6, toneMapped: false }), dark: new THREE.MeshStandardMaterial({ color: '#140f06', roughness: .92, envMapIntensity: .6, toneMapped: false }) };
let plate = null; const setPlate = e => { if (plate) { scene.remove(plate); plate.geometry.dispose(); } const L = [], b = lipM(SX, STY - .32 * Math.tan(24 * DEG), SZ + 1.64, 24), put = (s, z, i) => L.push({ g: K.text(s, z, .02, .5, 6), m: b.clone().multiply(K.mat(slotX(i) - SX, -.13, 0)) });
  put('实物', .32, 0); put('晶体', .32, 1); put('原子', .32, 2); plate = new THREE.Mesh(K.merge(L), plateMat(darkText(e.cat))); scene.add(plate); };

/* ---------- 动画 ---------- */
const tweens = new Set(), tween = (dur, f, done) => { if (still.matches) dur = Math.min(dur, .12); const t = { t: 0, dur, f, done }; tweens.add(t); wake(); return t; };
let last = 0, clock = 0, dirty = 60, shadowDirty = true, night = 0, view = 'table', tab = 0, cur = null, filter = null, hover = 0, spinHold = 0, spinK = 1, idleAt = 0, loading = true, running = false;
const wake = (n = 4) => { dirty = Math.max(dirty, n); idleAt = performance.now() + 14000; if (!running) { running = true; last = 0; requestAnimationFrame(frame); } };

/* 某元素标本在周期表里的位置 */
const home = it => ({ x: it.x, y: it.lift, z: it.zz + CZ, s: 1, r: 0 }), onStage = () => ({ x: slotX(0), y: STY, z: SZ, s: SC[0], r: spin }), put = (h, p) => { h.position.set(p.x, p.y, p.z); h.scale.setScalar(Math.max(p.s, 1e-4)); h.rotation.y = p.r; };
const measure = g => { g.updateMatrixWorld(true); const b = new THREE.Box3(), q = new THREE.Box3(), m = new THREE.Matrix4(); g.traverse(o => { if (!o.isMesh || o.renderOrder === 7 || o.renderOrder === 5) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); b.union(q.copy(o.geometry.boundingBox).applyMatrix4(m).applyMatrix4(o.matrixWorld)); } } else b.union(q.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); }); return b; };
const make = it => {
  if (it.holder) return; const g = PT.specimen(it.z, Q), b = measure(g), h = it.holder = new THREE.Group(); it.k = Math.min(1, .62 / b.max.y); if (it.k < 1) { g.scale.setScalar(it.k); b.min.multiplyScalar(it.k); b.max.multiplyScalar(it.k); } it.top = b.max.y; it.wide = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z); it.box = b; h.add(g); scene.add(h); const c = g.userData.glow, i = (it.z - 1) * 4; glow.array[i + 3] = 1; if (c) { glow.array[i] = c[0]; glow.array[i + 1] = c[1]; glow.array[i + 2] = c[2]; it.glow = c; } glow.needsUpdate = true;
  h.traverse(o => { if (o.isMesh) o.receiveShadow = false; }); PT.nightFx.forEach(f => f(night));
};
const place = it => { if (it.holder && !it.away) { const p = home(it); p.s = it.pop < 1 ? back(it.pop) : 1; put(it.holder, p); } };
const aura = (it, k) => { const i = (it.z - 1) * 4; glow.array[i + 3] = k; if (it.glow) for (let j = 0; j < 3; j++) glow.array[i + j] = it.glow[j] * k; glow.needsUpdate = true; };

/* 展台上的三个大模型 */
let models = [null, null, null], spin = 0; const SWING = new Set(['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Ra', 'Pd', 'Si', 'Nb', 'In', 'Au', 'C', 'Am']);
const trash = g => { if (!g) return; g.parent?.remove(g); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); } }); };
const clear = () => { models.forEach(trash); models = [null, null, null]; };
const swell = g => { g.scale.setScalar(.001); tween(.5, t => { g.scale.setScalar(Math.max(.001, back(t))); shadowDirty = true; }); };
const tint = e => { const c = catCol(e.cat), v = c.clone().lerp(new THREE.Color('#ffffff'), { ng: .42, uk: .42, nm: .26, ac: .26, hl: .22 }[e.cat] || .16); return e.cat === 'ml' ? [.86, .50, .03] : v.toArray(); };
const fill = (it, now) => {                      /* 近看用的精细模型 */
  const g = PT.specimen(it.z, 2), wrap = new THREE.Group(); wrap.userData = g.userData; g.scale.setScalar(it.k); wrap.add(g); wrap.rotation.y = spin; slots[0].add(wrap); models[0] = wrap; PT.nightFx.forEach(f => f(night)); const c = it.glow; spot.value.set(c ? c[0] : 0, c ? c[1] : 0, c ? c[2] : 0, 1);
  const later = [() => { const m = PT.crystal(it.z, 2, tint(it.e)); if (m) { m.position.y = .07; slots[1].add(m); models[1] = m; if (!now) swell(m); } }, () => { const m = PT.atom(it.z, 2); m.position.y = .07; slots[2].add(m); models[2] = m; if (!now) swell(m); }];
  if (now) later.forEach(f => f()); else later.forEach((f, i) => tween(.08 + i * .12, () => {}, () => { if (cur === it && models[0] === wrap) f(); })); shadowDirty = true; wake();
};
const stageCol = { from: new THREE.Color('#888888'), to: new THREE.Color('#888888') };
const recolor = (e, now) => { stageCol.from.copy(stageMat.color); stageCol.to.copy(catCol(e.cat)); if (now) stageMat.color.copy(stageCol.to); else tween(.6, t => stageMat.color.lerpColors(stageCol.from, stageCol.to, t)); };
const fly = (it, a, b, dur, done) => { it.away = true; const h = it.holder, d = Math.hypot(a.x - b.x, a.z - b.z), up = .5 + d * .10; h.visible = true; if (it.fly) tweens.delete(it.fly); it.fly = tween(dur, t => { const k = ease(t); put(h, { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) + up * Math.sin(Math.PI * k), z: lerp(a.z, b.z, k), s: lerp(a.s, b.s, k), r: lerp(a.r, b.r, k) }); shadowDirty = true; }, () => { it.fly = null; done && done(); }); };
const pose = h => ({ x: h.position.x, y: h.position.y, z: h.position.z, s: h.scale.x, r: h.rotation.y });
/* 把 z 号标本请上展台；上一件飞回原位 */
const select = (z, now) => {
  const it = items[z - 1]; if (cur === it) return; const old = cur; cur = it; make(it); it.pop = 1;
  if (old) { const from = models[0] ? onStage() : pose(old.holder); from.r = ((from.r + Math.PI) % TAU + TAU) % TAU - Math.PI; clear(); fly(old, from, home(old), .95, () => { old.away = false; place(old); aura(old, 1); shadowDirty = true; }); }
  spot.value.set(0, 0, 0, 0); recolor(it.e, now); setPlate(it.e); aura(it, 0);
  if (now) { it.away = true; it.holder.visible = false; spin = 0; fill(it, true); return; }
  const from = it.away ? pose(it.holder) : home(it); spin = 0; fly(it, from, { ...onStage(), r: 0 }, 1.05, () => { if (cur !== it) return; fill(it); it.holder.visible = false; }); wake();
};

/* ---------- 镜头 ---------- */
const HOME = { yaw: 0, pitch: 50 }, C = { t: new V3(), d: 30, yaw: 0, pitch: 50 * DEG }, G = { t: new V3(), d: 30, yaw: 0, pitch: 50 * DEG }; let trip = null, W = 1, H = 1, inset = { l: 0, t: 0, r: 0, b: 0 }, insetNow = { l: 0, t: 0, r: 0, b: 0 }, moved = false;
const T2 = Math.tan(cam.fov * DEG / 2), dirOf = (yaw, pitch) => new V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
/* 让一组点刚好落进没有被界面遮住的区域 */
const fit = (pts, yaw, pitch, pad = 1) => {
  const f = dirOf(yaw, pitch).negate(), r = new V3(Math.cos(yaw), 0, -Math.sin(yaw)), u = new V3().crossVectors(r, f), fw = Math.max(80, W - inset.l - inset.r), fh = Math.max(80, H - inset.t - inset.b), kx = T2 * fw / H, ky = T2 * fh / H, t = new V3(); let d = 30;
  for (const p of pts) t.add(p); t.divideScalar(pts.length);
  for (let i = 0; i < 24; i++) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9, zz = 0; for (const p of pts) { const q = p.clone().sub(t), z = d + q.dot(f), x = q.dot(r) / z / kx, y = q.dot(u) / z / ky; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    t.addScaledVector(r, (x0 + x1) / 2 * kx * d).addScaledVector(u, (y0 + y1) / 2 * ky * d); d *= clamp(Math.max(x1 - x0, y1 - y0) / 2 * pad, .5, 2); }
  return { t, d, yaw, pitch };
};
const tableView = () => {
  const P = []; for (const x of [-9, 9]) { P.push(new V3(x, FLOOR, 5.98), new V3(x, 1.6, -OZ - .4)); } P.push(new V3(SX - 4, STY + 2.6, SZ), new V3(SX + 4, STY + 2.6, SZ)); const a = W / H, v = fit(P, 0, (a > 1.25 ? 50 : 58) * DEG, 1.03), px = H / (2 * T2 * v.d);
  if (px < 30) { const Z = []; const half = clamp(W / 46 / 2, 3.2, 9) ; for (const x of [SX - half, SX + half]) { Z.push(new V3(x, 1, SZ), new V3(x, .4, 2)); } const q = fit(Z, 0, 52 * DEG, 1); q.t.z = lerp(SZ, 2.6, .42); return q; } return v;
};
const stageView = i => {
  const m = [cur?.box, null, null][i], y0 = STY; let c, r; if (m) { const h = clamp(m.max.y, .22, .82) * SC[0], w = clamp(cur.wide, .2, .42) * SC[0]; c = h * .46; r = Math.max(h * .72, w * 1.26, 1); } else { c = .57 * SC[1]; r = 1.6; }
  const fw = W - inset.l - inset.r, fh = H - inset.t - inset.b, k = T2 * Math.min(fw * .94, fh) / H; return { t: new V3(slotX(i), y0 + c, SZ), d: r / k, yaw: [.30, .25, 0][i], pitch: [17, 14, 16][i] * DEG };
};
const go = (v, dur = 1.15) => { const a = { t: C.t.clone(), d: C.d, yaw: C.yaw, pitch: C.pitch, i: { ...insetNow } }; if (trip) tweens.delete(trip); a.yaw = v.yaw + ((a.yaw - v.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
  trip = tween(dur, t => { const k = ease(t); C.t.lerpVectors(a.t, v.t, k); C.d = Math.exp(lerp(Math.log(a.d), Math.log(v.d), k)); C.yaw = lerp(a.yaw, v.yaw, k); C.pitch = lerp(a.pitch, v.pitch, k); for (const s in inset) insetNow[s] = lerp(a.i[s], inset[s], k); }, () => { trip = null; G.t.copy(C.t); G.d = C.d; G.yaw = C.yaw; G.pitch = C.pitch; }); };
const jump = v => { if (trip) { tweens.delete(trip); trip = null; } for (const o of [C, G]) { o.t.copy(v.t); o.d = v.d; o.yaw = v.yaw; o.pitch = v.pitch; } insetNow = { ...inset }; wake(); };
const take = () => { if (trip) { tweens.delete(trip); trip = null; G.t.copy(C.t); G.d = C.d; G.yaw = C.yaw; G.pitch = C.pitch; insetNow = { ...inset }; } if (!moved) { moved = true; on.moved(true); } wake(); };
const limit = () => { const s = view === 'stage'; G.pitch = clamp(G.pitch, (s ? 2 : 14) * DEG, 88 * DEG); G.d = clamp(G.d, s ? 2.2 : 5, s ? 26 : 62); if (!s) { G.t.x = clamp(G.t.x, -9.5, 9.5); G.t.z = clamp(G.t.z, -6, 6.2); G.t.y = clamp(G.t.y, -1, 2.5); } };
const aimCam = () => { const p = dirOf(C.yaw, C.pitch).multiplyScalar(C.d).add(C.t); cam.position.copy(p); cam.lookAt(C.t); cam.setViewOffset(W, H, (insetNow.r - insetNow.l) / 2, (insetNow.b - insetNow.t) / 2, W, H); cam.updateMatrixWorld(); };

/* 阴影范围：周期表一套，展台一套；切换时先淡出再淡入 */
let shMode = ''; const shadowFor = m => { if (m === shMode) return; shMode = m; const s = sun.shadow.camera, st = m === 'stage'; sun.target.position.set(st ? SX : 0, 0, st ? SZ : 0); sun.position.copy(sun.target.position).add(new V3(-5.2, 12.5, 6.4).multiplyScalar(1.6)); Object.assign(s, st ? { left: -5.6, right: 5.6, top: 3.6, bottom: -3.2, near: 14, far: 32 } : { left: -10.8, right: 10.8, top: 9, bottom: -8.4, near: 8, far: 40 }); s.updateProjectionMatrix(); sun.target.updateMatrixWorld(); shadowDirty = true; };
const shadowSwap = m => { if (m === shMode) return; const s = sun.shadow; tween(.28, t => { s.intensity = 1 - t; }, () => { shadowFor(m); tween(.4, t => { s.intensity = t; }); }); };
shadowFor('table');

/* ---------- 昼夜 ---------- */
const DAY = ['#fbfbf9', '#dededa'], NIGHT = ['#23262b', '#0b0c0e'], c0 = new THREE.Color(), c1 = new THREE.Color(), raw = h => { const c = new THREE.Color(); c.setStyle(h, THREE.LinearSRGBColorSpace); return c; };
let near = 0;                                    /* 关灯近看时给展台补一点光 */
const applyNight = k => { night = k; scene.environmentIntensity = lerp(1, .17 + .13 * near, k); sun.intensity = lerp(1.25, .30 + .40 * near, k); U.uLight.value = lerp(1, .2 + .12 * near, k); U.uNight.value = k; shade.material.opacity = lerp(.20, .42, k); backMat.uniforms.a.value.lerpColors(raw(DAY[0]), raw(NIGHT[0]), k); backMat.uniforms.b.value.lerpColors(raw(DAY[1]), raw(NIGHT[1]), k); PM.light.emissive.setScalar(.42 * k); PM.dark.color.set(k > .5 ? '#f2dcae' : '#140f06'); PM.dark.emissive.setRGB(.36 * k, .30 * k, .20 * k); PT.nightFx.forEach(f => f(k)); items.forEach(it => { if (it.dim) it.redo = 1; }); wake(); };
const setNear = (v, now) => { const a = near; if (now || !night) { near = v; if (night) applyNight(night); } else tween(.8, t => { near = lerp(a, v, ease(t)); applyNight(night); }); };
const setNight = (v, now) => { const a = night; if (now) applyNight(v); else tween(.7, t => applyNight(lerp(a, v, ease(t)))); };

/* ---------- 柱高与筛选 ---------- */
let heights = null; const settle = () => { for (const it of items) { const on1 = !filter || it.e.cat === filter; it.goal = view === 'stage' && heights ? 0 : on1 ? (heights ? heights[it.z - 1] : 0) : -.30; it.dimGoal = on1 ? 0 : 1; } wake(); };
const rise = dt => { let ch = false; const k = 1 - Math.exp(-dt * 7), k2 = 1 - Math.exp(-dt * 14);
  for (const it of items) { const h1 = hover === it.z && !loading ? 1 : 0; if (Math.abs(h1 - it.hov) > .002) { it.hov = lerp(it.hov, h1, k2); it.redo = 1; } else it.hov = h1; if (Math.abs(it.goal - it.base) > .0008) { it.base = lerp(it.base, it.goal, still.matches ? 1 : k * (.75 + .5 * ((it.col * 7 + it.row * 3) % 10) / 10)); it.redo = 1; } else it.base = it.goal; if (Math.abs((it.dimGoal || 0) - it.dim) > .004) { it.dim = lerp(it.dim, it.dimGoal, k2); it.redo = 1; } else it.dim = it.dimGoal || 0;
    if (it.pop < 1 && it.holder) { it.pop = Math.min(1, it.pop + dt * 2.6); it.redo = 1; }
    if (it.redo) { it.redo = 0; ch = true; const i = it.z - 1; it.lift = it.y0 + it.base + it.hov * .11; plinths.setMatrixAt(i, tmpM.makeTranslation(it.x, it.lift, it.zz)); plinths.setColorAt(i, it.dim ? tmpC.lerpColors(GREY, GREYN, night).lerpColors(it.col0, tmpC, it.dim) : it.col0); uLift[i >> 2].setComponent(i & 3, it.lift); place(it); } }
  if (ch) { plinths.instanceMatrix.needsUpdate = true; plinths.instanceColor.needsUpdate = true; shadowDirty = true; } return ch; };
items.forEach(it => { it.base = 0; it.dimGoal = 0; });

/* ---------- 拾取：射线对方盒 ---------- */
const ray = new THREE.Ray(), ndc = new V3(), bx = new THREE.Box3(), hit = new V3();
const cast = (x, y) => { ndc.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam); ray.origin.copy(cam.position); ray.direction.copy(ndc).sub(cam.position).normalize(); };
const pick = (x, y) => { cast(x, y); let best = 1e9, res = null; const test = (a, b, c, d, e, f, r) => { bx.min.set(a, b, c); bx.max.set(d, e, f); if (ray.intersectBox(bx, hit)) { const q = hit.distanceTo(ray.origin); if (q < best) { best = q; res = r; } } };
  for (const it of items) { test(it.x - .5, FLOOR, it.zz - .65, it.x + .5, it.lift, it.zz + .26, it); test(it.x - .5, FLOOR, it.zz + .2, it.x + .5, it.lift - .06, it.zz + .65, it); if (it.holder && !it.away) { const w = Math.min(it.wide, .4), t = it.top * .92; test(it.x - w, it.lift, it.zz + CZ - w, it.x + w, it.lift + t, it.zz + CZ + w, it); } }
  for (let i = 0; i < 3; i++) if (models[i] || (i === 0 && cur)) { const h = i ? 1.1 : (cur.top || .6), w = i ? .5 : cur.wide; const s = SC[i]; test(slotX(i) - w * s, STY, SZ - w * s, slotX(i) + w * s, STY + h * s, SZ + w * s, { slot: i }); }
  test(SX - 4.96, FLOOR, SZ - 1.52, SX + 4.96, STY, SZ + 1.96, { stage: 1 }); return res; };
const groundAt = (x, y) => { cast(x, y); const k = (.6 - ray.origin.y) / ray.direction.y; return k > 0 && k < 200 ? ray.origin.clone().addScaledVector(ray.direction, k) : null; };

/* ---------- 指针与滚轮 ---------- */
const ptr = new Map(); let press = null, pinch = null, ex = 0, ey = 0;
const pan = (dx, dy) => { const s = 2 * T2 * G.d / H, r = new V3(Math.cos(G.yaw), 0, -Math.sin(G.yaw)), f = new V3(Math.sin(G.yaw), 0, Math.cos(G.yaw)); if (view === 'stage') { G.t.addScaledVector(r, -dx * s); G.t.y = clamp(G.t.y + dy * s, .6, 4.4); } else G.t.addScaledVector(r, -dx * s).addScaledVector(f, -dy * s / Math.max(.35, Math.sin(G.pitch))); };
const orbit = (dx, dy) => { G.yaw -= dx * .0062; G.pitch += dy * .0052; }, zoom = (f, x, y) => { const p = view === 'table' && x !== undefined ? groundAt(x, y) : null, d = G.d; G.d *= f; limit(); if (p) G.t.lerp(p, 1 - G.d / d); limit(); };
const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
canvas.addEventListener('pointerdown', e => { const [x, y] = local(e); canvas.setPointerCapture?.(e.pointerId); ptr.set(e.pointerId, [x, y]); if (ptr.size === 1) press = { x, y, b: e.button, t: performance.now(), moved: false, type: e.pointerType, pan: e.button === 2 || e.button === 1 || e.shiftKey }; else { press && (press.moved = true); pinch = null; } on.hover(null); hover = 0; wake(); });
canvas.addEventListener('pointermove', e => { const [x, y] = local(e), o = ptr.get(e.pointerId); if (!o) { if (e.pointerType === 'touch' || loading) return; const h = view === 'table' ? pick(x, y) : null, z = h?.z || 0; canvas.style.cursor = h && (h.z || h.slot !== undefined) ? 'pointer' : 'grab'; if (z !== hover) { hover = z; wake(); } on.hover(z ? items[z - 1] : null, x, y); return; }
  const dx = x - o[0], dy = y - o[1]; ptr.set(e.pointerId, [x, y]);
  if (ptr.size === 1 && press) { if (!press.moved && Math.hypot(x - press.x, y - press.y) < (press.type === 'mouse' ? 4 : 9)) return; if (!press.moved) { press.moved = true; take(); canvas.style.cursor = 'grabbing'; } spinHold = performance.now() + 3500; if (press.pan || (press.type === 'touch' && view === 'table')) pan(dx, dy); else orbit(dx, dy); limit(); wake(); }
  else if (ptr.size === 2) { const [a, b] = [...ptr.values()], q = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; if (pinch) { take(); zoom(clamp(pinch.d / q.d, .8, 1.25), q.x, q.y); if (view === 'table') { let da = q.a - pinch.a; da = Math.atan2(Math.sin(da), Math.cos(da)); G.yaw += da; pan(q.x - pinch.x, q.y - pinch.y); } else orbit(q.x - pinch.x, q.y - pinch.y); limit(); wake(); } pinch = q; } });
const up = e => { const o = ptr.get(e.pointerId); if (!o) return; ptr.delete(e.pointerId); pinch = null; canvas.style.cursor = 'grab'; if (press && !press.moved && ptr.size === 0 && e.type === 'pointerup' && press.b === 0) { const h = pick(o[0], o[1]); if (h?.z) on.pick(h.z); else if (h && h.slot !== undefined) on.slot(h.slot); else if (view === 'stage' && !h) on.empty(); } if (ptr.size === 0) press = null; else if (press) press.moved = true; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!ptr.size && hover) { hover = 0; on.hover(null); wake(); } }); canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); if (loading && !cur) return; take(); const [x, y] = local(e), k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1; zoom(Math.exp(clamp(e.deltaY * k, -160, 160) * (e.ctrlKey ? .008 : .0014)), x, y); spinHold = performance.now() + 1500; wake(); }, { passive: false });

/* ---------- 渲染循环 ---------- */
let pr = Math.min(devicePixelRatio || 1, small ? 2 : 2), slow = 0, fast = 0, count = 0; const lock = window.PT_PR; if (lock) pr = lock;
/* 画面跟不上时降低分辨率；全景和近看分开记，互不拖累 */
const prs = { table: pr, stage: pr }, setPr = v => { if (lock || v === pr) return; pr = v; R.setPixelRatio(pr); R.setSize(W, H, false); wake(); };
const resize = (w, h) => { if (w === W && h === H) return false; W = w; H = h; R.setPixelRatio(pr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); backMat.uniforms.r.value = w / h; wake(); return true; };
const frame = now => {
  const dt = last ? Math.min(.05, (now - last) / 1000) : .016, rawDt = last ? now - last : 16; last = now; clock += dt; U.uTime.value = clock;
  if (loading) build(); for (const t of [...tweens]) { t.t += dt; const k = clamp(t.t / t.dur, 0, 1); t.f(k); if (k >= 1) { tweens.delete(t); t.done && t.done(); } }
  let act = tweens.size > 0 || loading; if (rise(dt)) act = true;
  if (!trip) { const k = 1 - Math.exp(-dt * 13); const e = C.t.distanceTo(G.t) + Math.abs(C.d - G.d) + Math.abs(C.yaw - G.yaw) * 5 + Math.abs(C.pitch - G.pitch) * 5; if (e > .0004) { C.t.lerp(G.t, k); C.d = lerp(C.d, G.d, k); C.yaw = lerp(C.yaw, G.yaw, k); C.pitch = lerp(C.pitch, G.pitch, k); act = true; } }
  const roll = !still.matches && now < idleAt + (view === 'stage' ? 76000 : 0) && !document.hidden, want = roll && now > spinHold ? 1 : 0; spinK = lerp(spinK, want, 1 - Math.exp(-dt * 3)); if (spinK < .003 && !want) spinK = 0;
  if (cur && models[0] && !still.matches) { const s = spinK * dt; if (s > 0) { const m = models[0]; if (SWING.has(cur.e.s)) { m.userData.ph = (m.userData.ph || 0) + s * .55; spin = .42 * Math.sin(m.userData.ph); } else spin += s * .30; m.rotation.y = spin; shadowDirty = shadowDirty || view === 'stage' || count % 3 === 0; act = true; }
    for (const m of models) if (m) for (const f of m.userData.ticks || []) f(clock, s); if (view === 'stage' && (roll || spinK)) act = true; }
  if (act) dirty = Math.max(dirty, 2);
  if (dirty > 0) { dirty--; count++; aimCam(); if (shadowDirty && (!loading || count % 5 === 0)) { R.shadowMap.needsUpdate = true; shadowDirty = false; } R.render(scene, cam);
    if (!lock && !loading && act && rawDt < 400) { if (rawDt > 30) slow++; else slow = Math.max(0, slow - .5); if (slow > 24 && pr > .8) { slow = 0; setPr(prs[view] = Math.max(.8, pr * .82)); } } }
  if (dirty > 0 || act) requestAnimationFrame(frame); else running = false;
};
let next = 0; const order = items.map(i => i.z);
const build = () => { const t0 = performance.now(); do { const it = items[order[next] - 1]; if (it !== cur) { make(it); it.pop = it.pop || .001; place(it); } next++; on.progress(next); if (next >= order.length) { loading = false; shadowDirty = true; on.ready(); wake(); return; } } while (performance.now() - t0 < 12); };

canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); on.lost(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; wake(); } });

return {
  items, byCell, resize, wake, setNight, renderer: R,
  start(z) { select(z, true); applyNight(night); jump(tableView()); },
  insets(i, soft) { inset = i; if (!soft) insetNow = { ...i }; wake(); },
  open(z, i = 0, now) { const same = cur && cur.z === z; if (!same || view === 'table') setPr(prs.stage = prs.table); view = 'stage'; tab = i; hover = 0; setNear(1, now); if (!same) select(z, now); settle(); if (now) { jump(stageView(i)); shadowFor('stage'); } else { go(stageView(i)); shadowSwap('stage'); } moved = false; },
  tab(i) { tab = i; go(stageView(i), .8); moved = false; },
  close(now) { view = 'table'; setPr(prs.table); hover = 0; setNear(0, now); settle(); if (now) { jump(tableView()); shadowFor('table'); } else { go(tableView()); shadowSwap('table'); } moved = false; on.moved(false); },
  reframe(now) { const v = view === 'stage' ? stageView(tab) : tableView(); now ? jump(v) : go(v, .7); moved = false; on.moved(false); },
  isMoved: () => moved, pick, project(x, y, z) { const v = new V3(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }, heights(h) { heights = h; settle(); }, filter(c) { filter = c; settle(); },
  hover(z) { hover = z; wake(); }, showing: () => cur?.z, where(z) { const it = items[z - 1], v = new V3(it.x, it.lift + .3, it.zz).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; },
  reveal(z) { const [x, y] = this.where(z), p = 40; if (x < inset.l + p || x > W - inset.r - p || y < inset.t + p || y > H - inset.b - p) { const it = items[z - 1]; G.t.set(it.x, it.y0, it.zz); if (trip) { tweens.delete(trip); trip = null; } if (!moved) { moved = true; on.moved(true); } wake(); } },
  zoom(f) { take(); zoom(f); wake(); }, quality(v) { pr = v; R.setPixelRatio(pr); R.setSize(W, H, false); wake(); }, hasCrystal: () => !!(cur && PT.crystalInfo(cur.z)), stats: () => ({ ...R.info.render, geo: R.info.memory.geometries, pr }),
};
};
