/* 建模工具：随机数、噪声、多面体切割、等值面、车削、扫掠、立体文字、合并。
   这里产出的都是真正的三角网格，不涉及任何图片。 */
window.PT = window.PT || {};
{
const K = PT.kit = {};
const TAU = Math.PI * 2;

/* ---------- 随机数与噪声 ---------- */
K.rng = seed => {
  let a = Math.imul(seed + 1, 2654435769) >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
};
const perm = new Uint8Array(512);
{ const r = K.rng(7), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
const noise = K.noise = (x, y, z) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  x -= X; y -= Y; z -= Z;
  const u = fade(x), v = fade(y), w = fade(z), A = perm[X & 255] + (Y & 255), B = perm[(X & 255) + 1] + (Y & 255),
    zz = Z & 255, AA = perm[A & 511] + zz, AB = perm[(A + 1) & 511] + zz, BA = perm[B & 511] + zz, BB = perm[(B + 1) & 511] + zz;
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(grad(perm[AA & 511], x, y, z), grad(perm[BA & 511], x - 1, y, z), u),
             l(grad(perm[AB & 511], x, y - 1, z), grad(perm[BB & 511], x - 1, y - 1, z), u), v),
           l(l(grad(perm[(AA + 1) & 511], x, y, z - 1), grad(perm[(BA + 1) & 511], x - 1, y, z - 1), u),
             l(grad(perm[(AB + 1) & 511], x, y - 1, z - 1), grad(perm[(BB + 1) & 511], x - 1, y - 1, z - 1), u), v), w);
};
K.fbm = (x, y, z, o = 3) => { let s = 0, a = .5; for (; o--;) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 4.7; z = z * 2.03 + 7.9; a *= .5; } return s; };

/* ---------- 向量与矩阵小工具 ---------- */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
Object.assign(K, { dot, norm, cross, sub, TAU });
/* 位置 + 欧拉角 + 缩放 */
K.mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
/* 让局部 +Y 指向 dir，再绕自身转 roll */
K.aim = (p, dir, roll = 0, sx = 1, sy = sx, sz = sx) => {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...norm(dir)));
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll));
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), q, new THREE.Vector3(sx, sy, sz));
};
K.randDir = r => { const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; };

