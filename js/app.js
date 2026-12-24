/* 界面：资料面板、搜索、筛选、柱高、关灯、键盘和地址栏锚点 */
window.PT = window.PT || {};
PT.start = () => {
const D = PT.data, CAT = PT.CAT, $ = id => document.getElementById(id), root = document.documentElement, el = (t, p = {}, ...kids) => { const n = Object.assign(document.createElement(t), p); n.append(...kids.filter(k => k !== null && k !== undefined)); return n; };
const load = $('load'), msg = $('loadMsg'), bar = $('bar'), card = $('card'), body = $('body'), q = $('q'), hits = $('hits'), tip = $('tip'), live = $('live'), view = $('view'), say = $('say');
const stop = t => { document.body.classList.add('stuck'); load.classList.remove('gone'); load.classList.add('stuck'); msg.textContent = t; };
const touch = matchMedia('(pointer: coarse)').matches, onDark = c => c !== 'ml' && c !== 'ae', ink = c => onDark(c) ? '#fff' : '#1a1509';
let S, open = false, tab = 0, now = null, mode = 0, cat = null, busy = true;

/* ---------- 柱高 ---------- */
const sub = { 6: 3825, 33: 616 };            /* 碳、砷在常压下升华，用升华点 */
const MODES = [
  ['等高'],
  ['原子半径', e => e.r, v => `${v} pm`, ['大', '小']],
  ['电负性', e => e.x, v => v.toFixed(2), ['强', '弱']],
  ['电离能', e => e.ie, v => `${v} kJ/mol`, ['大', '小']],
  ['密度', e => e.d === null ? null : e.st === 'g' ? e.d / 1000 : e.d, v => v < .02 ? `${+(v * 1000).toPrecision(3)} g/L` : `${v} g/cm³`, ['大', '小']],
  ['熔点', e => e.mp ?? sub[e.z] ?? null, (v, e) => `${String(v).replace('-', '−')} ℃${sub[e.z] ? '（升华点）' : ''}`, ['高', '低'], -273.15],
];
const hint = () => touch ? '单指平移，双指缩放和转动' : '拖动可以转动，滚轮缩放，右键拖动平移';
const setMode = i => {
  mode = i; [...$('modes').querySelectorAll('button')].forEach((b, k) => { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; });
  const m = MODES[i]; if (!m[1]) { S.heights(null); talk(); return; }
  const v = D.map(m[1]), ok = v.filter(x => x !== null), lo = m[4] ?? Math.min(...ok) * .9, hi = Math.max(...ok); S.heights(v.map(x => x === null ? 0 : .04 + (x - lo) / (hi - lo) * 1.56)); talk();
};
const talk = () => {
  const m = MODES[mode], pool = D.filter(e => !cat || e.cat === cat); if (!m[1]) { say.textContent = cat ? `${CAT[cat][0]}：${pool.length} 种` : hint(); return; }
  const L = pool.map(e => [m[1](e), e]).filter(p => p[0] !== null).sort((a, b) => b[0] - a[0]); if (!L.length) { say.textContent = `这一类没有${m[0]}的实测数据`; return; }
  const f = p => `${p[1].zh} ${m[2](p[0], p[1])}`; say.textContent = `柱子越高，${m[0]}越${m[3][0]}。最${m[3][0]}是${f(L[0])}` + (L.length > 1 ? `，最${m[3][1]}是${f(L[L.length - 1])}` : '');
};
MODES.forEach((m, i) => { const b = el('button', { type: 'button', textContent: m[0], id: 'mode' + i }); b.setAttribute('role', 'radio'); b.onclick = () => setMode(i); $('modes').append(b); });
$('modes').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); setMode((mode + d + MODES.length) % MODES.length); $('mode' + mode).focus(); } });

/* ---------- 类别筛选 ---------- */
for (const c in CAT) { const b = el('button', { type: 'button', textContent: CAT[c][0], id: 'cat-' + c }); b.style.setProperty('--c', CAT[c][1]); b.style.setProperty('--o', ink(c)); b.setAttribute('aria-pressed', false); b.onclick = () => { cat = cat === c ? null : c; for (const k in CAT) $('cat-' + k).setAttribute('aria-pressed', k === cat); S.filter(cat); talk(); }; $('cats').append(b); }

