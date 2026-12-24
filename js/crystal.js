/* 晶体结构。晶格常数（pm）和原子坐标取自实测值，按坐标逐个摆放原子；
   PT.crystalInfo(z) 返回类型、晶格常数、配位数等，PT.crystal(z, q) 返回展台上的模型。 */
window.PT = window.PT || {};
{
const K = PT.kit, M = PT.mat, D2R = Math.PI / 180;
const cen = { P: [[0, 0, 0]], F: [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]], I: [[0, 0, 0], [.5, .5, .5]], C: [[0, 0, 0], [.5, .5, 0]], R: [[0, 0, 0], [2 / 3, 1 / 3, 1 / 3], [1 / 3, 2 / 3, 2 / 3]] };
const plus = (basis, c) => basis.flatMap(b => cen[c].map(t => b.map((x, i) => x + t[i])));
/* 夹心层里的 A、B、C 三种堆放位置 */
const LAYER = { A: [0, 0], B: [2 / 3, 1 / 3], C: [1 / 3, 2 / 3] }, stack = s => [...s].map((ch, i) => [...LAYER[ch], i / s.length]);
const cmce = (y, z) => plus([[0, y, z], [0, .5 - y, z + .5], [0, y + .5, .5 - z], [0, -y, -z]], 'C');
const h18 = (x, z) => plus([[x, -x, z], [x, 2 * x, z], [-2 * x, -x, z], [-x, x, -z], [2 * x, x, -z], [-x, -2 * x, -z]], 'R');
const mol2 = (sites, axis, half) => sites.flatMap((s, i) => { const u = axis(i); return [1, -1].map(k => ({ s, u, h: k * half })); });

