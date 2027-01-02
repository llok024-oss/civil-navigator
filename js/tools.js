/* ===== 보 그림 · 도면 그림 · 건설기술인 등급 계산 — v15.1 =====
   1) 보에 하중을 올려 보는 전단력도·휨모멘트도   #/learn/beam    (#beam-viz)
   2) 도면 읽기 그림 4장 · 축척 계산             #/learn/basics  (#cn-draw)
   3) 건설기술인 등급 계산                        #/careers/lifelong (#cn-grade)
   그림은 모두 화면 폭에 맞춰 그 자리에서 그립니다 (이미지 파일 없음, 오프라인에서도 됨) */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const n = (x, d) => { const t = Number(x).toLocaleString('ko-KR', { maximumFractionDigits: d === undefined ? 1 : d }); return t === '-0' ? '0' : t.replace('-', '−'); };
  const onRoute = (h) => (location.hash || '').indexOf(h) === 0 || (location.hash || '').indexOf('#/all') === 0;

  /* ================================================================== 1) 보 */
  const B = { type: 'simple', L: 6, w: 20, P: 0, a: 3 };
  const TYPE = { simple: '단순보', cant: '캔틸레버', fix: '양단 고정', prop: '고정–이동' };
  // 지점이 받는 모멘트(MA, MB)를 먼저 정하고 평형식으로 반력을 구함. 길이 m, 힘 kN
  function solve(b) {
    const { type, L, w, P, a } = b, c = L - a;
    let MA = 0, MB = 0;
    if (type === 'fix') { MA = w * L * L / 12 + P * a * c * c / (L * L); MB = w * L * L / 12 + P * a * a * c / (L * L); }
    else if (type === 'prop') MA = w * L * L / 8 + P * a * c * (L + c) / (2 * L * L);
    else if (type === 'cant') MA = w * L * L / 2 + P * a;
    const RA = type === 'cant' ? w * L + P : w * L / 2 + P * c / L + (MA - MB) / L, RB = type === 'cant' ? 0 : w * L + P - RA;
    const V = (x, side) => RA - w * x - (x > a || (x === a && side > 0) ? P : 0), M = (x) => -MA + RA * x - w * x * x / 2 - (x > a ? P * (x - a) : 0);
    // 휨모멘트가 가장 큰 곳: 양 끝, 하중점, 전단력이 0인 곳만 보면 됨
    const xs = [0, a, L]; if (w > 0) [RA / w, (RA - P) / w].forEach((x) => { if (x > 0 && x < L) xs.push(x); });
    const pt = [...new Set(xs.map((x) => +x.toFixed(6)))].sort((p, q) => p - q).map((x) => ({ x, m: Math.abs(M(x)) < 1e-9 ? 0 : M(x) }));
    const pos = pt.reduce((p, q) => (q.m > p.m + 1e-9 ? q : p), { x: 0, m: 0 }), neg = pt.reduce((p, q) => (q.m < p.m - 1e-9 ? q : p), { x: 0, m: 0 });
    const Vs = [V(0, 1), a > 0 ? V(a, -1) : V(0, 1), a < L ? V(a, 1) : V(L, -1), V(L, -1)], Vm = Math.max(...Vs.map(Math.abs));
    return { RA, RB, MA, MB, V, M, pos, neg, Vs, Vm };
  }
  function shape(b, s) {   // 휘어진 모양(아래로 볼록 = +). 크기는 의미 없고 모양만 씀
    const N = 80, h = b.L / N; let t = 0, v = 0; const T = [0], Y = [0];
    for (let i = 0; i < N; i++) { const m = s.M((i + 0.5) * h), t2 = t - m * h; v += (t + t2) / 2 * h; t = t2; T.push(t); Y.push(v); }
    if (b.type === 'simple') { const k = -v / b.L; for (let i = 0; i <= N; i++) Y[i] += k * i * h; }
    const mx = Math.max(...Y.map(Math.abs), 1e-9); return Y.map((y) => y / mx);
  }
  const KNOWN = {   // 하중이 한 가지일 때만 공식을 보여 줌 (P는 가운데에 있을 때)
    'simple:w': ['휨모멘트 공식', 'wL²/8'], 'simple:P': ['휨모멘트 공식', 'PL/4'], 'simple:Pa': ['휨모멘트 공식', 'Pab/L'], 'cant:w': ['휨모멘트 공식', 'wL²/2'], 'cant:P': ['휨모멘트 공식', 'Pa'], 'cant:Pa': ['휨모멘트 공식', 'Pa'],
    'fix:w': ['공식 (양 끝 · 가운데)', 'wL²/12 · wL²/24'], 'fix:P': ['공식 (양 끝 · 가운데)', 'PL/8 · PL/8'], 'prop:w': ['공식 (고정단 · 최대 +)', 'wL²/8 · 9wL²/128'], 'prop:P': ['공식 (고정단 · 하중점)', '3PL/16 · 5PL/32'] };
  function known(b) { const k = b.w > 0 && b.P > 0 ? '' : b.w > 0 ? 'w' : b.P > 0 ? (Math.abs(b.a - b.L / 2) < 1e-6 ? 'P' : 'Pa') : ''; return k ? KNOWN[b.type + ':' + k] : null; }

  function drawBeam() {
    const el = $('bv-svg'); if (!el) return;
    const W = Math.max(300, Math.round(el.clientWidth || 640)), x0 = W < 480 ? 34 : 56, x1 = W - x0, X = (x) => x0 + (x1 - x0) * x / B.L, s = solve(B), { L, w, P, a, type } = B;
    const tx = (x, y, t, cls, anchor) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="${cls || ''}" text-anchor="${anchor || 'middle'}">${t}</text>`;
    const clampX = (x, half) => Math.min(W - half - 2, Math.max(half + 2, x));
    let o = '';
    // --- 하중 그림
    const yb = 104;
    if (w > 0) { const top = 52, k = Math.max(5, Math.round((x1 - x0) / 34)); o += `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${yb - 8 - top}" class="bv-udl"/>`; for (let i = 0; i <= k; i++) { const x = x0 + (x1 - x0) * i / k; o += `<path d="M${x.toFixed(1)} ${top}V${yb - 9}" class="bv-ua" marker-end="url(#bv-a1)"/>`; } o += tx(P > 0 && X(a) > W / 2 ? x0 + 4 : x1 - 4, top - 8, `w = ${n(w)} kN/m`, 'bv-t-w', P > 0 && X(a) > W / 2 ? 'start' : 'end'); }
    if (P > 0) { const x = X(a); o += `<path d="M${x.toFixed(1)} 24V${yb - 10}" class="bv-pa" marker-end="url(#bv-a2)"/>` + tx(clampX(x, 44), 16, `P = ${n(P)} kN`, 'bv-t-p'); }
    const Y = shape(B, s); if (w > 0 || P > 0) o += `<path d="M${Y.map((y, i) => `${X(L * i / 80).toFixed(1)} ${(yb + y * 20).toFixed(1)}`).join('L')}" class="bv-def"/>`;
    o += `<rect x="${x0}" y="${yb - 5}" width="${x1 - x0}" height="10" rx="1.5" class="bv-beam"/>`;
    const pin = (x) => `<path d="M${x} ${yb + 5}l-11 18h22z" class="bv-sup"/><path d="M${x - 15} ${yb + 24}h30" class="bv-gnd"/>`, roll = (x) => `<path d="M${x} ${yb + 5}l-10 14h20z" class="bv-sup"/><path d="M${x - 15} ${yb + 24}h30" class="bv-gnd"/><circle cx="${x - 5}" cy="${yb + 21.4}" r="2.4" class="bv-sup"/><circle cx="${x + 5}" cy="${yb + 21.4}" r="2.4" class="bv-sup"/>`;
    const wall = (x, d) => { let h = `<path d="M${x} ${yb - 26}V${yb + 26}" class="bv-wall"/>`; for (let i = 0; i < 6; i++) h += `<path d="M${x} ${yb - 22 + i * 9}l${d * 9} 8" class="bv-hat"/>`; return h; };
    o += type === 'simple' ? pin(x0) + roll(x1) : type === 'cant' ? wall(x0, -1) : type === 'fix' ? wall(x0, -1) + wall(x1, 1) : wall(x0, -1) + roll(x1);
    o += tx(clampX(x0, 40), yb + 44, `R<tspan class="bv-s" dy="3">A</tspan><tspan dy="-3"> = ${n(s.RA)} kN</tspan>`, 'bv-t-r') + (type === 'cant' ? '' : tx(clampX(x1, 40), yb + 44, `R<tspan class="bv-s" dy="3">B</tspan><tspan dy="-3"> = ${n(s.RB)} kN</tspan>`, 'bv-t-r'));
    if (P > 0) { o += `<path d="M${x0} ${yb + 60}H${x1}M${x0} ${yb + 55}v10M${x1} ${yb + 55}v10M${X(a).toFixed(1)} ${yb + 55}v10" class="bv-dim"/>`; if (a > 0) o += tx((x0 + X(a)) / 2, yb + 75, n(a, 2) + ' m', 'bv-t-d'); if (a < L) o += tx((X(a) + x1) / 2, yb + 75, n(L - a, 2) + ' m', 'bv-t-d'); } else o += `<path d="M${x0} ${yb + 60}H${x1}M${x0} ${yb + 55}v10M${x1} ${yb + 55}v10" class="bv-dim"/>` + tx((x0 + x1) / 2, yb + 75, `L = ${n(L)} m`, 'bv-t-d');
    // --- 전단력도
    const yv = 286, hv = 48, kv = s.Vm > 0 ? hv / s.Vm : 0, va = Math.max(0, ...s.Vs), vi = Math.min(0, ...s.Vs);
    const sg = [[0, s.Vs[0]], [a, s.Vs[1]], [a, s.Vs[2]], [L, s.Vs[3]]];
    o += `<path d="M${x0} ${yv}${sg.map(([x, v]) => `L${X(x).toFixed(1)} ${(yv - v * kv).toFixed(1)}`).join('')}L${x1} ${yv}Z" class="bv-v"/><path d="M${x0 - 8} ${yv}H${x1 + 8}" class="bv-ax"/>`;
    const lv = (x, v, side) => (Math.abs(v) < 1e-6 ? '' : tx(Math.min(W - 4, Math.max(4, X(x) + side * 5)), yv - v * kv + (v > 0 ? -6 : 15), `${v > 0 ? '+' : ''}${n(v)}`, 'bv-t-v', side > 0 ? 'start' : 'end'));
    o += lv(0, s.Vs[0], 1); if (P > 0 && a > 0 && a < L) { o += lv(a, s.Vs[1], -1) + lv(a, s.Vs[2], 1); } o += a >= L && P > 0 ? lv(L, s.Vs[1], -1) : lv(L, s.Vs[3], -1);
    // --- 휨모멘트도 (늘어나는 쪽에 그림: 아래가 +)
    const top = Math.abs(s.neg.m), bot = s.pos.m, ht = 74, km = Math.max(top, bot) > 0 ? ht / Math.max(top, bot) : 0, ym = 394 + (top > 0 ? Math.max(18, top * km) + 16 : 4);
    const pts = []; for (let i = 0; i <= 120; i++) pts.push(L * i / 120); pts.push(a); [s.pos.x, s.neg.x].forEach((x) => pts.push(x)); pts.sort((p, q) => p - q);
    const end = ym + Math.max(16, bot * km);
    o += `<path d="M${x0} ${ym.toFixed(1)}${pts.map((x) => `L${X(x).toFixed(1)} ${(ym + s.M(x) * km).toFixed(1)}`).join('')}L${x1} ${ym.toFixed(1)}Z" class="bv-m"/><path d="M${x0 - 8} ${ym.toFixed(1)}H${x1 + 8}" class="bv-ax"/>`;
    if (s.pos.m > 1e-6) { const x = X(s.pos.x), y = ym + s.pos.m * km; if (s.pos.x > 0 && s.pos.x < L) o += `<path d="M${x.toFixed(1)} ${yb + 82}V${y.toFixed(1)}" class="bv-lnk"/>`; o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" class="bv-dot"/>` + tx(clampX(x, 52), y + 18, `+${n(s.pos.m)} kN·m`, 'bv-t-m'); }
    const ng = (x, m, side) => (m > 1e-6 ? `<circle cx="${X(x).toFixed(1)}" cy="${(ym - m * km).toFixed(1)}" r="4" class="bv-dot"/>` + tx(X(x) + side * 7, ym - m * km - 6, `−${n(m)} kN·m`, 'bv-t-m', side > 0 ? 'start' : 'end') : '');
    o += ng(0, s.MA, 1) + ng(L, s.MB, -1);
    o += tx(x0 - (W < 480 ? 26 : 44), 208, '전단력도 (SFD)', 'bv-h', 'start') + tx(x1 + (W < 480 ? 26 : 44), 208, 'kN', 'bv-u', 'end') + tx(x0 - (W < 480 ? 26 : 44), 376, '휨모멘트도 (BMD)', 'bv-h', 'start') + tx(x1 + (W < 480 ? 26 : 44), 376, '늘어나는 쪽에 그림', 'bv-u', 'end');
    if (P > 0) o += `<rect x="${(X(a) - 26).toFixed(1)}" y="0" width="52" height="${yb + 8}" class="bv-hit" data-bv-drag="1"/>`;
    const H = Math.ceil(end + 30);
    el.innerHTML = `<svg class="diagram-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${TYPE[type]}, 지간 ${n(L)}미터${w > 0 ? `, 등분포하중 ${n(w)}킬로뉴턴 매 미터` : ''}${P > 0 ? `, 왼쪽에서 ${n(a, 2)}미터에 집중하중 ${n(P)}킬로뉴턴` : ''}. 최대 전단력 ${n(s.Vm)}킬로뉴턴, 최대 휨모멘트 ${n(Math.max(top, bot))}킬로뉴턴미터"><defs><marker id="bv-a1" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 .8 7 4 0 7.2z" class="bv-m1"/></marker><marker id="bv-a2" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 .5 7.5 4 0 7.5z" class="bv-m2"/></marker></defs>${o}</svg>`;
    words(s);
  }
  function words(s) {
    const { type, L, w, P, a } = B, el = $('bv-read'); if (!el) return;
    const big = Math.max(s.pos.m, Math.abs(s.neg.m)), at = s.pos.m >= Math.abs(s.neg.m) - 1e-9 ? s.pos.x : s.neg.x, out = [], kn = known(B);
    if (!(w > 0 || P > 0)) { el.innerHTML = '<p>등분포하중이나 집중하중을 올려 보세요.</p>'; $('bv-num').innerHTML = ''; return; }
    $('bv-num').innerHTML = [['최대 전단력', n(s.Vm) + ' kN'], ['최대 휨모멘트', n(big) + ' kN·m'], ['생기는 곳', at <= 0 ? '왼쪽 끝' : at >= L ? '오른쪽 끝' : `왼쪽에서 ${n(at, 2)} m`], kn || ['휨모멘트 공식', w > 0 && P > 0 ? '하중별로 구해 더함' : '공식표에서 찾음']].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    if (type === 'simple' || type === 'prop' || type === 'fix') { if (s.pos.m > 1e-6 && s.pos.x > 0 && s.pos.x < L) out.push(`전단력의 부호가 바뀌는 곳(왼쪽에서 ${n(s.pos.x, 2)} m)에서 아래쪽이 늘어나는 휨모멘트가 가장 큽니다.`); }
    else out.push('캔틸레버는 고정단에서 전단력과 휨모멘트가 모두 가장 큽니다. 위쪽이 늘어나므로 철근도 위쪽에 넣습니다.');
    if (P > 0 && a > 0 && a < L) out.push(`집중하중 자리에서 전단력이 ${n(P)} kN만큼 뚝 떨어지고, 휨모멘트도는 그 자리에서 꺾입니다.`);
    if (w > 0) out.push('등분포하중이 있으면 전단력도는 기울어진 직선, 휨모멘트도는 2차 곡선입니다.'); else if (P > 0) out.push('하중이 없는 구간에서는 전단력이 일정하고 휨모멘트도는 직선입니다.');
    if (type === 'fix' || type === 'prop') { const q = solve({ type: 'simple', L, w, P, a }); out.push(`고정지점이 회전을 막아 위쪽이 늘어나는 휨모멘트(−)가 생깁니다.${q.pos.m > s.pos.m + .05 ? ` 대신 지간 안쪽의 휨모멘트는 단순보일 때의 ${n(q.pos.m)} kN·m에서 ${n(s.pos.m)} kN·m로 줄어듭니다.` : ''}`); }
    el.innerHTML = `<ul>${out.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  }
  function syncBeam() {
    B.a = Math.min(B.a, B.L); document.querySelectorAll('[data-bv-type]').forEach((b) => { const on = b.dataset.bvType === B.type; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    ['L', 'w', 'P', 'a'].forEach((k) => { const i = $('bv-' + k), o = $('bv-' + k + '-v'); if (!i) return; if (k === 'a') i.max = B.L; if (document.activeElement !== i || +i.value !== B[k]) i.value = B[k]; o.textContent = n(B[k], k === 'a' ? 2 : 1) + { L: ' m', w: ' kN/m', P: ' kN', a: ' m' }[k]; });
    $('bv-a').disabled = !(B.P > 0); drawBeam();
  }
  const PRE = { ex: { type: 'simple', L: 6, w: 20, P: 0, a: 3 }, mid: { type: 'simple', L: 8, w: 0, P: 60, a: 4 }, both: { type: 'simple', L: 10, w: 10, P: 50, a: 3 }, cant: { type: 'cant', L: 3, w: 10, P: 20, a: 3 } };
  let beamOn = false;
  function initBeam() {
    const box = $('beam-viz'); if (!box) return;
    if (!beamOn) {
      beamOn = true;
      box.addEventListener('input', (e) => { const k = (e.target.id || '').replace('bv-', ''); if (!(k in B) || k === 'type') return; B[k] = +e.target.value; syncBeam(); });
      box.addEventListener('click', (e) => { const t = e.target.closest('[data-bv-type],[data-bv-pre]'); if (!t) return; if (t.dataset.bvType) B.type = t.dataset.bvType; else Object.assign(B, PRE[t.dataset.bvPre]); syncBeam(); });
      const sv = $('bv-svg'); let drag = false;
      const move = (e) => { const r = sv.getBoundingClientRect(), m = r.width < 480 ? 34 : 56, x = (e.clientX - r.left - m) / (r.width - 2 * m) * B.L; B.a = Math.round(Math.min(B.L, Math.max(0, x)) * 10) / 10; syncBeam(); };
      sv.addEventListener('pointerdown', (e) => { if (!(e.target.dataset && e.target.dataset.bvDrag)) return; drag = true; try { sv.setPointerCapture(e.pointerId); } catch (err) {} e.preventDefault(); });
      sv.addEventListener('pointermove', (e) => { if (drag) move(e); }); ['pointerup', 'pointercancel'].forEach((k) => sv.addEventListener(k, () => { drag = false; }));
      window.addEventListener('resize', () => { if (box.offsetParent) drawBeam(); });
    }
    syncBeam();
  }

  /* ================================================================== 2) 도면 그림 */
  const f1 = (v) => (Math.round(v * 10) / 10).toString(), pl = (pts, X, Y, z) => 'M' + pts.map(([x, y]) => f1(X(x)) + ' ' + f1(Y(y))).join('L') + (z ? 'Z' : '');
  const tt = (x, y, t, c, a, more) => `<text x="${f1(x)}" y="${f1(y)}" class="${c || ''}" text-anchor="${a || 'middle'}"${more || ''}>${t}</text>`;
  const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
  const hdim = (x1, x2, y, t, o) => `<path d="M${f1(x1)} ${y}H${f1(x2)}" class="dr-dim"/><path d="M${f1(x1 - 3.5)} ${y + 3.5}l7 -7M${f1(x2 - 3.5)} ${y + 3.5}l7 -7" class="dr-tick"/>` + tt((x1 + x2) / 2, y - 5 + (o || 0), t, 'dr-td');
  const vdim = (x, y1, y2, t) => `<path d="M${x} ${f1(y1)}V${f1(y2)}" class="dr-dim"/><path d="M${x - 3.5} ${f1(y1 + 3.5)}l7 -7M${x - 3.5} ${f1(y2 + 3.5)}l7 -7" class="dr-tick"/>` + tt(x - 5, (y1 + y2) / 2, t, 'dr-td', 'middle', ` transform="rotate(-90 ${x - 5} ${f1((y1 + y2) / 2)})"`);
  const soil = (x, y, d) => { let o = ''; for (let i = 0; i < 3; i++) o += `M${f1(x + i * 6)} ${f1(y)}l${-5 * (d || 1)} 7`; return `<path d="${o}" class="dr-soil"/>`; };
  const level = (x, y) => `<path d="M${f1(x)} ${f1(y)}l-5 -8h10z" class="dr-lv"/>`;
  const defs = '<defs><pattern id="dr-con" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#eef1f5"/><circle cx="3" cy="4" r=".9" fill="#a3afbf"/><circle cx="10" cy="11" r=".8" fill="#a3afbf"/><path d="M8.5 3.2l2.6 .4-1.5 2z" fill="none" stroke="#a3afbf" stroke-width=".7"/></pattern><pattern id="dr-grv" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#f5efe2"/><circle cx="2" cy="2" r="1.1" fill="none" stroke="#b08d57" stroke-width=".7"/><circle cx="6" cy="6" r="1.1" fill="none" stroke="#b08d57" stroke-width=".7"/></pattern><linearGradient id="dr-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1e7d3"/><stop offset="1" stop-color="#f1e7d3" stop-opacity=".12"/></linearGradient></defs>';

  // ---- 도로 횡단면도: 좌표는 모두 m, 비탈 경사가 실제 값과 맞음
  const RD = (() => {
    const G = [[-15, 4.9], [-10, 3.9], [-6, 2.2], [-2, .9], [2, -.6], [6, -2.2], [10, -3.3], [15, -4.4]], t = .5;
    const g = (x) => { for (let i = 1; i < G.length; i++) if (x <= G[i][0]) { const [a, b] = G[i - 1], [c, d] = G[i]; return b + (d - b) * (x - a) / (c - a); } return G[G.length - 1][1]; };
    const meet = (f, a, b) => { for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if ((f(a) - g(a)) * (f(m) - g(m)) <= 0) b = m; else a = m; } return (a + b) / 2; };
    const cx = meet((x) => -.1 + (-6.3 - x) / 1.0, -14, -6.4), fx = meet((x) => -.1 - (x - 5.5) / 1.5, 5.6, 14), sub = (x) => -.02 * Math.abs(x) - t, ox = meet(sub, .5, 4.9);
    const mid = (a, b) => G.filter(([x]) => x > a && x < b), gp = (x) => [x, g(x)];
    const cut = [gp(cx), ...mid(cx, ox), gp(ox), [0, sub(0)], [-5, sub(-5)], [-5, -.1], [-5.06, -.1], [-5.06, -.72], [-5.8, -.72], [-5.8, -.1], [-6.3, -.1]], fill = [gp(ox), [5, sub(5)], [5, -.1], [5.5, -.1], gp(fx), ...mid(ox, fx).reverse()];
    return { G, g, t, cx, fx, ox, sub, cut, fill, mid, gp, A: area(cut), B: area(fill) };
  })();
  function road(W) {
    const sm = W < 520, r = RD, xr = sm ? 11.5 : 13, s = W / (2 * xr), X = (x) => W / 2 + x * s, top = sm ? 7.4 : 6, Y = (y) => (top - y) * s, yb = Y(sm ? -5.6 : -5.2), { G, g, cx, fx, ox, sub, gp, mid } = r;
    const low = [gp(-xr), ...mid(-xr, cx), gp(cx), [-6.3, -.1], [-5.8, -.1], [-5.8, -.72], [-5.06, -.72], [-5, -.6], [0, sub(0)], [ox, sub(ox)], ...mid(ox, xr), gp(xr)];
    let o = defs + `<path d="${pl(low, X, Y)}V${f1(yb)}H0Z" fill="url(#dr-gr)"/><path d="${pl(r.cut, X, Y, 1)}" class="dr-cut"/><path d="${pl(r.fill, X, Y, 1)}" class="dr-fill"/>`;
    // 포장층 (표층 5 · 기층 15 · 보조기층 30 cm)
    [[0, .05, '#1e293b'], [.05, .2, '#64748b'], [.2, .5, 'url(#dr-grv)']].forEach(([a, b, c]) => { o += `<path d="${pl([[-5, -.1 - a], [0, -a], [5, -.1 - a], [5, -.1 - b], [0, -b], [-5, -.1 - b]], X, Y, 1)}" fill="${c}"/>`; });
    o += `<path d="${pl([[-5, -.1], [0, 0], [5, -.1]], X, Y)}" class="dr-thick"/><path d="${pl([[-5, -.6], [0, -.5], [5, -.6]], X, Y)}" class="dr-thin"/><path d="M${f1(X(-5))} ${f1(Y(-.1))}V${f1(Y(-.6))}M${f1(X(5))} ${f1(Y(-.1))}V${f1(Y(-.6))}" class="dr-thin"/>`;
    o += `<path d="${pl([[-5.8, -.1], [-5.8, -.72], [-5.06, -.72], [-5.06, -.1], [-5.2, -.1], [-5.2, -.58], [-5.66, -.58], [-5.66, -.1]], X, Y, 1)}" fill="#94a3b8" stroke="#0f172a" stroke-width="1"/>`;
    o += `<path d="${pl([gp(cx), [-6.3, -.1], [-5.8, -.1]], X, Y)}" class="dr-line"/><path d="${pl([[5, -.1], [5.5, -.1], gp(fx)], X, Y)}" class="dr-line"/>`;
    o += `<path d="${pl([gp(cx), ...mid(cx, fx), gp(fx)], X, Y)}" class="dr-old"/><path d="${pl([gp(-xr), ...mid(-xr, cx), gp(cx)], X, Y)}" class="dr-now"/><path d="${pl([gp(fx), ...mid(fx, xr), gp(xr)], X, Y)}" class="dr-now"/>` + soil(X((-xr + cx) / 2) - 4, Y(g((-xr + cx) / 2)) + 2) + soil(X((xr + fx) / 2) - 2, Y(g((xr + fx) / 2)) + 2);
    o += `<path d="M${f1(X(0))} ${f1(Y(sm ? 6.1 : 5.05))}V${f1(Y(-3.3))}" class="dr-cl"/>` + tt(X(0), Y(sm ? 6.1 : 5.05) - 5, 'C<tspan dx="-3.5" dy="3">L</tspan>', 'dr-tc');
    const yd = Math.round(Y(sm ? 3.7 : 3.1)), d = sm ? ['1.5', '3.5', '3.5', '1.5'] : ['1.50', '3.50', '3.50', '1.50'], xs = [-5, -3.5, 0, 3.5, 5];
    for (let i = 0; i < 4; i++) o += hdim(X(xs[i]), X(xs[i + 1]), yd, d[i]);
    xs.forEach((x) => { o += `<path d="M${f1(X(x))} ${yd + 5}V${f1(Y(-.02 * Math.abs(x)) - 4)}" class="dr-ext"/>`; });
    o += level(X(0), Y(0)) + tt(X(0) + (sm ? 9 : 13), Y(0) - (sm ? 30 : 32), 'EL. 25.30', 'dr-tl', 'start') + `<path d="M${f1(X(0) + 4)} ${f1(Y(0) - 8)}l${sm ? 4 : 8} ${sm ? -18 : -19}h${sm ? 58 : 62}" class="dr-dim"/>`;
    const pa = (x, e) => `<path d="M${f1(X(x))} ${f1(Y(0) - 8)}l${e * (sm ? 20 : 34)} ${sm ? 1.4 : 2.2}" class="dr-arr" marker-end="url(#dr-ar)"/>`;
    o = '<defs><marker id="dr-ar" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 7 4 0 7z" fill="#0f172a"/></marker></defs>' + o + pa(3.1, 1) + tt(X(3.1) + (sm ? 11 : 17), Y(0) - 13, '2%', 'dr-tl');
    const on = (k, p, q) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], ct = gp(cx), ft = gp(fx), c0 = [-6.3, -.1], f0 = [5.5, -.1], rot = (p, a, t) => tt(X(p[0]), Y(p[1]), t, 'dr-tl', 'middle', ` transform="rotate(${a} ${f1(X(p[0]))} ${f1(Y(p[1]))}) translate(0 -6)"`);
    const cm = on(sm ? .74 : .62, ct, c0), fm = on(sm ? .74 : .68, f0, ft);
    o += rot(on(sm ? .42 : .34, ct, c0), 45, '1 : 1.0') + rot(on(sm ? .36 : .32, f0, ft), 33.7, '1 : 1.5');
    o += tt(W / 2, yb + 4, 'STA. 0+120', 'dr-tt') + tt(W / 2, yb + 24, `깎기 ${r.A.toFixed(1)} m² · 쌓기 ${r.B.toFixed(1)} m²`, 'dr-ts');
    const ye = Y(0), m = sm ? [[X(0) - 68, yb - 5, X(0) - 43, yb - 1], [X(0) - 24, Y(5.7), X(0), Y(5.3)], [X(0) + 92, ye - 58, X(0) + 66, ye - 26], [X(-5) - 26, yd - 12, X(-5), yd], [X(0) + 103, ye - 27, X(0) + 67, ye - 7], [X(-2.6), Y(-2.2), X(-2.6), Y(-.35)], [X(-5.9), Y(-2.6), X(-5.43), Y(-.5)], [X(-9.9), Y(.6), X(cm[0]), Y(cm[1])], [X(10.3), Y(-.75), X(fm[0]), Y(fm[1])], [X(5.3), Y(-3.6), X(4.6), Y(g(4.6))]]
      : [[X(0) - 70, yb - 5, X(0) - 44, yb - 1], [X(0) - 28, Y(4.75), X(0), Y(4.4)], [X(0) + 110, ye - 60, X(0) + 74, ye - 27], [X(-5) - 30, yd - 14, X(-5), yd], [X(5.4), ye - 34, X(3.1) + 34, ye - 7], [X(-2.6), Y(-1.9), X(-2.6), Y(-.35)], [X(-5.9), Y(-2.1), X(-5.43), Y(-.5)], [X(-9.6), Y(.5), X(cm[0]), Y(cm[1])], [X(10.6), Y(-1), X(fm[0]), Y(fm[1])], [X(5.2), Y(-3.2), X(4.6), Y(g(4.6))]];
    return { o, H: yb + 33, m };
  }
  // ---- 역T형 옹벽: 좌표 m, 저판 바닥 = 0
  let force = false;
  function wall(W) {
    const sm = W < 520, s = sm ? (W - 46) / 5.3 : 66, x0 = sm ? 58 : Math.round(W / 2 - 1.45 * s), X = (x) => x0 + x * s, Y = (y) => (sm ? 5.3 : 5.15) * s - y * s, xl = sm ? -.72 : -1.7, xr = sm ? 4.3 : 4.9, L = (p, c, z) => `<path d="${pl(p, X, Y, z)}" class="${c}"/>`;
    const con = [[0, 0], [3, 0], [3, .5], [1.3, .5], [1.3, 4.5], [1, 4.5], [.8, .5], [0, .5]];
    let o = defs + `<path d="${pl([[xl, 1.2], [.835, 1.2], [.8, .5], [0, .5], [0, -.1], [xl, -.1]], X, Y, 1)}" fill="#f1e7d3"/><path d="${pl([[1.3, 4.4], [xr, 4.4], [xr, -.1], [3, -.1], [3, .5], [1.3, .5]], X, Y, 1)}" fill="#f1e7d3"/><path d="${pl([[xl, -.1], [xr, -.1], [xr, -.62], [xl, -.62]], X, Y, 1)}" fill="url(#dr-gr)"/><path d="${pl([[1.3, .5], [1.65, .5], [1.65, 4.05], [1.3, 4.05]], X, Y, 1)}" fill="url(#dr-grv)" stroke="#c8b184" stroke-width=".8"/>`;
    o += `<path d="${pl([[-.1, 0], [3.1, 0], [3.1, -.1], [-.1, -.1]], X, Y, 1)}" fill="#cbd5e1" stroke="#64748b" stroke-width=".8"/><path d="${pl(con, X, Y, 1)}" fill="url(#dr-con)" class="dr-conc"/>`;
    o += L([[xl, 1.2], [.835, 1.2]], 'dr-now') + L([[1.3, 4.4], [xr, 4.4]], 'dr-now') + soil(X(xl + .32), Y(1.2) + 2) + soil(X(xr - .5), Y(4.4) + 2) + soil(X(2.35), Y(4.4) + 2);
    o += `<path d="${pl([[.86, 1.44], [1.3, 1.52], [1.3, 1.62], [.865, 1.54]], X, Y, 1)}" fill="#fff" stroke="#0369a1" stroke-width="1.3"/>`;
    if (force) {
      o += `<path d="${pl([[3.05, 4.4], [3.05, 0], [4.15, 0]], X, Y, 1)}" class="dr-pa"/>`; for (let i = 1; i <= 6; i++) { const y = 4.4 - i * .7, l = 1.1 * (4.4 - y) / 4.4; o += `<path d="M${f1(X(3.05 + l))} ${f1(Y(y))}H${f1(X(3.05) + 4)}" class="dr-paa" marker-end="url(#dr-or)"/>`; }
      o = '<defs><marker id="dr-or" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 7 4 0 7z" fill="#ea580c"/></marker></defs>' + o;
      o += `<path d="M${f1(X(3.05 + 1.1))} ${f1(Y(4.4 / 3))}H${f1(X(3.05) + 3)}" class="dr-paR" marker-end="url(#dr-or)"/>` + tt(X(4.2), Y(4.4 / 3) + 4, '토압', 'dr-to', 'start') + `<path d="${pl([[1.275, .5], [1.275, 3.1]], X, Y)}" class="dr-ten"/><path d="${pl([[1.35, .475], [2.8, .475]], X, Y)}" class="dr-ten"/><path d="${pl([[.1, .025], [.9, .025]], X, Y)}" class="dr-ten"/>`;
    }
    // 철근: 굵은 선 = 주철근
    const R = (p) => L(p, 'dr-re'), T = (p) => L(p, 'dr-rt'), dot = (x, y) => `<circle cx="${f1(X(x))}" cy="${f1(Y(y))}" r="${sm ? 1.9 : 2.3}" class="dr-rd"/>`;
    o += R([[1.24, 4.44], [1.24, .11], [.86, .11]]) + T([[1.055, 4.44], [.87, .75], [.87, .2], [1.1, .2]]) + R([[.3, .28], [.3, .44], [2.92, .44], [2.92, .22]]) + R([[.08, .32], [.08, .085], [1.9, .085]]) + T([[1.9, .085], [2.92, .085], [2.92, .16]]);
    for (let y = .75; y < 4.4; y += .4) o += dot(1.2, y) + dot(.862 + .05 * (y - .5) + .045, y); for (let x = 1.55; x < 2.9; x += .28) o += dot(x, .4); for (let x = .2; x < 2.9; x += .28) o += dot(x, .125);
    // 치수 (mm)
    const xv = Math.round(X(xl) - (sm ? 6 : 12)), yh = Math.round(Y(-.62) + 14);
    o += vdim(xv, Y(4.5), Y(0), 'H = 4,500') + `<path d="M${xv + 4} ${f1(Y(4.5))}H${f1(X(.95))}M${xv + 4} ${f1(Y(0))}H${f1(X(-.12))}" class="dr-ext"/>` + [[0, .8, '800'], [.8, 1.3, '500'], [1.3, 3, '1,700']].map(([a, b, t]) => hdim(X(a), X(b), yh + 8, t)).join('') + hdim(X(0), X(3), yh + 30, '3,000') + [0, .8, 1.3, 3].map((x) => `<path d="M${f1(X(x))} ${f1(Y(-.13))}V${yh + 12}" class="dr-ext"/>`).join('');
    o += hdim(X(1), X(1.3), Math.round(Y(4.5) - 8), '300');
    o += tt(X(1.72), Y(3.1), 'D19@150', 'dr-tr', 'start') + `<path d="M${f1(X(1.7))} ${f1(Y(3.1) - 4)}L${f1(X(1.25))} ${f1(Y(2.9))}" class="dr-ldr"/>` + tt(X(2.45), Y(.5) - 9, 'D19@150', 'dr-tr') + tt(X(2.35), Y(3.72), '뒤채움 흙', 'dr-ts');
    const q = sm ? [[xv + 24, Y(3.5), xv + 2, Y(3.2)], [X(.42), Y(2.9), X(1), Y(2.7)], [X(.42), Y(.82), X(.42), Y(.42)], [X(2), Y(2.55), X(1.25), Y(2.2)], [X(3.45), Y(.95), X(2.7), Y(.45)], [X(.35), Y(-.42), X(.35), Y(.08)], [X(.42), Y(2.15), X(.97), Y(1.95)], [X(3.5), Y(-.35), X(2.96), Y(.06)], [X(2), Y(1.55), X(1.5), Y(1.35)], [X(-.4), Y(1.72), X(.86), Y(1.49)]]
      : [[xv + 26, Y(3.4), xv + 2, Y(3.1)], [X(.3), Y(3.2), X(1), Y(3)], [X(.35), Y(.86), X(.42), Y(.42)], [X(2.05), Y(2.35), X(1.25), Y(2.05)], [X(3.55), Y(.95), X(2.75), Y(.45)], [X(.35), Y(-.4), X(.35), Y(.08)], [X(.3), Y(2.35), X(.95), Y(1.95)], [X(3.55), Y(-.3), X(2.96), Y(.06)], [X(2.15), Y(1.45), X(1.5), Y(1.25)], [X(-.3), Y(1.75), X(.86), Y(1.49)]];
    return { o, H: yh + 40, m: q };
  }
  // ---- 교량 측면도 (비례는 보기 좋게 조정)
  function bridge(W) {
    const sm = W < 520, a1 = Math.round(W * (sm ? .15 : .14)), p1 = Math.round(W / 2), a2 = W - a1, yt = sm ? 92 : 98, hs = 6, hg = sm ? 15 : 20, hb = 6, ys = yt + hs + hg + hb, yf = ys + (sm ? 74 : 92), bed = yf - 8, hw = ys + (sm ? 26 : 32), pile = sm ? 38 : 46, R = (x, y, w, h, c) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" class="${c}"/>`;
    const e1 = a1 - 5, e2 = a2 + 5, ay = ys + (sm ? 42 : 52), b = (x, d) => [[x - d * 15, yt + 1], [x - d * 7, yt + 1], [x - d * 7, ys], [x + d * 9, ys], [x + d * 9, ay], [x + d * 24, ay], [x + d * 24, ay + 11], [x - d * 32, ay + 11], [x - d * 32, ay], [x - d * 15, ay]], P = (p) => pl(p, (v) => v, (v) => v, 1);
    const gl = [[a1 + 10, ys + 12], [a1 + (sm ? 34 : 56), ay - 2], [a1 + (sm ? 52 : 92), bed - 8], [p1 - 40, bed], [p1 + 40, bed], [a2 - (sm ? 52 : 92), bed - 8], [a2 - (sm ? 34 : 56), ay - 2], [a2 - 10, ys + 12]], I = (v) => v, yb = yf + 14 + pile;
    const wl = (() => { const hit = (p, q) => p[0] + (q[0] - p[0]) * (hw - p[1]) / (q[1] - p[1]); return [hit(gl[0], gl[1]), hit(gl[7], gl[6])]; })();
    let o = defs + `<path d="M0 ${yt}H${a1 - 15}V${ys + 12}H${a1 + 10}${gl.slice(1).map(([x, y]) => `L${x} ${y}`).join('')}H${a2 + 15}V${yt}H${W}V${yb + 8}H0Z" fill="url(#dr-gr)"/>`;
    o += `<path d="M${f1(wl[0])} ${hw}${gl.slice(1, 7).map(([x, y]) => `L${x} ${y}`).join('')}L${f1(wl[1])} ${hw}Z" fill="#dff1fb"/><path d="M${f1(wl[0])} ${hw}H${f1(wl[1])}" class="dr-wl"/><path d="M${p1 + 22} ${hw + 4}h16M${p1 + 25} ${hw + 7.5}h10" class="dr-wl2"/>`;
    o += `<path d="${pl(gl, I, I)}" class="dr-now"/><path d="M0 ${yt}H${a1 - 15}M${a2 + 15} ${yt}H${W}" class="dr-thick"/>` + soil(p1 - (sm ? 60 : 118), bed - (sm ? 2 : 4)) + soil(p1 + (sm ? 46 : 100), bed - (sm ? 1 : 3));
    [a1 - 24, a1 - 6, a1 + 14, a2 - 14, a2 + 6, a2 + 24].forEach((x) => { o += R(x - 3, ay + 11, 6, yb - ay - 11, 'dr-pile'); }); [p1 - 24, p1 - 8, p1 + 8, p1 + 24].forEach((x) => { o += R(x - 3, yf + 14, 6, pile, 'dr-pile'); });
    o += `<path d="${P(b(a1, 1))}" class="dr-cc"/><path d="${P(b(a2, -1))}" class="dr-cc"/>` + R(p1 - 34, yf, 68, 14, 'dr-cc') + R(p1 - 8, ys + 11, 16, yf - ys - 11, 'dr-cc') + `<path d="M${p1 - 23} ${ys}h46v5l-9 7h-28l-9 -7z" class="dr-cc"/>`;
    o += R(a1 - (sm ? 44 : 62), yt + 7, sm ? 30 : 48, 5, 'dr-cc') + R(a2 + 14, yt + 7, sm ? 30 : 48, 5, 'dr-cc');
    o += R(e1, yt + hs, e2 - e1, hg, 'dr-gd') + R(e1 - 1, yt, e2 - e1 + 2, hs, 'dr-sl') + `<path d="M${e1} ${yt + hs + hg - 3.5}H${e2}" class="dr-thin"/>`;
    for (let x = e1 + 2; x <= e2; x += (e2 - e1 - 4) / (sm ? 20 : 34)) o += `<path d="M${f1(x)} ${yt}v-9" class="dr-rail"/>`; o += `<path d="M${e1 + 2} ${yt - 9}H${e2 - 2}" class="dr-rail"/>`;
    o += `<circle cx="${a1 + 1}" cy="${ys - 3}" r="3" class="dr-brg"/><circle cx="${a2 - 1}" cy="${ys - 3}" r="3" class="dr-brg"/><path d="M${p1} ${ys - 6}l-5 6h10z" class="dr-brg"/>`;
    o += `<path d="M${a1 - 6} ${yt - 3}v10M${a2 + 6} ${yt - 3}v10" class="dr-exp"/>`;
    const yd = sm ? 40 : 44; [[a1, 'A1'], [p1, 'P1'], [a2, 'A2']].forEach(([x, t]) => { o += `<path d="M${x} ${yd - 12}V${yt - 12}" class="dr-cl"/>` + tt(x, yd - 17, t, 'dr-tt'); }); o += hdim(a1, p1, yd + 8, sm ? '30 m' : '30.0 m') + hdim(p1, a2, yd + 8, sm ? '30 m' : '30.0 m');
    const xh = sm ? a1 + 38 : a1 + (p1 - a1) * .6, yg = yt + hs + hg; o += level(xh, hw) + tt(xh + 9, hw - 4, 'H.W.L.', 'dr-tw', 'start') + `<path d="M${f1(a2 - (a2 - p1) * .5)} ${yg}V${hw}" class="dr-dim"/><path d="M${f1(a2 - (a2 - p1) * .5)} ${yg}l-3.5 7h7zM${f1(a2 - (a2 - p1) * .5)} ${hw}l-3.5 -7h7z" fill="#475569"/>`;
    const fr = a2 - (a2 - p1) * .5;
    const q = sm ? [[a1 - 28, ys + 28, a1 - 3, ys + 24], [p1 - 30, ys + 52, p1 - 5, ys + 46], [p1 - 56, yt - 22, p1 - 50, yt + 14], [p1 + 34, ys + 14, p1 + 3, ys - 2], [a1 - 26, yt - 22, a1 - 6, yt - 3], [p1 + 56, yf + 30, p1 + 27, yf + 24], [a2 - 28, yd - 14, a2 - 21, yd + 8], [fr + 24, hw + 22, fr, (yg + hw) / 2 + 2], [a2 + 24, yt + 34, a2 + 30, yt + 10]]
      : [[a1 - 52, ys + 26, a1 - 4, ys + 24], [p1 - 40, ys + 52, p1 - 5, ys + 48], [p1 - 96, yt - 22, p1 - 88, yt + 16], [p1 + 46, ys + 16, p1 + 3, ys - 2], [a1 - 34, yt - 26, a1 - 6, yt - 3], [p1 + 66, yf + 34, p1 + 27, yf + 28], [a2 - 52, yd - 14, a2 - 44, yd + 8], [fr + 34, hw + 26, fr, (yg + hw) / 2 + 2], [a2 + 44, yt + 40, a2 + 36, yt + 10]];
    return { o, H: yb + 12, m: q };
  }
  // ---- 표제란
  function sheet(W) {
    const sm = W < 520, w = W - 16, x = 8, y = 8, rows = sm ? 42 : 46, c = (a, b, r, k, v, cls) => `<rect x="${f1(x + w * a)}" y="${y + rows * r}" width="${f1(w * (b - a))}" height="${rows}" class="dr-box"/>` + tt(x + w * a + 8, y + rows * r + 15, k, 'dr-tk', 'start') + tt(x + w * a + 8, y + rows * r + (sm ? 33 : 35), v, cls || 'dr-tv', 'start');
    const o = c(0, 1, 0, '공사명', '○○천 정비공사') + c(0, 1, 1, '도면명', '옹벽 일반도 (1)') + c(0, 1, 2, '축척', 'A1 = 1:50 , A3 = 1:100') + c(0, .38, 3, '도면번호', 'C-201') + c(.38, .68, 3, '날짜', '2027. 01.') + c(.68, 1, 3, '개정', 'REV. 2') + `<rect x="${x}" y="${y}" width="${w}" height="${rows * 4}" class="dr-fr"/>`;
    const r = (i) => y + rows * (i + .5), e = x + w - 20;
    return { o, H: y * 2 + rows * 4, m: [[e, r(0), 0, 0], [e, r(1), 0, 0], [e, r(2), 0, 0], [x + w * .38 - 19, r(3), 0, 0], [e, r(3), 0, 0]] };
  }
  const DR = {
    road: { t: '도로 횡단면도', s: '횡단면도', f: road, cap: '도로 횡단면도 예시 · 비탈 경사와 폭은 실제 비율', l: [
      ['측점', 'STA. 0+120은 시점에서 120 m 떨어진 자리를 자른 그림이라는 뜻입니다. 도로 횡단면도는 보통 20 m마다 한 장씩 그립니다.'],
      ['도로 중심선', 'C와 L을 겹쳐 쓴 기호입니다. 폭과 높이를 모두 이 선에서부터 잽니다.'],
      ['계획고', '공사가 끝났을 때의 도로 높이입니다. 이 자리의 원래 땅은 EL. 25.45라서 0.15 m 높습니다. 계획고보다 높은 땅은 깎고, 낮은 땅은 쌓습니다.'],
      ['차로와 길어깨', '차로 3.5 m 두 개와 양쪽 길어깨 1.5 m를 더해 포장 폭이 10 m입니다. 길어깨는 고장 난 차가 서거나 옆 여유를 주는 부분입니다.'],
      ['횡단경사', '빗물이 길가로 흐르도록 가운데를 높입니다. 3.5 m에 2%면 차로 끝이 7 cm 낮습니다.'],
      ['포장층', '아스팔트 포장은 위에서부터 표층, 기층, 보조기층 순서입니다. 바퀴의 힘을 아래로 갈수록 넓게 퍼뜨려 땅에 전달합니다.'],
      ['측구', '노면과 비탈에서 내려온 빗물을 모아 흘려보내는 배수로입니다.'],
      ['깎기(절토) 비탈', '1 : 1.0은 높이 1 m에 가로 1.0 m라는 뜻입니다. 경사는 흙과 암반의 상태에 따라 정하고, 단단한 암반은 더 가파르게 깎습니다.'],
      ['쌓기(성토) 비탈', '1 : 1.5는 높이 1 m에 가로 1.5 m입니다. 뒤 숫자가 클수록 완만합니다.'],
      ['원지반선', `공사 전 땅의 높이를 나타낸 점선입니다. 점선과 계획선 사이의 넓이가 깎기·쌓기 단면적이고, 이 그림은 깎기 ${RD.A.toFixed(1)} m², 쌓기 ${RD.B.toFixed(1)} m²입니다. 여러 측점의 넓이를 이어 토공량을 구합니다.`]] },
    wall: { t: '옹벽 단면도', s: '옹벽', f: wall, cap: '역T형 옹벽 예시 · 단위 mm', l: [
      ['전체 높이 H', '저판 바닥에서 벽 꼭대기까지의 높이입니다. 넘어짐·미끄러짐·지지력을 검토할 때 이 높이를 씁니다.'],
      ['벽체', '흙을 막는 부분입니다. 아래로 갈수록 휨모멘트가 커져서 위는 300 mm, 아래는 500 mm로 두껍게 했습니다.'],
      ['저판(앞굽·뒷굽)', '벽 앞쪽이 앞굽, 흙이 올라타는 쪽이 뒷굽입니다. 뒷굽 위의 흙 무게가 벽이 넘어지지 않게 눌러 줍니다.'],
      ['벽체 주철근', '흙이 벽을 앞으로 밀면 흙 쪽 면이 늘어납니다. 그래서 굵은 철근을 흙 쪽에 놓습니다. D19@150은 D19 철근을 150 mm 간격으로 놓는다는 뜻입니다.'],
      ['뒷굽 위쪽 철근', '뒷굽은 위에 얹힌 흙이 아래로 눌러 윗면이 늘어납니다. 주철근이 위쪽에 있습니다.'],
      ['앞굽 아래쪽 철근', '앞굽은 지반이 밑에서 밀어 올려 아랫면이 늘어납니다. 주철근이 아래쪽에 있습니다.'],
      ['배력철근', '점으로 보이는 것은 종이를 뚫고 나오는 방향으로 놓인 철근의 단면입니다. 힘을 옆으로 나누고 균열을 줄입니다.'],
      ['피복두께', '콘크리트 표면에서 철근 표면까지의 거리입니다. 최소값은 흙에 닿는 면에서 D19 이상 50 mm, D16 이하 40 mm이고, 흙에 직접 쳐서 계속 묻혀 있는 면은 75 mm입니다(KDS 14 20 50).'],
      ['뒤채움 자갈층', '벽 뒤로 스며든 물이 이 층을 타고 내려가 배수공으로 빠집니다.'],
      ['배수공', '벽 뒤에 물이 차면 토압에 수압이 더해집니다. 그 물을 앞으로 빼는 구멍입니다.']] },
    bridge: { t: '교량 측면도', s: '교량', f: bridge, cap: '2경간 거더교 예시 · 비례는 보기 좋게 조정', l: [
      ['교대', '다리 양 끝에서 상부를 받치고 뒤쪽 흙도 막습니다. 도면에는 A1, A2로 적습니다.'],
      ['교각', '다리 중간의 받침 기둥입니다. 도면에는 P1, P2로 적습니다.'],
      ['상부구조', '차가 다니는 바닥판과 그것을 받치는 거더입니다. 교대·교각·기초는 하부구조라고 부릅니다.'],
      ['교량받침', '상부의 무게를 아래로 전하는 장치입니다. 세모는 움직이지 않는 고정받침, 동그라미는 온도에 따라 밀리는 가동받침입니다.'],
      ['신축이음', '온도에 따라 상부구조가 늘고 줄 수 있게 둔 틈입니다. 빗물이 새면 그 아래 받침이 상하므로 점검할 때 먼저 봅니다.'],
      ['확대기초와 말뚝', '기둥의 힘을 넓게 퍼뜨리는 것이 확대기초이고, 단단한 층까지 힘을 내려보내는 것이 말뚝입니다.'],
      ['경간', '받침대와 받침대 사이 한 칸입니다. 도면에 2@30.0이라고 적혀 있으면 30 m 경간이 두 개라는 뜻이고, 이 다리는 모두 60 m입니다.'],
      ['홍수위와 여유고', 'H.W.L.은 홍수 때의 수위입니다. 떠내려오는 나무 등에 부딪히지 않게 거더 밑면을 이 선보다 높게 둡니다. 그 차이가 여유고입니다.'],
      ['접속슬래브', '다리와 흙길 사이에 놓는 콘크리트판입니다. 뒤쪽 흙이 가라앉아 생기는 단차를 줄입니다.']] },
    sheet: { t: '표제란과 축척', s: '축척', f: sheet, cap: '도면 오른쪽 아래에 있는 표제란 예시', l: [
      ['공사명', '도면을 받으면 가장 먼저 내가 보려는 공사가 맞는지 확인합니다.'],
      ['도면명', '일반도는 전체 모양과 치수, 배근도는 철근, 상세도는 작은 부분을 크게 그린 그림입니다.'],
      ['축척', '종이 크기마다 축척이 다릅니다. A1 도면을 A3로 줄이면 길이가 절반이 되어 1:50이 1:100이 됩니다. 내 손에 있는 종이 크기를 먼저 봅니다.'],
      ['도면번호', '도면 목록표에서 찾는 번호입니다. 앞 글자는 대개 분야를 나타내지만 회사와 발주처마다 다릅니다.'],
      ['개정 번호', '숫자가 클수록 나중에 고친 도면입니다. 옛 도면으로 시공하지 않도록 최신본인지 꼭 확인합니다.']] }
  };
  const D = { k: 'road', i: 0, quiz: null };
  function drawSheet() {
    const box = $('dr-svg'); if (!box) return; const d = DR[D.k], W = Math.max(290, Math.round(box.clientWidth || 600)), r = d.f(W);
    const ld = r.m.map(([a, b, x, y], i) => (x || y ? `<path d="M${f1(a)} ${f1(b)}L${f1(x)} ${f1(y)}" class="dr-ldr${i === D.i && !D.quiz ? ' is-on' : ''}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="2.6" class="dr-ld${i === D.i && !D.quiz ? ' is-on' : ''}"/>` : '')).join('');
    box.style.height = Math.ceil(r.H) + 'px';
    box.innerHTML = `<svg class="diagram-svg" viewBox="0 0 ${W} ${Math.ceil(r.H)}" role="img" aria-label="${d.t} 예시 그림">${r.o}${ld}</svg>` + r.m.map(([a, b], i) => `<button type="button" class="dr-no${(D.quiz ? i === D.quiz.i : i === D.i) ? ' is-on' : ''}" style="left:${f1(a)}px;top:${f1(b)}px" data-dr-i="${i}" aria-label="${i + 1}번${D.quiz ? '' : ' ' + d.l[i][0]}"${D.quiz ? ' tabindex="-1"' : ''}>${i + 1}</button>`).join('');
  }
  const shuf = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  function quizNext(reset) {
    const l = DR[D.k].l, q = reset || !D.quiz ? { left: shuf(l.map((_, i) => i)), ok: 0, n: 0 } : D.quiz; if (!q.left.length) { q.end = true; D.quiz = q; return; }
    q.i = q.left.pop(); q.pick = null; q.ch = shuf([q.i, ...shuf(l.map((_, i) => i).filter((i) => i !== q.i)).slice(0, 3)]); D.quiz = q;
  }
  function drawSide() {
    const d = DR[D.k], el = $('dr-side'), q = D.quiz; if (!el) return;
    if (q && q.end) el.innerHTML = `<p class="dr-k">이름 맞히기 끝</p><p class="dr-n">${d.l.length}개 중 ${q.ok}개 맞혔습니다</p><p class="dr-x">${q.ok === d.l.length ? '모두 맞혔습니다. 다른 도면도 해 보세요.' : '번호를 하나씩 눌러 설명을 다시 보고 한 번 더 해 보세요.'}</p><div class="dr-go"><button type="button" data-dr="quiz">한 번 더</button><button type="button" data-dr="stop" class="is-main">설명 보기</button></div>`;
    else if (q) el.innerHTML = `<p class="dr-k">이름 맞히기 ${q.n + (q.pick === null ? 1 : 0)} / ${d.l.length}</p><p class="dr-n">그림의 <b class="dr-b">${q.i + 1}</b>번은 무엇일까요?</p><div class="dr-ch">${q.ch.map((i) => `<button type="button" data-dr-a="${i}"${q.pick !== null ? ' disabled' : ''} class="${q.pick === null ? '' : i === q.i ? 'is-ok' : i === q.pick ? 'is-no' : ''}">${d.l[i][0]}</button>`).join('')}</div>${q.pick !== null ? `<p class="dr-x"><b>${q.pick === q.i ? '맞았습니다.' : '정답은 ' + d.l[q.i][0] + '입니다.'}</b> ${d.l[q.i][1]}</p><div class="dr-go"><button type="button" data-dr="stop">그만하기</button><button type="button" data-dr="qnext" class="is-main">${q.left.length ? '다음 번호' : '결과 보기'}</button></div>` : '<div class="dr-go"><button type="button" data-dr="stop">그만하기</button></div>'}`;
    else el.innerHTML = `<p class="dr-k">${d.t} ${D.i + 1} / ${d.l.length}</p><p class="dr-n"><b class="dr-b">${D.i + 1}</b>${d.l[D.i][0]}</p><p class="dr-x">${d.l[D.i][1]}</p><div class="dr-go"><button type="button" data-dr="prev"${D.i ? '' : ' disabled'}>이전</button><button type="button" data-dr="next" class="is-main">${D.i < d.l.length - 1 ? '다음 번호' : '처음으로'}</button></div>${D.k === 'wall' ? `<button type="button" class="dr-tg${force ? ' is-on' : ''}" data-dr="force" aria-pressed="${force}">${force ? '토압과 늘어나는 쪽 감추기' : '토압과 늘어나는 쪽 같이 보기'}</button>` : ''}${D.k === 'sheet' ? '' : `<button type="button" class="dr-tg" data-dr="quiz">이름 맞히기 (${d.l.length}문제)</button>`}`;
  }
  function scaleOut() {
    const a = +$('dr-sc').value, hf = $('dr-hf').checked ? 2 : 1, mm = parseFloat($('dr-mm').value), o = $('dr-out'); if (!o) return;
    if (!(mm > 0)) { o.innerHTML = '도면에서 잰 길이를 넣어 주세요.'; return; }
    const m = mm * a * hf / 1000; o.innerHTML = `실제 길이 <b>${n(m, m < 10 ? 3 : 2)} m</b><small>${n(mm, 2)} mm × ${n(a)}${hf === 2 ? ' × 2 (A3로 줄여 뽑음)' : ''} = ${n(mm * a * hf, 1)} mm</small>`;
  }
  function renderDraw() {
    const box = $('cn-draw'); if (!box) return; const d = DR[D.k];
    box.innerHTML = `<div class="dr-tabs" role="group" aria-label="도면 고르기">${Object.keys(DR).map((k) => `<button type="button" data-dr-k="${k}" class="${k === D.k ? 'is-on' : ''}" aria-pressed="${k === D.k}"><span class="dr-l">${DR[k].t}</span><span class="dr-s">${DR[k].s}</span></button>`).join('')}</div>
      <div class="dr-main"><div class="dr-sheet"><div id="dr-svg" class="dr-svg"></div><p class="dr-cap">${d.cap}</p></div><div id="dr-side" class="dr-side" aria-live="polite"></div></div>
      ${D.k === 'sheet' ? `<div class="dr-calc"><p class="dr-k">축척으로 실제 길이 구하기</p><div class="dr-in"><label>도면에 적힌 축척<select id="dr-sc">${[10, 20, 30, 50, 100, 200, 300, 500, 600, 1000, 1200, 5000].map((v) => `<option value="${v}"${v === 50 ? ' selected' : ''}>1 : ${n(v)}</option>`).join('')}</select></label><label>자로 잰 길이 (mm)<input id="dr-mm" type="number" inputmode="decimal" min="0" step="any" value="42"></label><label class="dr-chk"><input id="dr-hf" type="checkbox"> A1 도면을 A3로 줄여 뽑은 종이입니다</label></div><p id="dr-out" class="dr-out" aria-live="polite"></p><p class="dr-cap">실제 작업에서는 잰 길이보다 도면에 적힌 치수 숫자를 씁니다. 잰 값은 어림으로만 확인하세요.</p></div>` : ''}`;
    drawSheet(); drawSide(); if (D.k === 'sheet') scaleOut();
  }
  let drawOn = false;
  function initDraw() {
    const box = $('cn-draw'); if (!box) return;
    if (!drawOn) {
      drawOn = true;
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return; const l = DR[D.k].l, v = b.dataset;
        if (v.drK) { D.k = v.drK; D.i = 0; D.quiz = null; renderDraw(); const t = box.querySelector('[data-dr-k].is-on'); if (t) t.focus({ preventScroll: true }); return; }
        if (v.drI !== undefined) { if (D.quiz) return; D.i = +v.drI; drawSheet(); drawSide(); const f = box.querySelector(`[data-dr-i="${D.i}"]`); if (f) f.focus({ preventScroll: true }); return; }
        if (v.drA !== undefined) { const q = D.quiz; if (!q || q.pick !== null) return; q.pick = +v.drA; q.n++; if (q.pick === q.i) q.ok++; drawSide(); return; }
        const act = v.dr; if (act === 'next') D.i = (D.i + 1) % l.length; else if (act === 'prev') D.i = Math.max(0, D.i - 1); else if (act === 'force') force = !force; else if (act === 'quiz') quizNext(true); else if (act === 'qnext') quizNext(); else if (act === 'stop') { D.i = D.quiz && !D.quiz.end ? D.quiz.i : 0; D.quiz = null; } else return;
        drawSheet(); drawSide(); const f = box.querySelector(`#dr-side [data-dr="${act}"]`) || box.querySelector('#dr-side button'); if (f && !f.disabled) f.focus({ preventScroll: true });
      });
      box.addEventListener('input', (e) => { if (/^dr-(sc|mm|hf)$/.test(e.target.id)) scaleOut(); });
      window.addEventListener('resize', () => { if (box.offsetParent) drawSheet(); });
    }
    renderDraw();
  }

  /* ================================================================== 3) 건설기술인 등급
     근거: 건설기술 진흥법 시행령 별표 1, 국토교통부 고시 「건설기술인 등급 인정 및 교육·훈련 등에 관한 기준」 별표 3 (설계·시공 기술인) */
  const CUT = [['초급', 35], ['중급', 55], ['고급', 65], ['특급', 75]], GK = 'civil_nav_grade';
  const CERT = [[40, '기술사'], [30, '기사'], [20, '산업기사'], [15, '기능사'], [10, '없음']];
  const EDU = [['20', '토목·건설 관련 학과 4년제 졸업'], ['21.5', '관련 학과 석사'], ['23', '관련 학과 박사'], ['19', '관련 학과 전문대 3년제'], ['18', '관련 학과 전문대 2년제'], ['15', '관련 학과 고등학교'], ['15.0', '다른 이공계 학과 (전문대 이상)'], ['10', '비전공']];
  const ROLE = [['1', '참여기술인 (신입 대부분)'], ['1.1', '분야별 책임 · 공사감독 · 안전관리자'], ['1.3', '현장대리인 · 사업책임기술인']];
  const G = { c: 30, e: '20', r: '1', y: 0, t: 0 };
  const career = (N) => (N < 1 ? 0 : Math.min(40, Math.round(Math.log(N) / Math.log(40) * 4000) / 100));   // N = 역할 가중치를 곱한 인정 연수
  const score = (c, e, r, y, t) => Math.min(100, c + e + career(y * r) + t);
  const gradeIx = (p) => { let k = -1; CUT.forEach(([, v], i) => { if (p >= v - 1e-9) k = i; }); return k; };
  const yearsTo = (c, e, r, t, cut) => { const x = cut - c - e - t; return x <= 0 ? 0 : x > 40 ? Infinity : Math.pow(40, x / 40) / r; };
  const ym = (y) => { const m = Math.ceil(y * 12 - 1e-6), a = Math.floor(m / 12), b = m % 12; return [a ? a + '년' : '', b ? b + '개월' : ''].filter(Boolean).join(' ') || '0개월'; };
  function track(fn) {   // 0~12년을 등급이 바뀌는 곳에서 나눔
    const out = []; let k = gradeIx(fn(0)), a = 0; for (let i = 1; i <= 1200; i++) { const q = gradeIx(fn(i / 100)); if (q !== k) { out.push([k, a, i / 100]); k = q; a = i / 100; } } out.push([k, a, 12]); return out.filter(([, x, z], i) => z - x >= .05 || !i).map((q, i, l) => [q[0], i ? q[1] : 0, l[i + 1] ? l[i + 1][1] : 12]);
  }
  function gradeOut() {
    const e = parseFloat(G.e), r = +G.r, p = score(G.c, e, r, G.y, G.t), k = gradeIx(p), nx = CUT[k + 1], el = $('gr-out'); if (!el) return;
    const ny = nx ? yearsTo(G.c, e, r, G.t, nx[1]) : 0, pct = (v) => Math.max(0, Math.min(100, (v - 20) / 80 * 100));
    el.innerHTML = `<p class="gr-k">역량지수</p><p class="gr-p"><b>${n(p, 2)}</b>점 <span class="gr-g g${k}">${k < 0 ? '아직 등급 없음' : CUT[k][0]}</span></p>
      <div class="gr-bar" aria-hidden="true"><i style="width:${pct(p).toFixed(1)}%"></i>${CUT.map(([t, v]) => `<span style="left:${pct(v)}%"><em>${v}</em>${t}</span>`).join('')}</div>
      <p class="gr-sum">자격 ${n(G.c)} + 학력 ${n(e)} + 경력 ${n(career(G.y * r), 2)}${G.t ? ` + 교육 ${G.t}` : ''}</p>
      <p class="gr-nx">${!nx ? '가장 높은 등급입니다.' : ny === Infinity ? `지금 자격과 학력으로는 경력을 쌓아도 ${nx[0]}(${nx[1]}점)에 닿지 않습니다. 윗급 자격증이 필요합니다.` : `${nx[0]}(${nx[1]}점)까지는 경력이 모두 <b>${ym(ny)}</b> 필요합니다.${G.y > 0 ? ` 지금 ${ym(G.y)}이니 ${ym(Math.max(0, ny - G.y))} 남았습니다.` : ''}`}</p>`;
    const rows = [['기사 + 4년 뒤 기술사', (y) => score(y >= 4 ? 40 : 30, e, r, y, 0)], ['기사', (y) => score(30, e, r, y, 0)], ['산업기사', (y) => score(20, e, r, y, 0)], ['자격증 없음', (y) => score(10, e, r, y, 0)]];
    $('gr-tl').innerHTML = rows.map(([t, f]) => { const sg = track(f); return `<div class="gr-row"><b>${t}</b><div class="gr-tr">${sg.map(([q, a, b]) => `<i class="g${q}" style="width:${((b - a) / 12 * 100).toFixed(2)}%">${(b - a) >= 1.15 ? (q < 0 ? '없음' : CUT[q][0]) : ''}</i>`).join('')}</div><div class="gr-tk" aria-hidden="true">${sg.slice(1).map(([, a]) => `<span style="left:${(a / 12 * 100).toFixed(2)}%">${n(a, 1)}년</span>`).join('')}</div></div>`; }).join('');
    const w = yearsTo(30, e, r, 0, 55), o = yearsTo(10, e, r, 0, 55), s = yearsTo(30, e, r, 0, 75), tx = (v) => (v === Infinity ? '닿을 수 없음' : v === 0 ? '바로' : `약 ${n(v, 1)}년`);
    $('gr-say').innerHTML = `중급까지 기사가 있으면 <b>${tx(w)}</b>, 자격증이 없으면 <b>${tx(o)}</b>입니다. 기사만으로 특급까지는 <b>${tx(s)}</b>입니다.${score(40, e, r, 4, 0) >= 75 ? ' 기사를 따고 4년 일한 뒤 기술사에 합격하면 그때 바로 특급 점수가 됩니다.' : ' 기술사를 따면 더 빨리 올라갑니다.'}`;
    document.querySelectorAll('[data-gr-c]').forEach((b) => { const on = +b.dataset.grC === G.c; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    $('gr-y-v').textContent = G.y ? ym(G.y) : '아직 없음'; $('gr-t-v').textContent = G.t + '점';
  }
  let gradeOn = false;
  function initGrade() {
    const box = $('cn-grade'); if (!box) return;
    if (!gradeOn) {
      gradeOn = true; try { const o = JSON.parse(get(GK) || '{}'); ['c', 'e', 'r', 'y', 't'].forEach((k) => { if (o[k] !== undefined) G[k] = o[k]; }); } catch (e) {}
      if (!CERT.some(([v]) => v === G.c)) G.c = 30; if (!EDU.some(([v]) => v === G.e)) G.e = '20'; if (!ROLE.some(([v]) => v === G.r)) G.r = '1'; G.y = Math.min(30, Math.max(0, +G.y || 0)); G.t = Math.min(5, Math.max(0, Math.round(+G.t || 0)));
      const op = (a, v) => a.map(([x, t]) => `<option value="${x}"${x === v ? ' selected' : ''}>${t}</option>`).join('');
      box.innerHTML = `<div class="gr-main"><div class="gr-in"><div class="gr-f" role="group" aria-labelledby="gr-cl"><span id="gr-cl">가장 높은 자격증</span><div class="gr-cs">${CERT.map(([v, t]) => `<button type="button" data-gr-c="${v}">${t}</button>`).join('')}</div></div>
        <label class="gr-f"><span>학력</span><select id="gr-e">${op(EDU, G.e)}</select></label><label class="gr-f"><span>맡은 역할</span><select id="gr-r">${op(ROLE, G.r)}</select></label>
        <label class="gr-f"><span>인정받은 경력 <b id="gr-y-v"></b></span><input id="gr-y" type="range" min="0" max="30" step="0.5" value="${G.y}"></label><label class="gr-f"><span>교육 점수 <small>(35시간마다 1점, 3년간 인정)</small> <b id="gr-t-v"></b></span><input id="gr-t" type="range" min="0" max="5" step="1" value="${G.t}"></label></div>
        <div id="gr-out" class="gr-out" aria-live="polite"></div></div>
        <div class="gr-cmp"><p class="gr-h">자격증에 따라 걸리는 기간 <small>위에서 고른 학력과 역할 기준, 교육 점수 없이</small></p><div id="gr-tl"></div><p id="gr-say" class="gr-say"></p></div>`;
      const save = () => { put(GK, JSON.stringify(G)); gradeOut(); };
      box.addEventListener('click', (e) => { const b = e.target.closest('[data-gr-c]'); if (b) { G.c = +b.dataset.grC; save(); } });
      box.addEventListener('input', (e) => { const k = (e.target.id || '').replace('gr-', ''); if (k === 'e' || k === 'r') G[k] = e.target.value; else if (k === 'y' || k === 't') G[k] = +e.target.value; else return; save(); });
    }
    gradeOut();
  }

  /* ================================================================== 4) 용어 분야 고르기 · 메일 글 복사 */
  const GL = [['', '전체'], ['c', '계약·서류'], ['s', '현장·안전'], ['g', '흙·터널'], ['b', '다리·구조'], ['k', '콘크리트']];
  let glOn = false;
  function initGloss() {
    const box = $('cn-gl'), dl = document.querySelector('.cn-glossary dl'); if (!box || !dl || glOn) return; glOn = true;
    const rows = [...dl.querySelectorAll('dt')].map((t) => [t, t.nextElementSibling, t.dataset.g, (t.textContent + ' ' + t.nextElementSibling.textContent).toLowerCase()]); let k = '', q = '';
    box.innerHTML = `<div class="gl-c" role="group" aria-label="용어 분야">${GL.map(([v, t]) => `<button type="button" data-gl="${v}" aria-pressed="${!v}" class="${v ? '' : 'is-on'}">${t} <small>${v ? rows.filter((r) => r[2] === v).length : rows.length}</small></button>`).join('')}</div><label class="gl-q"><span class="cn-sr">용어 찾기</span><input type="search" id="gl-in" placeholder="용어나 뜻으로 찾기" autocomplete="off"></label><p id="gl-no" class="cn-note" role="status"></p>`;
    const go = () => { let c = 0; rows.forEach(([t, d, g, x]) => { const on = (!k || g === k) && (!q || x.includes(q)); t.hidden = d.hidden = !on; if (on) c++; }); $('gl-no').textContent = c ? (k || q ? `${c}개` : '') : '찾는 말이 없습니다. 다른 말로 찾거나 전체를 눌러 보세요.'; box.querySelectorAll('[data-gl]').forEach((b) => { const on = b.dataset.gl === k; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); };
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-gl]'); if (b) { k = b.dataset.gl; go(); } }); box.addEventListener('input', (e) => { q = e.target.value.trim().toLowerCase(); go(); });
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('#lm-copy')) return; const t = $('lm-text').textContent, m = $('lm-msg'), ok = () => { m.textContent = '복사했습니다.'; }, no = () => { const r = document.createRange(); r.selectNodeContents($('lm-text')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); m.textContent = '글을 선택해 두었습니다. 복사하기를 눌러 주세요.'; };
    const old = () => (typeof window.copyTextFallback === 'function' && window.copyTextFallback(t) ? ok() : no());
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, old); else old();
  });

  window.cnTools = { beam: { solve, B, sync: syncBeam, shape }, draw: { DR, D, RD, show: (k, i) => { D.k = k; D.i = i || 0; D.quiz = null; renderDraw(); }, force: (v) => { force = v; renderDraw(); } }, grade: { G, score, career, yearsTo, gradeIx, track, CUT } };
  const boot = () => { if (onRoute('#/learn/beam')) initBeam(); if (onRoute('#/learn/basics')) { initDraw(); initGloss(); } if (onRoute('#/careers/lifelong')) initGrade(); };
  window.addEventListener('hashchange', () => setTimeout(boot, 30));
  document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 30));
})();