/* ---------- 关灯 ---------- */
const themeDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; let own = null;
const lights = quick => { const off = own ?? themeDark(); root.dataset.lights = off ? 'off' : 'on'; $('lights').setAttribute('aria-pressed', off); $('lights').setAttribute('aria-label', off ? '开灯' : '关灯'); $('lights').querySelector('span').textContent = off ? '开灯' : '关灯'; S && S.setNight(off ? 1 : 0, quick); };
$('lights').onclick = () => { own = root.dataset.lights !== 'off'; lights(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (own === null) lights(); }); const themeWatch = new MutationObserver(() => { if (own === null) lights(); }); themeWatch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

/* ---------- 资料面板 ---------- */
const STATE = { s: '固态', l: '液态', g: '气态', '?': '未知' }, series = e => e.cat === 'la' ? '镧系' : e.cat === 'ac' ? '锕系' : `第 ${e.g} 族`;
const conf = s => { const d = el('dd'); s.split(' ').forEach((t, i) => { const m = t.match(/^(\d[spdf])(\d+)$/); if (i) d.append(' '); d.append(m ? m[1] : t); if (m) d.append(el('sup', { textContent: m[2] })); }); return d; };
const row = (k, v, frac, note) => { const dd = v instanceof Node ? v : el('dd', { textContent: v }); if (note) dd.append(' ', el('small', { textContent: note })); const r = el('div', { className: frac === undefined ? 'wide' : '' }, el('dt', { textContent: k }), dd); if (frac !== undefined) { const i = el('i'); i.style.width = Math.max(2, frac * 100) + '%'; r.append(el('span', { className: 'm', ariaHidden: 'true' }, i)); } return r; };
const deg = v => `${String(v).replace('-', '−')} ℃`;
const FORM = { 6: '石墨', 15: '白磷', 34: '灰硒' };   /* 有多种形态的元素，注明数值属于哪一种 */
const facts = e => {
  const L = [], heavy = e.z >= 100;
  L.push(row('相对原子质量', e.w, undefined, e.w[0] === '[' ? '取最稳定的同位素' : ''), row('位置', `第 ${e.p} 周期，${series(e)}`), row('电子排布', conf(e.cfg), undefined, e.z >= 104 ? '理论预测' : ''));
  if (!heavy) L.push(row('常温状态', STATE[e.st]));
  if (e.d !== null) L.push(row('密度', e.st === 'g' ? `${e.d} g/L` : `${e.d} g/cm³`, (e.st === 'g' ? e.d / 1000 : e.d) / 22.59, FORM[e.z]));
  if (!heavy) {
    if (e.z === 2) L.push(row('熔点', '常压下不会凝固')); else if (sub[e.z]) L.push(row('升华点', deg(sub[e.z]), (sub[e.z] + 273) / 5863, '常压下不熔化')); else if (e.mp !== null) L.push(row('熔点', (e.z === 85 || e.z === 87 ? '约 ' : '') + deg(e.mp), (e.mp + 273.15) / 5863, e.z === 85 || e.z === 87 ? '估计值' : e.z === 15 ? '白磷' : ''));
    if (e.bp !== null && !sub[e.z]) L.push(row('沸点', deg(e.bp), (e.bp + 273.15) / 5863, e.z === 15 ? '白磷' : ''));
  }
  if (e.x !== null) L.push(row('电负性', e.x.toFixed(2), e.x / 3.98, '鲍林标度'));
  if (e.ie !== null) L.push(row('第一电离能', `${e.ie} kJ/mol`, e.ie / 2372));
  if (e.r !== null) L.push(row('共价半径', `${e.r} pm`, e.r / 232, e.z >= 100 ? '理论值' : ''));
  L.push(row('发现', e.by)); return el('dl', {}, ...L);
};
const src = t => el('footer', { textContent: t }), P = (t, c = '') => el('p', { textContent: t, className: c });
const paint = () => {
  const e = now; body.replaceChildren(); body.scrollTop = 0;
  if (tab === 0) { body.append(P(e.sam), P(e.fact)); if (e.z >= 100) body.append(P('熔点、密度等性质都没有实测数据。', 'soft')); body.append(facts(e), src('标本照真实样品的外观用代码建模，不是扫描件。数值取自 IUPAC 原子量表和 CRC 手册（经 mendeleev 数据库），细条表示在全部元素中的相对大小。')); }
  else if (tab === 1) { const c = PT.crystalInfo(e.z); if (c.pred) body.append(P(`还没有人制得够大的样品来测定结构。理论计算预测它是${c.name}。`)); else { body.append(P(`${c.name}。` + (/链|褶皱双层/.test(c.name) ? '图中截取了一小块，真实晶体会向四周不断延伸。' : '细线框出的格子叫晶胞，晶体就是它在空间里不断重复。'))); if (c.note) body.append(P(c.note)); }
    const L = [row('条件', c.cond)]; if (c.lat) L.push(row('晶格常数', c.lat)); L.push(row('配位数', c.cn)); if (c.nn) L.push(row('最近原子间距', `${c.nn.toFixed(0)} pm`)); if (c.rho) L.push(row('密度', `${c.rho.toPrecision(3)} g/cm³`, undefined, '由晶胞算出')); if (e.z === 6) L.splice(1, L.length - 1, row('晶格常数', '金刚石 a = 356.7 pm；石墨 a = 246.1，c = 670.8 pm'), row('配位数', '金刚石 4；石墨 3'), row('最近原子间距', '金刚石 154 pm；石墨 142 pm'), row('密度', '金刚石 3.52 g/cm³；石墨 2.27 g/cm³', undefined, '由晶胞算出')); body.append(el('dl', {}, ...L), src((c.pred ? '原子按预测的结构摆放' : '原子按实测坐标逐个摆放') + '，球画小了一些，好看清内部；真实晶体里原子彼此相接。')); }
  else { const n = e.A - e.z; body.append(P(`${e.zh}-${e.A}：${e.z} 个质子（红）${n ? `、${n} 个中子（灰）` : ''}和 ${e.z} 个电子（蓝）。`), P(e.sh.length > 1 ? `电子分成 ${e.sh.length} 层，由内到外各有 ${e.sh.join('、')} 个。` : `只有一层电子，共 ${e.sh[0]} 个。`), P('原子核放大了约一万倍，否则根本看不见。电子其实没有固定轨道，圆环只表示每一层有几个。', 'soft'), el('dl', {}, row('电子排布', conf(e.cfg)), row('第一电离能', e.ie === null ? '无数据' : `${e.ie} kJ/mol`), row('共价半径', e.r === null ? '无数据' : `${e.r} pm`))); }
};
const header = e => {
  const c = CAT[e.cat]; root.style.setProperty('--cat', c[1]); root.style.setProperty('--on', ink(e.cat)); $('cNum').textContent = e.z; $('cSym').textContent = e.s; $('cName').children[0].textContent = e.zh; $('cName').children[1].textContent = `${e.py}　${e.en}　${c[0]}`;
  const near = (b, o, s) => { b.disabled = !o; if (o) { b.replaceChildren(...(s < 0 ? [`‹ ${o.z} ${o.zh}`] : [`${o.zh} ${o.z} ›`])); b.setAttribute('aria-label', `${s < 0 ? '上' : '下'}一个元素：${o.zh}`); } }; near($('prev'), D[e.z - 2], -1); near($('next'), D[e.z], 1);
  const none = !PT.crystalInfo(e.z); $('t1').disabled = none; $('t1').textContent = none ? '晶体未知' : '晶体';
};
const tabs = () => [0, 1, 2].forEach(i => { $('t' + i).setAttribute('aria-selected', i === tab); $('t' + i).tabIndex = i === tab ? 0 : -1; }); 
const setTab = (i, quiet) => { if ($('t' + i).disabled) return; tab = i; tabs(); paint(); if (!quiet) S.tab(i); };
[0, 1, 2].forEach(i => { $('t' + i).onclick = () => setTab(i); });
$('tabs').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); let i = tab; do i = (i + d + 3) % 3; while ($('t' + i).disabled); setTab(i); $('t' + i).focus(); });