/* 每种结构类型：cell 晶胞，basis 原子坐标，n 画几个晶胞，hex 画成六棱柱（半径为 a 的倍数），cut 连线的距离上限 */
const TYPE = {
  bcc: ([a]) => ({ name: '体心立方', cn: '8', cell: [a, a, a], basis: cen.I, cut: a * .88 }),
  fcc: ([a]) => ({ name: '面心立方', cn: '12', cell: [a, a, a], basis: cen.F, cut: a * .72 }),
  sc: ([a]) => ({ name: '简单立方', cn: '6', cell: [a, a, a], basis: cen.P, cut: a * 1.02, n: [2, 2, 2] }),
  dia: ([a]) => ({ name: '金刚石型立方', cn: '4', cell: [a, a, a], basis: plus([[0, 0, 0], [.25, .25, .25]], 'F'), cut: a * .45, cov: 1 }),
  hcp: ([a, c]) => ({ name: '六方密堆积', cn: c / a > 1.75 ? '6 + 6' : '12', cell: [a, a, c, 90, 90, 120], basis: stack('AB'), cut: Math.max(a, Math.hypot(a / Math.sqrt(3), c / 2)) * 1.02, hex: 1.02 }),
  dhcp: ([a, c]) => ({ name: '双六方密堆积（ABAC）', cn: '12', cell: [a, a, c, 90, 90, 120], basis: stack('ABAC'), cut: a * 1.03, hex: 1.02 }),
  sm: ([a, c]) => ({ name: '钐型九层堆积', cn: '12', cell: [a, a, c, 90, 90, 120], basis: stack('ABABCBCAC'), cut: a * 1.03, hex: 1.02 }),
  bct: ([a, c]) => ({ name: '体心四方', cn: c > a ? '4 + 8' : '8 + 2', cell: [a, a, c], basis: cen.I, cut: 345 }),
  bsn: ([a, c]) => ({ name: '四方（白锡型）', cn: '4 + 2', cell: [a, a, c], basis: [[0, 0, 0], [0, .5, .25], [.5, 0, .75], [.5, .5, .5]], cut: 320, n: [1, 1, 2] }),
  a7: ([a, c, z]) => ({ name: '三方（褶皱双层）', cn: '3 + 3', cell: [a, a, c, 90, 90, 120], basis: plus([[0, 0, z], [0, 0, -z]], 'R'), cut: Math.hypot(a / Math.sqrt(3), c * (2 / 3 - 2 * z)) < Math.hypot(a / Math.sqrt(3), c * (2 * z - 1 / 3)) ? Math.hypot(a / Math.sqrt(3), c * (2 / 3 - 2 * z)) * 1.05 : Math.hypot(a / Math.sqrt(3), c * (2 * z - 1 / 3)) * 1.05, hex: 1.56, cov: 1 }),
  chain: ([a, c, x]) => ({ name: '三方（螺旋链）', cn: '2 + 4', cell: [a, a, c, 90, 90, 120], basis: [[x, 0, 1 / 3], [0, x, 2 / 3], [-x, -x, 0]], cut: a * .66, hex: 1.3, n: [1, 1, 3], cov: 1 }),
  ga: ([a, b, c, y, z]) => ({ name: '正交（镓型）', cn: '1 + 6', cell: [a, b, c], basis: cmce(y, z), cut: 280, cov: 1, n: [2, 1, 1] }),
  bp: ([a, b, c, y, z]) => ({ name: '正交（黑磷，褶皱层）', cn: '3', cell: [a, b, c], basis: cmce(y, z), cut: 235, n: [3, 1, 2], cov: 1, turn: 1 }),
  x2: ([a, b, c, y, z]) => ({ name: '正交（双原子分子）', cn: '1', cell: [a, b, c], basis: cmce(y, z), cut: 1e2 * 2.9, mol: 2 }),
  h2: ([a, c]) => ({ name: '六方密堆积（H₂ 分子）', cn: '1', cell: [a, a, c, 90, 90, 120], pairs: mol2(stack('AB'), i => null, 37), cut: 80, hex: 1.02, mol: 2 }),
  n2: ([a, x]) => ({ name: '立方（N₂ 分子）', cn: '1', cell: [a, a, a], basis: [[x, x, x], [.5 - x, -x, x + .5], [-x, x + .5, .5 - x], [x + .5, .5 - x, -x], [-x, -x, -x], [.5 + x, x, .5 - x], [x, .5 - x, .5 + x], [.5 - x, .5 + x, x]], cut: 120, mol: 2 }),
  o2: ([a, b, c, be, d]) => { const z = d / 2 / (c * Math.sin(be * D2R)), x = -z * c * Math.cos(be * D2R) / a; return { name: '单斜（O₂ 分子）', cn: '1', cell: [a, b, c, 90, be, 90], basis: plus([[x, 0, z], [-x, 0, -z]], 'C'), cut: 130, mol: 2, n: [1, 2, 1] }; },
  f2: ([a, b, c, be, d]) => { const h = d / 2, t = 18 * D2R, z = h * Math.cos(t) / (c * Math.sin(be * D2R)), x = -z * c * Math.cos(be * D2R) / a, y = h * Math.sin(t) / b, L = []; for (const [cx, cy, cz, k] of [[.25, .25, 0, 1], [.75, .75, 0, 1], [.75, .25, .5, -1], [.25, .75, .5, -1]]) L.push([cx + x, cy + k * y, cz + z], [cx - x, cy - k * y, cz - z]); return { name: '单斜（F₂ 分子）', cn: '1', cell: [a, b, c, 90, be, 90], basis: L, cut: 150, mol: 2, n: [1, 2, 1] }; },
  s8: ([a, b, c]) => ({ name: '正交（S₈ 冠状环分子）', cn: '2', cell: [a, b, c], basis: [[.8554, .9526, .9516], [.7844, .0301, .0763], [.7069, .9795, .0040], [.7862, .9073, .1290]].flatMap(([x, y, z]) => plus([[x, y, z], [.75 - x, .75 - y, z], [.75 - x, y, .75 - z], [x, .75 - y, .75 - z], [-x, -y, -z], [x + .25, y + .25, -z], [x + .25, -y, z + .25], [-x, y + .25, z + .25]], 'F')), cut: 215, mol: 8 }),
  b12: ([a, c]) => ({ name: '三方（α 硼，B₁₂ 二十面体）', cn: '6', cell: [a, a, c, 90, 90, 120], basis: [...h18(.1189, .8912), ...h18(.1969, .0243)], cut: 183, cut2: 172, mol: 12, rhomb: 1 }),
  mn: ([a]) => { const S = [[0, 0, 0]], x = .317; S.push([x, x, x], [-x, -x, x], [-x, x, -x], [x, -x, -x]); for (const [p, q] of [[.356, .034], [.089, .282]]) for (const [u, v, w] of [[p, p, q], [p, q, p], [q, p, p]]) S.push([u, v, w], [-u, -v, w], [-u, v, -w], [u, -v, -w]); return { name: '立方（α 锰，58 原子晶胞）', cn: '12–16', cell: [a, a, a], basis: plus(S, 'I'), cut: 272 }; },
  u: ([a, b, c, y]) => ({ name: '正交（α 铀，波纹层）', cn: '4 + 8', cell: [a, b, c], basis: plus([[0, y, .25], [0, -y, .75]], 'C'), cut: 290, n: [2, 1, 2] }),
  np: ([a, b, c]) => ({ name: '正交（α 镎）', cn: '4 + 10', cell: [a, b, c], basis: [[.036, .208], [.319, .842]].flatMap(([x, z]) => [[x, .25, z], [.5 - x, .75, z + .5], [-x, .75, -z], [x + .5, .25, .5 - z]]), cut: 285, n: [1, 2, 1] }),
  pu: ([a, b, c, be]) => ({ name: '单斜（α 钚，16 原子晶胞）', cn: '4 + 10', cell: [a, b, c, 90, be, 90], basis: [[.345, .162], [.767, .168], [.128, .340], [.657, .457], [.025, .618], [.473, .653], [.328, .926], [.869, .894]].flatMap(([x, z]) => [[x, .25, z], [-x, .75, -z]]), cut: 280, n: [1, 2, 1] }),
  rho: ([a, al]) => ({ name: '三方（菱面体）', cn: '6 + 6', cell: [a, a, a, al, al, al], basis: cen.P, cut: a * 1.03, n: [2, 2, 2] }),
  gra: ([a, c]) => ({ name: '六方层状（石墨）', cn: '3', cell: [a, a, c, 90, 90, 120], basis: [[1 / 3, 2 / 3, 0], [2 / 3, 1 / 3, 0], [0, 0, .5], [1 / 3, 2 / 3, .5]], cut: 150, hex: 1.56, cov: 1 }),
};
/* 类型, 晶格常数…  '*' 开头表示理论预测 */
const T = {
  H: ['h2', 377.6, 616.2], He: ['hcp', 357.7, 584.2], Li: ['bcc', 351], Be: ['hcp', 228.58, 358.43], B: ['b12', 491.8, 1258], C: ['dia', 356.7], N: ['n2', 566.1, .056], O: ['o2', 540.3, 342.9, 508.6, 132.53, 121], F: ['f2', 550, 328, 728, 102.17, 142], Ne: ['fcc', 446.4],
  Na: ['bcc', 429.06], Mg: ['hcp', 320.94, 521.08], Al: ['fcc', 404.95], Si: ['dia', 543.09], P: ['bp', 331.36, 1047.8, 437.63, .10168, .08056], S: ['s8', 1046.46, 1286.6, 2448.6], Cl: ['x2', 624, 448, 826, .117, .102], Ar: ['fcc', 531.1],
  K: ['bcc', 532.8], Ca: ['fcc', 558.84], Sc: ['hcp', 330.9, 527.33], Ti: ['hcp', 295.08, 468.55], V: ['bcc', 302.7], Cr: ['bcc', 288.5], Mn: ['mn', 891.25], Fe: ['bcc', 286.65], Co: ['hcp', 250.71, 406.95], Ni: ['fcc', 352.4], Cu: ['fcc', 361.49], Zn: ['hcp', 266.49, 494.68], Ga: ['ga', 451.97, 766.33, 452.6, .1539, .0798], Ge: ['dia', 565.75], As: ['a7', 375.98, 1054.75, .2271], Se: ['chain', 436.62, 495.36, .2254], Br: ['x2', 667, 448, 872, .135, .110], Kr: ['fcc', 564.6],
  Rb: ['bcc', 570.5], Sr: ['fcc', 608.49], Y: ['hcp', 364.74, 573.06], Zr: ['hcp', 323.2, 514.7], Nb: ['bcc', 330.04], Mo: ['bcc', 314.7], Tc: ['hcp', 274.1, 439.9], Ru: ['hcp', 270.59, 428.15], Rh: ['fcc', 380.34], Pd: ['fcc', 389.07], Ag: ['fcc', 408.53], Cd: ['hcp', 297.94, 561.86], In: ['bct', 325.23, 494.61], Sn: ['bsn', 583.18, 318.19], Sb: ['a7', 430.7, 1127.3, .2336], Te: ['chain', 445.72, 592.9, .2636], I: ['x2', 718, 471, 981, .1543, .1174], Xe: ['fcc', 613.2],
  Cs: ['bcc', 614.1], Ba: ['bcc', 502.8], La: ['dhcp', 377.2, 1214.4], Ce: ['fcc', 516.1], Pr: ['dhcp', 367.25, 1183.54], Nd: ['dhcp', 365.8, 1179.9], Pm: ['dhcp', 365, 1165], Sm: ['sm', 362.1, 2625], Eu: ['bcc', 458.1], Gd: ['hcp', 363.6, 578.26], Tb: ['hcp', 360.1, 569.36], Dy: ['hcp', 359.3, 565.37], Ho: ['hcp', 357.73, 561.58], Er: ['hcp', 355.88, 558.74], Tm: ['hcp', 353.75, 555.46], Yb: ['fcc', 548.47], Lu: ['hcp', 350.31, 555.09],
  Hf: ['hcp', 319.64, 505.11], Ta: ['bcc', 330.13], W: ['bcc', 316.52], Re: ['hcp', 276.1, 445.6], Os: ['hcp', 273.44, 431.73], Ir: ['fcc', 383.9], Pt: ['fcc', 392.42], Au: ['fcc', 407.82], Hg: ['rho', 300.5, 70.53], Tl: ['hcp', 345.66, 552.48], Pb: ['fcc', 495.08], Bi: ['a7', 454.6, 1186.2, .2339], Po: ['sc', 335.9],
  Ra: ['bcc', 514.8], Ac: ['fcc', 531.1], Th: ['fcc', 508.42], Pa: ['bct', 392.5, 323.8], U: ['u', 285.37, 586.95, 495.48, .1025], Np: ['np', 666.3, 472.3, 488.7], Pu: ['pu', 618.3, 482.2, 1096.3, 101.79], Am: ['dhcp', 346.81, 1124.1], Cm: ['dhcp', 349.6, 1133.1], Bk: ['dhcp', 341.6, 1106.9], Cf: ['dhcp', 338, 1102.5], Es: ['fcc', 575],
};
const COND = { H: '固态，约 4 K', He: '约 2 K，并加压到 26 个大气压', N: 'α 相，−238 ℃ 以下', O: 'α 相，−249 ℃ 以下', F: 'α 相，−228 ℃ 以下', Ne: '固态，约 4 K', Ar: '固态，约 4 K', Kr: '固态，约 4 K', Xe: '固态，约 4 K', Cl: '固态，−101 ℃ 以下', Br: '固态，−7 ℃ 以下', Hg: '固态，−39 ℃ 以下', Ga: '固态，29.8 ℃ 以下' };
const NOTE = { C: '左边是金刚石，右边是石墨。同样的碳原子，连接方式不同，一个最硬，一个能写字。', P: '红磷粉末没有长程有序的结构，这里展示的是最稳定的同素异形体黑磷。', B: '真实的硼样品多为 β 硼，晶胞里有一百多个原子；这里展示结构更清楚的 α 硼。', Sn: '低于 13 ℃ 时，白锡会慢慢变成金刚石结构的灰锡。', Ce: '常温下的 γ 相。', He: '只有加压才能让氦凝固。', Zn: '沿柱轴方向被拉长，偏离了理想的密堆积。', Cd: '沿柱轴方向被拉长，偏离了理想的密堆积。', H: '低温下 H₂ 分子仍在自由转动，图中的朝向是随机取的。', Po: '唯一在常压下呈简单立方结构的元素。', Mn: '四种不等价的位置挤在一个晶胞里，是金属中最复杂的结构之一。' };

