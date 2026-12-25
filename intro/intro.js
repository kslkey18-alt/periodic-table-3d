(() => {
/* 四个开场页共用：滚动进度、主循环、返回主页 */
const root = document.documentElement, $ = (q, e = document) => e.querySelector(q);
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ramp = (x, a, b) => clamp((x - a) / (b - a)), soft = x => x * x * (3 - 2 * x), mix = (a, b, t) => a + (b - a) * t, follow = (dt, k) => 1 - Math.exp(-dt * k);
const on = (e, v) => { if (e.classList.contains('on') !== !!v) e.classList.toggle('on'); };
/* 从主页的卡片点进来的：画面已经在位，文字淡入就行；返回时退回去，卡片会缩回原处 */
const FROM = (() => { try { const u = new URL(document.referrer); return u.origin === location.origin && u.pathname === '/'; } catch { return false; } })();
$('.back').addEventListener('click', e => { if (FROM && history.length > 1) { e.preventDefault(); history.back(); } });
for (const t of ['pageswap', 'pagereveal']) addEventListener(t, e => { for (const k of ['ready', 'finished', 'updateCallbackDone']) e.viewTransition?.[k].catch(() => {}); }); // 另一头不支持过渡时，安静地直接换页
if (!root.classList.contains('js')) return;
$('.top').addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });
const pin = $('.pin'), act = $('.act'), bar = $('.bar'), skip = $('.skip'), hint = $('.hint'), fine = matchMedia('(pointer:fine)').matches;
let L = 1, W = 1, H = 1, y = scrollY, s = 0, still = 0, last = performance.now(), size = () => {}, draw = () => {};
function measure() { L = pin.offsetHeight; W = root.clientWidth; H = innerHeight; size(); }
function tick(now) {
  requestAnimationFrame(tick); const gap = now - last; last = now; const dt = clamp(gap / 1000, 0, .05), d = scrollY - y; if (Math.abs(d) < .4) { y = scrollY; still += dt; } else { y += d * follow(dt, fine ? 13 : 26); still = 0; }
  s = y / L; bar.classList.toggle('off', scrollY > act.offsetHeight - L + 12); draw(dt, gap, now); // s：已经往下滑了几屏
}
const start = () => { measure(); addEventListener('resize', measure); addEventListener('load', measure); y = scrollY; s = y / L; requestAnimationFrame(tick); };