/* ---------- 打开与返回 ---------- */
const hash = s => { try { if (decodeURIComponent(location.hash.slice(1)) !== s) location.hash = s; } catch { } };
const show = (z, i = 0, quick) => { const e = D[z - 1]; if (i === 1 && !PT.crystalInfo(z)) i = 0; const same = now === e; now = e; open = true; tab = i; hideTip(); hits.hidden = true; q.setAttribute('aria-expanded', false); document.body.classList.add('stage'); card.hidden = false; $('back').hidden = false; $('home').hidden = true; $('brand').hidden = true; header(e); tabs(); paint(); inset(quick); S.open(z, i, quick); hash(e.s); if (!same || !quick) live.textContent = `${e.zh}，${e.z} 号元素。${e.sam}`; };
const hide = quick => { if (!open) return; open = false; document.body.classList.remove('stage'); card.hidden = true; $('back').hidden = true; $('brand').hidden = false; $('home').hidden = true; inset(quick); S.close(quick); hash(''); live.textContent = '回到周期表'; };
$('back').onclick = $('close').onclick = () => { hide(); view.focus({ preventScroll: true }); }; $('prev').onclick = () => now.z > 1 && show(now.z - 1, tab); $('next').onclick = () => now.z < 118 && show(now.z + 1, tab); $('home').onclick = () => { S.reframe(); };
addEventListener('hashchange', () => { const s = decodeURIComponent(location.hash.slice(1)).toLowerCase(), e = D.find(x => x.s.toLowerCase() === s); if (e) { if (!open || now !== e) show(e.z); } else if (open) hide(); });