/* ---------- 由半空间切割出凸多面体（晶体、碎块、倒角方块都用它） ---------- */
const clip = (faces, n, d) => {
  const out = [], cap = [], E = 1e-8;
  for (const f of faces) {
    const v = f.v, w = [];
    for (let i = 0, m = v.length; i < m; i++) {
      const a = v[i], b = v[(i + 1) % m], da = dot(a, n) - d, db = dot(b, n) - d;
      if (da <= E) { w.push(a); if (da >= -E) cap.push(a); }
      if ((da < -E && db > E) || (da > E && db < -E)) {
        const t = da / (da - db), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        w.push(p); cap.push(p);
      }
    }
    if (w.length > 2) out.push({ n: f.n, v: w });
  }
  if (cap.length > 2) {
    const c = [0, 0, 0]; for (const p of cap) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }
    c[0] /= cap.length; c[1] /= cap.length; c[2] /= cap.length;
    const u = norm(cross(n, Math.abs(n[0]) < .8 ? [1, 0, 0] : [0, 1, 0])), w = cross(n, u);
    const s = cap.map(p => { const q = sub(p, c); return [Math.atan2(dot(q, w), dot(q, u)), p]; }).sort((a, b) => a[0] - b[0]);
    const v = []; for (const [, p] of s) { const l = v[v.length - 1]; if (!l || Math.hypot(l[0] - p[0], l[1] - p[1], l[2] - p[2]) > 1e-6) v.push(p); }
    if (v.length > 1) { const a = v[0], b = v[v.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6) v.pop(); }
    if (v.length > 2) out.push({ n, v });
  }
  return out;
};
const cut = (planes, R = 4) => {
  let f = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(n => {
    const u = norm(cross(n, Math.abs(n[1]) < .5 ? [0, 1, 0] : [1, 0, 0])), w = cross(n, u);
    return { n, v: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [0, 1, 2].map(i => R * (n[i] + a * u[i] + b * w[i]))) };
  });
  for (const [x, y, z, d] of planes) { f = clip(f, [x, y, z], d); if (!f.length) break; }
  return f;
};
/* planes: [nx,ny,nz,距离]；bevel>0 时每条棱自动加一道倒角 */
K.facets = (planes, bevel = 0) => {
  let f = cut(planes);
  if (bevel) {
    const key = p => p.map(x => Math.round(x * 1e4)).join(), edges = new Map(), extra = [];
    f.forEach((a, i) => a.v.forEach((p, j) => {
      const q = a.v[(j + 1) % a.v.length], k1 = key(p), k2 = key(q), k = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1, e = edges.get(k);
      if (!e) edges.set(k, [i, p]); else {
        const n1 = f[e[0]].n, n2 = a.n; if (dot(n1, n2) > .985) return;
        const m = norm([n1[0] + n2[0], n1[1] + n2[1], n1[2] + n2[2]]); extra.push([...m, dot(m, p) - bevel]);
      }
    }));
    f = cut(planes.concat(extra));
  }
  return f;
};
K.fromFacets = faces => {
  const p = [], n = [];
  for (const f of faces) for (let i = 1; i < f.v.length - 1; i++) { p.push(...f.v[0], ...f.v[i], ...f.v[i + 1]); n.push(...f.n, ...f.n, ...f.n); }
  return K.geo(p, n);
};
K.geo = (p, n, idx) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p instanceof Float32Array ? p : new Float32Array(p), 3));
  if (n) g.setAttribute('normal', new THREE.BufferAttribute(n instanceof Float32Array ? n : new Float32Array(n), 3));
  if (idx) g.setIndex(new THREE.BufferAttribute(idx instanceof Uint32Array ? idx : new Uint32Array(idx), 1));
  if (!n) g.computeVertexNormals();
  return g;
};
K.poly = (planes, bevel) => K.fromFacets(K.facets(planes, bevel));
K.box = (w, h, d, b = .01) => K.poly([[1, 0, 0, w / 2], [-1, 0, 0, w / 2], [0, 1, 0, h / 2], [0, -1, 0, h / 2], [0, 0, 1, d / 2], [0, 0, -1, d / 2]], b);
const ring = (k, tilt, d, ph = 0) => Array.from({ length: k }, (_, i) => { const a = (i + ph) / k * TAU, s = Math.cos(tilt); return [s * Math.cos(a), Math.sin(tilt), s * Math.sin(a), d]; });
K.ringPlanes = ring;
K.prism = (k, r, h, b = .008) => K.poly([[0, 1, 0, h / 2], [0, -1, 0, h / 2], ...ring(k, 0, r)], b);
/* 不规则碎块：随机法向的切面 */
K.rock = (seed, k = 22, sx = 1, sy = 1, sz = 1, vary = .3, bevel = .012) => {
  const r = K.rng(seed), pl = [], g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < k; i++) {
    const y = 1 - (i + .5) / k * 2, s = Math.sqrt(1 - y * y), a = i * g + r() * 1.2, n = norm([s * Math.cos(a) + (r() - .5) * .5, y + (r() - .5) * .5, s * Math.sin(a) + (r() - .5) * .5]);
    pl.push([...n, (1 - vary * r()) * Math.hypot(n[0] * sx, n[1] * sy, n[2] * sz)]);
  }
  return K.poly(pl, bevel);
};

