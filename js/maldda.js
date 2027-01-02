/* ===== 말따먹기 학습 도구 (맞춤 랜덤 · 빈출 진도 · 회차별 실전/해설 · 암기 카드 · 오답 골라 풀기 · 나만의 세트 · 통계/이력/일별) ===== */
(function () {
  'use strict';
  const K = {
    prog: 'civil_nav_prac_progress', wrongs: 'civil_nav_prac_wrongs', tags: 'civil_nav_prac_review_tags',
    att: 'civil_nav_maldda_attempts', ses: 'civil_nav_maldda_sessions', mem: 'civil_nav_maldda_memorized', sets: 'civil_nav_maldda_sets',
    fdone: 'civil_nav_maldda_freqdone', prefs: 'civil_nav_maldda_prefs', run: 'civil_nav_maldda_run', exam: 'civil_nav_maldda_exam'
  };
  const SS = () => window.safeStorage || window.localStorage;
  const load = (k, d) => { try { return window.cnKind(JSON.parse(SS().getItem(k)), d); } catch (e) { return d; } };
  const save = (k, v) => { try { SS().setItem(k, JSON.stringify(v)); } catch (e) {} };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m) => { if (typeof window.showQuickToast === 'function') window.showQuickToast(m); };
  const DB = () => Array.isArray(window.PRACTICAL_EXAM_DB) ? window.PRACTICAL_EXAM_DB : [];
  const QM = () => window.QUESTION_MAP || {};
  const Q = (id) => QM()[id];
  const VAR = () => window.PRACTICAL_EXAM_VARIANTS || {};
  const shuffle = (a) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const ymd = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const hm = (t) => { const d = new Date(t); return String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const roundsSorted = () => (window.PRACTICAL_EXAM_ROUNDS || []).slice().sort((a, b) => { const [ay, ar] = String(a).split('-').map(x => parseInt(x, 10)); const [by, br] = String(b).split('-').map(x => parseInt(x, 10)); return by - ay || br - ar; });
  const fullYear = (r) => '20' + String(r).split('-')[0];
  const rr = (arr, n) => { const a = (arr || []).map(r => String(r).replace(/,\s*/g, '·')); return a.slice(0, n).join(', ') + (a.length > n ? ' …' : ''); };
  const HOW = { cn: '한 문제씩 채점', exam: '실전 (끝에 한 번에 채점)', card: '암기 카드 (답 보고 넘기기)' };

  // ---------- 기본 상태 ----------
  const memSet = () => new Set(load(K.mem, []));
  const prog = () => load(K.prog, {});
  const wrongsArr = () => load(K.wrongs, []).filter(id => Q(id));
  const tagsArr = () => load(K.tags, []).filter(id => Q(id));
  const activeWrongs = () => { const m = memSet(); return wrongsArr().filter(id => !m.has(id)); };
  function setWrong(id, on) {
    const w = load(K.wrongs, []); const i = w.indexOf(id);
    if (on && i < 0) w.push(id); if (!on && i >= 0) w.splice(i, 1);
    MP.suppress = true; save(K.wrongs, w); MP.suppress = false;
  }
  function setMem(id, on) {
    const m = memSet(); if (on) m.add(id); else m.delete(id); save(K.mem, [...m]);
    if (on) setWrong(id, false);
  }
  function refreshCN() { if (typeof window.refreshPracticalUI === 'function') window.refreshPracticalUI(); renderBar(); }

  // ---------- 회차별 문구 ----------
  function variantFor(id, round) { const v = (VAR()[id] || []).find(x => x.r === round); return v ? v.q : null; }
  function qFor(id, round) {
    const q = Q(id); if (!q) return null;
    const vt = round ? variantFor(id, round) : null;
    if (!vt) return q;
    const m = vt.match(/(\d+)\s*(?:가지|개)/);
    return Object.assign({}, q, { question: vt, minCriteriaRequired: m ? parseInt(m[1], 10) : q.minCriteriaRequired });
  }

  // ---------- 풀이 기록 (모든 채점을 자동 수집) ----------
  const MP = { suppress: false };
  function addAttempt(id, ok, extra) {
    const a = load(K.att, {}); const arr = a[id] || [];
    arr.push(Object.assign({ t: Date.now(), ok }, extra || {})); a[id] = arr.slice(-30); save(K.att, a);
    if (ok === false) { const m = memSet(); if (m.has(id)) { m.delete(id); save(K.mem, [...m]); } }
    review(id, ok); afterAttempt(id);
  }
  const review = (id, ok) => { if (window.cnReview) window.cnReview.mark('m', id, ok); };   // [v15.2] 틀린 문제는 1·3·7일 뒤에 다시
  // [v15.2] '오늘의 공부'에서 스스로 판정한 결과: 풀이 기록·오답 목록·계획의 '오늘 푼 문항'에 함께 반영
  function daily(id, ok) {
    const p = prog(), r = p[id] || { userAnswer: '' };
    p[id] = Object.assign(r, { solved: true, isCorrect: !!ok, selfPending: false, userOverride: true, evaluatedBy: ok ? 'self_correct' : 'self_wrong', solvedAt: new Date().toISOString() });
    MP.suppress = true; save(K.prog, p); MP.suppress = false; setWrong(id, !ok);
    const a = load(K.att, {}), l = a[id] || []; l.push({ t: Date.now(), ok: !!ok, d: 1 }); a[id] = l.slice(-30); save(K.att, a);
    if (!ok) { const m = memSet(); if (m.has(id)) { m.delete(id); save(K.mem, [...m]); } }
    review(id, !!ok);
  }
  function updateLastAttempt(id, ok) {
    const a = load(K.att, {}); const arr = a[id] || [];
    if (!arr.length) { addAttempt(id, ok); return; }
    arr[arr.length - 1].ok = ok; a[id] = arr; save(K.att, a); review(id, ok); afterAttempt(id);
  }
  function installHook() {
    const ss = window.safeStorage; if (!ss || ss._mpHooked) return;
    const orig = ss.setItem.bind(ss);
    ss.setItem = function (k, v) {
      let before = null;
      if (k === K.prog && !MP.suppress) { try { before = JSON.parse(ss.getItem(K.prog) || '{}') || {}; } catch (e) { before = {}; } }
      const r = orig(k, v);
      if (before) { try { onProgress(before, JSON.parse(v || '{}') || {}); } catch (e) {} }
      return r;
    };
    ss._mpHooked = true;
  }
  function onProgress(b, a) {
    const ch = [];
    Object.keys(a).forEach(id => {
      const x = a[id], y = b[id]; if (!x || !x.solved) return;
      if (!y || !y.solved || x.solvedAt !== y.solvedAt) ch.push([id, 'new', x]);
      else if (!!x.isCorrect !== !!y.isCorrect || !!x.selfPending !== !!y.selfPending) ch.push([id, 'upd', x]);
    });
    if (ch.length > 3) return; // 복원·이전 같은 일괄 쓰기는 풀이로 세지 않음
    ch.forEach(([id, kind, x]) => { const ok = x.selfPending ? null : !!x.isCorrect; if (kind === 'new') addAttempt(id, ok); else updateLastAttempt(id, ok); });
  }
  const attempts = () => load(K.att, {});
  function lastOk(id) { const arr = attempts()[id]; return arr && arr.length ? arr[arr.length - 1].ok : undefined; }

  // ---------- 진행 중 세트 (완료 시 시험 이력 저장) ----------
  function startRun(kind, label, ids, extra) {
    if (!ids.length || ids.length > 120) { save(K.run, null); renderBar(); return; }
    const cur = load(K.run, null);
    if (cur && cur.kind === kind && cur.ids.length === ids.length && cur.ids.every(x => ids.includes(x))) { renderBar(); return; }
    save(K.run, Object.assign({ id: 'r' + Date.now(), kind, label, ids, start: Date.now() }, extra || {}));
    renderBar();
  }
  function runStatus(run) {
    if (!run || !Array.isArray(run.ids)) return { done: 0, ok: 0, pend: 0, total: 0 };
    const a = attempts(); let done = 0, ok = 0, pend = 0;
    run.ids.forEach(id => { const arr = (a[id] || []).filter(x => x.t >= run.start && !x.c && !x.d); if (arr.length) { done++; const l = arr[arr.length - 1]; if (l.ok === true) ok++; else if (l.ok === null) pend++; } });
    return { done, ok, pend, total: run.ids.length };
  }
  function afterAttempt(id) {
    const run = load(K.run, null);
    if (run && run.freqN && run.ids.includes(id)) { const fd = load(K.fdone, {}); const k = String(run.freqN); fd[k] = Array.from(new Set((fd[k] || []).concat([id]))); save(K.fdone, fd); }
    if (run && run.ids.includes(id)) {
      const st = runStatus(run);
      if (st.done >= st.total) finishRun(run);
    }
    renderBar();
  }
  function finishRun(run) {
    const a = attempts(), p = prog();
    const items = run.ids.map(id => { const arr = (a[id] || []).filter(x => x.t >= run.start && !x.c && !x.d); const l = arr[arr.length - 1]; return { id, ok: l ? l.ok : null, user: (p[id] && p[id].userAnswer) || '' }; });
    const s = saveSession({ kind: run.kind, label: run.label, items, start: run.start });
    save(K.run, null);
    showPanel('done', { sid: s.id });
    toast(`세트 완료! ${s.correct}/${s.total} 정답`);
  }
  function saveSession(o) {
    const items = o.items;
    const correct = items.filter(x => x.ok === true).length, decided = items.filter(x => x.ok !== null && x.ok !== undefined).length;
    const s = { id: 's' + Date.now(), t: Date.now(), kind: o.kind, label: o.label, total: items.length, correct, rate: decided ? Math.round(correct / items.length * 100) : 0, scored: o.scored !== false, items, secs: o.secs || (o.start ? Math.round((Date.now() - o.start) / 1000) : null), round: o.round || null };
    const all = load(K.ses, []); all.unshift(s); save(K.ses, all.slice(0, 300));
    return s;
  }
  function updateSessionItem(sid, id, ok) {
    const all = load(K.ses, []); const s = all.find(x => x.id === sid); if (!s) return;
    s.items.forEach(it => { if (it.id === id) it.ok = ok; });
    s.correct = s.items.filter(x => x.ok === true).length; s.rate = Math.round(s.correct / s.total * 100); save(K.ses, all);
  }

  // ---------- 출제 경로 ----------
  function launch(how, ids, label, extra) {
    ids = ids.filter(id => Q(id));
    if (!ids.length) { toast('풀 문제가 없습니다.'); return; }
    const pr = load(K.prefs, {}); pr.how = how; save(K.prefs, pr);
    hidePanel();
    if (how === 'exam') { Exam.start(ids, label, extra); return stageTop(); }
    if (how === 'card') { Card.start(ids, label, extra); return stageTop(); }
    startRun((extra && extra.kind) || 'custom', label, ids, extra);
    window.startPracticalMode('custom', { ids, label });
    const ws = $('prac-workspace-card'); if (ws) setTimeout(() => ws.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60);
  }

  // ---------- 상단 도구 막대 ----------
  const TOOLS = [['random', '🎲 맞춤 랜덤'], ['freq', '🔥 빈출 n회+'], ['round', '📅 회차별 실전·해설'], ['card', '🃏 암기 카드'], ['wrongs', '✅ 오답 골라 풀기'], ['sets', '🗂 나만의 세트'], ['stats', '📊 통계·이력']];
  let openPanel = '';
  function renderBar() {
    const bar = $('mp-bar'); if (!bar) return;
    const run = load(K.run, null);
    let chip = '';
    if (run) { const st = runStatus(run); if (st.done) chip = `<span class="mp-run"><b>진행 중</b> ${esc(run.label)} · ${st.done}/${st.total}<button type="button" data-mp="runview">결과 보기</button><button type="button" data-mp="runstop" title="진행 기록 그만두기" aria-label="진행 기록 그만두기">✕</button></span>`; }
    const ex = load(K.exam, null);
    if (ex && ex.ids && ex.ids.length && !Exam.st) chip += `<span class="mp-run is-exam"><b>실전 답안 저장됨</b> ${esc(ex.label)}<button type="button" data-mp="examresume">이어 풀기</button></span>`;
    bar.innerHTML = TOOLS.map(([k, l]) => `<button type="button" class="mp-tool${openPanel === k ? ' is-on' : ''}" data-mp-panel="${k}" aria-expanded="${openPanel === k}">${l}</button>`).join('');
    const runs = $('mp-runs'); if (runs) { runs.innerHTML = chip; runs.hidden = !chip; }
    if (window.cnMarkRows) window.cnMarkRows();
  }
  function hidePanel() { openPanel = ''; const p = $('mp-panel'); if (p) { p.hidden = true; p.innerHTML = ''; } renderBar(); }
  function showPanel(k, opt) {
    const p = $('mp-panel'); if (!p) return;
    openPanel = k; p.hidden = false;
    const f = { random: pRandom, freq: pFreq, round: pRound, card: pCard, wrongs: pWrongs, sets: pSets, stats: pStats, done: pDone, setedit: pSetEdit, history: pHistory, hdetail: pHistDetail, daily: pDaily, runview: pRunView }[k];
    p.innerHTML = `<div class="mp-pin">${f ? f(opt || {}) : ''}</div>`;
    renderBar();
    if (k !== 'done') { const r = p.getBoundingClientRect(); if (r.top < 60 || r.top > window.innerHeight - 120) p.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  }
  const howPick = (name) => { const h = load(K.prefs, {}).how || 'cn'; return `<div class="mp-how" role="radiogroup" aria-label="풀이 방식">${Object.keys(HOW).map(k => `<label class="mp-how-o"><input type="radio" name="${name}" value="${k}"${h === k ? ' checked' : ''}><span>${HOW[k]}</span></label>`).join('')}</div>`; };
  const howVal = (name) => { const el = document.querySelector(`input[name="${name}"]:checked`); return el ? el.value : 'cn'; };
  const head = (t, sub) => `<div class="mp-ph"><div><h3 class="mp-h">${t}</h3>${sub ? `<p class="mp-sub">${sub}</p>` : ''}</div><button type="button" class="mp-x" data-mp="close">닫기</button></div>`;
  const subjects = () => Array.from(new Set(DB().map(q => q.subject).filter(Boolean)));

  // 1) 맞춤 랜덤
  function scopeIds(scope) {
    const db = DB();
    if (scope === 'past') return db.filter(q => !q.isExpected).map(q => q.id);
    if (scope === 'freq2') return db.filter(q => (q.frequency || 1) >= 2).map(q => q.id);
    if (scope === 'expected') return db.filter(q => q.isExpected).map(q => q.id);
    if (scope === 'unsolved') { const p = prog(); return db.filter(q => !(p[q.id] && p[q.id].solved)).map(q => q.id); }
    if (scope && scope.indexOf('subj:') === 0) { const s = scope.slice(5); return db.filter(q => q.subject === s).map(q => q.id); }
    return db.map(q => q.id);
  }
  function pRandom() {
    const pr = load(K.prefs, {}); const cnt = pr.count || 12;
    const opts = [['all', `전체 (${DB().length})`], ['past', `기출만 (${scopeIds('past').length})`], ['freq2', `2회 이상 기출 (${scopeIds('freq2').length})`], ['unsolved', `아직 안 푼 문제 (${scopeIds('unsolved').length})`], ['expected', `예상문제만 (${scopeIds('expected').length})`]].concat(subjects().map(s => ['subj:' + s, `${s} (${scopeIds('subj:' + s).length})`]));
    return head('맞춤 랜덤', '문제 수와 범위를 골라 무작위로 출제합니다.') +
      `<div class="mp-field"><span class="mp-lab">문제 수</span><div class="mp-chips">${[5, 10, 12, 20].map(n => `<button type="button" class="mp-chip${cnt === n ? ' is-on' : ''}" data-mp-count="${n}">${n}${n === 12 ? ' <small>추천</small>' : ''}</button>`).join('')}<button type="button" class="mp-chip${cnt === 'all' ? ' is-on' : ''}" data-mp-count="all">범위 전체</button><label class="mp-num"><input id="mp-r-count" type="number" min="1" max="315" inputmode="numeric" value="${cnt === 'all' ? '' : cnt}" placeholder="직접"> 문제</label></div></div>
      <div class="mp-field"><label class="mp-lab" for="mp-r-scope">범위</label><select id="mp-r-scope" class="mp-sel">${opts.map(([v, l]) => `<option value="${esc(v)}"${(pr.scope || 'all') === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <label class="mp-chk"><input id="mp-r-mem" type="checkbox"${pr.excludeMem === false ? '' : ' checked'}> 확실히 암기한 문제는 빼기 (${memSet().size})</label>
      <div class="mp-field"><span class="mp-lab">풀이 방식</span>${howPick('mp-how-r')}</div>
      <button type="button" class="mp-go" data-mp="randomgo">시작하기</button>`;
  }
  function randomGo() {
    const scope = $('mp-r-scope').value, exMem = $('mp-r-mem').checked;
    const sel = document.querySelector('[data-mp-count].is-on'); const typed = parseInt(($('mp-r-count') || {}).value, 10);
    let n = typed > 0 ? typed : (sel ? sel.dataset.mpCount : 12);
    let ids = scopeIds(scope); if (exMem) { const m = memSet(); ids = ids.filter(id => !m.has(id)); }
    n = n === 'all' ? ids.length : Math.min(parseInt(n, 10) || 12, ids.length);
    const pr = load(K.prefs, {}); pr.count = (sel && sel.dataset.mpCount === 'all' && !(typed > 0)) ? 'all' : n; pr.scope = scope; pr.excludeMem = exMem; save(K.prefs, pr);
    launch(howVal('mp-how-r'), shuffle(ids).slice(0, n), `랜덤 ${n}문제`, { kind: 'random' });
  }

  // 2) 빈출 n회 이상 (진도 이어 풀기)
  function freqIds(n) { const m = memSet(); return DB().filter(q => (q.frequency || 1) >= n).sort((a, b) => (b.frequency || 1) - (a.frequency || 1) || a.id.localeCompare(b.id)).map(q => q.id); }
  function pFreq(o) {
    const maxF = Math.max(2, ...DB().map(q => q.frequency || 1));
    const n = o.n || load(K.prefs, {}).freqN || 2;
    const all = freqIds(n), done = new Set(load(K.fdone, {})[String(n)] || []), left = all.filter(id => !done.has(id));
    const levels = []; for (let i = 2; i <= maxF; i++) if (freqIds(i).length) levels.push(i);
    return head('빈출 문제', '여러 번 나온 문제부터 순서대로 풉니다. 기준마다 진도가 따로 저장됩니다.') +
      `<div class="mp-chips">${levels.map(i => `<button type="button" class="mp-chip${i === n ? ' is-on' : ''}" data-mp-freq="${i}">${i}회 이상 <small>${freqIds(i).length}</small></button>`).join('')}</div>
      <div class="mp-prog"><div class="mp-prog-t"><b>${n}회 이상 기출 ${all.length}문제</b> · 진행 ${all.length - left.length} / ${all.length}</div><div class="mp-bar2"><i style="width:${all.length ? Math.round((all.length - left.length) / all.length * 100) : 0}%"></i></div></div>
      <div class="mp-field"><span class="mp-lab">풀이 방식</span>${howPick('mp-how-f')}</div>
      <div class="mp-row"><button type="button" class="mp-go" data-mp="freqgo" data-n="${n}" ${left.length ? '' : 'disabled'}>이어서 풀기 (${left.length})</button><button type="button" class="mp-go2" data-mp="freqre" data-n="${n}">처음부터 다시</button></div>`;
  }

  // 3) 회차별 실전·해설
  function roundIds(r) { return DB().filter(q => (q.rounds || []).includes(r)).map(q => q.id); }
  function lastRoundSession(r) { return load(K.ses, []).find(s => s.round === r && s.scored); }
  function pRound(o) {
    const rs = roundsSorted(); const pr = load(K.prefs, {}); const cur = o.r || pr.round || rs[0]; const m = o.m || pr.roundMode || '';
    const ls = lastRoundSession(cur);
    return head('회차별 풀이', '같은 회차를 정답을 보며 공부하거나, 끝까지 가린 채 실전처럼 풀 수 있습니다. 그 회차에 실제로 나온 문구로 출제합니다.') +
      `<div class="mp-field"><label class="mp-lab" for="mp-rd">회차</label><select id="mp-rd" class="mp-sel">${rs.map(r => { const s = lastRoundSession(r); return `<option value="${r}"${r === cur ? ' selected' : ''}>${fullYear(r)}년 ${r.split('-')[1]}회 · ${roundIds(r).length}문제${s ? ` · 최근 ${s.correct}/${s.total}` : ''}</option>`; }).join('')}</select></div>
      ${ls ? `<p class="mp-note">이 회차 최근 실전: ${hm(ls.t)} · ${ls.correct}/${ls.total} (${ls.rate}%)</p>` : ''}
      <div class="mp-field"><span class="mp-lab">풀이 방식</span><div class="mp-mode3">
        <button type="button" class="mp-mcard${m === 'explain' ? ' is-on' : ''}" data-mp-rmode="explain"><b>해설모드</b><span>문제와 정답을 함께 보며 학습</span></button>
        <button type="button" class="mp-mcard${m === 'exam' ? ' is-on' : ''}" data-mp-rmode="exam"><b>실전모드</b><span>정답을 마지막까지 가리고 한 번에 채점</span></button>
        <button type="button" class="mp-mcard${m === 'cn' ? ' is-on' : ''}" data-mp-rmode="cn"><b>한 문제씩</b><span>문제마다 바로 채점·해설</span></button>
      </div></div>
      <button type="button" class="mp-go" data-mp="roundgo" ${m ? '' : 'disabled'}>${m ? '문제 풀기' : '풀이 방식을 고르세요'}</button>`;
  }

  // 4) 암기 카드
  function pCard() {
    const sets = load(K.sets, []);
    const src = [['wrongs', `현재 오답 (${activeWrongs().length})`], ['tags', `헷갈림 ★ (${tagsArr().length})`], ['freq2', `2회 이상 기출 (${freqIds(2).length})`], ['freq3', `3회 이상 기출 (${freqIds(3).length})`], ['unsolved', `아직 안 푼 문제 (${scopeIds('unsolved').length})`], ['all', `전체 (${DB().length})`]].concat(sets.map(s => ['set:' + s.id, `🗂 ${s.name} (${s.ids.filter(id => Q(id)).length})`]));
    const first = (src.find(([v]) => cardSource(v).length) || src[0])[0];   // 문제가 들어 있는 첫 묶음
    return head('암기 카드', '타이핑 없이 문제를 보고 떠올린 뒤 정답을 확인합니다. "몰랐어요"는 오답에 담깁니다. 이동 중 복습용입니다.') +
      `<div class="mp-field"><label class="mp-lab" for="mp-c-src">카드 묶음</label><select id="mp-c-src" class="mp-sel">${src.map(([v, l]) => `<option value="${esc(v)}"${v === first ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div class="mp-field"><span class="mp-lab">순서</span><div class="mp-chips"><label class="mp-chip2"><input type="radio" name="mp-c-ord" value="rand" checked> 무작위</label><label class="mp-chip2"><input type="radio" name="mp-c-ord" value="freq"> 빈도 높은 순</label></div></div>
      <label class="mp-chk"><input id="mp-c-mem" type="checkbox" checked> 확실히 암기한 문제는 빼기</label>
      <button type="button" class="mp-go" data-mp="cardgo">카드 시작</button>
      <p class="mp-note">키보드: Space 정답 보기 · → 알았어요 · ← 몰랐어요</p>`;
  }
  function cardSource(v) {
    if (v === 'wrongs') return activeWrongs();
    if (v === 'tags') return tagsArr();
    if (v === 'freq2') return freqIds(2);
    if (v === 'freq3') return freqIds(3);
    if (v === 'unsolved') return scopeIds('unsolved');
    if (v && v.indexOf('set:') === 0) { const s = load(K.sets, []).find(x => x.id === v.slice(4)); return s ? s.ids.filter(id => Q(id)) : []; }
    return DB().map(q => q.id);
  }

  // 5) 오답 골라 풀기
  function wrongCount(id) { return (attempts()[id] || []).filter(x => x.ok === false).length; }
  function qRow(id, checked, extra) {
    const q = Q(id); if (!q) return '';
    return `<label class="mp-qrow"><input type="checkbox" value="${id}"${checked ? ' checked' : ''}><span class="mp-qt">${esc(q.question.replace(/\s+/g, ' ').slice(0, 120))}</span><span class="mp-qm">${q.frequency || 1}회 · ${esc(q.subject || '')}${extra ? ' · ' + extra : ''}${tagsArr().includes(id) ? ' · ★' : ''}</span></label>`;
  }
  function pWrongs(o) {
    let ids = activeWrongs(); const ord = o.ord || 'recent';
    if (ord === 'freq') ids = ids.slice().sort((a, b) => (Q(b).frequency || 1) - (Q(a).frequency || 1));
    else if (ord === 'many') ids = ids.slice().sort((a, b) => wrongCount(b) - wrongCount(a));
    else ids = ids.slice().reverse();
    return head('오답 골라 풀기', `현재 오답 ${ids.length}문제 (확실히 암기한 문제 제외). 풀 문제만 골라 시작하세요.`) +
      (ids.length ? `<div class="mp-row mp-tools2"><button type="button" class="mp-sm" data-mp="all1">전체 선택</button><button type="button" class="mp-sm" data-mp="all0">전체 해제</button><select class="mp-sel mp-sel-sm" data-mp-ord aria-label="정렬"><option value="recent"${ord === 'recent' ? ' selected' : ''}>최근 틀린 순</option><option value="many"${ord === 'many' ? ' selected' : ''}>많이 틀린 순</option><option value="freq"${ord === 'freq' ? ' selected' : ''}>빈도 높은 순</option></select><span class="mp-cnt" data-mp-cnt>${ids.length}문제 선택</span></div>
      <div class="mp-list" data-mp-list>${ids.map(id => qRow(id, true, wrongCount(id) ? `${wrongCount(id)}번 틀림` : '')).join('')}</div>
      <div class="mp-field"><span class="mp-lab">풀이 방식</span>${howPick('mp-how-w')}</div>
      <button type="button" class="mp-go" data-mp="wrongsgo">선택 문제 풀기</button>` : '<div class="mp-empty">현재 남아 있는 오답이 없습니다. 👍</div>');
  }
  const checkedIds = () => [...document.querySelectorAll('#mp-panel [data-mp-list] input[type=checkbox]:checked')].map(x => x.value);

  // 6) 나만의 세트 (+ 자동 세트)
  function weakIds() {
    const a = attempts(), m = memSet(), out = [];
    Object.keys(a).forEach(id => { if (!Q(id) || m.has(id)) return; const arr = a[id].filter(x => !x.c && x.ok !== null); if (arr.length < 3) return; if (arr.slice(-3).filter(x => x.ok === false).length >= 2) out.push(id); });
    return out;
  }
  function twiceIds() { const a = attempts(), m = memSet(); return Object.keys(a).filter(id => Q(id) && !m.has(id) && a[id].filter(x => x.ok === false).length >= 2); }
  function setRunBtns(key) { return `<span class="mp-rbtns"><button type="button" data-mp-run="${key}" data-how="cn">한 문제씩</button><button type="button" data-mp-run="${key}" data-how="exam">실전</button><button type="button" data-mp-run="${key}" data-how="card">카드</button></span>`; }
  function pSets() {
    const sets = load(K.sets, []), weak = weakIds(), twice = twiceIds();
    return head('나만의 학습세트', '원하는 문제를 묶어 두고 반복합니다. 자동 세트는 풀이 기록으로 매번 새로 만들어집니다.') +
      `<div class="mp-setrow is-auto"><div><b>⚡ 취약문제</b> <span class="mp-tag">자동</span><div class="mp-sub">3번 이상 푼 문제 중 최근 3번에서 2번 이상 틀림 · ${weak.length}문제</div></div>${weak.length ? setRunBtns('auto:weak') : ''}</div>
      <div class="mp-setrow is-auto"><div><b>🔁 두 번 이상 틀린 문제</b> <span class="mp-tag">자동</span><div class="mp-sub">${twice.length}문제</div></div>${twice.length ? setRunBtns('auto:twice') : ''}</div>
      <div class="mp-setrow is-auto"><div><b>✓ 확실히 암기한 문제</b> <span class="mp-tag">자동</span><div class="mp-sub">${memSet().size}문제 · 가끔 카드로 확인해 두세요</div></div>${memSet().size ? setRunBtns('auto:mem') : ''}</div>
      ${sets.map(s => `<div class="mp-setrow"><div><b>${esc(s.name)}</b><div class="mp-sub">${s.ids.filter(id => Q(id)).length}문제 · ${hm(s.updatedAt || s.createdAt)}</div></div><span class="mp-rbtns">${setRunBtns('set:' + s.id).replace(/^<span class="mp-rbtns">|<\/span>$/g, '')}<button type="button" data-mp-setedit="${s.id}">수정</button><button type="button" data-mp-setdel="${s.id}">삭제</button></span></div>`).join('') || '<div class="mp-empty">아직 만든 세트가 없습니다.</div>'}
      <button type="button" class="mp-go" data-mp="setnew">+ 새 세트 만들기</button>`;
  }
  function setIds(key) {
    if (key === 'auto:weak') return weakIds(); if (key === 'auto:twice') return twiceIds(); if (key === 'auto:mem') return [...memSet()].filter(id => Q(id));
    const s = load(K.sets, []).find(x => 'set:' + x.id === key); return s ? s.ids.filter(id => Q(id)) : [];
  }
  function setLabel(key) { return { 'auto:weak': '취약문제', 'auto:twice': '두 번 이상 틀린 문제', 'auto:mem': '암기 확인' }[key] || ((load(K.sets, []).find(x => 'set:' + x.id === key) || {}).name || '학습세트'); }
  let edit = { id: null, sel: new Set() };
  function pSetEdit(o) {
    const s = o.id ? load(K.sets, []).find(x => x.id === o.id) : null;
    if (!o.keep) edit = { id: s ? s.id : null, sel: new Set(s ? s.ids : []), name: s ? s.name : '' };
    const years = Array.from(new Set((window.PRACTICAL_EXAM_ROUNDS || []).map(r => fullYear(r)))).sort().reverse();
    return head(edit.id ? '학습세트 수정' : '학습세트 만들기', '조건으로 목록을 좁힌 뒤 체크해서 담으세요. 조건을 바꿔도 체크한 문제는 유지됩니다.') +
      `<div class="mp-field"><label class="mp-lab" for="mp-s-name">세트 이름</label><input id="mp-s-name" class="mp-in" maxlength="40" placeholder="예: 시험 전날 터널공" value="${esc(edit.name || '')}"></div>
      <div class="mp-filt"><input id="mp-s-q" class="mp-in" placeholder="문제·답 검색" aria-label="문제 검색">
        <select id="mp-s-f" class="mp-sel" aria-label="출제 빈도"><option value="1">빈도 전체</option>${[2, 3, 4, 5, 6].map(n => `<option value="${n}">${n}회 이상</option>`).join('')}</select>
        <select id="mp-s-sub" class="mp-sel" aria-label="과목"><option value="">과목 전체</option>${subjects().map(s => `<option>${esc(s)}</option>`).join('')}</select>
        <select id="mp-s-st" class="mp-sel" aria-label="상태"><option value="">상태 전체</option><option value="wrong">현재 오답</option><option value="tag">헷갈림 ★</option><option value="mem">확실히 암기</option><option value="unsolved">안 푼 문제</option><option value="normal">일반 문제</option></select>
        <select id="mp-s-y" class="mp-sel" aria-label="출제 연도"><option value="">연도 전체</option>${years.map(y => `<option>${y}</option>`).join('')}<option value="exp">예상문제</option></select></div>
      <div class="mp-row mp-tools2"><button type="button" class="mp-sm" data-mp="sall">현재 목록 전체 선택</button><button type="button" class="mp-sm" data-mp="snone">선택 해제</button><span class="mp-cnt" id="mp-s-cnt">${edit.sel.size}문제 선택</span></div>
      <div class="mp-list" id="mp-s-list"></div>
      <div class="mp-row"><button type="button" class="mp-go" data-mp="ssave">세트 저장</button><button type="button" class="mp-go2" data-mp-panel="sets">목록으로</button></div>`;
  }
  function setFiltered() {
    const qv = (($('mp-s-q') || {}).value || '').trim().toLowerCase(), fv = parseInt(($('mp-s-f') || {}).value || '1', 10), sub = ($('mp-s-sub') || {}).value || '', st = ($('mp-s-st') || {}).value || '', y = ($('mp-s-y') || {}).value || '';
    const w = new Set(activeWrongs()), t = new Set(tagsArr()), m = memSet(), p = prog();
    return DB().filter(q => {
      if ((q.frequency || 1) < fv) return false; if (sub && q.subject !== sub) return false;
      if (y === 'exp' && !q.isExpected) return false; if (y && y !== 'exp' && !(q.rounds || []).some(r => fullYear(r) === y)) return false;
      if (st === 'wrong' && !w.has(q.id)) return false; if (st === 'tag' && !t.has(q.id)) return false; if (st === 'mem' && !m.has(q.id)) return false;
      if (st === 'unsolved' && p[q.id] && p[q.id].solved) return false; if (st === 'normal' && (w.has(q.id) || t.has(q.id) || m.has(q.id))) return false;
      if (qv && !((q.question + ' ' + (q.modelAnswer || '')).toLowerCase().includes(qv))) return false;
      return true;
    }).map(q => q.id);
  }
  function renderSetList() { const el = $('mp-s-list'); if (!el) return; const ids = setFiltered(); el.innerHTML = ids.length ? ids.slice(0, 400).map(id => qRow(id, edit.sel.has(id))).join('') : '<div class="mp-empty">조건에 맞는 문제가 없습니다.</div>'; const c = $('mp-s-cnt'); if (c) c.textContent = `${edit.sel.size}문제 선택 · 목록 ${ids.length}`; }

  // 7) 통계 · 이력 · 일별
  const tabs = (on) => `<div class="mp-tabs" role="tablist">${[['stats', '학습 통계'], ['history', '시험 이력'], ['daily', '일별 학습']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${on === k}" class="mp-tab${on === k ? ' is-on' : ''}" data-mp-panel="${k}">${l}</button>`).join('')}</div>`;
  function allAttempts() { const a = attempts(); const out = []; Object.keys(a).forEach(id => a[id].forEach(x => out.push(Object.assign({ id }, x)))); return out; }
  function pStats() {
    const p = prog(), db = DB(), att = allAttempts(), ses = load(K.ses, []).filter(s => s.scored && s.kind !== 'card');
    const solved = db.filter(q => p[q.id] && p[q.id].solved), ok = solved.filter(q => p[q.id].isCorrect);
    const days = new Set(att.map(x => ymd(x.t)).concat(ses.map(s => ymd(s.t))));
    const avg = ses.length ? Math.round(ses.reduce((a, s) => a + s.correct, 0) / ses.reduce((a, s) => a + s.total, 0) * 100) : 0;
    const best = ses.length ? Math.max(...ses.map(s => s.rate)) : 0;
    const today = att.filter(x => !x.c && ymd(x.t) === ymd(Date.now())).length, cards = att.filter(x => x.c).length;
    const subj = subjects().map(s => { const qs = db.filter(q => q.subject === s), sv = qs.filter(q => p[q.id] && p[q.id].solved), so = sv.filter(q => p[q.id].isCorrect); return { s, n: qs.length, sv: sv.length, rate: sv.length ? Math.round(so.length / sv.length * 100) : null }; });
    const box = (l, v) => `<div class="mp-sbox"><span>${l}</span><b>${v}</b></div>`;
    return head('통계·이력', '') + tabs('stats') +
      `<div class="mp-sgrid">${box('푼 문항', `${solved.length} / ${db.length}`)}${box('누적 풀이', att.filter(x => !x.c).length + '회')}${box('오늘 풀이', today + '회')}${cards ? box('암기 카드 확인', cards + '회') : ''}${box('학습한 날', days.size + '일')}${box('정답률 (문항)', solved.length ? Math.round(ok.length / solved.length * 100) + '%' : '–')}${box('세트 평균 / 최고', ses.length ? `${avg}% / ${best}%` : '–')}${box('현재 오답', activeWrongs().length)}${box('헷갈림 ★', tagsArr().length)}${box('확실히 암기', memSet().size)}</div>
      <h4 class="mp-h4">과목별 정답률</h4><div class="mp-bars">${subj.map(x => `<div class="mp-bline"><span class="mp-bl">${esc(x.s)}</span><div class="mp-btrack"><i style="width:${x.rate == null ? 0 : x.rate}%" class="${x.rate == null ? '' : x.rate >= 80 ? 'g' : x.rate >= 50 ? 'm' : 'l'}"></i></div><span class="mp-bv">${x.rate == null ? '–' : x.rate + '%'} <small>${x.sv}/${x.n}</small></span></div>`).join('')}</div>
      <p class="mp-note">정답률은 문항마다 마지막 채점 기준입니다. 세트 평균·최고는 끝까지 푼 세트(랜덤·회차·오답 등)만 셉니다.</p>`;
  }
  function pHistory() {
    const ses = load(K.ses, []);
    return head('통계·이력', '') + tabs('history') + (ses.length ? `<div class="mp-hlist">${ses.slice(0, 120).map(s => `<button type="button" class="mp-hrow" data-mp-hd="${s.id}"><span><b>${esc(s.label)}</b><small>${hm(s.t)} · ${s.total}문제${s.secs ? ` · ${Math.max(1, Math.round(s.secs / 60))}분` : ''}${s.kind === 'card' ? ' · 카드' : s.kind === 'exam' ? ' · 실전' : ''}</small></span><strong>${s.kind === 'explain' ? '해설 학습' : `${s.correct}/${s.total} · ${s.rate}%`}</strong></button>`).join('')}</div>` : '<div class="mp-empty">아직 끝까지 푼 세트가 없습니다. 랜덤·회차·오답 세트를 끝까지 풀면 여기에 남습니다.</div>');
  }
  function sessionDetailHtml(s, opts) {
    const p = prog(), study = s.kind === 'explain';   // 해설모드는 점수가 없음
    const rows = s.items.map((it, i) => { const q = qFor(it.id, s.round); if (!q) return ''; const st = study ? ['', '해설 봄'] : it.ok === true ? ['ok', '정답'] : it.ok === false ? ['bad', s.kind === 'card' ? '몰랐어요' : '오답'] : ['pend', '판정 필요'];
      return `<details class="mp-hq"${opts && opts.open && it.ok !== true ? ' open' : ''}><summary><span>${i + 1}. ${esc(q.question.replace(/\s+/g, ' ').slice(0, 90))}</span><em class="${st[0]}">${st[1]}</em></summary><div class="mp-hqb">${it.user ? `<p class="mp-lab2">내 답</p><pre class="mp-pre">${esc(it.user)}</pre>` : ''}<p class="mp-lab2">모범답안</p><pre class="mp-pre is-ans">${esc(q.modelAnswer)}</pre>${it.ok !== true && s.kind !== 'card' && !study ? `<div class="mp-row"><button type="button" class="mp-sm" data-mp-hfix="${s.id}|${it.id}|1">정답으로 인정</button>${it.ok === null ? `<button type="button" class="mp-sm" data-mp-hfix="${s.id}|${it.id}|0">오답으로</button>` : ''}<button type="button" class="mp-sm" data-mp-mem="${it.id}">${memSet().has(it.id) ? '✓ 암기 해제' : '✓ 확실히 암기'}</button></div>` : ''}</div></details>`; }).join('');
    const wrongN = s.items.filter(x => x.ok !== true).length;
    return `<div class="mp-hhead"><div><b>${esc(s.label)}</b><small>${hm(s.t)} · ${s.total}문제${s.secs ? ` · ${Math.max(1, Math.round(s.secs / 60))}분` : ''}</small></div><strong class="mp-score">${study ? '해설<small>점수 없음</small>' : `${s.correct}/${s.total}<small>${s.rate}%</small>`}</strong></div>
      <div class="mp-row mp-acts">${study ? `<button type="button" class="mp-go" data-mp-hre="${s.id}|all|exam">이 문제들 실전으로 풀기</button><button type="button" class="mp-go2" data-mp-hre="${s.id}|all|card">암기 카드로 보기</button>` : `<button type="button" class="mp-go" data-mp-hre="${s.id}|all|exam">전체 다시 (실전)</button><button type="button" class="mp-go2" data-mp-hre="${s.id}|wrong|cn" ${wrongN ? '' : 'disabled'}>틀린 문제 한 문제씩 (${wrongN})</button><button type="button" class="mp-go2" data-mp-hre="${s.id}|wrong|card" ${wrongN ? '' : 'disabled'}>틀린 문제 카드로</button>`}</div>
      <div class="mp-hqs">${rows}</div>`;
  }
  function pHistDetail(o) { const s = load(K.ses, []).find(x => x.id === o.sid); if (!s) return pHistory(); return head('시험 이력', '') + `<button type="button" class="mp-back" data-mp-panel="history">‹ 시험 이력</button>` + sessionDetailHtml(s); }
  function pDone(o) { const s = load(K.ses, []).find(x => x.id === o.sid); if (!s) return ''; return head(s.kind === 'card' ? '카드 복습 완료' : '세트 완료', s.kind === 'card' ? '"몰랐어요"는 오답에 담겼습니다.' : '틀린 문제는 오답에 담겼습니다. 아래에서 바로 다시 볼 수 있어요.') + sessionDetailHtml(s, { open: false }); }
  function pRunView() {
    const run = load(K.run, null); if (!run) return head('진행 중인 세트 없음', '');
    const st = runStatus(run), a = attempts(), p = prog();
    return head(esc(run.label), `${hm(run.start)} 시작 · ${st.done}/${st.total} 채점 · 정답 ${st.ok}${st.pend ? ` · 판정 필요 ${st.pend}` : ''}`) +
      `<div class="mp-list">${run.ids.map((id, i) => { const arr = (a[id] || []).filter(x => x.t >= run.start && !x.c && !x.d); const l = arr[arr.length - 1]; const mark = !l ? '·' : l.ok === true ? '✓' : l.ok === false ? '✕' : '?'; return `<button type="button" class="mp-qrow mp-jump" data-mp-jump="${i}"><span class="mp-mk ${!l ? '' : l.ok === true ? 'ok' : l.ok === false ? 'bad' : 'pend'}">${mark}</span><span class="mp-qt">${i + 1}. ${esc(Q(id).question.replace(/\s+/g, ' ').slice(0, 90))}</span></button>`; }).join('')}</div>
      <div class="mp-row"><button type="button" class="mp-go2" data-mp="runfinish">지금까지로 마치고 기록</button></div>`;
  }
  function pDaily() {
    const att = allAttempts(); const days = [];
    for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); days.push(ymd(d)); }
    const data = days.map(k => { const xs = att.filter(x => ymd(x.t) === k), dec = xs.filter(x => x.ok !== null); return { k, n: xs.length, rate: dec.length ? Math.round(dec.filter(x => x.ok).length / dec.length * 100) : null }; });
    const maxN = Math.max(1, ...data.map(x => x.n));
    const chart = (key, max, suf) => `<div class="mp-chart">${data.map(x => { const v = x[key]; return `<div class="mp-col"><span class="mp-cv">${v == null ? '' : v + suf}</span><div class="mp-cb${v ? '' : ' is-zero'}" style="height:${v ? Math.max(4, Math.round(v / max * 110)) : 3}px"></div><span class="mp-cd">${x.k.slice(5).replace('-', '/')}</span></div>`; }).join('')}</div>`;
    return head('통계·이력', '') + tabs('daily') + `<h4 class="mp-h4">일별 풀이 수 (최근 14일)</h4>${chart('n', maxN, '')}<h4 class="mp-h4">일별 정답률</h4>${chart('rate', 100, '%')}<p class="mp-note">암기 카드의 알았어요·몰랐어요도 포함합니다. 판정 전인 서술형은 정답률에서 뺍니다.</p>`;
  }

  // ---------- 실전모드 (끝에 한 번에 채점) ----------
  const Exam = {
    st: null, timer: 0,
    start(ids, label, extra) { this.st = { ids, label, idx: 0, ans: {}, start: Date.now(), round: (extra && extra.round) || null, freqN: (extra && extra.freqN) || null, kind: 'exam' }; save(K.exam, this.st); this.open(); },
    resume() { const s = load(K.exam, null); if (s && s.ids && s.ids.length) { this.st = s; this.open(); return true; } return false; },
    open() { stageOn(); this.render(); clearInterval(this.timer); this.timer = setInterval(() => { const el = $('mp-ex-time'); if (el && this.st) el.textContent = mmss(Date.now() - this.st.start); }, 1000); },
    persist() { const ta = $('mp-ex-in'); if (ta && this.st) this.st.ans[this.st.ids[this.st.idx]] = ta.value; save(K.exam, this.st); },
    go(i) { this.persist(); this.st.idx = Math.max(0, Math.min(this.st.ids.length - 1, i)); save(K.exam, this.st); this.render(); const st = $('mp-stage'); if (st && st.getBoundingClientRect().top < 0) st.scrollIntoView({ block: 'start', behavior: 'smooth' }); const ta = $('mp-ex-in'); if (ta && window.innerWidth >= 1024) ta.focus({ preventScroll: true }); },
    render() {
      const s = this.st, id = s.ids[s.idx], q = qFor(id, s.round); if (!q) return;
      const answered = s.ids.filter(x => (s.ans[x] || '').trim()).length;
      $('mp-stage').innerHTML = `<div class="mp-sthead"><div><b>${esc(s.label)}</b><small>실전모드 · 정답은 마지막에 한 번에 공개</small></div><div class="mp-sttools"><span class="mp-timer" title="경과 시간">⏱ <span id="mp-ex-time">${mmss(Date.now() - s.start)}</span></span><button type="button" class="mp-sm" data-ex="exit">나가기 (답안 저장됨)</button></div></div>
        <div class="mp-nums" aria-label="문항 이동">${s.ids.map((x, i) => `<button type="button" class="mp-n${i === s.idx ? ' is-cur' : ''}${(s.ans[x] || '').trim() ? ' is-done' : ''}" data-ex-go="${i}" aria-label="${i + 1}번${(s.ans[x] || '').trim() ? ' 답 작성함' : ''}">${i + 1}</button>`).join('')}</div>
        <div class="mp-card"><div class="mp-qmeta">${s.idx + 1} / ${s.ids.length} · ${esc(q.subject || '')} · 빈도 ${q.frequency || 1}회${q.isExpected ? ' · 예상문제' : ` · 출제 ${rr(q.rounds, 6)}`}</div>
          <p class="mp-qtext">${esc(q.question)}</p>
          <label class="mp-lab" for="mp-ex-in">답안</label><textarea id="mp-ex-in" class="mp-ta" rows="6" placeholder="항목마다 줄을 바꿔 쓰세요. 모르면 비워 두고 넘어가도 됩니다.">${esc(s.ans[id] || '')}</textarea>
          <div class="mp-row mp-nav"><button type="button" class="mp-go2" data-ex="prev" ${s.idx ? '' : 'disabled'}>← 이전</button><span class="mp-cnt">작성 ${answered}/${s.ids.length}</span>${s.idx < s.ids.length - 1 ? '<button type="button" class="mp-go" data-ex="next">다음 →</button>' : '<button type="button" class="mp-go" data-ex="submit">제출하고 채점</button>'}</div>
          ${s.idx < s.ids.length - 1 ? '<div class="mp-row mp-right"><button type="button" class="mp-link" data-ex="submit">지금 제출하고 채점</button></div>' : ''}</div>`;
      const ta = $('mp-ex-in'); if (ta) { ta.addEventListener('input', () => { s.ans[id] = ta.value; clearTimeout(this._sv); this._sv = setTimeout(() => save(K.exam, s), 400); const b = document.querySelector(`[data-ex-go="${s.idx}"]`); if (b) b.classList.toggle('is-done', !!ta.value.trim()); }); }
    },
    submit() {
      this.persist(); const s = this.st;
      const empty = s.ids.filter(x => !(s.ans[x] || '').trim()).length;
      if (empty && !window.confirm(`답을 쓰지 않은 문제가 ${empty}개 있습니다. 이대로 채점할까요? (빈 답은 오답 처리)`)) return;
      clearInterval(this.timer);
      const p = prog(), w = load(K.wrongs, []), now = new Date().toISOString(), items = [];
      s.ids.forEach(id => {
        const q = qFor(id, s.round), text = (s.ans[id] || '').trim();
        let ok, gr = null;
        if (!text) ok = false;
        else { gr = window.gradeDescAnswer(q, text); ok = gr.selfPending ? null : !!gr.isCorrect; }
        p[id] = ok === null ? { solved: true, isCorrect: false, selfPending: true, userAnswer: text, userOverride: false, evaluatedBy: 'self_pending', gradeResult: gr, solvedAt: now }
          : { solved: true, isCorrect: ok, userAnswer: text, userOverride: false, evaluatedBy: 'exam', gradeResult: gr, solvedAt: now };
        const wi = w.indexOf(id); if (ok === true && wi >= 0) w.splice(wi, 1); if (ok === false && wi < 0) w.push(id);
        items.push({ id, ok, user: text, gr });
      });
      MP.suppress = true; save(K.prog, p); save(K.wrongs, w); MP.suppress = false;
      const a = load(K.att, {}); items.forEach(it => { const arr = a[it.id] || []; arr.push({ t: Date.now(), ok: it.ok }); a[it.id] = arr.slice(-30); }); save(K.att, a); items.forEach(it => review(it.id, it.ok));
      const m = memSet(); items.forEach(it => { if (it.ok === false) m.delete(it.id); }); save(K.mem, [...m]);
      if (s.freqN) { const fd = load(K.fdone, {}); const k = String(s.freqN); fd[k] = Array.from(new Set((fd[k] || []).concat(s.ids))); save(K.fdone, fd); }
      const ses = saveSession({ kind: 'exam', label: s.label, items: items.map(x => ({ id: x.id, ok: x.ok, user: x.user })), secs: Math.round((Date.now() - s.start) / 1000), round: s.round });
      save(K.exam, null); this.st = null;
      if (typeof window.refreshPracticalUI === 'function') window.refreshPracticalUI();
      this.results(ses.id, items);
    },
    results(sid, items) {
      if (items) this.lastItems = items; else items = this.lastItems;
      const s = load(K.ses, []).find(x => x.id === sid); if (!s) return;
      const pend = s.items.filter(x => x.ok === null).length;
      $('mp-stage').innerHTML = `<div class="mp-sthead"><div><b>${esc(s.label)} · 채점 결과</b><small>${Math.max(1, Math.round((s.secs || 0) / 60))}분 걸림${pend ? ` · 서술형 ${pend}문제는 직접 판정해 주세요` : ''}</small></div><div class="mp-sttools"><button type="button" class="mp-sm" data-ex="close">문제 화면으로</button></div></div>
        <div class="mp-scorebig"><b>${s.correct}</b> / ${s.total}<small>${s.rate}%</small></div>
        <div class="mp-row mp-acts"><button type="button" class="mp-go" data-mp-hre="${s.id}|wrong|exam">틀린 문제만 실전으로</button><button type="button" class="mp-go2" data-mp-hre="${s.id}|wrong|cn">틀린 문제 한 문제씩</button><button type="button" class="mp-go2" data-mp-hre="${s.id}|wrong|card">틀린 문제 카드로</button></div>
        <div class="mp-hqs">${s.items.map((it, i) => { const q = qFor(it.id, s.round), g = (items || []).find(x => x.id === it.id), gr = g && g.gr; const st = it.ok === true ? ['ok', '정답'] : it.ok === false ? ['bad', '오답'] : ['pend', '판정 필요'];
          return `<details class="mp-hq"${it.ok !== true ? ' open' : ''}><summary><span>${i + 1}. ${esc(q.question.replace(/\s+/g, ' ').slice(0, 90))}</span><em class="${st[0]}">${st[1]}${gr && !gr.selfPending ? ` ${gr.count}/${gr.target}` : ''}</em></summary><div class="mp-hqb"><p class="mp-qtext sm">${esc(q.question)}</p><p class="mp-lab2">내 답</p><pre class="mp-pre">${esc(it.user || '(미작성)')}</pre>${gr && !gr.selfPending ? `<div class="mp-chips2">${(gr.matched || []).map(x => `<span class="mp-c hit">✓ ${esc(x)}</span>`).join('')}${(gr.missed || []).map(x => `<span class="mp-c miss">✕ ${esc(x)}</span>`).join('')}</div>` : ''}<p class="mp-lab2">모범답안</p><pre class="mp-pre is-ans">${esc(q.modelAnswer)}</pre>${q.explanation ? `<p class="mp-note">${esc(q.explanation)}</p>` : ''}
            <div class="mp-row">${it.ok !== true ? `<button type="button" class="mp-sm" data-mp-hfix="${s.id}|${it.id}|1">정답으로 인정</button>` : ''}${it.ok === null ? `<button type="button" class="mp-sm" data-mp-hfix="${s.id}|${it.id}|0">오답으로</button>` : ''}<button type="button" class="mp-sm" data-mp-tag="${it.id}">${tagsArr().includes(it.id) ? '★ 헷갈림 해제' : '☆ 헷갈림'}</button><button type="button" class="mp-sm" data-mp-mem="${it.id}">${memSet().has(it.id) ? '✓ 암기 해제' : '✓ 확실히 암기'}</button></div></div></details>`; }).join('')}</div>`;
      stageOn(); const st = $('mp-stage'); if (st) st.scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
    exit() { this.persist(); clearInterval(this.timer); this.st = null; stageOff(); toast('답안을 저장했어요. "회차별"이나 상단 막대에서 이어서 풀 수 있습니다.'); renderBar(); }
  };
  const mmss = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

  // ---------- 암기 카드 / 해설모드 ----------
  const Card = {
    st: null,
    start(ids, label, extra) { this.st = { ids, label, idx: 0, reveal: !!(extra && extra.explain), explain: !!(extra && extra.explain), res: {}, start: Date.now(), round: (extra && extra.round) || null, freqN: (extra && extra.freqN) || null, fromWrongs: !!(extra && extra.fromWrongs) }; stageOn(); this.render(); },
    render() {
      const s = this.st, id = s.ids[s.idx], q = qFor(id, s.round); if (!q) return;
      const known = Object.values(s.res).filter(x => x === true).length, unk = Object.values(s.res).filter(x => x === false).length;
      $('mp-stage').innerHTML = `<div class="mp-sthead"><div><b>${esc(s.label)}</b><small>${s.explain ? '해설모드 · 문제와 정답을 함께 봅니다' : `암기 카드 · 알았어요 ${known} · 몰랐어요 ${unk}`}</small></div><div class="mp-sttools"><button type="button" class="mp-sm" data-cd="exit">나가기</button></div></div>
        <div class="mp-prog"><div class="mp-bar2"><i style="width:${Math.round((s.idx + 1) / s.ids.length * 100)}%"></i></div><div class="mp-prog-t">${s.idx + 1} / ${s.ids.length}</div></div>
        <div class="mp-card mp-flash"><div class="mp-qmeta">${esc(q.subject || '')} · 빈도 ${q.frequency || 1}회${q.isExpected ? ' · 예상문제' : ` · ${rr(q.rounds, 5)}`}${tagsArr().includes(id) ? ' · ★' : ''}${memSet().has(id) ? ' · ✓암기' : ''}</div>
          <p class="mp-qtext">${esc(q.question)}</p>
          ${s.reveal ? `<div class="mp-ans"><p class="mp-lab2">정답</p><pre class="mp-pre is-ans">${esc(q.modelAnswer)}</pre>${q.explanation ? `<p class="mp-note">${esc(q.explanation)}</p>` : ''}</div>` : `<button type="button" class="mp-go mp-reveal" data-cd="reveal">정답 보기 <small>Space</small></button>`}
          ${s.reveal && !s.explain ? `<div class="mp-judge"><button type="button" class="mp-no" data-cd="no">✕ 몰랐어요 <small>←</small></button><button type="button" class="mp-yes" data-cd="yes">✓ 알았어요${s.fromWrongs ? ' (오답에서 빼기)' : ''} <small>→</small></button></div>` : ''}
          ${s.explain ? `<div class="mp-row mp-nav"><button type="button" class="mp-go2" data-cd="prev" ${s.idx ? '' : 'disabled'}>← 이전</button><button type="button" class="mp-go" data-cd="next">${s.idx < s.ids.length - 1 ? '다음 →' : '학습 완료'}</button></div>` : ''}
          <div class="mp-row mp-small"><button type="button" class="mp-sm" data-mp-tag="${id}">${tagsArr().includes(id) ? '★ 헷갈림 해제' : '☆ 헷갈림'}</button><button type="button" class="mp-sm" data-mp-mem="${id}">${memSet().has(id) ? '✓ 암기 해제' : '✓ 확실히 암기'}</button>${!s.explain && s.idx ? '<button type="button" class="mp-sm" data-cd="prev">← 이전 카드</button>' : ''}</div></div>`;
    },
    judge(ok) {
      const s = this.st, id = s.ids[s.idx]; s.res[id] = ok;
      const a = load(K.att, {}); const arr = a[id] || []; arr.push({ t: Date.now(), ok, c: 1 }); a[id] = arr.slice(-30); save(K.att, a); review(id, ok);
      if (!ok) { setWrong(id, true); const m = memSet(); if (m.has(id)) { m.delete(id); save(K.mem, [...m]); } }
      else if (s.fromWrongs) setWrong(id, false);
      if (s.freqN) { const fd = load(K.fdone, {}); const k = String(s.freqN); fd[k] = Array.from(new Set((fd[k] || []).concat([id]))); save(K.fdone, fd); }
      this.next();
    },
    toTop() { const st = $('mp-stage'), q = st && st.querySelector('.mp-qtext'); if (q && q.getBoundingClientRect().top < 60) st.scrollIntoView({ block: 'start' }); },
    next() { const s = this.st; if (s.idx < s.ids.length - 1) { s.idx++; s.reveal = s.explain; this.render(); this.toTop(); } else this.finish(); },
    prev() { const s = this.st; if (s.idx > 0) { s.idx--; s.reveal = s.explain || (s.ids[s.idx] in s.res); this.render(); this.toTop(); } },
    finish() {
      const s = this.st; this.st = null;
      if (s.explain) { saveSession({ kind: 'explain', label: s.label, items: s.ids.map(id => ({ id, ok: null })), start: s.start, scored: false, round: s.round }); stageOff(); toast('해설 학습을 마쳤어요. 같은 회차를 실전모드로 풀어 보세요.'); refreshCN(); return; }
      const items = s.ids.filter(id => id in s.res).map(id => ({ id, ok: s.res[id] }));
      if (!items.length) { stageOff(); return; }
      const ses = saveSession({ kind: 'card', label: s.label, items, start: s.start, round: s.round });
      stageOff(); refreshCN(); showPanel('done', { sid: ses.id });
    },
    exit() { const s = this.st; if (s && !s.explain && Object.keys(s.res).length) { this.finish(); return; } this.st = null; stageOff(); refreshCN(); }
  };

  // ---------- 무대 (실전·카드 화면) ----------
  function stageOn() { const sec = $('practical-exam-section'); if (sec) sec.classList.add('mp-stage-on'); const st = $('mp-stage'); if (st) st.hidden = false; hidePanel(); }
  function stageTop() { const st = $('mp-stage'); if (st) setTimeout(() => st.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); }   // 시작할 때 첫 문제가 바로 보이게
  function stageOff() { const sec = $('practical-exam-section'); if (sec) sec.classList.remove('mp-stage-on'); const st = $('mp-stage'); if (st) { st.hidden = true; st.innerHTML = ''; } }

  // ---------- 결과 화면(기존 한 문제씩 채점)에 붙는 확장 ----------
  window.cnMalddaResultExtra = function (q, rec, isSolved) {
    const id = q.id, mem = memSet().has(id), arr = (attempts()[id] || []).filter(x => x.ok !== null).slice(-6);
    const vs = VAR()[id] || [];
    return `<div class="mp-rx"><div class="mp-row"><button type="button" class="mp-sm${mem ? ' is-on' : ''}" data-mp-mem="${id}">${mem ? '✓ 확실히 암기함 (해제)' : '✓ 확실히 암기 (오답·랜덤에서 빼기)'}</button>${arr.length ? `<span class="mp-hist" title="최근 채점 기록">내 기록 ${arr.map(x => x.ok ? '<i class="ok">✓</i>' : '<i class="bad">✕</i>').join('')}</span>` : ''}</div>
      ${vs.length ? `<details class="mp-var"><summary>회차별 출제 문구 ${vs.length + 1}가지 보기</summary><ul><li><b>대표</b> ${esc(q.question)}</li>${vs.map(v => `<li><b>${esc(v.r)}</b> ${esc(v.q)}</li>`).join('')}</ul><p class="mp-note">같은 문제라도 회차마다 요구 개수나 표현이 다를 수 있습니다.</p></details>` : ''}</div>`;
  };

  // ---------- 이벤트 ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-mp],[data-mp-panel],[data-mp-count],[data-mp-freq],[data-mp-rmode],[data-mp-run],[data-mp-setedit],[data-mp-setdel],[data-mp-hd],[data-mp-hre],[data-mp-hfix],[data-mp-mem],[data-mp-tag],[data-mp-jump],[data-ex],[data-ex-go],[data-cd]');
    if (!t) return;
    const d = t.dataset;
    if (d.mpPanel) { if (openPanel === d.mpPanel && t.classList.contains('mp-tool')) hidePanel(); else showPanel(d.mpPanel, d.mpPanel === 'setedit' ? { keep: true } : {}); return; }
    if (d.mpCount) { document.querySelectorAll('[data-mp-count]').forEach(b => b.classList.toggle('is-on', b === t)); const inp = $('mp-r-count'); if (inp) inp.value = d.mpCount === 'all' ? '' : d.mpCount; return; }
    if (d.mpFreq) { const pr = load(K.prefs, {}); pr.freqN = parseInt(d.mpFreq, 10); save(K.prefs, pr); showPanel('freq', { n: pr.freqN }); return; }
    if (d.mpRmode) { const pr = load(K.prefs, {}); pr.roundMode = d.mpRmode; pr.round = ($('mp-rd') || {}).value; save(K.prefs, pr); showPanel('round', { r: pr.round, m: d.mpRmode }); return; }
    if (d.mpRun) { const ids = setIds(d.mpRun); launch(d.how, d.how === 'card' ? shuffle(ids) : ids, setLabel(d.mpRun), { kind: 'set', fromWrongs: d.mpRun === 'auto:weak' || d.mpRun === 'auto:twice' }); return; }
    if (d.mpSetedit) { showPanel('setedit', { id: d.mpSetedit }); renderSetList(); return; }
    if (d.mpSetdel) { if (window.confirm('이 학습세트를 삭제할까요?')) { save(K.sets, load(K.sets, []).filter(s => s.id !== d.mpSetdel)); showPanel('sets'); } return; }
    if (d.mpHd) { showPanel('hdetail', { sid: d.mpHd }); return; }
    if (d.mpHre) { const [sid, which, how] = d.mpHre.split('|'); const s = load(K.ses, []).find(x => x.id === sid); if (!s) return; stageOff(); const ids = s.items.filter(x => which === 'all' || x.ok !== true).map(x => x.id); launch(how, ids, s.kind === 'explain' ? s.label.replace(/\s*해설$/, '') + (how === 'card' ? ' 카드' : ' 실전') : `${s.label} · ${which === 'all' ? '다시' : '틀린 문제'}`, { kind: 'retry', round: s.round, fromWrongs: which !== 'all' }); return; }
    if (d.mpHfix) { const [sid, id, v] = d.mpHfix.split('|'); fixVerdict(sid, id, v === '1'); return; }
    if (d.mpMem) { const on = !memSet().has(d.mpMem); setMem(d.mpMem, on); toast(on ? '확실히 암기 처리했어요. 오답·랜덤에서 빠집니다.' : '암기 표시를 해제했어요.'); rerender(); return; }
    if (d.mpTag) { if (typeof window.togglePracticalReviewTag === 'function') window.togglePracticalReviewTag(d.mpTag); rerender(); return; }
    if (d.mpJump) { const i = parseInt(d.mpJump, 10); if (typeof window.getCurrentPracticalMode === 'function' && window.getCurrentPracticalMode() === 'custom' && typeof window.jumpToPracticalQuestion === 'function') { hidePanel(); window.jumpToPracticalQuestion(i); } else { const run = load(K.run, null); if (run) { hidePanel(); window.startPracticalMode('custom', { ids: run.ids, label: run.label, index: i }); } } return; }
    if (d.exGo) { Exam.go(parseInt(d.exGo, 10)); return; }
    if (d.ex) { if (d.ex === 'next') Exam.go(Exam.st.idx + 1); else if (d.ex === 'prev') Exam.go(Exam.st.idx - 1); else if (d.ex === 'submit') Exam.submit(); else if (d.ex === 'exit') Exam.exit(); else if (d.ex === 'close') { stageOff(); refreshCN(); } return; }
    if (d.cd) { const c = Card; if (!c.st) return; if (d.cd === 'reveal') { c.st.reveal = true; c.render(); } else if (d.cd === 'yes') c.judge(true); else if (d.cd === 'no') c.judge(false); else if (d.cd === 'next') c.next(); else if (d.cd === 'prev') c.prev(); else if (d.cd === 'exit') c.exit(); return; }
    const a = d.mp;
    if (a === 'close') hidePanel();
    else if (a === 'randomgo') randomGo();
    else if (a === 'freqgo' || a === 'freqre') { const n = parseInt(t.dataset.n, 10); if (a === 'freqre') { const fd = load(K.fdone, {}); fd[String(n)] = []; save(K.fdone, fd); } const done = new Set(load(K.fdone, {})[String(n)] || []); const ids = freqIds(n).filter(id => !done.has(id)); launch(howVal('mp-how-f'), ids, `빈출 ${n}회 이상`, { kind: 'freq', freqN: n }); }
    else if (a === 'roundgo') { const r = $('mp-rd').value, pr = load(K.prefs, {}), m = pr.roundMode; pr.round = r; save(K.prefs, pr); const ids = roundIds(r), label = `${fullYear(r)}년 ${r.split('-')[1]}회`; if (m === 'explain') launch('card', ids, label + ' 해설', { kind: 'round', round: r, explain: true }); else launch(m, ids, label + (m === 'exam' ? ' 실전' : ''), { kind: 'round', round: r }); }
    else if (a === 'cardgo') { const v = $('mp-c-src').value; let ids = cardSource(v); if ($('mp-c-mem').checked && v !== 'set:' && v.indexOf('auto') < 0) { const m = memSet(); ids = ids.filter(id => !m.has(id)); } const ord = (document.querySelector('input[name="mp-c-ord"]:checked') || {}).value; ids = ord === 'freq' ? ids.slice().sort((x, y) => (Q(y).frequency || 1) - (Q(x).frequency || 1)) : shuffle(ids); const label = ($('mp-c-src').selectedOptions[0] || {}).textContent || '암기 카드'; launch('card', ids, '카드 · ' + label.replace(/\s*\(\d+\)$/, ''), { kind: 'card', fromWrongs: v === 'wrongs' }); }
    else if (a === 'all1' || a === 'all0') { document.querySelectorAll('#mp-panel [data-mp-list] input[type=checkbox]').forEach(x => x.checked = a === 'all1'); updCnt(); }
    else if (a === 'wrongsgo') { const ids = checkedIds(); if (!ids.length) { toast('문제를 1개 이상 고르세요.'); return; } launch(howVal('mp-how-w'), ids, `오답 ${ids.length}문제`, { kind: 'wrongs', fromWrongs: true }); }
    else if (a === 'setnew') { showPanel('setedit', {}); renderSetList(); }
    else if (a === 'sall') { setFiltered().forEach(id => edit.sel.add(id)); renderSetList(); }
    else if (a === 'snone') { edit.sel.clear(); renderSetList(); }
    else if (a === 'ssave') { const name = ($('mp-s-name').value || '').trim(); if (!name) { toast('세트 이름을 입력하세요.'); $('mp-s-name').focus(); return; } if (!edit.sel.size) { toast('문제를 1개 이상 고르세요.'); return; } const sets = load(K.sets, []); const now = Date.now(); if (edit.id) { const s = sets.find(x => x.id === edit.id); if (s) { s.name = name; s.ids = [...edit.sel]; s.updatedAt = now; } } else sets.push({ id: 'set' + now, name, ids: [...edit.sel], createdAt: now }); save(K.sets, sets); toast('학습세트를 저장했어요.'); showPanel('sets'); }
    else if (a === 'runview') showPanel('runview');
    else if (a === 'runstop') { if (window.confirm('진행 중인 세트 기록을 그만둘까요? (이미 푼 기록은 남습니다)')) { save(K.run, null); renderBar(); } }
    else if (a === 'runfinish') { const run = load(K.run, null); if (run) finishRun(run); }
    else if (a === 'examresume') { Exam.resume(); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.closest && t.closest('#mp-panel [data-mp-list]')) updCnt();
    if (t.matches && t.matches('[data-mp-ord]')) showPanel('wrongs', { ord: t.value });
    if (t.id === 'mp-rd') { const pr = load(K.prefs, {}); pr.round = t.value; save(K.prefs, pr); showPanel('round', { r: t.value, m: pr.roundMode }); }
    if (t.closest && t.closest('#mp-s-list') && t.type === 'checkbox') { if (t.checked) edit.sel.add(t.value); else edit.sel.delete(t.value); const c = $('mp-s-cnt'); if (c) c.textContent = `${edit.sel.size}문제 선택`; }
    if (['mp-s-f', 'mp-s-sub', 'mp-s-st', 'mp-s-y'].includes(t.id)) renderSetList();
    if (t.id === 'mp-s-name') edit.name = t.value;
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'mp-s-q') renderSetList(); if (e.target.id === 'mp-s-name') edit.name = e.target.value; if (e.target.id === 'mp-r-count') document.querySelectorAll('[data-mp-count]').forEach(b => b.classList.remove('is-on')); });
  document.addEventListener('keydown', (e) => {
    if (!Card.st || /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) return;
    const s = Card.st;
    if ((e.key === ' ' || e.key === 'Enter') && !s.reveal) { e.preventDefault(); s.reveal = true; Card.render(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (s.explain) Card.next(); else if (s.reveal) Card.judge(true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (s.explain) Card.prev(); else if (s.reveal) Card.judge(false); }
  });
  function updCnt() { const el = document.querySelector('#mp-panel [data-mp-cnt]'); if (el) el.textContent = `${checkedIds().length}문제 선택`; }
  function rerender() {
    if (Card.st) Card.render();
    else if ($('mp-stage') && !$('mp-stage').hidden) { const sid = (document.querySelector('#mp-stage [data-mp-hfix],#mp-stage [data-mp-hre]') || { dataset: {} }).dataset; const id = (sid.mpHfix || sid.mpHre || '').split('|')[0]; if (id) Exam.results(id, null); }
    else if (openPanel === 'hdetail' || openPanel === 'done') { const el = document.querySelector('#mp-panel [data-mp-hre]'); if (el) showPanel(openPanel, { sid: el.dataset.mpHre.split('|')[0] }); }
    refreshCN();
  }
  function fixVerdict(sid, id, ok) {
    const p = prog(); const rec = p[id] || { solved: true, userAnswer: '' };
    rec.solved = true; rec.isCorrect = ok; rec.selfPending = false; rec.userOverride = true; rec.evaluatedBy = ok ? 'user_override_correct' : 'self_wrong'; p[id] = rec;
    MP.suppress = true; save(K.prog, p); MP.suppress = false;
    setWrong(id, !ok); updateLastAttempt(id, ok); updateSessionItem(sid, id, ok);
    toast(ok ? '정답으로 인정했어요.' : '오답으로 기록했어요.');
    rerender();
  }

  // ---------- 시작 ----------
  function mount() {
    if ($('mp-root')) return;
    const layout = document.querySelector('#practical-exam-section .prac-content-layout'); if (!layout) return;
    const root = document.createElement('div'); root.id = 'mp-root';
    root.innerHTML = '<div class="mp-bar-wrap"><span class="mp-bar-k">말따먹기 학습 도구</span><div id="mp-bar" class="mp-bar" role="toolbar" aria-label="말따먹기 학습 도구"></div><div id="mp-runs" class="mp-runs" hidden></div></div><div id="mp-panel" class="mp-panel" hidden></div><div id="mp-stage" class="mp-stage" hidden></div>';
    layout.parentNode.insertBefore(root, layout);
    renderBar();
  }
  function wrapModes() {
    const orig = window.startPracticalMode; if (!orig || orig._mp) return;
    const w = function (mode, options) {
      const r = orig.apply(this, arguments);
      try {
        if (mode === 'custom') return r;
        const ids = (window.getActivePracticalQuestionList && window.getActivePracticalQuestionList()) || [];
        const lab = { today10: '오늘의 10문제', wrongs: '오답 다시 풀기', review: '헷갈림 복습' }[mode] || (mode === 'round' && options && options.round ? `${fullYear(options.round)}년 ${options.round.split('-')[1]}회` : '');
        if (lab && ids.length) startRun(mode, lab, ids.map(x => (x && typeof x === 'object') ? x.id : x), mode === 'round' ? { round: options.round } : null);
      } catch (e) {}
      return r;
    };
    w._mp = true; window.startPracticalMode = w;
  }
  installHook();
  document.addEventListener('DOMContentLoaded', () => { installHook(); mount(); wrapModes(); });
  window.addEventListener('hashchange', () => { if (Card.st && (location.hash || '').indexOf('#/learn/practical') !== 0) { Card.st = null; stageOff(); } });
  window.cnMalddaGo = function (panel) { const go = () => { if (panel === 'exam' && Exam.resume()) return stageTop(); showPanel(panel); }; if ((location.hash || '').indexOf('#/learn/practical') === 0) go(); else { location.hash = '#/learn/practical'; setTimeout(go, 500); } };
  // [v14.0] 시험일까지 계획: 아직 안 푼 문항을 자주 나온 순서로 n개 뽑아 바로 시작
  const nextIds = (n) => { const p = prog(); return DB().filter(q => !(p[q.id] && p[q.id].solved)).sort((a, b) => (b.frequency || 1) - (a.frequency || 1) || a.id.localeCompare(b.id)).slice(0, n).map(q => q.id); };
  window.cnMalddaToday = function (n) { const go = () => { const ids = nextIds(n); if (ids.length) launch('cn', ids, `오늘 할 일 ${ids.length}문항`, { kind: 'custom' }); else showPanel('wrongs'); }; if ((location.hash || '').indexOf('#/learn/practical') === 0) go(); else { location.hash = '#/learn/practical'; setTimeout(go, 500); } };
  window.cnMaldda = { launch, nextIds, daily, showPanel, hidePanel, Exam, Card, setMem, fresh: () => { const a = attempts(), t = ymd(Date.now()); return Object.keys(a).filter(id => { const r = a[id].filter(x => !x.c); return r.length && r.every(x => ymd(x.t) === t); }).length; }, left: (n) => { const p = prog(); return DB().filter(q => (q.frequency || 1) >= (n || 1) && !(p[q.id] && p[q.id].solved)).length; }, stats: () => ({ attempts: allAttempts().length, sessions: load(K.ses, []).length, memorized: memSet().size }), _keys: K };
})();