/* ---------- 118 件标本的墙，镜头跟着焦点走 ---------- */
const EL = window.ELEMENTS, bc = $('canvas', pin), bx = bc.getContext('2d'), hi = $('.hi'), low = $('.low'), card = $('.card'), SW = 198, SH = 303, UNIT = 150, TOUR = 2.02;
const COLOR = { ak: '#c73a27', ae: '#e8912a', tm: '#0f7480', pt: '#336f94', ml: '#f0bf32', nm: '#2450b4', hl: '#7245ad', ng: '#25272e', la: '#b5405a', ac: '#84304a', uk: '#5f666e' };
const tiles = EL.map((e, i) => ({ i, c: e[2], r: e[3] + (e[3] > 7 ? .27 : 0) })); tiles.push({ i: 118, c: 3, r: 6, pad: 1 }, { i: 119, c: 3, r: 7, pad: 1 }); tiles.sort((a, b) => a.r - b.r || a.c - b.c);
const STOPS = ['H', 'Ra', 'Ti', 'W', 'Fe', 'Cu', 'Au', 'Hg', 'C', 'Bi', 'S', 'I', 'Ne'].map(n => tiles.find(t => !t.pad && EL[t.i][0] === n));
const F = { x: STOPS[0].c, y: STOPS[0].r }, cam = { x: 9.5, y: 5, u: 20, ay: 0 }; let mips = null, wall = {}, pick = null, waves = [], shown = -1, soot = null, born = FROM || scrollY > 40 ? 9 : 0, told = 0;
(async () => {
  const load = async x => { const i = new Image(); i.src = `intro/wall.${x}`; await i.decode(); return i; };
  try { const img = await load('avif').catch(() => load('webp')), half = (s, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); return c; }, w = SW * 12, h = SH * 10, a = half(img, w, h), b = half(a, w / 2, h / 2); mips = [a, b, half(b, w / 4, h / 4)]; } catch (e) { console.warn('标本图没加载出来', e); }
  soot = document.createElement('canvas'); soot.width = soot.height = 128; const g = soot.getContext('2d'); for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(23,24,26,.13)'; g.beginPath(); g.roundRect(8 + i, 8 + i, 112 - 2 * i, 112 - 2 * i, 22 - i * .6); g.fill(); } // 影子：一层层叠出来的软边
})();
size = () => {
  const w = bc.clientWidth, h = bc.clientHeight, d = Math.min(devicePixelRatio || 1, 2.5), safe = hint.offsetTop + 74, /* 地址栏露出时的可见高度，不随它收放而变 */ wide = w > h; if (bc.width !== Math.round(w * d)) bc.width = Math.round(w * d); if (bc.height !== Math.round(h * d)) bc.height = Math.round(h * d);
  const u0 = wide ? Math.min(w * .92 / 18.6, (h - 96) / 10.2) : (w - 16) / 18.4, u1 = wide ? clamp(h / 7.1, 62, 190) : w / 5.1, top = 64, bottom = wide ? 24 : 196, head = 74 + Math.max(0, safe - 170 - 10.7 * u0 - low.offsetHeight) * .5; low.style.top = head + 10.7 * u0 + 20 + 'px'; // 手机上走完一圈：全表和按钮合起来居中
  wall = { w, h, d, wide, u0, u1, us: wide ? u0 : w / 8.4, y0: wide ? 76 + u0 * 4.95 + (h - 76 - u0 * 10.2) / 2 : head + u0 * 5, ys: Math.max(safe * .62, hi.offsetTop + hi.offsetHeight + w / 8.4 * 4.95), y1: (top + safe - bottom) / 2, rows: (safe - top - bottom) / u1 / 2, cols: w / u1 / 2 };
  if (wide) { hi.style.left = w / 2 - 6.9 * u0 + 'px'; hi.style.top = wall.y0 - 4.95 * u0 + 'px'; hi.style.maxWidth = 9 * u0 + 'px'; } else hi.style.left = hi.style.top = hi.style.maxWidth = '';
};
function tell(i) {
  if (i === shown) return; shown = i; const e = EL[i], [b, n, p] = card.children; b.textContent = e[0]; n.textContent = `${e[1]}　${i + 1} 号`; p.textContent = e[5]; card.style.backgroundColor = COLOR[e[4]]; card.classList.toggle('dark', e[4] === 'ae' || e[4] === 'ml'); card.classList.remove('new'); void card.offsetWidth; card.classList.add('new');
}
draw = (dt, gap, now) => {
  if (!wall.w) return; told += dt; if (mips && born < 3) born += dt; const enter = ramp(born, 0, 1.25);
  const z1 = soft(ramp(s, .06, .32)), z2 = soft(ramp(s, 2.06, 2.32)), z = z1 * (1 - z2), p = ramp(s, .34, TOUR) * (STOPS.length - 1), i = Math.min(Math.floor(p), STOPS.length - 2), f = soft(ramp(p - i, .22, .78)), A = STOPS[i], B = STOPS[i + 1];
  if (pick && Math.abs(y - pick.y) > 70) pick = null; const goal = pick ? pick.t : { c: mix(A.c, B.c, f), r: mix(A.r, B.r, f) }, k = follow(dt, 11); F.x = mix(F.x, goal.c, k); F.y = mix(F.y, goal.r, k);
  const span = (v, lo, hi, half) => hi - lo < 2 * half ? (lo + hi) / 2 : clamp(v, lo + half, hi - half), { w, h, d, wide, u1 } = wall, end = wide || s > 1.2, ua = end ? wall.u0 : wall.us, ya = end ? wall.y0 : wall.ys; // 手机上先看左半边，走完一圈再看全表
  cam.u = ua * (u1 / ua) ** z; cam.x = mix(end ? 9.5 : 4.75, span(F.x, .3, 18.7, wall.cols), z); cam.y = mix(5, span(F.y, -.4, F.y > 7.5 ? 10 : 7.7, wall.rows), z); cam.ay = mix(ya, wall.y1, z); const u = cam.u;
  on(hi, told > .25 && z < .12 && (wide || s < 1.2)); on(low, !wide && s > 2.2 && !pick); on(card, z > .6 || pick); on(skip, z > .3); on(hint, told > 1.8 && s < .05 && !pick); if (pick || z > .3) tell(pick ? pick.t.i : (p - i > .5 ? B : A).i);
  if (!mips) return; const m = u * d / UNIT, lv = m > .55 ? 0 : m > .28 ? 1 : 2, q = 1 << lv, src = mips[lv]; waves = waves.filter(v => now - v.t < 2600); const T = now / 1000, hump = Math.max(z, pick ? .8 : 0), sway = FROM ? mix(.04, .1, ramp(told, 0, 1.5)) : .1;
  bx.setTransform(d, 0, 0, d, 0, 0); bx.clearRect(0, 0, w, h); bx.imageSmoothingQuality = 'high'; const far = z * .5;
  for (const t of tiles) {
    const e = soft(ramp(enter * 1.75 - (t.c * .55 + t.r) / 20, 0, .6)); if (e <= 0) continue; const X = w / 2 + (t.c - cam.x) * u, Y = cam.ay + (t.r - cam.y) * u; if (X < -u || X > w + u || Y < -u * 1.2 || Y > h + u * 1.6) continue;
    const dx = t.c - F.x, dy = t.r - F.y, g = Math.exp(-(dx * dx + dy * dy) / 2.6); let up = (1 - z) * (sway + sway * Math.sin(t.c * .5 + t.r * .55 - T * 1.9)) + hump * (.28 * g + .36 * Math.exp(-(dx * dx + dy * dy) / .4));
    for (const v of waves) { const a = (now - v.t) / 1000, o = Math.hypot(t.c - v.c, t.r - v.r) - a * 8; up += .62 * Math.exp(-a * 1.3 - o * o / 1.1); }
    const grow = 1 + hump * .2 * Math.exp(-(dx * dx + dy * dy) / .35), b = u * grow; if (up > .02 && soot) { bx.globalAlpha = e * Math.min(.5, up); bx.drawImage(soot, X - u * .84, Y - u * .56 + up * u * .16, u * 1.68, u * 1.5); }
    bx.globalAlpha = e; bx.drawImage(src, t.i % 12 * SW / q, (t.i / 12 | 0) * SH / q, SW / q, SH / q, X - .66 * b, Y - 1.0 * b - up * u + (1 - e) * u * 1.7, 1.32 * b, 2.02 * b);
    if (t.pad) { bx.fillStyle = '#fff'; bx.font = `700 ${(.29 * b).toFixed(1)}px system-ui,"Noto Sans SC",sans-serif`; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.fillText(t.i === 118 ? '镧系' : '锕系', X, Y + .37 * b - up * u + (1 - e) * u * 1.7); }
  }
  bx.globalAlpha = 1; if (far > .01) { const X = w / 2 + (F.x - cam.x) * u, Y = cam.ay + (F.y - cam.y) * u - .4 * u, g = bx.createRadialGradient(X, Y, u * 1.5, X, Y, u * 5.2); g.addColorStop(0, '#e6e7e400'); g.addColorStop(1, `rgba(230,231,228,${far.toFixed(3)})`); bx.fillStyle = g; bx.fillRect(0, 0, w, h); }
};
bc.addEventListener('click', e => { // 点一格：波纹从那里荡开，下面出现说明
  const b = bc.getBoundingClientRect(), c = cam.x + (e.clientX - b.left - wall.w / 2) / cam.u, r = cam.y + (e.clientY - b.top - cam.ay) / cam.u; let best = null, min = .75;
  for (const t of tiles) { const o = Math.max(Math.abs(t.c - c), Math.abs(t.r - r)); if (o < min && !t.pad) { min = o; best = t; } } if (best) { pick = { t: best, y }; waves.push({ c: best.c, r: best.r, t: performance.now() }); }
});
start();
})();