/* ---------- 合并：[{g, m, film, col}] → 一个网格 ---------- */
K.merge = list => {
  let nv = 0, ni = 0, film = false, col = false;
  for (const o of list) { nv += o.g.attributes.position.count; ni += o.g.index ? o.g.index.count : o.g.attributes.position.count; film ||= o.film !== undefined || !!o.g.attributes.aFilm; col ||= !!o.col || !!o.g.attributes.color; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = new Uint32Array(ni), F = film && new Float32Array(nv), C = col && new Float32Array(nv * 3).fill(1);
  let v = 0, k = 0; const nm = new THREE.Matrix3();
  for (const { g, m, film: fl, col: cl } of list) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, c = p.length / 3, flip = m && m.determinant() < 0;
    if (m) {
      const e = m.elements; nm.getNormalMatrix(m); const q = nm.elements;
      for (let i = 0; i < c; i++) {
        const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], a = n[i * 3], b = n[i * 3 + 1], d = n[i * 3 + 2], o = (v + i) * 3;
        P[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const X = q[0] * a + q[3] * b + q[6] * d, Y = q[1] * a + q[4] * b + q[7] * d, Z = q[2] * a + q[5] * b + q[8] * d, l = Math.hypot(X, Y, Z) || 1;
        N[o] = X / l; N[o + 1] = Y / l; N[o + 2] = Z / l;
      }
    } else { P.set(p, v * 3); N.set(n, v * 3); }
    if (F) { const a = g.attributes.aFilm; for (let i = 0; i < c; i++) F[v + i] = typeof fl === 'function' ? fl(P[(v + i) * 3], P[(v + i) * 3 + 1], P[(v + i) * 3 + 2]) : fl ?? (a ? a.array[i] : 0); }
    if (C) { const a = g.attributes.color; for (let i = 0; i < c; i++) { const o = (v + i) * 3; if (cl) { C[o] = cl[0]; C[o + 1] = cl[1]; C[o + 2] = cl[2]; } else if (a) { C[o] = a.array[i * 3]; C[o + 1] = a.array[i * 3 + 1]; C[o + 2] = a.array[i * 3 + 2]; } } }
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) I[k + i] = a[i] + v; k += a.length; } else { for (let i = 0; i < c; i++) I[k + i] = v + i; k += c; }
    if (flip) for (let i = k - (g.index ? g.index.count : c); i < k; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
    v += c;
  }
  const g = K.geo(P, N, I);
  if (F) g.setAttribute('aFilm', new THREE.BufferAttribute(F, 1));
  if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return g;
};
K.scatter = (g, mats) => K.merge(mats.map(m => ({ g, m })));

/* ---------- 等值面（surface nets）：f<0 为内部 ---------- */
K.iso = (f, lo, hi, res) => {
  const sx = hi[0] - lo[0], sy = hi[1] - lo[1], sz = hi[2] - lo[2], h = Math.max(sx, sy, sz) / res,
    nx = Math.ceil(sx / h) + 1, ny = Math.ceil(sy / h) + 1, nz = Math.ceil(sz / h) + 1, sX = nx + 1, sXY = sX * (ny + 1), S = new Float32Array(sXY * (nz + 1)).fill(NaN);
  const B = 4, far = h * B * .87 * 1.35;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h), skip = Math.abs(c) > far;
    for (let kk = k; kk <= Math.min(k + B, nz); kk++) for (let jj = j; jj <= Math.min(j + B, ny); jj++) for (let ii = i; ii <= Math.min(i + B, nx); ii++) {
      const o = ii + jj * sX + kk * sXY;
      if (skip) { if (S[o] !== S[o]) S[o] = c > 0 ? 1e3 : -1e3; }
      else if (S[o] !== S[o] || S[o] > 999 || S[o] < -999) S[o] = f(lo[0] + ii * h, lo[1] + jj * h, lo[2] + kk * h);
    }
  }
  const id = new Int32Array(S.length).fill(-1), P = [], I = [], cr = [0, 1, sX, sX + 1, sXY, sXY + 1, sXY + sX, sXY + sX + 1],
    ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const o = i + j * sX + k * sXY; let m = 0; for (let c = 0; c < 8; c++) if (S[o + cr[c]] < 0) m |= 1 << c;
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of ed) if ((m >> a & 1) !== (m >> b & 1)) {
      const va = S[o + cr[a]], t = va / (va - S[o + cr[b]]);
      x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2 & 1) + t * ((b >> 2 & 1) - (a >> 2 & 1)); n++;
    }
    id[o] = P.length / 3; P.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
  }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const o = i + j * sX + k * sXY, a = S[o] < 0;
    if (j && k && a !== S[o + 1] < 0) quad(id[o], id[o - sX], id[o - sX - sXY], id[o - sXY], a);
    if (i && k && a !== S[o + sX] < 0) quad(id[o], id[o - sXY], id[o - 1 - sXY], id[o - 1], a);
    if (i && j && a !== S[o + sXY] < 0) quad(id[o], id[o - 1], id[o - 1 - sX], id[o - sX], a);
  }
  const N = new Float32Array(P.length), e = h * .6;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e),
      X = a - b - c + d, Y = -a - b + c + d, Z = -a + b - c + d, l = Math.hypot(X, Y, Z) || 1;
    N[i] = X / l; N[i + 1] = Y / l; N[i + 2] = Z / l;
  }
  return K.geo(P, N, I);
};
K.smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

