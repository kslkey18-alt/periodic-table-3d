/* 原子模型。原子核按真实的质子数、中子数紧密堆积；电子按各壳层的真实个数排布。
   原子核相对电子轨道放大了约一万倍，否则根本看不见。 */
window.PT = window.PT || {};
{
const K = PT.kit, M = PT.mat, { TAU } = K;
/* 294 个小球从随机位置互相推开、向中心聚拢，得到一次密堆积；取最靠内的 A 个就是质量数为 A 的核 */
let packed;
const pack = () => {
  if (packed) return packed;
  const N = 294, r = K.rng(11), P = []; for (let i = 0; i < N; i++) { const d = K.randDir(r), q = 7.6 * Math.cbrt(r()); P.push(d.map(x => x * q)); }
  for (let it = 0; it < 150; it++) {
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const a = P[i], b = P[j], x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2], d2 = x * x + y * y + z * z; if (d2 < 3.61 && d2 > 1e-9) { const d = Math.sqrt(d2), k = (1.9 - d) / d * .5; a[0] += x * k; a[1] += y * k; a[2] += z * k; b[0] -= x * k; b[1] -= y * k; b[2] -= z * k; } }
    const s = 1 - (it < 130 ? .06 : .012); for (const p of P) { p[0] *= s; p[1] *= s; p[2] *= s; }
  }
  return packed = P.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
};
/* 返回 {pos, R}，小球半径为 1 */
PT.nucleus = A => {
  if (A === 1) return { pos: [[0, 0, 0]], R: 1 };
  if (A === 4) { const k = .72; return { pos: [[k, k, k], [k, -k, -k], [-k, k, -k], [-k, -k, k]], R: 2.2 }; }
  const p = pack().slice(0, A), c = [0, 1, 2].map(i => p.reduce((s, q) => s + q[i], 0) / A), pos = p.map(q => K.sub(q, c));
  return { pos, R: Math.max(...pos.map(q => Math.hypot(...q))) + 1 };
};
PT.isProton = (i, Z, A) => Math.floor((i + 1) * Z / A) > Math.floor(i * Z / A);

/* 展台上的原子：半径约 .5，中心在 y=.5 */
PT.atom = (z, q = 2) => {
  const e = PT.data[z - 1], g = new THREE.Group(), body = new THREE.Group(), { pos, R } = PT.nucleus(e.A), n = e.sh.length;
  body.position.y = .5; g.add(body);
  const Rn = .055 + .105 * Math.cbrt(e.A / 294) + (n === 1 ? .015 : 0), s = Rn / R, geo = K.sphere(1, q === 2 ? 3 : 1), mat = M.solid({ metal: 0, rough: .26, bump: .02 }), nu = new THREE.InstancedMesh(geo, mat, e.A);
  for (let i = 0; i < e.A; i++) { const p = pos[i]; nu.setMatrixAt(i, K.mat(p[0] * s, p[1] * s, p[2] * s, 0, 0, 0, s)); nu.setColorAt(i, M.lin(PT.isProton(i, z, e.A) ? [.82, .07, .04] : [.52, .57, .66])); }
  nu.castShadow = true; body.add(nu);
  const ringMat = M.lum({ base: [.24, .27, .32], color: [.35, .42, .55], day: 0, night: .55, rough: .4, metal: .4 }), eMat = M.solid({ color: [.02, .20, .78], metal: 0, rough: .12, emissive: [.02, .22, .9], ei: .55 }), eg = K.sphere(1, q === 2 ? 3 : 1), shells = [];
  e.sh.forEach((c, i) => {
    const r = n === 1 ? .34 : Rn + .055 + (.485 - Rn - .055) * (i + 1) / n, S = new THREE.Group(), t = new THREE.TorusGeometry(r, .0016, 5, q === 2 ? 180 : 72); t.rotateX(Math.PI / 2);
    const tr = new THREE.Mesh(t, ringMat), im = new THREE.InstancedMesh(eg, eMat, c), er = Math.min(.0125, r * TAU / c * .32); for (let k = 0; k < c; k++) { const a = k / c * TAU; im.setMatrixAt(k, K.mat(Math.cos(a) * r, 0, Math.sin(a) * r, 0, 0, 0, er)); }
    S.add(tr, im); S.rotation.set(.32 + .10 * (i & 1 ? -1 : 1), 0, n === 1 ? .2 : (i - (n - 1) / 2) * .24); body.add(S); shells.push([im, .9 / Math.sqrt(i + 1) * (i & 1 ? -1 : 1)]);
  });
  g.userData.ticks = [(t, dt) => { for (const [m, w] of shells) m.rotation.y += w * dt; nu.rotation.y += .12 * dt; }];
  return g;
};
}
