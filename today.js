/* ===== 오늘의 공부 — v15.2 =====
   필기 공식·이론(w) · 실기 서술형(m) · 실기 계산(c)을 섞어 하루 분량을 만들고,
   틀린 문제는 1일 · 3일 · 7일 뒤에 다시 보여 줌.
   - 다시 볼 목록은 세 화면(필기 / 실기 서술형 / 실기 계산)에서 푼 결과를 모두 모음 → cnReview.mark()
   - 저장: civil_nav_review (다시 볼 목록 · 날짜별 푼 수 · 고른 설정), civil_nav_day (오늘 분량) */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), RK = 'civil_nav_review', DK = 'civil_nav_day', STEP = [1, 3, 7], SIZES = [6, 12, 20];
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), arr = (x) => (Array.isArray(x) ? x : []), json = (k) => { try { return JSON.parse(get(k) || 'null'); } catch (e) { return null; } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), today = () => iso(new Date());
  const plus = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); }, gap = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  const isDay = (x) => /^\d{4}-\d\d-\d\d$/.test(x || ''), sum = (a) => a.reduce((x, y) => x + y, 0), shuf = (a) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const W = () => window.cnWritten, M = () => window.cnMaldda, C = () => window.cnCalc, Q = (id) => (window.QUESTION_MAP || {})[id], DB = () => arr(window.PRACTICAL_EXAM_DB);
  const ready = () => !!(W() && C() && M() && DB().length);
  const exists = (k, id) => (k === 'w' ? !!W() && !!W().byId[id] : k === 'm' ? !!Q(id) : k === 'c' ? !!C() && C().TYPES.some((x) => x.id === id) : false);
  const nb = (s) => (window.cnNb ? window.cnNb(s) : s);   // 숫자와 단위가 다른 줄로 갈라지지 않게
  const KIND = (x) => (x.k === 'm' ? '실기 서술형' : x.k === 'c' ? '실기 계산' : W().isTh(x.i) ? '필기 이론' : '필기 공식'), MIN = { w: .8, m: .8, c: 2.5 };   // 한 문제에 걸리는 시간(분)

  /* ---------- 다시 볼 목록 ---------- */
  function load() {
    const d = obj(json(RK)), q = {}, log = {};
    Object.keys(obj(d.q)).forEach((k) => { const r = d.q[k]; if (/^[wmc]:/.test(k) && r && isDay(r.d)) q[k] = { n: Math.min(2, Math.max(0, r.n | 0)), d: r.d }; });
    Object.keys(obj(d.log)).forEach((k) => { if (isDay(k) && d.log[k] > 0) log[k] = d.log[k] | 0; });
    return { q, log, done: Math.max(0, d.done | 0), in: d.in ? 1 : 0, size: SIZES.includes(d.size) ? d.size : 0, kind: ['b', 'w', 'p'].includes(d.kind) ? d.kind : '' };
  }
  function save(d) { const old = plus(today(), -400); Object.keys(d.log).forEach((k) => { if (k < old) delete d.log[k]; }); put(RK, JSON.stringify(d)); }
  let last = null;   // 바로 앞에 남긴 것 (판정을 고치면 되돌리려고)
  // ok: true 맞음 · false 틀림. again: 같은 풀이의 판정을 고침
  function mark(kind, id, ok, again) {
    if (ok !== true && ok !== false) return; const d = load(), k = kind + ':' + id, t = today(), redo = again && last && last.k === k && last.t === t;
    if (redo) { if (last.b) d.q[k] = last.b; else delete d.q[k]; d.done = last.done; }
    else if (again && ok && d.q[k] && d.q[k].n === 0 && d.q[k].d === plus(t, 1)) { delete d.q[k]; save(d); return; }
    const r = d.q[k]; last = { k, t, b: r ? { n: r.n, d: r.d } : null, done: d.done }; if (!redo) d.log[t] = (d.log[t] || 0) + 1;
    if (!ok) d.q[k] = { n: 0, d: plus(t, STEP[0]) };
    else if (r && r.d <= t) { if (r.n >= STEP.length - 1) { delete d.q[k]; d.done++; } else d.q[k] = { n: r.n + 1, d: plus(t, STEP[r.n + 1]) }; }
    save(d);
  }
  // 이 기능이 생기기 전에 틀린 문제: 하루에 몰리지 않게 6개씩 나눠 담음
  function bringOld() {
    const d = load(); if (d.in || !ready()) return; const t = today(), old = [];
    arr(json('civil_nav_prac_wrongs')).forEach((id) => { if (Q(id)) old.push('m:' + id); });
    W().load().w.forEach((x) => old.push('w:' + x.i));
    arr(json('civil_nav_calc_wrongs')).forEach((x) => { if (x && exists('c', x.t)) old.push('c:' + x.t); });
    shuf([...new Set(old)].filter((k) => !d.q[k])).forEach((k, i) => { d.q[k] = { n: 0, d: plus(t, Math.floor(i / 6)) }; }); d.in = 1; save(d);
  }

  /* ---------- 오늘 분량 ---------- */
  const plan = () => { const p = json('civil_nav_examplan'); return p && (p.kind === 'w' || p.kind === 'p') && isDay(p.date) && isDay(p.start) && p.date >= today() ? p : null; };
  function phase() { const p = plan(), P = window.cnPlan; if (!p || !P) return null; const td = P.todo(p, P.phases(p), P.counts()); return td ? { p, td, k: td.cur.k, cur: td.cur } : null; }   // 시험 계획에서 지금이 어느 기간인지
  const kindNow = (d) => d.kind || (plan() ? plan().kind : 'b');
  const KSET = { b: ['w', 'm', 'c'], w: ['w'], p: ['m', 'c'] }, MIX = { b: { w: 2, m: 1, c: 1 }, w: { w: 1 }, p: { m: 2, c: 1 } };
  const auto = (d, ph) => !d.size && !!ph && ph.k === 'one' && kindNow(d) !== 'w';   // 분량을 시험 계획표에 맡김
  const memo = () => new Set(arr(json('civil_nav_maldda_memorized')));
  // 다시 볼 문제와 새 문제를 몇 개씩 넣을지
  function want(d, n6, used) {
    const t = today(), kd = kindNow(d), ks = KSET[kd], mem = memo(), ph = phase(), by = (a, b) => (d.q[a].d < d.q[b].d ? -1 : d.q[a].d > d.q[b].d ? 1 : 0);
    const all = Object.keys(d.q).filter((k) => ks.includes(k[0]) && exists(k[0], k.slice(2)) && !(k[0] === 'm' && mem.has(k.slice(2))) && !(used && used.has(k))).sort(by), due = all.filter((k) => d.q[k].d <= t);
    if (!n6 && auto(d, ph)) return { due: due.slice(0, 10), add: { m: Math.min(30, Math.max(0, ph.td.day - ph.td.done)), c: ph.td.wk > 20 ? 5 : Math.ceil(ph.td.wk / 7), w: kd === 'b' ? 3 : 0 } };
    const N = n6 || d.size || 12; let dn = due.slice(0, Math.round(N * 2 / 3)), left = N - dn.length;
    if (ph && ph.k === 'last') { dn = all.slice(0, N); left = Math.max(0, Math.min(N, 6) - dn.length); }   // 마지막 정리: 새 문제 대신 앞으로 볼 문제를 당겨 옴
    const mix = MIX[kd], tot = sum(ks.map((k) => mix[k])), add = { w: 0, m: 0, c: 0 }; let l = left; ks.slice().reverse().forEach((k, i, a) => { add[k] = i === a.length - 1 ? l : Math.min(l, Math.round(left * mix[k] / tot)); l -= add[k]; });
    return { due: dn, add };
  }
  function fresh(kind, n, used) {   // 아직 안 본 것부터
    if (n <= 0) return [];
    if (kind === 'w') {   // 과목은 고르게, 과목 안에서는 안 본 것부터. 이론이 있는 과목은 공식과 이론을 번갈아
      const f = W().load().f, v = (x) => (f[x.id] ? 1 + f[x.id][1] / f[x.id][0] : 0), L = shuf(W().ALL.filter((x) => !used.has('w:' + x.id))).sort((a, b) => v(a) - v(b)), ph = phase(), sub = ph && ph.k === 'subj' ? W().SUBJ.indexOf(ph.cur.s) : -1;
      const out = [], S6 = W().SUBJ.map((_, s) => s), cnt = S6.map(() => 0), th = S6.map(() => Math.random() < .5), rest = (s) => L.filter((x) => x.s === s && !out.includes(x));
      const take = (s) => { const a = rest(s), x = a.find((y) => W().isTh(y.id) === th[s]) || a[0]; if (!x) return false; th[s] = !W().isTh(x.id); out.push(x); cnt[s]++; return true; };
      for (let i = Math.ceil(n / 2); sub >= 0 && i > 0 && take(sub); i--);   // 시험 계획에서 지금 과목이 절반
      while (out.length < n) { const s = shuf(S6).filter((y) => rest(y).length).sort((a, b) => cnt[a] - cnt[b])[0]; if (s === undefined) break; take(s); }
      return out.map((x) => 'w:' + x.id);
    }
    if (kind === 'm') {   // 자주 나온 문제부터. 모두 풀었으면 오래전에 푼 문제부터
      const mem = memo(), ok = (id) => !used.has('m:' + id) && !mem.has(id), ids = M().nextIds(1000).filter(ok), top = shuf(ids.slice(0, Math.max(n * 3, 12))).slice(0, n);
      if (top.length < n) { const a = obj(json('civil_nav_maldda_attempts')), lt = (id) => { const l = arr(a[id]); return l.length ? l[l.length - 1].t : 0; }; DB().map((q) => q.id).filter((id) => ok(id) && !top.includes(id)).sort((x, y) => lt(x) - lt(y)).slice(0, n - top.length).forEach((id) => top.push(id)); }
      return top.map((id) => 'm:' + id);
    }
    const st = obj(json('civil_nav_calc_stats')); return shuf(C().TYPES.filter((x) => !used.has('c:' + x.id))).sort((a, b) => ((st[a.id] || {}).n || 0) - ((st[b.id] || {}).n || 0)).slice(0, n).map((x) => 'c:' + x.id);
  }
  const newSeed = () => Math.floor(Math.random() * 2147483646) + 1;
  function seedOf(k, v) {   // 다시 보는 문제는 처음에 틀린 숫자 그대로
    const id = k.slice(2); let x = null; if (v && k[0] === 'w') x = W().load().w.find((y) => y.i === id); if (v && k[0] === 'c') x = arr(json('civil_nav_calc_wrongs')).find((y) => y && y.t === id); return x && x.s > 0 ? x.s : newSeed();
  }
  function make(n6, more) {
    const d = load(), used = new Set(more || []), w = want(d, n6, used), nw = []; w.due.forEach((k) => used.add(k)); Object.keys(d.q).forEach((k) => used.add(k));
    ['c', 'm', 'w'].forEach((k) => fresh(k, w.add[k] || 0, used).forEach((x) => { used.add(x); nw.push(x); }));
    // 같은 종류가 셋 이상 이어지지 않게, 계산 입력은 맨 앞에 두지 않음. 처음 온 사람은 고르는 문제부터
    const all = w.due.map((k) => [k, 1]).concat(nw.map((k) => [k, 0])), easy = !Object.keys(d.log).length && all.some((x) => x[0][0] === 'w');
    const line = () => { const pool = shuf(all), o = []; while (pool.length) { const n = o.length, bad = n > 1 && o[n - 1][0][0] === o[n - 2][0][0] ? o[n - 1][0][0] : '', i = pool.findIndex((x) => x[0][0] !== bad && (n || (easy ? x[0][0] === 'w' : x[0][0] !== 'c'))); o.push(pool.splice(i < 0 ? 0 : i, 1)[0]); } return o; };
    const three = (o) => o.some((x, i) => i > 1 && x[0][0] === o[i - 1][0][0] && x[0][0] === o[i - 2][0][0]); let out = line(); for (let n = 0; n < 30 && three(out); n++) out = line();
    return out.map(([k, v]) => ({ k: k[0], i: k.slice(2), s: seedOf(k, v), v }));
  }
  const day = () => { const x = obj(json(DK)); return x.t === today() && Array.isArray(x.L) && x.L.length && x.L.every((y) => y && exists(y.k, y.i) && y.s > 0) ? { t: x.t, L: x.L, r: obj(x.r), at: Math.min(x.L.length, Math.max(0, x.at | 0)) } : null; };
  const putDay = (x) => put(DK, JSON.stringify(x));
  function info() {   // 홈과 시작 화면이 함께 쓰는 오늘 상태
    const d = load(), t = today(), D = day(), w = D ? null : want(d), r = D ? Object.values(D.r) : [], all = Object.keys(d.q).filter((k) => exists(k[0], k.slice(2)));
    const rv = D ? D.L.filter((x) => x.v).length : w.due.length, nw = D ? D.L.length - rv : sum(Object.values(w.add)), left = D ? D.L.filter((x, i) => !(i in D.r)).map((x) => x.k) : w.due.map((k) => k[0]);
    const mix = ['w', 'm', 'c'].map((k) => [k, D ? D.L.filter((x) => x.k === k).length : w.due.filter((x) => x[0] === k).length + w.add[k]]).filter((x) => x[1]);
    return { d, D, N: rv + nw, rv, nw, mix, done: r.length, ok: r.filter(Boolean).length, min: Math.max(1, Math.round(sum(left.map((k) => MIN[k])) + (w ? sum(Object.keys(w.add).map((k) => w.add[k] * MIN[k])) : 0))), wait: (a, b) => all.filter((k) => { const n = gap(t, d.q[k].d); return n >= a && n <= (b || a); }).length, all: all.length };
  }
  function week() {   // 이번 주(월~일)에 공부한 날
    const t = new Date(), mon = new Date(t.getFullYear(), t.getMonth(), t.getDate() - (t.getDay() + 6) % 7), on = new Set(Object.keys(load().log));
    Object.values(obj(json('civil_nav_maldda_attempts'))).forEach((l) => arr(l).forEach((x) => { if (x && x.t >= mon.getTime()) on.add(iso(new Date(x.t))); }));
    return ['월', '화', '수', '목', '금', '토', '일'].map((n, i) => { const k = plus(iso(mon), i); return { n, on: on.has(k), now: k === today() }; });
  }
  const weekHtml = () => { const w = week(); return `<div class="td-week" role="img" aria-label="이번 주에 공부한 날 ${w.filter((x) => x.on).length}일">${w.map((x) => `<span class="${x.on ? 'is-on' : ''}${x.now ? ' is-now' : ''}">${x.n}</span>`).join('')}</div>`; };

  /* ---------- 문제 화면 ---------- */
  const S = { on: false, cur: null, pick: -1, show: false, txt: '', inp: [], res: null, hint: false }, NUM = ['①', '②', '③', '④'], body = () => $('td-body');
  function toTop() {   // 문제가 위쪽 메뉴 바로 아래에서 시작하게
    const e = body(); if (!e) return; const r = e.getBoundingClientRect().top, hd = [...document.querySelectorAll('header,#main-tab-nav')].reduce((s, x) => s + (getComputedStyle(x).display === 'none' ? 0 : x.offsetHeight), 0) + 10;
    if (r < hd || (S.on && r > hd + 150)) window.scrollTo({ top: Math.max(0, scrollY + r - hd), behavior: 'auto' });
  }
  function seeFb() { const f = $('td-fb'); if (f) { const b = f.getBoundingClientRect(); if (b.top > innerHeight - 160) f.scrollIntoView({ block: 'center' }); } }
  function open() {
    const D = day(); Object.assign(S, { pick: -1, show: false, txt: '', inp: [], res: null, hint: false, cur: null }); if (!D || D.at >= D.L.length) { S.on = false; draw(); return; }
    const it = D.L[D.at]; S.key = it.k + ':' + it.i; S.cur = it.k === 'w' ? W().build({ i: it.i, s: it.s }) : it.k === 'c' ? C().build({ t: it.i, s: it.s }) : Q(it.i); S.on = true; draw();
  }
  function start(more) {
    if (!ready()) return; bringOld(); let D = day();
    if (!D) D = { t: today(), L: make(), r: {}, at: 0 }; else if (more) D.L = D.L.concat(make(6, D.L.map((x) => x.k + ':' + x.i)));
    if (!D.L.length) return; D.at = 0; while (D.at < D.L.length && D.at in D.r) D.at++; putDay(D); open(); toTop();
  }
  function answered(ok) {
    const D = day(); if (!D || D.at in D.r) return; const it = D.L[D.at];
    if (S.key !== it.k + ':' + it.i) return;   // 두 창에서 함께 풀 때 엉뚱한 문제에 적히지 않게 (화면은 draw가 맞춘다)
    D.r[D.at] = ok ? 1 : 0; putDay(D);
    if (it.k === 'w') W().record(it.i, it.s, ok); else if (it.k === 'm') M().daily(it.i, ok); else C().record({ t: it.i, s: it.s }, ok);
  }
  function next() { const D = day(); if (!D) return start(); while (D.at < D.L.length && D.at in D.r) D.at++; putDay(D); open(); toTop(); }
  const head = (D, tag) => `<div class="td-top"><span class="td-n">${D.at + 1} / ${D.L.length}</span><div class="td-bar" aria-hidden="true"><i style="width:${(D.at + (D.at in D.r ? 1 : 0)) / D.L.length * 100}%"></i></div><button type="button" class="td-x" data-td="stop">그만하기</button></div><p class="td-tags"><span class="wf-tag">${tag}</span>${D.L[D.at].v ? '<span class="td-rv">다시 보는 문제</span>' : ''}</p>`;
  const nextBtn = (D) => `<button type="button" class="cn-btn cn-btn-primary" data-td="next">${D.at >= D.L.length - 1 ? '결과 보기' : '다음 문제'}</button>`;
  function drawW(D, el) {
    const c = S.cur, T = c.T, on = S.pick >= 0, ok = S.pick === c.ans, bad = on && !ok ? c.list[S.pick] : null;
    if (c.th) { el.innerHTML = head(D, '필기 · ' + W().SHORT[T.s]) + `<p class="td-t">${W().UNIT[T.s][T.u]}</p>` + W().thHtml(c, S.pick, 'data-td-o') + (on ? `<div class="wf-nav">${nextBtn(D)}</div>` : ''); return; }
    el.innerHTML = head(D, '필기 · ' + W().SHORT[T.s]) + `<p class="td-t">${T.name}</p><p class="wf-q">${nb(c.p.q)}</p><div class="wf-opts" role="group" aria-label="보기">${c.list.map((o, i) => `<button type="button" class="wf-opt${on ? (o.ok ? ' is-ok' : i === S.pick ? ' is-bad' : ' is-dim') : ''}" data-td-o="${i}"${on ? ' disabled' : ''}><i aria-hidden="true">${NUM[i]}</i><span>${W().withU(o.t, c.p.u)}</span>${on && o.ok ? '<em>정답</em>' : on && i === S.pick ? '<em>고른 답</em>' : ''}</button>`).join('')}</div>
      <div id="td-fb" aria-live="polite">${on ? `<div class="wf-fb ${ok ? 'is-ok' : 'is-bad'}"><p class="wf-fb-t">${ok ? '맞았어요.' : `아쉬워요. 정답은 ${NUM[c.ans]}번이에요.`}</p>${bad ? `<p class="wf-why"><b>고른 답은</b> ${bad.why}</p>` : ''}<div class="wf-f">${T.f}</div><p class="wf-v">${T.v}</p><ol class="wf-st">${c.p.st.map((x) => `<li>${x}</li>`).join('')}</ol><p class="wf-tip">💡 ${T.tip}</p></div>` : S.hint ? `<div class="wf-peek"><div class="wf-f">${T.f}</div><p class="wf-v">${T.v}</p></div>` : ''}</div>
      <div class="wf-nav">${on ? nextBtn(D) : `<button type="button" class="cn-btn" data-td="hint" aria-expanded="${S.hint}">${S.hint ? '공식 숨기기' : '공식 보고 풀기'}</button>`}</div>`;
  }
  function wrote(q) {   // 써 본 답을 핵심 낱말과 맞춰 보기
    S.marks = ''; if (!S.txt.trim()) return ''; let g = null; try { g = window.gradeDescAnswer(q, S.txt.trim()); } catch (e) {} S.marks = (g && window.cnMarkedAnswer && window.cnMarkedAnswer(q, g)) || '';
    return `<div class="td-my"><p class="td-k">내가 쓴 답</p><pre>${esc(S.txt.trim())}</pre></div>`;
  }
  function drawM(D, el) {
    const q = S.cur, n = q.frequency || 1, r = arr(q.rounds).slice(0, 3).join(', ');
    el.innerHTML = head(D, '서술형 · ' + esc(q.subject || '')) + `<p class="wf-q td-mq">${esc(q.question)}</p><p class="td-freq">${q.isExpected ? '예상문제' : `기출 ${n}번${r ? ` (${esc(r)}${arr(q.rounds).length > 3 ? ' …' : ''})` : ''}`}</p>
      <div id="td-fb" aria-live="polite">${S.show ? wrote(q) + `<div class="td-ans"><p class="td-k">정답</p>${S.marks || `<pre>${esc(q.modelAnswer)}</pre>`}${q.explanation ? `<p class="cn-why"><b>한 줄 설명</b>${esc(q.explanation)}</p>` : ''}</div>` : `<p class="td-say">답을 떠올리거나 써 본 뒤에 정답을 보세요.</p><label class="cn-sr" for="td-txt">내 답</label><textarea id="td-txt" class="td-txt" rows="3" placeholder="써 보고 싶으면 여기에 (쓰지 않아도 됩니다)">${esc(S.txt)}</textarea>`}</div>
      <div class="wf-nav">${S.show ? '<button type="button" class="cn-btn" data-td="no">몰랐어요</button><button type="button" class="cn-btn cn-btn-primary" data-td="yes">알았어요</button>' : '<button type="button" class="cn-btn cn-btn-primary" data-td="show">정답 보기</button>'}</div>`;
  }
  function drawC(D, el) {
    const c = S.cur, T = c.type, r = S.res, f = C().fmt, okN = r ? r.filter((x) => x.st === 'ok').length : 0;
    el.innerHTML = head(D, '계산 · ' + esc(T.group)) + `<p class="td-t">${T.name}</p><div class="cn-calc-q cc-q">${nb(c.q)}</div><div class="cc-parts">${c.parts.map((p, i) => { const g = r && r[i], u = p.unit ? ' ' + p.unit : ''; return `<div class="cc-part${g ? (g.st === 'ok' ? ' is-ok' : ' is-bad') : ''}"><label class="cc-plabel" for="td-in-${i}">${p.label}</label><div class="cc-pin"><input id="td-in-${i}" class="cn-input cc-input" inputmode="decimal" autocomplete="off" placeholder="숫자 입력" value="${esc(S.inp[i] || '')}" data-td-in="${i}"${r ? ' disabled' : ''}>${p.neg ? `<button type="button" class="cc-pm" data-td="pm" data-i="${i}" aria-label="부호 바꾸기 (+/−)"${r ? ' disabled' : ''}>±</button>` : ''}<span class="cc-unit">${p.unit || ''}</span></div>${g ? `<span class="cc-fb ${g.st === 'ok' ? 'ok' : 'bad'}">${g.st === 'ok' ? '✓ 정답' : '✕ 정답은'} ${f(p.ans)}${u}${g.hint ? ` · ${g.hint}` : ''}</span>` : ''}</div>`; }).join('')}</div>
      ${S.hint && !r ? `<div class="wf-peek"><div class="cc-formula">${C().fxHtml(T)}</div></div>` : ''}<div id="td-fb" aria-live="polite">${r ? `<div class="wf-fb ${okN === r.length ? 'is-ok' : 'is-bad'}"><p class="wf-fb-t">${okN === r.length ? '모두 맞았어요.' : okN ? `${r.length}칸 가운데 ${okN}칸 맞았어요.` : '아쉬워요. 풀이를 확인하세요.'}</p><ol class="wf-st">${c.steps.map((x) => `<li>${x}</li>`).join('')}</ol></div>` : ''}</div>
      <div class="wf-nav">${r ? nextBtn(D) : `<button type="button" class="cn-btn" data-td="hint" aria-expanded="${S.hint}">${S.hint ? '공식 숨기기' : '공식 보기'}</button><button type="button" class="cn-btn" data-td="skip">모르겠어요</button><button type="button" class="cn-btn cn-btn-primary" data-td="check">채점하기</button>`}</div>${r ? '' : '<p class="cc-help">숫자만 적으세요. 정답에서 1% 안이면 맞은 것으로 봅니다.</p>'}`;
    if (typeof window.renderAllMath === 'function') { try { window.renderAllMath(); } catch (e) {} }
  }
  const keep = () => { if (S.cur && S.cur.parts) S.inp = S.cur.parts.map((p, i) => ($('td-in-' + i) || {}).value || ''); };
  function check(skip) {
    const c = S.cur; if (S.res || !c || !c.parts) return; keep();
    if (!skip && S.inp.every((x) => !x.trim())) { if (typeof window.showQuickToast === 'function') window.showQuickToast('답을 숫자로 입력하세요. 모르면 ‘모르겠어요’를 누르면 풀이가 나옵니다.'); return; }
    S.res = c.parts.map((p, i) => C().gradePart(p, S.inp[i], c.type.id, i)); answered(S.res.every((x) => x.st === 'ok')); draw(); seeFb();
  }
  const when = (n) => (n <= 0 ? '오늘' : n === 1 ? '내일' : `${n}일 뒤`), nameOf = (x) => (x.k === 'w' ? W().byId[x.i].name : x.k === 'c' ? C().TYPES.find((y) => y.id === x.i).name : ((s) => esc(s.length > 50 ? s.slice(0, 50).trim() + '…' : s))(Q(x.i).topic || String(Q(x.i).question).replace(/\s+/g, ' ')));
  function drawEnd(D, el) {
    const I = info(), d = I.d, t = today(), bad = D.L.filter((x, i) => D.r[i] === 0);
    el.innerHTML = `<h3 class="td-h">오늘 ${D.L.length}문제를 마쳤어요</h3><p class="td-sum">${I.ok}문제를 맞혔습니다.${bad.length ? ` 틀린 ${bad.length}문제는 내일 다시 나옵니다.` : ''}</p>${weekHtml()}
      ${bad.length ? `<ul class="td-list">${bad.map((x) => `<li><span class="wf-tag">${KIND(x)}</span><b>${nameOf(x)}</b><small>${when(gap(t, (d.q[x.k + ':' + x.i] || { d: plus(t, 1) }).d))}</small></li>`).join('')}</ul>` : ''}
      <div class="wf-nav"><button type="button" class="cn-btn" data-td="more">6문제 더 풀기</button><a href="#/" class="cn-btn cn-btn-primary">홈으로</a></div>`;
  }
  const mixTx = (I) => I.mix.map(([k, v]) => `${{ w: '필기', m: '서술형', c: '계산' }[k]} ${v}`).join(' · ');
  function drawIntro(el) {
    const I = info(), d = I.d, ph = phase(), part = !!(I.D && I.done), at = auto(d, ph), szs = (ph && ph.k === 'one' && kindNow(d) !== 'w' ? [[0, '계획대로']] : []).concat(SIZES.map((x) => [x, x + '문제']));
    const seg = (name, l, cur) => l.map(([x, t]) => `<button type="button" data-td-${name}="${x}" class="${x === cur ? 'is-on' : ''}" aria-pressed="${x === cur}">${t}</button>`).join('');
    const note = part ? '바꾼 것은 내일 분량부터 적용됩니다.' : at ? `시험 계획표의 하루 분량(새 서술형 ${ph.td.day}문제)에 맞췄습니다.` : ph ? `시험 계획의 지금 기간은 ‘${esc(ph.cur.name)}’입니다.` : '';
    el.innerHTML = `<div class="td-in"><div><p class="td-big">${part ? `${I.done} / ${I.N}문제` : `오늘 ${I.N}문제`}<small>약 ${I.min}분</small></p><ul class="td-mix">${I.rv ? `<li><span>다시 볼 때가 된 문제</span><b>${I.rv}</b></li>` : ''}<li><span>새 문제</span><b>${I.nw}</b></li>${I.mix.length > 1 ? `<li class="is-mix">${mixTx(I)}</li>` : ''}</ul><button type="button" class="cn-btn cn-btn-primary td-go" data-td="start">${part ? '이어서 풀기' : '시작하기'}</button></div>
      <div class="td-set"><p class="td-k">무엇을 공부하나요?</p><div class="td-seg" role="group" aria-label="공부할 것">${seg('k', [['b', '둘 다'], ['w', '필기'], ['p', '실기']], kindNow(d))}</div><p class="td-k">하루에 몇 문제</p><div class="td-seg" role="group" aria-label="하루 문제 수">${seg('n', szs, at ? 0 : d.size || 12)}</div>${note ? `<p class="td-note">${note}</p>` : ''}</div></div>
      <p class="td-k">이번 주</p>${weekHtml()}<p class="td-wait">${I.all ? `내일 다시 볼 문제 <b>${I.wait(1)}</b>개, 그 뒤 일주일에 <b>${I.wait(2, 8)}</b>개가 있습니다.` : '틀린 문제가 생기면 1일, 3일, 7일 뒤에 여기서 다시 나옵니다.'}</p>`;
  }
  function draw() {
    const el = body(); if (!el) return; if (!ready()) { el.innerHTML = '<p class="cn-note">문제를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.</p>'; return; }
    const D = day();
    if (S.on && D && (D.at >= D.L.length || S.key !== D.L[D.at].k + ':' + D.L[D.at].i)) { open(); if (typeof window.showQuickToast === 'function') window.showQuickToast('다른 창에서 먼저 푼 문제예요. 이어서 풀 문제로 옮겼어요.'); return; }
    const run = S.on && D && S.cur, sec = $('today-section'); el.className = 'cn-card td-box scroll-mt-24' + (run ? ' is-run' : ''); if (sec) sec.classList.toggle('is-run', !!run);
    if (run) { const k = D.L[D.at].k; if (k === 'w') drawW(D, el); else if (k === 'm') drawM(D, el); else drawC(D, el); } else if (D && Object.keys(D.r).length >= D.L.length) drawEnd(D, el); else drawIntro(el);
  }

  /* ---------- 홈: 다시 온 사람의 첫 화면 ---------- */
  const cut = (t) => t.replace(/\s*\((CBT|필답형)\)$/, ''), items = () => arr((window.CN_SCHEDULE || {}).items), dl = (y) => { const n = gap(today(), y.date); return n > 0 ? 'D-' + n : y.end && y.end !== y.date ? '진행 중' : '오늘'; };
  function nextExam(st) {   // 시험 계획이 있으면 그 시험, 없으면 가장 가까운 접수나 시험
    const t = today(), p = plan(); if (p) return { n: gap(t, p.date), t: cut(p.title), go: '#/learn/exam#cn-examplan' };
    const re = st === 'job' ? /원서접수/ : /^토목기사 /, x = items().filter((y) => re.test(y.title) && !/발표/.test(y.title) && (y.end || y.date) >= t).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    return x ? { n: gap(t, x.date), t: cut(x.title), go: st === 'job' ? '' : '#/learn/exam#exam-2027', x } : null;
  }
  const has = (k) => Object.keys(obj(json(k))).length > 0;
  function studied() { const d = load(), w = obj(json('civil_nav_written')); return Object.keys(d.log).length > 0 || Object.keys(d.q).length > 0 || has('civil_nav_prac_progress') || has('civil_nav_calc_stats') || has('civil_nav_maldda_attempts') || Object.keys(obj(w.f)).length > 0 || Object.keys(obj(w.k)).length > 0 || !!plan(); }
  function home() {
    const el = $('cn-home-today'); if (!el) return; const st = get('civil_nav_stage'), on = ready() && (studied() || st === 'exam'); document.documentElement.classList.toggle('cn-back', on); put('civil_nav_back', on ? '1' : '0'); el.hidden = !on; el.classList.toggle('is-on', on); if (!on) return;
    bringOld(); const I = info(), x = nextExam(st), t = today(), ph = phase(), end = I.D && I.done >= I.N, part = I.D && I.done && !end, s = W().summary(), pg = obj(json('civil_nav_prac_progress')), cs = obj(json('civil_nav_calc_stats'));
    const near = items().filter((y) => (y.end || y.date) >= t && !/발표|일정 공개/.test(y.title) && !(x && cut(y.title) === x.t)).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 2), pr = [['필기 공식', s.done, s.total]].concat(s.th.total ? [['필기 이론', s.th.done, s.th.total]] : [], [['실기 서술형', Object.keys(pg).filter((k) => pg[k] && pg[k].solved && Q(k)).length, DB().length], ['실기 계산', C().TYPES.filter((y) => (cs[y.id] || {}).n > 0).length, C().TYPES.length]]);
    const line = x ? `${esc(x.t)}${x.n > 0 ? `까지 <b>${x.n}일</b>` : ` <b>${x.x && x.x.end && x.x.end !== x.x.date ? '진행 중' : '오늘'}</b>`}` : '오늘의 공부';
    el.innerHTML = `<h1 class="ht-d">${x && x.go ? `<a href="${x.go}">${line}</a>` : line}</h1>${ph ? `<p class="ht-ph">지금은 <b>${esc(ph.cur.name)}</b> 기간입니다 (${+ph.cur.b.slice(5, 7)}월 ${+ph.cur.b.slice(8)}일까지)${ph.k === 'mock' ? ' · 회차별 실전모드를 1주에 2~3회' : ph.k === 'past' ? ' · 기출 한 회씩 시간을 재고 풀기' : ''}</p>` : plan() ? '' : '<p class="ht-ph"><a href="#/learn/exam#cn-examplan">시험을 고르면 하루 분량을 맞춰 드려요</a></p>'}
      <div class="ht-g"><div class="ht-c"><p class="ht-t">${end ? '오늘 분량을 마쳤어요' : part ? `오늘 ${I.done} / ${I.N}문제` : `오늘 ${I.N}문제`}<small>${end ? `${I.ok} / ${I.N} 정답` : `약 ${I.min}분`}</small></p>${part ? `<div class="td-bar" aria-hidden="true"><i style="width:${I.done / I.N * 100}%"></i></div>` : ''}${end ? `<p class="ht-l"><span>내일 다시 볼 문제</span><b>${I.wait(1)}</b></p>` : `${I.rv ? `<p class="ht-l"><span>다시 볼 때가 된 문제</span><b>${I.rv}</b></p>` : ''}<p class="ht-l"><span>새 문제</span><b>${I.nw}</b></p>${I.mix.length > 1 ? `<p class="ht-m">${mixTx(I)}</p>` : ''}`}<button type="button" class="ht-b${end ? ' is-sub' : ''}" data-td="${end ? 'homemore' : 'homego'}">${end ? '6문제 더 풀기' : part ? '이어서 풀기' : '시작하기'}</button></div>
      <div class="ht-s"><p class="ht-w"><b>이번 주</b><span>${week().filter((y) => y.on).length}일 공부함</span></p>${weekHtml()}<div class="ht-p">${pr.map(([a, b, c]) => `<div><span>${a}</span><i aria-hidden="true"><em style="width:${c ? Math.min(100, b / c * 100) : 0}%"></em></i><b>${b}<small>/${c}</small></b></div>`).join('')}</div>${near.length ? `<button type="button" class="ht-e" data-td="sched">${near.map((y) => `<span><b>${dl(y)}</b>${esc(y.title)}</span>`).join('')}</button>` : ''}</div></div>`;
  }

  /* ---------- 누르기 ---------- */
  function go(more) { if (/^#\/learn\/today/.test(location.hash)) start(more); else { window._cnTodayGo = more ? 'more' : 'go'; location.hash = '#/learn/today'; } }
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-td],[data-td-o],[data-td-k],[data-td-n]'); if (!t) return; const D = t.dataset, a = D.td;
    if (D.tdO !== undefined) { if (S.pick >= 0 || !S.cur) return; S.pick = +D.tdO; answered(S.pick === S.cur.ans); draw(); if (S.cur.th) W().seeSay(body()); else seeFb(); return; }
    if (D.tdK || D.tdN) { const d = load(); if (D.tdK) d.kind = D.tdK; else d.size = +D.tdN; save(d); const x = day(); if (x && !Object.keys(x.r).length) put(DK, 'null'); draw(); const f = document.querySelector(D.tdK ? `[data-td-k="${D.tdK}"]` : `[data-td-n="${D.tdN}"]`); if (f) f.focus({ preventScroll: true }); return; }
    if (a === 'start') start(); else if (a === 'homego') go(); else if (a === 'homemore') go(true); else if (a === 'more') start(true); else if (a === 'next') next(); else if (a === 'stop') { S.on = false; draw(); window.scrollTo({ top: 0, behavior: 'auto' }); }
    else if (a === 'hint') { keep(); S.hint = !S.hint; draw(); } else if (a === 'show') { S.txt = ($('td-txt') || {}).value || ''; S.show = true; draw(); seeFb(); } else if (a === 'yes' || a === 'no') { answered(a === 'yes'); next(); } else if (a === 'check') check(); else if (a === 'skip') check(true);
    else if (a === 'pm') { const x = $('td-in-' + D.i); if (x) { const v = x.value.trim().replace(/−/g, '-'); x.value = v.charAt(0) === '-' ? v.slice(1) : '-' + v; x.focus(); } } else if (a === 'sched' && typeof window.scrollToSubSection === 'function') window.scrollToSubSection('cn-upcoming');
  });
  document.addEventListener('keydown', (e) => {   // PC: 1~4로 고르기, Space로 정답 보기, ← 몰랐어요 → 알았어요, Enter로 다음
    if (!S.on || !S.cur || !/^#\/learn\/today/.test(location.hash) || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || document.body.style.overflow === 'hidden') return; const D = day(); if (!D || !D.L[D.at]) return; const k = D.L[D.at].k, inp = e.target.dataset && e.target.dataset.tdIn;
    if (inp !== undefined) { if (e.key === 'Enter') { e.preventDefault(); const nx = $('td-in-' + (+inp + 1)); if (nx && !nx.value) nx.focus(); else check(); } return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return; const btn = e.target.closest && e.target.closest('button,a'), hit = (s) => { const b = document.querySelector('#td-body ' + s); if (b) { e.preventDefault(); b.click(); } };
    if (k === 'w' && /^[1-4]$/.test(e.key) && S.pick < 0) hit(`[data-td-o="${+e.key - 1}"]`); else if (k === 'm' && !S.show && (e.key === ' ' || e.key === 'Enter') && !btn) hit('[data-td="show"]');
    else if (k === 'm' && S.show && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) hit(`[data-td="${e.key === 'ArrowRight' ? 'yes' : 'no'}"]`); else if (e.key === 'Enter' && !btn && D.at in D.r) hit('[data-td="next"]');
  });
  function show() {
    const h = location.hash || '#/';
    if (/^#\/learn(\/today|$)/.test(h)) { const w = window._cnTodayGo; window._cnTodayGo = ''; if (ready()) bringOld(); if (w) start(w === 'more'); else draw(); } else { S.on = false; if (h === '#/' || h === '#' || h.indexOf('#/home') === 0) home(); else if (h.indexOf('#/all') === 0) { home(); draw(); } }
  }
  window.addEventListener('hashchange', () => setTimeout(show, 0)); document.addEventListener('DOMContentLoaded', () => setTimeout(show, 0));
  window.cnReview = { mark, load, STEP }; window.cnToday = { info, want, make, start, go, home, draw, week, day, _state: S };
})();