/* ---------- 界面遮住了多少，镜头要避开 ---------- */
const inset = soft => { const w = innerWidth, h = innerHeight, r = n => n.getBoundingClientRect(); let i; if (open) { const c = card.offsetWidth, side = c < w * .8; i = side ? { l: 0, t: 30, r: w - card.offsetLeft, b: 10 } : { l: 0, t: 52, r: 0, b: h - card.offsetTop }; } else i = { l: 14, r: 14, t: r($('top')).bottom + 4, b: h - r($('dock')).top + 6 }; S.insets(i, !soft); root.style.setProperty('--dock', h - r($('dock')).top + 'px'); $('top').style.right = open && card.offsetWidth < w * .8 ? w - card.offsetLeft + 'px' : '0px'; };

/* ---------- 悬停提示 ---------- */
const hideTip = () => { tip.hidden = true; }, tipFor = (it, x, y) => { const e = it.e, m = MODES[mode], v = m[1] && m[1](e); tip.replaceChildren(el('b', { textContent: `${e.zh} ` }), `${e.s}　`, el('span', { textContent: m[1] ? `${m[0]} ${v === null ? '无数据' : m[2](v, e)}` : CAT[e.cat][0] })); tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${Math.round(Math.min(innerWidth - w - 8, Math.max(8, x + 16)))}px,${Math.round(y - h - 14 < 8 ? y + 22 : y - h - 14)}px)`; };

/* ---------- 搜索 ---------- */
const plain = s => s.normalize('NFD').replace(/u\u0308/g, 'v').replace(/[\u0300-\u036f]/g, ''), INDEX = D.map(e => ({ e, py: plain(e.py), py2: plain(e.py).replace(/v/g, 'u'), en: e.en.toLowerCase(), s: e.s.toLowerCase() })); let found = [], at = 0;
const seek = t => { t = t.trim().toLowerCase(); if (!t) return []; const p = plain(t); return INDEX.map(o => { const k = o.e.zh === t || String(o.e.z) === t ? 0 : o.s === t ? 1 : o.py === p || o.py2 === p ? 2 : o.s.startsWith(t) && t.length < 3 ? 3 : o.py.startsWith(p) || o.py2.startsWith(p) ? 4 : o.en.startsWith(t) ? 5 : t.length > 2 && o.en.includes(t) ? 6 : CAT[o.e.cat][0] === t ? 7 : 9; return [k, o.e]; }).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].z - b[1].z).slice(0, 6).map(x => x[1]); };
const list = () => { found = seek(q.value); at = 0; hits.replaceChildren(...(found.length ? found.map((e, i) => { const b = el('b', { textContent: e.s }); b.style.background = CAT[e.cat][1]; b.style.color = ink(e.cat); const li = el('li', { id: 'hit' + i }, b, el('span', { textContent: e.zh }), el('i', { textContent: `${e.py}　${e.z}` })); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', i === 0); li.onpointerdown = v => { v.preventDefault(); choose(e); }; return li; }) : q.value.trim() ? [el('li', { className: 'none', textContent: '没有找到这个元素' })] : [])); hits.hidden = !hits.children.length; q.setAttribute('aria-expanded', !hits.hidden); q.setAttribute('aria-activedescendant', found.length ? 'hit0' : ''); };
const choose = e => { q.value = ''; hits.hidden = true; q.blur(); show(e.z, 0); };
q.addEventListener('input', list); q.addEventListener('focus', list); q.addEventListener('blur', () => { hits.hidden = true; q.setAttribute('aria-expanded', false); });
q.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { if (found[at]) choose(found[at]); } else if (e.key === 'Escape') { q.value = ''; list(); q.blur(); } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && found.length) { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; [...hits.children].forEach((n, i) => n.setAttribute('aria-selected', i === at)); q.setAttribute('aria-activedescendant', 'hit' + at); } });

/* ---------- 键盘 ---------- */
let mark = 0; const step = (dx, dy) => { const it = S.items[(mark || S.showing() || 1) - 1]; let c = it.col, r = it.row; for (let k = 0; k < 20; k++) { c += dx; r += dy; if (c < 1 || c > 18 || r < 1 || r > 9) return; const n = S.byCell.get(c + ',' + r); if (n) { mark = n.z; S.hover(mark); S.reveal(mark); live.textContent = `${n.e.zh}，${n.e.s}，${n.z} 号，${CAT[n.e.cat][0]}`; const [x, y] = S.where(mark); tipFor(n, x, y); return; } } };
addEventListener('keydown', e => {
  if (busy || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, f = document.activeElement, free = f === document.body || f === view;
  if (k === 'Escape' && open) { hide(); view.focus({ preventScroll: true }); } else if (k === '/' && f !== q && !open) { e.preventDefault(); q.focus(); }
  else if (open && free) { if (k === 'ArrowLeft') $('prev').click(); else if (k === 'ArrowRight') $('next').click(); else if (k === '1' || k === '2' || k === '3') setTab(+k - 1); else return; e.preventDefault(); }
  else if (!open && free) { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (d) step(...d); else if ((k === 'Enter' || k === ' ') && f === view) show(mark || S.showing()); else if (k === '+' || k === '=') S.zoom(.8); else if (k === '-') S.zoom(1.25); else if (k === '0') S.reframe(); else return; e.preventDefault(); }
});
view.addEventListener('blur', () => { if (mark) { mark = 0; S.hover(0); hideTip(); } });

/* ---------- 启动 ---------- */
if (!window.WebGL2RenderingContext) return stop('这台设备的浏览器不支持 WebGL 2，无法显示三维模型。请换用较新的浏览器再打开。');
msg.textContent = '正在搭建展台…';
const first = D.find(x => x.s.toLowerCase() === decodeURIComponent(location.hash.slice(1)).toLowerCase());
setTimeout(() => {
  try {
    S = PT.scene = PT.makeScene(view, {
      hover: (it, x, y) => it ? tipFor(it, x, y) : hideTip(), pick: z => show(z, 0), slot: i => { const z = S.showing(); if (i === 1 && !PT.crystalInfo(z)) return; open && now.z === z ? setTab(i) : show(z, i); }, empty: () => { }, moved: m => { $('home').hidden = !m || open; document.body.classList.toggle('moved', m && !open); },
      progress: n => { bar.style.width = 45 + n / 118 * 55 + '%'; msg.textContent = `正在摆放标本 ${n} / 118`; }, ready: () => { busy = false; load.classList.add('gone'); setTimeout(() => load.remove(), 500); }, lost: () => stop('显卡暂时中断了三维画面，刷新页面就能恢复。'),
    });
  } catch (err) { console.error(err); return stop('三维画面没能启动。可能是浏览器关闭了硬件加速，打开后刷新再试。'); }
  lights(true); talk(); setMode(0); S.resize(view.clientWidth, view.clientHeight); inset(true); S.start(first ? first.z : 83); if (first) show(first.z, 0, true);
  const size = new ResizeObserver(() => { if (S.resize(view.clientWidth, view.clientHeight)) { inset(true); if (!S.isMoved()) S.reframe(true); } }); size.observe(view);
  document.fonts?.ready.then(() => { inset(true); if (!S.isMoved() && !open) S.reframe(true); });
}, 30);
};