/* 晶胞矢量（直角坐标，y 为 c 轴方向） */
const vectors = ([a, b, c, al = 90, be = 90, ga = 90]) => { const ca = Math.cos(al * D2R), cb = Math.cos(be * D2R), cg = Math.cos(ga * D2R), sg = Math.sin(ga * D2R), cy = (ca - cb * cg) / sg, cz = Math.sqrt(1 - cb * cb - cy * cy), R = v => [v[0], v[2], -v[1]]; return [R([a, 0, 0]), R([b * cg, b * sg, 0]), R([c * cb, c * cy, c * cz])]; };
const at = (V, f) => [0, 1, 2].map(i => V[0][i] * f[0] + V[1][i] * f[1] + V[2][i] * f[2]);
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const spec = sym => { const t = T[sym]; return t && { ...TYPE[t[0]](t.slice(1)), kind: t[0], par: t.slice(1) }; };

/* 由晶胞生成要画的原子、键和框线 */
const build = s => {
  let V = vectors(s.cell); const n = s.n || [1, 1, 1], E = 1e-3, atoms = [], bonds = [];
  if (s.pairs) { const r = K.rng(5), H = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = 0; k <= 1; k++) for (const l of stack('AB')) { const c = at(V, [l[0] + i, l[1] + j, l[2] + k]); if (Math.hypot(c[0], c[2]) > s.cell[0] * s.hex || c[1] > s.cell[2] + 1) continue; const u = K.randDir(r), o = atoms.length; atoms.push(c.map((x, m) => x + u[m] * 37), c.map((x, m) => x - u[m] * 37)); bonds.push([o, o + 1]); } }
  else if (s.mol) {
    /* 分子晶体：先铺开一大片，再按连通关系分子整取整舍 */
    const big = [], inv = V, key = [];
    const reg = s.rhomb ? [at(V, [2 / 3, 1 / 3, 1 / 3]), at(V, [-1 / 3, 1 / 3, 1 / 3]), at(V, [-1 / 3, -2 / 3, 1 / 3])] : V, m3 = new THREE.Matrix3().set(reg[0][0], reg[1][0], reg[2][0], reg[0][1], reg[1][1], reg[2][1], reg[0][2], reg[1][2], reg[2][2]).invert(), frac = p => new THREE.Vector3(...p).applyMatrix3(m3).toArray();
    for (let i = -2; i <= n[0] + 1; i++) for (let j = -2; j <= n[1] + 1; j++) for (let k = -1; k <= n[2]; k++) for (const b of s.basis) { const f = [((b[0] % 1) + 1) % 1 + i, ((b[1] % 1) + 1) % 1 + j, ((b[2] % 1) + 1) % 1 + k], p = at(V, f), g = frac(p); if (g.every((x, d) => x > -.75 && x < n[d] + .75)) big.push(p); }
    const link = big.map(() => []), lim = s.cut; for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) { const d = dist(big[i], big[j]); if (d < lim && (!s.rhomb || d > s.cut2)) { link[i].push(j); link[j].push(i); } }
    const seen = new Uint8Array(big.length); for (let i = 0; i < big.length; i++) if (!seen[i]) { const q = [i]; seen[i] = 1; for (let h = 0; h < q.length; h++) for (const j of link[q[h]]) if (!seen[j]) { seen[j] = 1; q.push(j); } if (q.length !== s.mol) continue; const c = [0, 1, 2].map(k => q.reduce((a, j) => a + big[j][k], 0) / q.length), f = frac(c); if (!f.every((x, d) => x > -E * 9 && x < n[d] + E * 9)) continue; const o = atoms.length, id = new Map(q.map((j, k) => [j, o + k])); for (const j of q) atoms.push(big[j]); for (const j of q) for (const k of link[j]) if (k > j) bonds.push([id.get(j), id.get(k)]); }
    if (s.rhomb) { V = reg; const m = atoms.length; for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) if (dist(atoms[i], atoms[j]) <= s.cut2) bonds.push([i, j, 1]); }
  } else {
    const w = s.hex ? 3 : 1; const lo = [s.hex ? -w : 0, s.hex ? -w : 0, 0], hi = [s.hex ? w : n[0], s.hex ? w : n[1], n[2]], seen = new Set();
    for (let i = lo[0] - 1; i <= hi[0]; i++) for (let j = lo[1] - 1; j <= hi[1]; j++) for (let k = -1; k <= hi[2]; k++) for (const b of s.basis) {
      const f = [b[0] + i, b[1] + j, b[2] + k]; if (f[2] < -E || f[2] > n[2] + E) continue; if (!s.hex && (f[0] < -E || f[0] > n[0] + E || f[1] < -E || f[1] > n[1] + E)) continue; const p = at(V, f); if (s.hex && Math.hypot(p[0], p[2]) > s.cell[0] * s.hex) continue; const id = p.map(x => Math.round(x / 4)).join(); if (seen.has(id)) continue; seen.add(id); atoms.push(p); }
    for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) if (dist(atoms[i], atoms[j]) <= s.cut) bonds.push([i, j]);
    /* 去掉补丁边缘的孤零零的原子 */
    if (s.cov && s.hex) { const deg = new Int16Array(atoms.length); bonds.forEach(([i, j]) => { deg[i]++; deg[j]++; }); const map = new Map(), A = []; atoms.forEach((p, i) => { if (deg[i]) { map.set(i, A.length); A.push(p); } }); bonds.forEach(b => { b[0] = map.get(b[0]); b[1] = map.get(b[1]); }); atoms.splice(0, atoms.length, ...A); }
  }
  const lines = [], N = n;
  if (s.hex && s.hex < 1.1) { const a = s.cell[0], h = s.cell[2] * n[2]; for (let i = 0; i < 6; i++) { const p = i * 60 * D2R, q = (i + 1) * 60 * D2R; for (const y of [0, h]) lines.push([[Math.cos(p) * a, y, Math.sin(p) * a], [Math.cos(q) * a, y, Math.sin(q) * a]]); lines.push([[Math.cos(p) * a, 0, Math.sin(p) * a], [Math.cos(p) * a, h, Math.sin(p) * a]]); } }
  else if (!s.hex) for (let k = 0; k < 3; k++) { const u = (k + 1) % 3, v = (k + 2) % 3; for (let i = 0; i <= N[u]; i++) for (let j = 0; j <= N[v]; j++) { const f = [0, 0, 0], g = [0, 0, 0]; f[u] = g[u] = i; f[v] = g[v] = j; g[k] = N[k]; lines.push([at(V, f), at(V, g)]); } }
  return { atoms, bonds, lines };
};
/* 最近邻距离（pm），在足够大的一片里数 */
const nearest = s => { const { atoms } = build({ ...s }); let m = 1e9; for (let i = 0; i < Math.min(atoms.length, 400); i++) for (let j = i + 1; j < atoms.length; j++) m = Math.min(m, dist(atoms[i], atoms[j])); return m; };