/* ---------- 车削：profile=[[r,y],…]，自下而上走外壁，再自上而下走内壁 ---------- */
K.lathe = (prof, seg = 32, hard = .6, arc = TAU) => {
  const P = [], N = [], I = [], pts = [], L = prof.length, sn = [];
  for (let i = 0; i < L - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]); }
  const loop = Math.hypot(prof[0][0] - prof[L - 1][0], prof[0][1] - prof[L - 1][1]) < 1e-7;
  for (let i = 0; i < L; i++) {
    const a = sn[i - 1] || (loop ? sn[L - 2] : sn[0]), b = sn[i] || (loop ? sn[0] : sn[L - 2]), smooth = a[0] * b[0] + a[1] * b[1] > Math.cos(hard);
    const m = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...m) || 1, s = [m[0] / l, m[1] / l];
    if (i > 0) pts.push([prof[i], smooth ? s : a, i - 1, 1]);
    if (i < L - 1) pts.push([prof[i], smooth ? s : b, i, 0]);
  }
  const by = {}; pts.forEach((p, i) => (by[p[2]] ||= [])[p[3]] = i);
  const W = pts.length;
  for (let j = 0; j <= seg; j++) { const a = j / seg * arc, c = Math.cos(a), s = Math.sin(a); for (const [q, n] of pts) { P.push(q[0] * c, q[1], q[0] * s); N.push(n[0] * c, n[1], n[0] * s); } }
  for (let j = 0; j < seg; j++) for (const k in by) { const [a, b] = by[k], o = j * W, u = o + W; I.push(o + a, o + b, u + b, o + a, u + b, u + a); }
  return K.geo(P, N, I);
};
/* 圆弧轮廓点 */
K.arc = (cx, cy, r, a0, a1, n = 8, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + ry * Math.sin(a)]; });
K.cyl = (r, h, seg = 32, b = .008) => K.lathe([[0, 0], [r - b, 0], [r, b], [r, h - b], [r - b, h], [0, h]], seg, .5);
K.sphere = (r, d = 2) => { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position.array, n = new Float32Array(p.length); for (let i = 0; i < p.length; i++) n[i] = p[i] / r; return K.geo(p, n); };