const model = (g, s, size, x, col, q) => {
  const { atoms, bonds, lines } = build(s), all = [...atoms, ...lines.flat()], lo = [0, 1, 2].map(i => Math.min(...all.map(p => p[i]))), hi = [0, 1, 2].map(i => Math.max(...all.map(p => p[i]))), c = lo.map((l, i) => (l + hi[i]) / 2), R = Math.max(...all.map(p => dist(p, c))), k = size / R, P = p => p.map((v, i) => (v - c[i]) * k);
  let nn = 1e9; for (const [i, j, e] of bonds) if (!e) nn = Math.min(nn, dist(atoms[i], atoms[j])); if (nn > 1e8) nn = s.cell[0]; const body = new THREE.Group(); body.position.set(x, .5, 0); g.add(body);
  const r = Math.min(.075, nn * k * (s.mol ? .36 : s.cov ? .25 : .27)), am = M.solid({ color: col, metal: 0, rough: .2, bump: 0 }), im = new THREE.InstancedMesh(K.sphere(1, q === 2 ? 4 : 2), am, atoms.length); atoms.forEach((p, i) => im.setMatrixAt(i, K.mat(...P(p), 0, 0, 0, r))); im.castShadow = im.receiveShadow = true; body.add(im);
  const br = s.mol || s.cov ? r * .42 : r * .16, stick = K.cyl(1, 1, q === 2 ? 14 : 8, 0), bm = s.mol || s.cov ? M.solid({ color: [.42, .45, .50], metal: .2, rough: .35, bump: 0 }) : M.solid({ color: [.34, .37, .42], metal: .5, rough: .4, bump: 0 });
  if (bonds.length) { const B = new THREE.InstancedMesh(stick, bm, bonds.length); bonds.forEach(([i, j, e], n) => { const a = P(atoms[i]), b = P(atoms[j]), d = K.sub(b, a), l = Math.hypot(...d), w = e ? br * .5 : br; B.setMatrixAt(n, K.aim(a, d, 0, w, l, w)); }); B.castShadow = true; body.add(B); }
  if (lines.length) { const L = new THREE.InstancedMesh(stick, M.lum({ base: [.03, .035, .045], color: [.42, .46, .52], day: 0, night: 1 }), lines.length); lines.forEach(([a, b], n) => { a = P(a); b = P(b); const d = K.sub(b, a); L.setMatrixAt(n, K.aim(a, d, 0, .0032, Math.hypot(...d), .0032)); }); body.add(L); }
  if (s.turn) body.rotation.y = .5; return body;
};
PT.crystal = (z, q = 2, color) => {
  const e = PT.data[z - 1], sym = e.s, g = new THREE.Group(), fr = { Fr: ['bcc', 560], At: ['fcc', 500], Rn: ['fcc', 640] }[sym], s = fr ? { ...TYPE[fr[0]](fr.slice(1)), kind: fr[0], par: fr.slice(1) } : spec(sym); if (!s) return null;
  const col = color || [.10, .32, .62], spin = [];
  if (sym === 'C') { spin.push(model(g, s, .40, -.42, col, q), model(g, { ...TYPE.gra([246.1, 670.8]) }, .40, .42, col, q)); }
  else spin.push(model(g, s, .54, 0, col, q));
  g.userData.ticks = [(t, dt) => { for (const b of spin) b.rotation.y += .22 * dt; }]; return g;
};
/* 给界面用的说明；没有实验数据的返回 null */
PT.crystalInfo = z => {
  const sym = PT.data[z - 1].s, pred = { Fr: '体心立方', At: '面心立方', Rn: '面心立方' }[sym]; if (pred) return { name: pred, pred: true, cn: pred === '体心立方' ? '8' : '12', cond: '理论预测，尚未实测' };
  const s = spec(sym); if (!s) return null; const [a, b, c, al = 90, be = 90, ga = 90] = s.cell, f = x => x >= 1000 ? x.toFixed(0) : x.toFixed(1), eq = (x, y) => Math.abs(x - y) < .01, lat = [`a = ${f(a)}`]; if (!eq(a, b)) lat.push(`b = ${f(b)}`); if (!eq(a, c)) lat.push(`c = ${f(c)}`); const ang = []; if (s.kind === 'rho') ang.push(`α = ${al.toFixed(1)}°`); if (be !== 90 && s.kind !== 'rho') ang.push(`β = ${be.toFixed(1)}°`);
  const [A, B, C] = vectors(s.cell), vol = Math.abs(A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) * 1e-6, rho = (s.pairs || s.basis).length * parseFloat(PT.data[z - 1].w.replace(/[^\d.]/g, '')) / (.602214 * vol);   /* 由晶胞体积和原子数算出的密度，g/cm³ */
  return { rho, name: s.name, cn: s.cn, lat: lat.join('，') + ' pm' + (ang.length ? '，' + ang.join('，') : ''), nn: nearest(s), cond: COND[sym] || '常温常压', note: NOTE[sym], pred: false };
};
PT._crystal = { spec, build, vectors, T };
}