/* ---------- 扫掠 ---------- */
K.curve = (pts, closed = false, t = .5) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', t);
/* 折线，拐角用二次曲线倒圆 */
K.bend = (pts, r) => {
  const c = new THREE.CurvePath(), v = pts.map(p => new THREE.Vector3(...p)); let a = v[0].clone();
  for (let i = 1; i < v.length - 1; i++) {
    const d0 = v[i - 1].clone().sub(v[i]), d1 = v[i + 1].clone().sub(v[i]), q = Math.min(r, d0.length() * .48, d1.length() * .48),
      p0 = v[i].clone().addScaledVector(d0.normalize(), q), p1 = v[i].clone().addScaledVector(d1.normalize(), q);
    c.add(new THREE.LineCurve3(a, p0)); c.add(new THREE.QuadraticBezierCurve3(p0, v[i].clone(), p1)); a = p1;
  }
  c.add(new THREE.LineCurve3(a, v[v.length - 1])); return c;
};
K.tube = (curve, r, n = 40, m = 8, caps = true, closed = false) => {
  const t = new THREE.TubeGeometry(curve, n, r, m, closed), g = K.geo(t.attributes.position.array, t.attributes.normal.array, new Uint32Array(t.index.array));
  if (!caps || closed) return g;
  const s = K.sphere(r, m > 8 ? 2 : 1), a = curve.getPoint(0), b = curve.getPoint(1);
  return K.merge([{ g }, { g: s, m: K.mat(a.x, a.y, a.z) }, { g: s, m: K.mat(b.x, b.y, b.z) }]);
};
/* 扁带：at(t) 返回 {p, w, n}（中心、宽度方向、法向），横截面 width×thick */
K.ribbon = (at, seg, thick) => {
  const P = [], N = [], I = [], R = [];
  for (let i = 0; i <= seg; i++) { const { p, w, n } = at(i / seg), t = thick / 2; R.push([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => p.map((x, k) => x + a * w[k] + b * t * n[k]))); }
  for (let s = 0; s < 4; s++) {
    const o = P.length / 3;
    for (let i = 0; i <= seg; i++) {
      const a = R[i][s], b = R[i][(s + 1) % 4], c = R[Math.min(i + 1, seg)][s], d = R[Math.max(i - 1, 0)][s], n = norm(cross(sub(b, a), sub(c, d)));
      P.push(...a, ...b); N.push(...n, ...n);
      if (i < seg) { const q = o + i * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    }
  }
  for (const i of [0, seg]) {
    const o = P.length / 3, q = R[i], e = R[i ? seg - 1 : 1], out = norm(sub(q[0], e[0])); let n = norm(cross(sub(q[1], q[0]), sub(q[3], q[0])));
    const f = dot(n, out) > 0; if (!f) n = n.map(x => -x);
    for (const p of q) { P.push(...p); N.push(...n); }
    f ? I.push(o, o + 1, o + 2, o, o + 2, o + 3) : I.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  return K.geo(P, N, I);
};
/* 参数曲面 s(u,v)→[x,y,z]，双面材质用 */
K.surf = (s, nu, nv) => {
  const P = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...s(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i; I.push(o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1); }
  return K.geo(P, null, I);
};
/* 挤出二维轮廓：outline=[[x,y]…]，holes 同理 */
K.extrude = (outline, depth, holes = [], bevel = .006, cs = 6) => {
  const S = outline instanceof THREE.Shape ? outline : new THREE.Shape(outline.map(p => new THREE.Vector2(...p)));
  for (const h of holes) S.holes.push(h instanceof THREE.Path ? h : new THREE.Path(h.map(p => new THREE.Vector2(...p))));
  const g = new THREE.ExtrudeGeometry(S, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: cs });
  g.translate(0, 0, bevel); return K.geo(g.attributes.position.array, g.attributes.normal.array);
};

/* ---------- 立体文字 ---------- */
const glyphCache = new Map();
const glyph = (ch, depth, cs) => {
  const key = ch + depth + '|' + cs; let e = glyphCache.get(key); if (e) return e;
  const src = PT.glyphs[ch]; if (!src) return { w: .3, g: null };
  const sp = new THREE.ShapePath(), num = /-?\d+/g;
  for (const c of src[1].match(/[MLQZ][^MLQZ]*/g)) {
    const a = (c.match(num) || []).map(v => v / 500);
    if (c[0] === 'M') sp.moveTo(...a); else if (c[0] === 'L') sp.lineTo(...a); else if (c[0] === 'Q') sp.quadraticCurveTo(...a);
  }
  const shapes = sp.toShapes(false), t = depth ? new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: cs }) : new THREE.ShapeGeometry(shapes, cs);
  let p = t.attributes.position.array, n = t.attributes.normal.array;
  if (depth) { const P = [], N = []; for (let i = 0; i < p.length; i += 9) if (n[i + 2] > -.5) { for (let k = 0; k < 9; k++) { P.push(p[i + k]); N.push(n[i + k]); } } p = P; n = N; }
  e = { w: src[0] / 500, g: t.index ? K.geo(p, n, new Uint32Array(t.index.array)) : K.geo(p, n) }; glyphCache.set(key, e); return e;
};
/* 返回平放在 XY 平面、朝 +Z 的文字；align: 0 左 .5 中 1 右；gap 为字距 */
K.text = (str, size, depth = 0, align = 0, cs = 3, gap = 0) => {
  const gs = [...String(str)].map(c => glyph(c, depth / size, cs)), W = gs.reduce((s, g) => s + g.w + gap, -gap) * size; let x = -W * align; const L = [];
  for (const { w, g } of gs) { if (g) L.push({ g, m: K.mat(x, 0, 0, 0, 0, 0, size) }); x += (w + gap) * size; }
  const g = L.length ? K.merge(L) : K.geo([], []); g.userData.width = W; return g;
};
}
