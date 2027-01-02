// Civil Navigator 자동 점검 — 모든 화면을 열고, 채점기·계산문제·말따먹기 도구·모바일/태블릿 레이아웃(글자 크기·스크롤 시 메뉴 숨김 포함)·화면 이동·v14 기능·의견 창·예외 상황을 확인합니다.
// 실행: (다른 창에서) python3 -m http.server 8080   →   node tests/smoke.mjs
// 환경변수: BASE_URL(기본 http://localhost:8080/), CHROME_PATH(설치된 크롬을 쓸 때)
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:8080/';
const ROUTES = ['#/', '#/learn/today', '#/learn/practical', '#/learn/calc', '#/learn/written', '#/learn/exam', '#/learn/basics', '#/learn/course', '#/learn/beam',
  '#/careers/paths', '#/careers/explorer', '#/careers/grad', '#/careers/lifecycle', '#/careers/lifelong', '#/careers/pivoting',
  '#/careers/bridge_struct', '#/prep/checklist', '#/prep/intel', '#/prep/docs', '#/prep/interview', '#/planner', '#/grade',
  '#/grade/senior', '#/planner/firstjob', '#/all'];
const failures = [];
const fail = (m) => { failures.push(m); console.log('  ✕ ' + m); };
const ok = (m) => console.log('  ✓ ' + m);

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });

async function open(viewport) {
  const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 500, hasTouch: viewport.width < 500 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  return { ctx, page, errors };
}

// 1) 데스크톱: 모든 화면
console.log('[1] 모든 화면 열기 (데스크톱)');
{
  const { ctx, page, errors } = await open({ width: 1366, height: 900 });
  for (const r of ROUTES) {
    const before = errors.length;
    await page.evaluate((h) => { location.hash = h; }, r);
    await page.waitForTimeout(500);
    const visible = await page.evaluate(() => [...document.querySelectorAll('section[id]')].filter((s) => !s.classList.contains('hidden') && s.offsetHeight > 0).length);
    if (r !== '#/' && visible === 0) fail(`${r}: 보이는 화면이 없음`);
    if (errors.length > before) fail(`${r}: 스크립트 오류 ${errors.slice(before).join(' | ')}`);
  }
  if (!failures.length) ok(`${ROUTES.length}개 화면 정상`);
  // 화면마다 브라우저 탭 제목이 바뀌는지
  await page.evaluate(() => { location.hash = '#/learn/calc'; }); await page.waitForTimeout(400);
  const t1 = await page.title();
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(400);
  const t0 = await page.title();
  if (!/계산/.test(t1) || t0 === t1) fail(`화면별 탭 제목이 바뀌지 않음: "${t1}" / "${t0}"`); else ok('화면별 탭 제목');

  // 2) 채점기: 모범답안은 정답, 엉뚱한 답은 오답
  console.log('[2] 말따먹기 채점기');
  const g = await page.evaluate(() => {
    const db = window.PRACTICAL_EXAM_DB || [];
    const bad = [], garbage = [];
    for (const q of db) {
      if (q.gradingType === 'self') continue;
      if (!window.gradeDescAnswer(q, q.modelAnswer).isCorrect) bad.push(q.id);
      if (window.gradeDescAnswer(q, '콘크리트 강도 시험').isCorrect) garbage.push(q.id);
    }
    const vb = [], V = window.PRACTICAL_EXAM_VARIANTS || {};
    for (const id in V) {
      const q = window.QUESTION_MAP[id]; if (!q || q.gradingType === 'self') continue;
      for (const v of V[id]) { const m = v.q.match(/(\d+)\s*(?:가지|개)/); const c = Object.assign({}, q, { question: v.q, minCriteriaRequired: m ? +m[1] : q.minCriteriaRequired }); if (!window.gradeDescAnswer(c, q.modelAnswer).isCorrect) vb.push(id + '@' + v.r); }
    }
    return { n: db.length, bad, garbage, vb };
  });
  if (g.n < 300) fail(`문항 수가 너무 적음: ${g.n}`);
  if (g.bad.length) fail(`모범답안이 오답 처리됨: ${g.bad.join(', ')}`); else ok(`모범답안 자동 채점 통과 (${g.n}문항)`);
  if (g.garbage.length) fail(`엉뚱한 답이 정답 처리됨: ${g.garbage.join(', ')}`); else ok('엉뚱한 답 걸러냄');
  if (g.vb.length) fail(`회차별 문구 채점 실패: ${g.vb.join(', ')}`); else ok('회차별 문구 채점 통과');

  // 2-1) [v15.4] 모든 문항에 짧은 제목과 한 줄 설명이 있는지, 자리가 정해진 답은 순서를 바꾸거나 같은 값을 되풀이하면 오답인지
  const g2 = await page.evaluate(() => {
    const db = window.PRACTICAL_EXAM_DB, grade = window.gradeDescAnswer, perm = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perm(a.filter((_, j) => j !== i)).map((y) => [x, ...y])));
    const bare = db.filter((q) => !(q.topic || '').trim() || !(q.explanation || '').trim()).map((q) => q.id), order = [], alt = []; let n = 0;
    for (const q of db.filter((x) => x.gradingType === 'paired')) {
      const t = q.slots.map((x) => x.target), id = t.map((_, i) => i);
      for (const p of perm(id)) { const same = p.every((i, j) => t[i] === t[j]); n++; if (grade(q, p.map((i) => t[i]).join('\n')).isCorrect !== same) order.push(q.rawId + ':' + p.join('')); }
      id.forEach((i) => { n++; if (id.length > 1 && grade(q, id.map(() => t[i]).join('\n')).isCorrect) order.push(q.rawId + ':되풀이' + i); });
      q.slots.forEach((x, i) => (x.variants || []).forEach((v) => { if (!grade(q, t.map((y, j) => (j === i ? v : y)).join('\n')).isCorrect) alt.push(q.rawId + ':' + v); }));
    }
    // 시험 용어로 짧게 쓴 답(acceptAlso)도 그 항목을 맞힌 것으로 세는지
    for (const q of db.filter((x) => x.gradingType === 'list' && x.acceptAlso)) for (const k in q.acceptAlso) for (const v of q.acceptAlso[k]) if (grade(q, v + '\n-').count < 1) alt.push(q.rawId + ':' + v);
    // 한 줄에 이어 쓴 답, 숫자 표기, 방향을 뒤집은 답
    const Q = (i) => db.find((q) => q.rawId === i), R = [[3, '5일 7일 3일', 1], [3, '1. 5일 2. 7일 3. 3일', 1], [118, '2시간, 2.5시간', 1], [118, '2.5시간, 2시간', 0], [347, '25℃ 초과 2시간\n25℃ 이하 2시간 30분', 1], [307, '3배\n90초\n60초', 1], [251, '35142', 1], [146, '지하수위를 낮춘다 근입깊이를 깊게 한다 차수벽을 설치한다', 1], [333, '휨모멘트를 줄인다\n전단력을 줄인다', 1], [333, '휨모멘트를 늘린다\n전단력을 키운다', 0], [75, '주행성이 나쁘다\n평탄성이 나쁘다\n양생기간이 길다', 0], [298, '시공성\n경제성\n안전성', 1]];
    return { bare, order, alt, n, say: R.filter(([i, x, w]) => grade(Q(i), x).isCorrect !== !!w).map(([i, x]) => i + ' ' + JSON.stringify(x)) };
  });
  if (g2.bare.length) fail('짧은 제목이나 한 줄 설명이 없는 문항: ' + g2.bare.join(', ')); else ok('모든 문항에 짧은 제목과 한 줄 설명');
  if (g2.order.length) fail('자리가 정해진 답 채점 이상: ' + g2.order.join(', ')); else ok(`자리를 바꾼 답은 오답 (${g2.n}번 확인)`);
  if (g2.alt.length || g2.say.length) fail('다르게 쓴 답 채점 이상: ' + g2.alt.concat(g2.say).join(', ')); else ok('시험 용어로 짧게 쓴 답, 한 줄에 이어 쓴 답 채점');

  // 채점한 뒤: 모범답안 목록에 맞힌 것·빠진 것 표시 + 한 줄 설명. 답을 고치기 전에 푼 기록은 지금 답으로 다시 대조
  await page.evaluate(() => { location.hash = '#/learn/practical'; }); await page.waitForTimeout(700);
  const g3 = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), id = 'prac_maldda_002', K = window.cnMaldda._keys.prog, read = () => { const b = document.getElementById('prac-result-panel'); return { li: [...b.querySelectorAll('.cn-marks li')].map((x) => x.className.slice(3)).join(), why: b.querySelectorAll('.cn-why').length, old: /예전에 쓰던 문장/.test(b.textContent) }; };
    window.jumpToPracticalQuestion(id); await wait(200); const t = document.getElementById('prac-input-desc'); t.value = '상부배수층 형성\n지하수위 저하'; window.handleDescInput(t.value); window.submitPracticalAnswer(); await wait(200); const a = read();
    const p = JSON.parse(localStorage.getItem(K)), keep = JSON.stringify(p); p[id].gradeResult = { isCorrect: false, count: 1, target: 3, matched: ['예전에 쓰던 문장'], missed: ['예전에 쓰던 문장 둘'] }; localStorage.setItem(K, JSON.stringify(p)); window.refreshPracticalUI(); await wait(200); const b = read();
    localStorage.setItem(K, keep); window.resetCurrentPracticalQuestion(id); return { a, b };
  });
  if (g3.a.li !== 'hit,miss,hit,miss' || g3.a.why !== 2 || g3.b.old || g3.b.li !== g3.a.li) fail('채점 결과 화면 이상: ' + JSON.stringify(g3)); else ok('채점 결과: 맞힌 답 · 빠진 답 표시와 한 줄 설명, 예전 기록도 지금 답으로');

  // 3) 계산문제: 모든 유형이 정상 숫자를 만든다
  console.log('[3] 계산문제');
  const c = await page.evaluate(() => {
    const out = [];
    for (const T of window.cnCalc.TYPES) for (let s = 1; s <= 60; s++) { const o = window.cnCalc.build({ t: T.id, s }); if (!o || o.parts.some((p) => !isFinite(p.ans)) || /NaN|undefined|Infinity/.test(o.q + o.steps.join(''))) { out.push(T.id + ':' + s); break; } }
    return { types: window.cnCalc.TYPES.length, bad: out };
  });
  if (c.bad.length) fail(`계산문제 오류: ${c.bad.join(', ')}`); else ok(`계산문제 ${c.types}개 유형 정상`);

  // 4) 말따먹기 학습 도구: 랜덤 3문제 실전모드 제출
  console.log('[4] 말따먹기 학습 도구');
  await page.evaluate(() => { location.hash = '#/learn/practical'; });
  await page.waitForTimeout(700);
  const t = await page.evaluate(async () => {
    window.confirm = () => true;
    const ids = window.PRACTICAL_EXAM_DB.filter((q) => q.gradingType === 'list').slice(0, 3).map((q) => q.id);
    window.cnMaldda.launch('exam', ids, '점검용 실전', { kind: 'test' });
    ids.forEach((id) => { window.cnMaldda.Exam.st.ans[id] = window.QUESTION_MAP[id].modelAnswer; });
    window.cnMaldda.Exam.render(); // 화면의 답안 칸에도 반영
    window.cnMaldda.Exam.submit();
    const s = JSON.parse(localStorage.getItem('civil_nav_maldda_sessions') || '[]')[0];
    return { bar: !!document.getElementById('mp-bar'), score: s ? s.correct + '/' + s.total : null };
  });
  if (!t.bar) fail('말따먹기 학습 도구 막대가 없음');
  if (t.score !== '3/3') fail(`실전모드 채점 결과 이상: ${t.score}`); else ok('실전모드 제출·채점·이력 저장');

  // 5) 오프라인 준비 (서비스워커)
  console.log('[5] 앱 설치·오프라인');
  const sw = await page.evaluate(async () => { if (!('serviceWorker' in navigator)) return 'unsupported'; const r = await navigator.serviceWorker.getRegistration(); return r ? 'ok' : 'none'; });
  const man = await page.evaluate(async () => { const l = document.querySelector('link[rel=manifest]'); if (!l) return null; const j = await (await fetch(l.href)).json(); return j.icons && j.icons.length; });
  if (sw !== 'ok') fail(`서비스워커 등록 안 됨: ${sw}`); else ok('서비스워커 등록');
  if (!man) fail('manifest 읽기 실패'); else ok(`manifest 아이콘 ${man}개`);
  if (errors.length) fail('스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

// 6) 모바일: 가로 넘침 없음
console.log('[6] 모바일 화면');
{
  const { ctx, page, errors } = await open({ width: 390, height: 844 });
  const over = [];
  for (const r of ROUTES) {
    await page.evaluate((h) => { location.hash = h; }, r);
    await page.waitForTimeout(350);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 392) over.push(`${r}(${w}px)`);
  }
  // 360px(갤럭시 등 가장 흔한 안드로이드 폭)도 확인
  {
    const s = await open({ width: 360, height: 780 });
    for (const r of ROUTES) {
      await s.page.evaluate((h) => { location.hash = h; }, r);
      await s.page.waitForTimeout(300);
      const w = await s.page.evaluate(() => document.documentElement.scrollWidth);
      if (w > 362) over.push(`360px ${r}(${w}px)`);
    }
    // 상단 4탭이 한 줄에 다 보여야 함
    const tabs = await s.page.evaluate(() => { const b = [...document.querySelectorAll('.main-tab-btn')].filter((e) => e.offsetParent !== null); return { right: Math.max(...b.map((e) => e.getBoundingClientRect().right)), clip: b.filter((e) => e.scrollWidth > e.clientWidth + 1).length }; });
    if (tabs.right > 360 || tabs.clip) fail(`360px 상단 탭 잘림 (오른쪽 끝 ${Math.round(tabs.right)}px, 글자 넘침 ${tabs.clip})`); else ok('360px 상단 4탭 한 줄에 표시');
    // [v13.5] 360px 검색창: 내용이 왼쪽으로 밀리거나 닫기 버튼이 화면 밖으로 나가면 안 됨
    await s.page.evaluate(() => window.openGlobalSearch()); await s.page.waitForTimeout(400);
    const sm = await s.page.evaluate(() => { const m = document.getElementById('global-search-modal'); const r = (e) => e.getBoundingClientRect();
      const x = [...m.querySelectorAll('button')].find((b) => /닫기/.test(b.getAttribute('aria-label') || '') || b.querySelector('.fa-xmark, .fa-times'));
      const inp = document.getElementById('global-search-input');
      return { left: Math.min(r(inp).left, x ? r(x).left : 0), right: Math.max(r(inp).right, x ? r(x).right : 999), hasX: !!x, scrolled: [...m.querySelectorAll('*')].some((e) => e.scrollLeft > 0 && !/(auto|scroll)/.test(getComputedStyle(e).overflowX)) }; });
    if (!sm.hasX || sm.left < 0 || sm.right > 360 || sm.scrolled) fail(`360px 검색창 잘림 (왼쪽 ${Math.round(sm.left)}, 오른쪽 ${Math.round(sm.right)}, 밀림 ${sm.scrolled})`); else ok('360px 검색창 입력칸·닫기 버튼 화면 안');
    await s.ctx.close();
  }
  if (over.length) fail('가로로 넘치는 화면: ' + over.join(', ')); else ok('모든 화면 가로 넘침 없음 (390px·360px)');
  // [v13.5] 휴대폰 본문 글자: 화면마다 본문(main) 글자 크기 중간값이 14px 이상
  {
    const small = [];
    for (const r of ['#/learn/practical', '#/learn/exam', '#/careers/paths', '#/careers/explorer', '#/prep/checklist', '#/planner', '#/grade']) {
      await page.evaluate((h) => { location.hash = h; }, r); await page.waitForTimeout(350);
      const med = await page.evaluate(() => { const a = []; for (const e of document.querySelectorAll('main *')) { if (!e.offsetParent) continue; if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; a.push(parseFloat(getComputedStyle(e).fontSize)); } a.sort((x, y) => x - y); return a[Math.floor(a.length / 2)] || 0; });
      if (med < 14) small.push(`${r}(${med}px)`);
    }
    if (small.length) fail('휴대폰 본문 글자가 작음: ' + small.join(', ')); else ok('휴대폰 본문 글자 중간값 14px 이상');
  }
  // [v13.5] 아래로 읽으면 상단 메뉴·떠 있는 버튼 숨김 → 위로 올리면 다시 보임
  {
    await page.evaluate(() => { location.hash = '#/careers/paths'; }); await page.waitForTimeout(600);
    const st = () => page.evaluate(() => ({ off: document.documentElement.classList.contains('cn-bars-off'), top: Math.round(document.querySelector('header.sticky').getBoundingClientRect().bottom) }));
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(80); }
    await page.waitForTimeout(400); const down = await st();
    for (let i = 0; i < 3; i++) { await page.evaluate(() => window.scrollBy(0, -40)); await page.waitForTimeout(60); }
    await page.waitForTimeout(400); const up = await st();
    if (!down.off || down.top > 0 || up.off || up.top <= 0) fail(`스크롤 시 상단 메뉴 숨김/표시 이상 (아래로: ${JSON.stringify(down)}, 위로: ${JSON.stringify(up)})`); else ok('아래로 읽을 때 상단 메뉴 숨김 · 위로 올리면 표시');
  }
  // [v13.5] 글자 크기 설정: 메뉴에서 '크게' → 본문 글자 커지고 저장됨, '보통'으로 되돌림
  {
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
    const fs = () => page.evaluate(() => [document.documentElement.getAttribute('data-cn-fs') || 'm', parseFloat(getComputedStyle(document.querySelector('main .text-xs')).fontSize)]);
    const base = await fs();
    if (!(await page.locator('.cn-fs-row [data-fs="l"]').count())) { fail('메뉴에 글자 크기 설정이 없음'); } else {
    await page.tap('#navToggle'); await page.waitForTimeout(300);
    await page.tap('.cn-fs-row [data-fs="l"]'); await page.waitForTimeout(200);
    const big = await fs(); const saved = await page.evaluate(() => localStorage.getItem('cn_font_scale'));
    const menuOpen = await page.evaluate(() => document.getElementById('navToggle').getAttribute('aria-expanded'));
    await page.tap('.cn-fs-row [data-fs="m"]'); await page.waitForTimeout(200);
    const back = await fs(); await page.tap('#navToggle'); await page.waitForTimeout(200);
    if (big[0] !== 'l' || !(big[1] > base[1]) || saved !== 'l' || back[1] !== base[1] || menuOpen !== 'true') fail(`글자 크기 설정 이상 (기본 ${base}, 크게 ${big}, 저장 ${saved}, 되돌림 ${back}, 메뉴 유지 ${menuOpen})`); else ok(`글자 크기 설정 동작 (보통 ${base[1]}px → 크게 ${big[1]}px, 저장됨)`);
    }
  }
  // 첫 방문에 화면 아래를 가리는 알림 막대가 없어야 함 (이전/다음·목차 버튼이 눌려야 함)
  await page.evaluate(() => { location.hash = '#/learn/practical'; }); await page.waitForTimeout(3000);
  const covered = await page.evaluate(() => [...document.querySelectorAll('.cn-ops-bar')].filter((b) => !b.hidden && b.offsetHeight > 0).map((b) => b.id));
  if (covered.length) fail('첫 방문에 알림 막대가 떠서 화면을 가림: ' + covered.join(', ')); else ok('첫 방문 화면 가림 없음');
  // 아이폰은 16px보다 작은 입력칸을 누르면 화면을 확대함 → 휴대폰에서는 16px 이상이어야 함
  const small = await page.evaluate(() => [...document.querySelectorAll('#prac-input-desc, #prac-search-input, #cn-hsearch-input')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.id));
  if (small.length) fail('휴대폰 입력칸 글자가 16px보다 작음(아이폰 확대): ' + small.join(', ')); else ok('휴대폰 입력칸 16px 이상');
  // 뒤로가기로 열린 창이 닫히고 화면은 그대로여야 함
  await page.evaluate(() => { location.hash = '#/learn/calc'; }); await page.waitForTimeout(400);
  await page.evaluate(() => window.openGlobalSearch()); await page.waitForTimeout(300);
  await page.goBack(); await page.waitForTimeout(600);
  const back = await page.evaluate(() => ({ h: location.hash, open: !document.getElementById('global-search-modal').classList.contains('hidden') }));
  if (back.open || back.h !== '#/learn/calc') fail(`뒤로가기: 창 열림=${back.open}, 주소=${back.h}`); else ok('뒤로가기로 창 닫힘');
  if (errors.length) fail('모바일 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

// 7) 화면 이동: 최근 본 화면 이름 · 숨긴 목차
console.log('[7] 화면 이동');
{
  const { ctx, page, errors } = await open({ width: 1280, height: 900 });
  await page.evaluate(() => localStorage.removeItem('civil_nav_recent_views'));
  // 빠르게 넘긴 뒤 천천히 머문 화면들 → 홈의 '최근 본 화면' 이름이 실제 화면 이름과 같아야 함
  for (const h of ['#/grade', '#/learn/beam', '#/planner/firstjob']) { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(200); }
  for (const h of ['#/careers/explorer', '#/grade/senior', '#/learn/beam']) { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(1000); }
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(900);
  const chips = await page.evaluate(() => [...document.querySelectorAll('#cn-recent .cn-chip')].map((a) => ({ h: a.getAttribute('href'), l: a.textContent.trim() })));
  const bad = [];
  for (const c of chips) { await page.evaluate((x) => { location.hash = x; }, c.h); await page.waitForTimeout(700); const bc = (await page.evaluate(() => (document.getElementById('breadcrumb-current') || {}).textContent || '')).trim(); if (bc !== c.l) bad.push(`${c.h}: "${c.l}"≠"${bc}"`); }
  if (!chips.length || bad.length) fail('최근 본 화면 이름 어긋남: ' + (bad.join(', ') || '기록 없음')); else ok(`최근 본 화면 이름 일치 (${chips.length}개)`);
  // 고정 목차를 숨긴 화면에는 이전 화면 목차 항목이 남지 않아야 함
  await page.evaluate(() => { location.hash = '#/prep/interview'; }); await page.waitForTimeout(800);
  await page.evaluate(() => { location.hash = '#/learn/beam'; }); await page.waitForTimeout(800);
  const left = await page.evaluate(() => { const b = document.getElementById('cn-toc'); return b.hidden ? b.querySelectorAll('.cn-toc-chip').length : 0; });
  if (left) fail(`숨긴 목차에 이전 화면 항목 ${left}개 남음`); else ok('숨긴 목차 비움');
  // [v13.6] 없는 하위 주소는 그 메뉴 첫 화면 주소로 · 직무 상세 이동 경로는 상단 탭 이름과 같게
  await page.evaluate(() => { location.hash = '#/learn/xyz'; }); await page.waitForTimeout(700);
  const fixed = await page.evaluate(() => [location.hash, (document.getElementById('breadcrumb-current') || {}).textContent || '']);
  if (fixed[0] !== '#/learn/today' || !fixed[1].trim()) fail(`없는 하위 주소 처리 이상: ${fixed}`); else ok('없는 하위 주소 → 첫 화면 주소로 바로잡음');
  await page.evaluate(() => { location.hash = '#/careers/bridge_struct'; }); await page.waitForTimeout(800);
  const crumb = await page.evaluate(() => document.getElementById('global-breadcrumb-nav').innerText.replace(/\s+/g, ' '));
  if (!/진로 비교/.test(crumb) || !/설계 직무/.test(crumb)) fail('직무 상세 이동 경로: ' + crumb); else ok('직무 상세 이동 경로 = 상단 탭 이름');
  // [v13.6] 글자 대비: 채용요건 진단 '보수 및 처우 요약'과 내 준비 계획 단계 번호
  const ratio = `(e) => { const p = (c) => c.match(/[\\d.]+/g).map(Number); const L = (c) => { const [r, g, b] = p(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    let x = e, bg = null; while (x) { const c = getComputedStyle(x).backgroundColor; const a = p(c)[3]; if (a === undefined || a >= 1) { if (!/rgba?\\(0, 0, 0, 0\\)/.test(c)) { bg = c; break; } } x = x.parentElement; }
    bg = bg || 'rgb(255,255,255)'; const a = L(getComputedStyle(e).color), b = L(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }`;
  await page.evaluate(() => { location.hash = '#/prep/checklist'; }); await page.waitForTimeout(800);
  await page.selectOption('#target_company_selector', 'ex_corp'); await page.waitForTimeout(400);
  const sal = await page.evaluate((fn) => { const r = eval(fn); return [...document.querySelectorAll('#meta-salary-box *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => r(e)); }, ratio);
  const lowSal = sal.filter((v) => v < 4.5).length;
  if (!sal.length || lowSal) fail(`보수 및 처우 요약 글자 대비 4.5 미만 ${lowSal}/${sal.length}`); else ok(`보수 및 처우 요약 글자 대비 모두 4.5 이상 (${sal.length}줄)`);
  await page.evaluate(() => { location.hash = '#/planner'; }); await page.waitForTimeout(800);
  const circ = await page.evaluate(() => [...document.querySelectorAll('#action-planner span.flex.h-5.w-5.rounded-full')].filter((e) => e.offsetParent).map((e) => getComputedStyle(e).backgroundColor));
  if (!circ.length || circ.some((c) => /rgba\(0, 0, 0, 0\)/.test(c))) fail('내 준비 계획 단계 번호 배경 없음: ' + circ.join(' | ')); else ok(`내 준비 계획 단계 번호 ${circ.length}개 모두 색 있음`);
  if (errors.length) fail('화면 이동 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

// 7-1) [v13.7] 코레일 진단 · 휴대폰 접기 · 결과 요약 막대
console.log('[7-1] 채용 화면');
{
  const { ctx, page, errors } = await open({ width: 390, height: 844 });
  await page.evaluate(() => { location.hash = '#/prep/checklist'; }); await page.waitForTimeout(900);
  await page.evaluate(() => window.filterSpecTrack('public'));
  await page.selectOption('#target_company_selector', 'korail'); await page.waitForTimeout(400);
  const kr = await page.evaluate(() => ({ sum: document.getElementById('track-status-summary').innerText, v: document.getElementById('tier-verdict-badge').innerText, sel: document.getElementById('target_company_selector').value, box: document.getElementById('meta-salary-box') ? document.getElementById('meta-salary-box').innerText : '' }));
  if (kr.sel !== 'korail' || !/코레일/.test(kr.sum) || !/지원 가능/.test(kr.v) || /도로공사|4,385/.test(kr.box)) fail('코레일 진단 이상: ' + JSON.stringify(kr)); else ok('코레일 진단 결과');
  await page.evaluate(() => { const e = document.getElementById('spec-input-section'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY + 300); }); await page.waitForTimeout(400);
  const bar = await page.evaluate(() => { const b = document.getElementById('cn-spec-bar'); return [!b.hidden && b.getBoundingClientRect().height > 0, document.getElementById('cn-spec-bar-v').textContent]; });
  if (!bar[0] || !bar[1]) fail('결과 요약 막대가 안 보임'); else ok('입력 중 결과 요약 막대');
  await page.evaluate(() => { location.hash = '#/prep/intel'; }); await page.waitForTimeout(1000);
  const f = await page.evaluate(() => { const r = [...document.querySelectorAll('#hire-compare-table tbody tr')], hid = r.every((x) => x.cells[1].offsetHeight === 0); const k = r.find((x) => /코레일/.test(x.textContent)); k.querySelector('.cn-fold-b').click(); const g = document.querySelector('#industry-brief-2027 .cn-fold-b'); g.click(); return { hid, opened: k.cells[1].offsetHeight > 0, brief: document.querySelector('#industry-brief-2027 .cn-fold-body').offsetHeight > 0, bar: document.getElementById('cn-spec-bar').offsetHeight }; });
  if (!f.hid || !f.opened || !f.brief || f.bar) fail('접기 동작 이상: ' + JSON.stringify(f)); else ok('비교표·상자 접기/펼치기');
  if (errors.length) fail('채용 화면 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

// 7-2) [v14.0] 뜻이 같은 답 채점 · 목표별 안내 · 시험일까지 계획 · 말하기 연습 · 달력 · 검색 바로 답 · 계산문제 표
//      날짜에 따라 결과가 달라지지 않게 시계를 2026-12-29로 고정
console.log('[7-2] v14 기능');
{
  const NOW = new Date('2026-12-29T09:00:00+09:00');
  const start = async (w, h, hash) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000, timezoneId: 'Asia/Seoul' });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('dialog', (d) => d.accept().catch(() => {}));
    await page.clock.install({ time: NOW }); await page.goto(BASE + hash, { waitUntil: 'load' }); await page.waitForTimeout(1200);
    return { ctx, page, errors };
  };
  const { ctx, page, errors } = await start(360, 780, '#/learn/practical');
  // 학생이 쓸 법한 말로 적은 답은 정답, 뜻이 반대인 답은 오답
  const gr = await page.evaluate(() => {
    const good = { 36: '토량 배분|평균 운반거리 산정|토공기계 선정', 73: '압축성이 크다|함수비가 높다|2차 압밀침하가 크다', 105: '노화 방지|방수|미끄럼 방지', 116: '지지력 증가|투수성 감소|침하 방지', 146: '지하수위를 낮춘다|근입깊이를 깊게 한다|차수벽을 설치한다', 158: '공사비가 싸다|시공이 빠르다|배수효과가 좋다|단면이 일정하다|주변 지반 교란이 적다', 188: '제체가 활동하지 않을 것|비탈면이 안정할 것|월류하지 않을 것', 240: '물시멘트비를 작게 한다|피복두께를 크게|양생을 충분히 한다' };
    const bad = { 73: '압축성이 작다|함수비가 낮다|2차 압밀침하가 작다', 116: '지지력 감소|투수계수 증가|침하 증가', 146: '지하수위를 높인다|근입깊이를 얕게 한다|차수벽 제거', 158: '공사비가 비싸다|시공속도가 느리다|배수효과가 나쁘다|단면이 일정하지 않다|지반을 교란한다', 188: '제체가 활동할 것|비탈면이 불안정할 것|월류할 것', 240: '물시멘트비를 크게|피복두께를 얇게|양생을 짧게' };
    const Q = {}; window.PRACTICAL_EXAM_DB.forEach((q) => { Q[q.rawId] = q; });
    const run = (o) => Object.entries(o).filter(([i]) => Q[i]).map(([i, a]) => [i, window.gradeDescAnswer(Q[i], a.split('|').join('\n')).isCorrect]);
    return { g: run(good).filter((x) => !x[1]).map((x) => x[0]), b: run(bad).filter((x) => x[1]).map((x) => x[0]), n: run(good).length + run(bad).length };
  });
  if (gr.g.length || gr.b.length || gr.n < 10) fail(`뜻 기준 채점: 맞는 답이 오답 ${gr.g}, 반대 답이 정답 ${gr.b}, 확인 ${gr.n}개`); else ok(`뜻이 같은 답 정답 · 반대 답 오답 (${gr.n}개)`);
  // 계산문제: 유형 수 = 화면에 적힌 수, 모든 유형이 360px 화면 안
  await page.evaluate(() => { location.hash = '#/learn/calc'; }); await page.waitForTimeout(900);
  const cw = await page.evaluate(async () => {
    const wide = [];
    for (const t of window.cnCalc.TYPES) { window.cnCalc.setMode('type', t.id); const b = document.querySelector('[data-cc-act="steps"]'); if (b && /보기/.test(b.textContent)) b.click(); await new Promise((r) => setTimeout(r, 15)); const w = document.documentElement.scrollWidth; if (w > 361) wide.push(`${t.name}(${w}px)`); }
    const said = [...new Set((document.body.textContent.match(/(\d+)개 유형/g) || []).map((x) => parseInt(x, 10)))];
    return { wide, said, n: window.cnCalc.TYPES.length };
  });
  if (cw.wide.length) fail('360px에서 넘치는 계산문제: ' + cw.wide.join(', ')); else ok(`계산문제 ${cw.n}개 유형 모두 360px 화면 안`);
  if (cw.said.some((x) => x !== cw.n)) fail(`화면에 적힌 유형 수 ${cw.said} ≠ 실제 ${cw.n}`); else ok('화면에 적힌 유형 수 = 실제 유형 수');
  // 채용요건 진단: 10개 목표마다 안내, 토익 환산, 기준일 확인이 새로고침해도 남는지
  await page.evaluate(() => { location.hash = '#/prep/checklist'; }); await page.waitForTimeout(900);
  const goals = await page.evaluate(() => { const s = document.getElementById('target_company_selector'), miss = []; for (const o of [...s.options]) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); window.cnApplyGoal(); const g = window.CN_GOAL_GUIDE[o.value]; const vis = [...document.querySelectorAll('#cn-si-grid [data-cn-item]')].filter((e) => !e.hidden).length; if (!g || !document.getElementById('cn-goal').textContent.includes(g.name) || vis < 3) miss.push(o.value); } return { miss, n: s.options.length, k: window.cnToeicLine('korail', 780), l: window.cnToeicLine('lh_corp', 780) }; });
  if (goals.miss.length) fail('목표별 안내 없음: ' + goals.miss.join(', ')); else ok(`목표별 안내 ${goals.n}개`);
  if (!/36\.7점 \/ 40점/.test(goals.k) || !/55\.2점 \/ 70점/.test(goals.l)) fail(`토익 환산 이상: ${goals.k} / ${goals.l}`); else ok('토익 → 서류 점수 환산');
  await page.selectOption('#target_company_selector', 'ex_corp'); await page.selectOption('#sel_civil_eng_state', 'certified'); await page.selectOption('#sel_cutoff_verify', 'verified'); await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200);
  const cut = await page.evaluate(() => [document.getElementById('target_company_selector').value, document.getElementById('sel_cutoff_verify').value]);
  if (cut[0] !== 'ex_corp' || cut[1] !== 'verified') fail('새로고침 뒤 기준일 확인이 풀림: ' + cut); else ok('기준일 확인이 새로고침해도 유지');
  // 시험일까지 계획 → 홈 한 줄
  await page.evaluate(() => { location.hash = '#/learn/exam'; }); await page.waitForTimeout(900);
  const plan = await page.evaluate(async () => {
    const s = document.getElementById('cn-pl-ex'); if (!s) return null; const o = [...s.options].find((x) => /제1회 실기/.test(x.textContent)); if (!o) return null;
    s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('[data-pl="make"]').click(); await new Promise((r) => setTimeout(r, 300));
    const t = document.getElementById('cn-pl-body').textContent; location.hash = '#/'; await new Promise((r) => setTimeout(r, 700)); const l = document.querySelector('#cn-home-today .ht-d'); return { t, line: l ? l.textContent : '' };
  });
  if (!plan || !/D-110/.test(plan.t) || !/말따먹기 \d+문항/.test(plan.t) || !/110일/.test(plan.line)) fail('시험일까지 계획 이상: ' + JSON.stringify(plan).slice(0, 200)); else ok('시험일까지 계획 · 홈 첫 줄');
  // 면접 말하기 연습
  await page.evaluate(() => { location.hash = '#/prep/interview'; }); await page.waitForTimeout(900);
  const talk = await page.evaluate(async () => { const n = window.cnTalk.bank().length; document.querySelector('[data-talk="start"]').click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-talk="done"]').click(); await new Promise((r) => setTimeout(r, 200)); const k = document.querySelectorAll('.cn-talk-key li').length; document.querySelector('[data-talk="ok"]').click(); await new Promise((r) => setTimeout(r, 200)); const q = document.querySelector('[data-talk="quit"]'); if (q) q.click(); return { n, k, saved: Object.keys(JSON.parse(localStorage.getItem('civil_nav_talk') || '{}')).length }; });
  if (talk.n < 50 || !talk.k || talk.saved !== 1) fail('면접 말하기 연습 이상: ' + JSON.stringify(talk)); else ok(`면접 말하기 연습 (${talk.n}문항)`);
  // 달력 파일: 일정 수 = 행사 수, 한 줄 75바이트 이하
  const ics = await page.evaluate(() => { const u = window.cnOps.upcoming(), t = window.cnOps.icsText(u), enc = new TextEncoder(); return { n: u.length, ev: (t.match(/BEGIN:VEVENT/g) || []).length, long: t.split('\r\n').filter((l) => enc.encode(l).length > 75).length, ok: t.startsWith('BEGIN:VCALENDAR') && t.trim().endsWith('END:VCALENDAR') }; });
  if (!ics.ok || !ics.n || ics.n !== ics.ev || ics.long) fail('달력 파일 이상: ' + JSON.stringify(ics)); else ok(`달력 파일 (${ics.ev}개 일정)`);
  // 검색 바로 답
  const qs = await page.evaluate(() => ({ d: window.cnQuick('실기 접수')[0], g: window.cnQuick('코레일')[0], r: window.cnQuick('기록 옮기기')[0], none: window.cnQuick('압밀').length, kr: (window.cnQuick('철도공단')[0] || {}).title }));
  if (!qs.d || !/실기 원서접수/.test(qs.d.title) || !qs.g || !/코레일/.test(qs.g.title) || !qs.r || qs.none || /도로공사/.test(qs.kr)) fail('검색 바로 답 이상: ' + JSON.stringify(qs).slice(0, 240)); else ok('검색 바로 답');
  // 기록 불러오기 창에 풀이 수가 보이는지
  const rs = await page.evaluate(() => { window.openRestoreConfirmModal({ exportedAt: '2026-12-29T00:00:00Z', data: { civil_nav_prac_progress: '{"a":{"solved":true},"b":{"solved":true}}', civil_nav_calc_stats: '{"fcr":{"n":3,"ok":2}}' } }, '{}'); const t = document.getElementById('restore-cpm-status').textContent; window.closeRestoreConfirmModal(); return t; });
  if (!/말따먹기 2문항/.test(rs) || !/계산문제 3회/.test(rs)) fail('불러오기 창 풀이 기록: ' + rs); else ok('불러오기 창에 풀이 기록 표시');
  if (errors.length) fail('v14 기능 스크립트 오류: ' + errors.slice(0, 3).join(' | '));
  await ctx.close();
  // 태블릿 820px: 가로 넘침, 화면 끝에 붙은 상자
  const tb = await start(820, 1180, ''); const bad = [];
  for (const r of ROUTES) {
    await tb.page.evaluate((h) => { location.hash = h; }, r); await tb.page.waitForTimeout(350);
    const w = await tb.page.evaluate(() => document.documentElement.scrollWidth); if (w > 821) bad.push(`${r} ${w}px`);
    const e = await tb.page.evaluate(() => [...document.querySelectorAll('main section > [class*="rounded-"]')].filter((x) => { const b = x.getBoundingClientRect(); return b.width && getComputedStyle(x).position !== 'absolute' && (b.left < 8 || b.right > 812); }).map((x) => x.id || x.className.slice(0, 30))); if (e.length) bad.push(`${r} 끝에 붙음 ${e}`);
  }
  if (bad.length) fail('태블릿 화면: ' + bad.join(', ')); else ok('태블릿 820px 모든 화면 넘침 없음');
  await tb.ctx.close();
}

// 7-3) 의견 창: 메일 주소가 화면·파일에 없는지, 받을 주소가 있을 때와 없을 때 모두 동작하는지
console.log('[7-3] 의견 창');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route(/forms\.example\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '#/learn/calc', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  const mails = await page.evaluate(async () => {
    const urls = [location.href.split('#')[0], ...[...document.scripts].map((s) => s.src).filter((s) => s.startsWith(location.origin))], found = [];
    for (const u of urls) { const t = await fetch(u).then((r) => r.text()); for (const m of t.match(/[\w.+-]+@[\w-]+\.(?:com|net|kr|org|io)\b/g) || []) found.push(m.slice(0, 3) + '…'); }
    return found;
  });
  if (mails.length) fail('화면·파일에 메일 주소가 있음: ' + mails.join(', ')); else ok('화면·파일에 메일 주소 없음');
  const fb = async (url) => {
    await page.evaluate((u) => { window.CN_FEEDBACK_URL = u; document.getElementById('feedback-content').value = ''; window.openFeedbackModal(); }, url); await page.waitForTimeout(300);
    await page.click('#feedback-submit'); const empty = await page.textContent('#feedback-status-msg');
    await page.fill('#feedback-content', '버튼이 잘려요 & 100%');
    const pop = url ? ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null) : null;
    await page.click('#feedback-submit'); const w = pop ? await pop : null; await page.waitForTimeout(400); await page.bringToFront();
    const r = { empty, st: await page.textContent('#feedback-status-msg'), clip: await page.evaluate(() => navigator.clipboard.readText()), open: w ? new URL(w.url()).searchParams.get('entry.11') : null, ver: await page.evaluate(() => document.querySelector('.cn-ft-ver').textContent.trim()) };
    await page.evaluate(() => window.closeFeedbackModal()); await page.waitForTimeout(200); return r;
  };
  const a = await fb(''), b = await fb('https://forms.example/f?usp=pp_url&entry.11=x');
  if (!/적어 주세요/.test(a.empty) || !/복사했습니다/.test(a.st) || !/버튼이 잘려요 & 100%/.test(a.clip) || !a.clip.includes(a.ver)) fail('의견 창(복사) 이상: ' + JSON.stringify(a).slice(0, 240)); else ok('의견 창: 내용 복사');
  if (!/제출/.test(b.st) || !/버튼이 잘려요 & 100%/.test(b.open || '')) fail('의견 창(링크) 이상: ' + JSON.stringify(b).slice(0, 240)); else ok('의견 창: 링크가 있으면 적은 내용을 담아 새 창');
  if (errors.length) fail('의견 창 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

console.log('[7-4] 올림 계산 · 진로 탐색 · 일정 데이터');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '#/learn/calc', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  // 딱 나누어떨어지는 대수가 컴퓨터 소수 오차로 한 대 더 올라가지 않는지
  const up = await page.evaluate(() => {
    const num = (t) => parseFloat(t.replace(/,/g, '')); let n = 0, exact = 0; const bad = [];
    for (let s = 1; s <= 3000; s++) {
      const x = window.cnCalc.build({ t: 'earthwork', s }), m = x.q.match(/본바닥 토량 ([\d,]+) m³.*적재량 ([\d.]+) m³.*L = ([\d.]+)/); if (!m) continue;
      const v = Math.round(num(m[1]) * num(m[3]) / num(m[2]) * 1e6) / 1e6; n++; if (Number.isInteger(v)) exact++;
      if (x.parts[1].ans !== Math.ceil(v)) bad.push(m.slice(1).join('/') + ' → ' + x.parts[1].ans);
    }
    return { n, exact, bad: bad.slice(0, 3) };
  });
  if (up.bad.length || !up.exact) fail('토량환산 대수 올림 이상: ' + JSON.stringify(up)); else ok(`토량환산 대수 ${up.n}문제 (딱 나누어떨어지는 ${up.exact}문제 포함)`);
  // 진로 탐색: 고르면 다음 질문으로 넘어가고, 질문이 늘 화면 안에 보여야 함
  await page.evaluate(() => window.openQuizModal()); await page.waitForTimeout(500);
  let hidden = '';
  for (let i = 1; i <= 12; i++) {
    const r = await page.evaluate(() => { const b = document.getElementById('quiz-step-title').getBoundingClientRect(); return { n: +document.getElementById('quiz-step-num').textContent, t: b.top, b: b.bottom, h: innerHeight }; });
    if (r.n !== i || r.t < 0 || r.b > r.h) hidden = hidden || JSON.stringify(r);
    await page.locator('#opt-card-3').tap(); await page.waitForTimeout(480);
  }
  await page.locator('#quiz-next-btn').tap(); await page.waitForTimeout(500);
  const done = await page.evaluate(() => { const e = document.getElementById('quiz-result'); return !e.classList.contains('hidden') && /1순위/.test(e.innerText) && !/을\(를\)|undefined/.test(e.innerText); });
  if (hidden || !done) fail('진로 탐색 이상: ' + (hidden || '결과가 안 나옴')); else ok('진로 탐색 12문항: 질문이 늘 보이고 결과까지 진행');
  // 암기 카드: 처음 온 사람도 바로 시작되고, 카드를 넘겨도 물음이 화면 안에 있어야 함
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(BASE + '#/learn/practical', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  await page.evaluate(() => { window.closeQuizModal && window.closeQuizModal(); window.cnMalddaGo('card'); }); await page.waitForTimeout(700);
  await page.locator('[data-mp=cardgo]').tap(); await page.waitForTimeout(900);
  let off = 0, shown = 0;
  for (let i = 0; i < 8; i++) {
    const t = await page.evaluate(() => { const e = document.querySelector('#mp-stage .mp-qtext'); return e ? e.getBoundingClientRect().top : null; });
    if (t === null) break; shown++; if (t < 0 || t > 560) off++;
    await page.locator('[data-cd=reveal]').tap(); await page.waitForTimeout(150); await page.locator('[data-cd=no]').tap(); await page.waitForTimeout(450);
  }
  if (shown < 8 || off) fail(`암기 카드 이상: 나온 카드 ${shown}장 · 화면 밖 ${off}장`); else ok('암기 카드: 바로 시작되고 물음이 늘 보임');
  // 일정 데이터: 날짜 형식 · 주소 · 겹치는 제목
  const sch = await page.evaluate(() => {
    const d = /^20\d\d-\d\d-\d\d$/, seen = new Set(), bad = [], a = window.CN_SCHEDULE.items;
    for (const x of a) { const k = x.title + x.date; if (!d.test(x.date) || isNaN(new Date(x.date)) || (x.end && (!d.test(x.end) || x.end < x.date)) || !/^https:\/\//.test(x.link) || !x.who || seen.has(k)) bad.push(x.title); seen.add(k); }
    return { n: a.length, bad, kw: window.cnQuick('수자원공사').map((x) => x.title).join(' | ') };
  });
  if (sch.bad.length || !/한국수자원공사 토목 — .*K-water/.test(sch.kw || '')) fail('일정 데이터 이상: ' + JSON.stringify(sch)); else ok(`일정 데이터 ${sch.n}건 형식 정상`);
  if (errors.length) fail('올림 계산 · 진로 탐색 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

console.log('[7-5] 저장한 것이 제자리에 보이는지 · 목표별 과제');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  const rec = async () => { await page.evaluate(() => window.openMyRecordsModal()); await page.waitForTimeout(400); const t = await page.evaluate(() => document.getElementById('my-records-bookmarks-container').innerText.replace(/\s+/g, ' ')); await page.evaluate(() => window.closeMyRecordsModal()); return t; };
  await page.goto(BASE + '#/careers/bridge_struct', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  await page.locator('#dept-view-star .cn-star').tap(); await page.evaluate(() => window.saveTargetCareer('eng')); await page.waitForTimeout(200);
  const kept = await rec();
  if (!/구조부/.test(kept) || !/설계사/.test(kept) || !/2개/.test(kept)) fail('저장한 관심 직무·진로가 내 기록에 안 보임: ' + kept.slice(0, 120)); else ok('관심 직무 · 진로 저장 → 내 기록에 표시');
  // 목표를 바꿔 가며 '부족한 요건'의 필수 과제가 길잡이(GOALS)의 필수와 맞는지
  await page.evaluate(() => { location.hash = '#/prep/checklist'; }); await page.waitForTimeout(900);
  const wrong = await page.evaluate(() => {
    const s = document.getElementById('target_company_selector'), out = [];
    const want = { molit_7: ['토익', '한능검'], const_major: [], nat_9: ['한능검'], design_major: [], loc_7: ['토익', '한능검'], seoul_9: ['한능검'], lh_corp: ['토목기사'], ex_corp: ['토목기사', '어학'], korail: [], kwater: [] };
    for (const k in want) {
      s.value = k; s.dispatchEvent(new Event('change', { bubbles: true }));
      const t = window.getMissingRequirementsData().categorizedTasks.filter((x) => x.cat === 'required').map((x) => x.text);
      if (t.length !== want[k].length || !want[k].every((w, i) => t[i].includes(w))) out.push(k + ': ' + t.join(' / ').slice(0, 90));
    }
    return out;
  });
  if (wrong.length) fail('목표별 필수 과제 이상: ' + wrong.join(' | ')); else ok('목표를 바꿔도 필수 과제가 맞음 (10곳)');
  // 내 계획: 별표를 눌러도 목록이 접히지 않아야 함
  await page.evaluate(() => { localStorage.clear(); location.hash = '#/planner'; }); await page.reload(); await page.waitForTimeout(1300);
  const open = await page.evaluate(() => { const b = [...document.querySelectorAll('#plannerChecklistContainer button')].filter((x) => x.querySelector('.fa-star')); b[0].click(); const b2 = [...document.querySelectorAll('#plannerChecklistContainer button')].filter((x) => x.querySelector('.fa-star')); b2[3].click(); return document.getElementById('plannerRoadmapDetails').open; });
  if (!open) fail('별표를 누르면 과제 목록이 접힘'); else ok('별표를 눌러도 과제 목록이 그대로 펼쳐져 있음');
  // 기출 모아보기 문항 수 = 예상문제를 뺀 수
  await page.evaluate(() => { location.hash = '#/learn/practical'; }); await page.waitForTimeout(1000);
  const core = await page.evaluate(() => { window.startPracticalMode('pdf_core'); const n = window.PRACTICAL_EXAM_DB.filter((q) => !q.isExpected).length; return { n, label: +document.getElementById('prac-count-pdf').textContent, card: +((document.getElementById('prac-workspace-card').innerText.match(/1 \/ (\d+)/) || [])[1] || 0) }; });
  if (core.label !== core.n || core.card !== core.n) fail('기출 모아보기 문항 수 이상: ' + JSON.stringify(core)); else ok(`기출 모아보기 ${core.n}문항`);
  if (errors.length) fail('저장 · 과제 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

// [v14.4] 받은 의견으로 고친 것이 되돌아가지 않는지
console.log('[7-6] 힌트 · 안내문 · 잘림');
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '#/learn/calc', { waitUntil: 'load' }); await page.waitForTimeout(1100);
  const hint = await page.evaluate(() => {
    const C = window.cnCalc, bad = [];
    for (const T of C.TYPES) for (let s = 1; s <= 8; s++) C.build({ t: T.id, s }).parts.forEach((p, i) => {
      if (typeof p.ans !== 'number') return;
      for (const m of [2, 0.5, 3, 1 / 3, 6, -1]) {
        const h = C.gradePart(p, String(p.ans * m), T.id, i).hint || '';
        if (/^cpm|^pert|^costslope/.test(T.id) && /H\/|안전율|배수거리|압축/.test(h)) bad.push(T.id + ': ' + h);
        if (/안전율 3/.test(h) && T.id !== 'bearing') bad.push(T.id + ': ' + h);
        if (/배수거리/.test(h) && !/^consol/.test(T.id)) bad.push(T.id + ': ' + h);
      }
    });
    const q = C.build({ t: 'bearing', s: 3 });
    return { bad: bad.slice(0, 3), own: C.gradePart(q.parts[1], String(q.parts[1].ans * 3), 'bearing', 1).hint };
  });
  if (hint.bad.length || !/안전율 3/.test(hint.own)) fail('오답 힌트가 분야와 안 맞음: ' + JSON.stringify(hint)); else ok('오답 힌트가 문제 분야에 맞음 (55유형)');
  const old = await page.evaluate(() => [...document.querySelectorAll('a[href*="paths#action-planner"]')].length);
  await page.goto('about:blank'); await page.goto(BASE + '#/careers/paths#action-planner'); await page.waitForTimeout(900);
  const moved = await page.evaluate(() => [location.hash, !!document.getElementById('action-planner').offsetParent]);
  if (old || moved[0] !== '#/planner' || !moved[1]) fail('계획표 주소 이상: ' + old + ' ' + moved); else ok('계획표 주소 통일 · 예전 주소도 열림');
  await page.evaluate(() => { location.hash = '#/prep/checklist'; }); await page.waitForTimeout(800);
  const legacy = await page.evaluate(() => [...document.querySelectorAll('#spec-checklist select option')].filter((o) => /^⚠️/.test(o.text) && !o.hidden).map((o) => o.text));
  if (legacy.length) fail('옛 기록용 항목이 모두에게 보임: ' + legacy.join(' / ')); else ok('옛 기록용 항목 숨김');
  await page.evaluate(() => window.openQuizModal()); await page.waitForTimeout(300);
  const note = await page.evaluate(() => { const m = (document.getElementById('quiz-intro').innerText.match(/(\d+)~(\d+)번/) || []).slice(1).map(Number); return m; });
  const has = [];
  for (let n = 1; n <= 12; n++) { if (await page.evaluate(() => !!document.getElementById('opt-card-0'))) has.push(n); await page.locator('#opt-card-3').click(); await page.waitForTimeout(120); if (n < 12) { await page.locator('#quiz-next-btn').click(); await page.waitForTimeout(160); } }
  if (has[0] !== note[0] || has[has.length - 1] !== note[1] || has.length !== note[1] - note[0] + 1) fail(`'잘 모르겠어요' 안내가 실제와 다름: 안내 ${note} / 실제 ${has}`); else ok(`'잘 모르겠어요' 안내와 실제 선택지가 같음 (${note[0]}~${note[1]}번)`);
  await ctx.close();
  for (const [w, h] of [[1280, 800], [820, 1180], [375, 812]]) {
    const c2 = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000 });
    const p2 = await c2.newPage(); p2.on('pageerror', (e) => errors.push(String(e)));
    await p2.goto(BASE + '#/learn/practical', { waitUntil: 'load' }); await p2.waitForTimeout(1200);
    await p2.evaluate(() => window.startPracticalMode('today10')); await p2.waitForTimeout(600);
    await p2.locator('#practical-exam-section textarea').first().fill('모르겠다'); await p2.locator('#practical-exam-section button:visible', { hasText: '채점' }).first().click(); await p2.waitForTimeout(600);
    const cut = await p2.evaluate(() => { const b = document.querySelector('.mp-run [data-mp="runstop"]'); if (!b) return '표시 없음'; const r = b.getBoundingClientRect(), z = b.closest('.mp-bar-wrap').getBoundingClientRect(); return r.right > z.right + 0.5 || r.right > innerWidth ? Math.round(r.right - z.right) + 'px' : ''; });
    if (cut) fail(`${w}px: '진행 중' 표시 잘림 ${cut}`); else ok(`${w}px: '진행 중' 표시가 다 보임`);
    if (w < 1000) {
      await p2.evaluate(() => { scrollTo(0, 0); document.getElementById('navToggle').click(); }); await p2.waitForTimeout(300);
      const o1 = await p2.evaluate(() => !document.getElementById('mobileNav').classList.contains('hidden')); await p2.keyboard.press('Escape'); await p2.waitForTimeout(200);
      const o2 = await p2.evaluate(() => !document.getElementById('mobileNav').classList.contains('hidden'));
      if (!o1 || o2) fail(`${w}px: 메뉴가 ESC로 안 닫힘`); else ok(`${w}px: 메뉴 ESC로 닫힘`);
    }
    await c2.close();
  }
  if (errors.length) fail('v14.4 스크립트 오류: ' + errors.join(' | '));
}

// [v15.1] 한국수자원공사 서류 점수 · 앱 안에서 열었을 때
console.log('[7-7] 수자원공사 서류 점수 · 카카오톡 안내');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '#/prep/checklist', { waitUntil: 'load' }); await page.waitForTimeout(1200);
  // 공고 방법: 1,000점 기준으로 바꾸고 버림 → 80점으로 바꾸고 버림 (정수 계산으로 다시 확인)
  const kw = await page.evaluate(() => {
    const K = window.cnKwater, bad = [];
    for (let s = 10; s <= 990; s += 5) if (Math.round(K.lang(s) * 100) !== Math.floor(Math.floor(s * 100000 / 990) * 80 / 1000)) bad.push(s);
    return { bad, ex: K.lang(917.5), need: [0, 10, 20].map((x) => K.need(x)).join(), cert: [K.cert(true, 'both', 'eng_con'), K.cert(false, 'none', 'eng_rail'), K.cert(false, 'none', 'ind_civil')].join() };
  });
  if (kw.bad.length || kw.ex !== 74.14 || kw.need !== '495,375,250' || kw.cert !== '4,0,0') fail('수자원공사 점수 계산 이상: ' + JSON.stringify(kw)); else ok('수자원공사 어학 환산 · 자격증 수 (TOEIC 10~990)');
  const look = () => page.evaluate(() => ({ v: document.getElementById('tier-verdict-badge').innerText, warn: /warning/.test(document.getElementById('tier-verdict-badge').className), chk: document.getElementById('chk_toeic').checked, sp: !document.getElementById('cn-sp-box').hidden, out: document.getElementById('cn-sp-out').innerText }));
  await page.selectOption('#target_company_selector', 'kwater'); await page.waitForTimeout(300); const a0 = await look();
  await page.selectOption('#sel_civil_eng_state', 'certified'); await page.fill('#cn-toeic-score', '850'); await page.waitForTimeout(300); const a1 = await look();
  await page.selectOption('#cn-sp-grade', 'op_ih'); await page.waitForTimeout(300); const a2 = await look();
  await page.selectOption('#cn-sp-grade', ''); await page.fill('#cn-toeic-score', ''); await page.waitForTimeout(300); const a3 = await look();
  if (!/0점 · 40점 미만은 탈락/.test(a0.v) || !a0.warn || !a0.sp || !/78\.68점/.test(a1.v) || a1.warn || !/80\.3점/.test(a2.v) || !/870점/.test(a2.out) || !/서류 10점/.test(a3.v) || a3.chk) fail('수자원공사 진단 화면 이상: ' + JSON.stringify([a0, a1, a2, a3])); else ok('수자원공사 진단: 점수 · 40점 기준 · 지우면 되돌아감');
  await page.selectOption('#target_company_selector', 'ex_corp'); await page.waitForTimeout(300);
  const other = await page.evaluate(() => [document.getElementById('cn-sp-box').hidden, document.getElementById('cn-goal').innerText.includes('도로공사')]);
  if (!other[0] || !other[1]) fail('다른 목표에 수자원공사 등급 칸이 남음'); else ok('다른 목표에서는 등급 칸이 숨음');
  await ctx.close();
  // 접수 마감(1월 14일 14시) 전후
  const at = async (iso) => { const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await c.addInitScript((t) => { const D = Date, off = D.parse(t) - D.now(); window.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(D.now() + off); } static now() { return D.now() + off; } }; }, iso); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(BASE + '#/prep/checklist', { waitUntil: 'load' }); await p.waitForTimeout(1000); await p.selectOption('#target_company_selector', 'kwater'); await p.waitForTimeout(300); const r = await p.evaluate(() => document.getElementById('round-availability-badge').innerText + ' | ' + window.RECRUIT_RULES.kwater.applicationStatus); await c.close(); return r; };
  const d1 = await at('2027-01-14T13:50:00+09:00'), d2 = await at('2027-01-14T14:10:00+09:00'), d3 = await at('2027-03-01T10:00:00+09:00');
  if (!/^접수 2027/.test(d1) || !/접수 마감.*closed/.test(d2) || !/다음 공고 대기.*closed/.test(d3)) fail(`수자원공사 마감 표시 이상: ${d1} / ${d2} / ${d3}`); else ok('수자원공사 접수 마감 뒤에는 마감으로 표시');
  // 카카오톡 안에서는 안내가 나오고, 닫으면 다시 안 나오고, 보통 브라우저에서는 안 나옴
  const UA = 'Mozilla/5.0 (Linux; Android 14; SM-S921N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';
  const shown = (p) => p.evaluate(() => { const e = document.getElementById('cn-inapp-bar'); return !!e && e.offsetParent !== null; });
  for (const [name, ua, want] of [['카카오톡', UA + ';KAKAOTALK 2511320', true], ['네이버 앱', UA + ' NAVER(inapp; search; 2000; 12.14.1)', true], ['크롬', UA.replace('; wv', '').replace('Version/4.0 ', ''), false]]) {
    const c = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, userAgent: ua }); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(BASE + '#/learn/calc', { waitUntil: 'load' }); await p.waitForTimeout(1700);
    const now = await shown(p); let again = false, btn = 0;
    if (now) { btn = await p.evaluate(() => document.querySelectorAll('#cn-inapp-bar [data-ops="inapp-open"]').length); await p.locator('[data-ops="inapp-off"]').tap(); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500); again = await shown(p); }
    if (now !== want || again || btn !== (name === '카카오톡' ? 1 : 0)) fail(`${name}: 앱 안 안내 이상 (보임 ${now}, 닫은 뒤 ${again}, 단추 ${btn})`); else ok(`${name}: ${want ? '안내가 나오고 닫으면 다시 안 나옴' : '안내 없음'}`);
    await c.close();
  }
  if (errors.length) fail('v15.1 스크립트 오류: ' + errors.join(' | '));
}

// [v15.1] 필기 공식·계산 · 전단력도·휨모멘트도 · 도면 그림 · 기술인 등급 · 홈 단계
console.log('[7-8] 필기 공식 · 보 그림 · 도면 · 기술인 등급 · 홈 단계');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  const go = async (h) => { await page.goto(BASE + h, { waitUntil: 'load' }); await page.waitForTimeout(1000); };
  // 필기: 공식마다 30문제를 만들어 보기 4개가 서로 다르고 정답이 하나이며 이상한 값이 없는지
  await go('#/learn/written');
  const wf = await page.evaluate(() => {
    const W = window.cnWritten, bad = []; let n = 0;
    for (const T of W.LIST) for (let s = 1; s <= 30; s++) { const c = W.build({ i: T.id, s: s * 7919 + 13 }); n++; if (c.list.length !== 4 || c.ans < 0 || new Set(c.list.map((x) => x.t)).size !== 4 || c.list.filter((x) => x.ok).length !== 1 || /NaN|undefined|Infinity/.test(c.p.q + c.p.st.join() + c.list.map((x) => x.t + (x.why || '')).join())) bad.push(T.id); }
    return { n, bad: [...new Set(bad)], count: W.count, shown: [...document.querySelectorAll('[data-wf-count]')].map((e) => +e.textContent) };
  });
  if (wf.bad.length || wf.shown.some((x) => x !== wf.count)) fail('필기 문제 이상: ' + JSON.stringify(wf)); else ok(`필기 공식 ${wf.count}개 · ${wf.n}문제 (보기 4개 · 정답 1개 · 화면 숫자 일치)`);
  const wfUI = await page.evaluate(async () => {
    const W = window.cnWritten, S = W._state, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = [];
    const click = async (s) => { const e = document.querySelector(s); if (!e) { out.push('없음 ' + s); return; } e.click(); await wait(40); };
    await click(`[data-wf-opt="${S.cur.ans}"]`); out.push(document.querySelector('.wf-fb.is-ok') ? '' : '정답 표시 없음');
    await click('[data-wf-act="next"]'); const no = (S.cur.ans + 1) % 4, id = S.cur.id; await click(`[data-wf-opt="${no}"]`); out.push(document.querySelector('.wf-fb.is-bad') && document.querySelector('.wf-why') ? '' : '틀린 까닭 없음'); out.push(W.load().w.some((x) => x.i === id) ? '' : '틀린 문제에 안 모임');
    await click('[data-wf-mode="today"]'); for (let i = 0; i < 6; i++) { await click('[data-wf-opt="0"]'); await click('[data-wf-act="next"]'); } out.push(/마쳤어요/.test(document.getElementById('wf-body').innerText) ? '' : '오늘의 6제 마무리 없음');
    await click('[data-wf-tab="card"]'); await click('[data-wf-act="show"]'); await click('[data-wf-act="know"]'); out.push(W.summary().known === 1 ? '' : '외운 공식 저장 안 됨');
    await click('[data-wf-tab="list"]'); out.push(document.querySelectorAll('.wf-list li').length === W.count ? '' : '공식 모음 수 다름');
    window.print = () => {}; await click('[data-wf-act="blank"]'); out.push(document.querySelectorAll('#wf-print .is-blank li').length === W.count ? '' : '빈칸 시험지 수 다름'); window.dispatchEvent(new Event('afterprint')); out.push(document.body.classList.contains('wf-print-mode') ? '인쇄 상태가 남음' : '');
    return out.filter(Boolean);
  });
  if (wfUI.length) fail('필기 화면 이상: ' + wfUI.join(' / ')); else ok('필기 화면: 풀기 · 틀린 까닭 · 오늘의 6제 · 외우기 · 모음 · 인쇄');
  // 보 그림: 평형식과 알려진 공식으로 확인
  await go('#/learn/beam');
  const beam = await page.evaluate(() => {
    const s = window.cnTools.beam.solve, near = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), q = (type, L, w, P, a) => s({ type, L, w, P, a }), bad = [];
    const A = q('simple', 6, 20, 0, 3), B = q('simple', 8, 0, 60, 4), C = q('cant', 3, 10, 20, 3), D = q('fix', 8, 20, 0, 4), E = q('prop', 8, 20, 0, 4);
    if (!near(A.pos.m, 90) || !near(A.RA, 60)) bad.push('단순보 등분포'); if (!near(B.pos.m, 120)) bad.push('단순보 집중'); if (!near(C.MA, 105) || !near(C.RA, 50)) bad.push('캔틸레버'); if (!near(D.MA, 20 * 64 / 12) || !near(D.pos.m, 20 * 64 / 24)) bad.push('양단 고정'); if (!near(E.MA, 160) || !near(E.pos.m, 90) || !near(E.RB, 60)) bad.push('고정–이동');
    for (const t of ['simple', 'cant', 'fix', 'prop']) for (let i = 0; i < 60; i++) { const L = 2 + i % 9, w = (i * 7) % 40, P = (i * 13) % 90, a = L * (i % 11) / 10, r = q(t, L, w, P, a); if (!near(r.RA + r.RB, w * L + P) || Math.abs(r.M(L) + r.MB) > 1e-6 * Math.max(1, w * L * L + P * L)) bad.push(t + ' 평형'); }
    return { bad: [...new Set(bad)], num: document.getElementById('bv-num').innerText, svg: /NaN/.test(document.getElementById('bv-svg').innerHTML) };
  });
  if (beam.bad.length || beam.svg || !/90 kN·m/.test(beam.num)) fail('보 그림 계산 이상: ' + JSON.stringify(beam)); else ok('전단력도·휨모멘트도: 공식값 5가지 · 평형 240가지');
  // 도면 그림
  await go('#/learn/basics');
  const draw = await page.evaluate(() => {
    const T = window.cnTools.draw, bad = [];
    for (const k in T.DR) { T.show(k, 0); const n = document.querySelectorAll('.dr-no').length, box = document.getElementById('dr-svg').getBoundingClientRect(); if (n !== T.DR[k].l.length) bad.push(k + ' 번호 수'); if (/NaN|undefined/.test(document.getElementById('cn-draw').innerHTML)) bad.push(k + ' 값'); document.querySelectorAll('.dr-no').forEach((b) => { const r = b.getBoundingClientRect(); if (r.left < box.left - 3 || r.right > box.right + 3 || r.top < box.top - 3 || r.bottom > box.bottom + 3) bad.push(k + ' ' + b.textContent + '번이 그림 밖'); }); }
    document.getElementById('dr-hf').checked = true; document.getElementById('dr-mm').value = 42; document.getElementById('dr-mm').dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-gl="k"]').click(); const g = [...document.querySelectorAll('.cn-glossary dt')].filter((x) => !x.hidden).length;
    return { bad, out: document.getElementById('dr-out').innerText, g, all: document.querySelectorAll('.cn-glossary dt[data-g]').length };
  });
  if (draw.bad.length || !/4\.2 m/.test(draw.out) || draw.g !== 8 || draw.all !== 50) fail('도면 그림·용어 이상: ' + JSON.stringify(draw)); else ok('도면 그림 4장 · 축척 계산 · 용어 분야');
  // 기술인 등급: 기사 + 4년제 = 50점 초급, 중급 1.59년 · 고급 3.99년 · 특급 10.03년
  await go('#/careers/lifelong');
  const gr = await page.evaluate(() => { const G = window.cnTools.grade; return { y: [55, 65, 75].map((c) => G.yearsTo(30, 20, 1, 0, c).toFixed(2)).join(), none: G.yearsTo(10, 20, 1, 0, 75), lab: [[10, 10, 0], [30, 20, 0], [30, 20, 2], [30, 20, 4], [40, 20, 4], [30, 20, 11]].map(([c, e, y]) => G.gradeIx(G.score(c, e, 1, y, 0))).join(), ui: document.getElementById('gr-out').innerText.replace(/\s+/g, ' ') }; });
  if (gr.y !== '1.59,3.99,10.03' || gr.none !== null && isFinite(gr.none) || gr.lab !== '-1,0,1,2,3,3' || !/초급/.test(gr.ui)) fail('기술인 등급 계산 이상: ' + JSON.stringify(gr)); else ok('기술인 등급 계산');
  // 홈 단계: 고르면 세 가지가 나오고 기억함
  await go('#/');
  const st = await page.evaluate(() => { const bad = []; for (const b of document.querySelectorAll('[data-st]')) { b.click(); const a = [...document.querySelectorAll('#st-out a')]; if (a.length !== 3) bad.push(b.dataset.st); a.forEach((x) => { const id = x.getAttribute('href').split('#')[2]; if (id && !document.getElementById(id)) bad.push(x.getAttribute('href')); }); } return { bad, key: localStorage.getItem('civil_nav_stage') }; });
  if (st.bad.length || st.key !== 'work') fail('홈 단계 이상: ' + JSON.stringify(st)); else ok('홈 단계 5가지 · 연결된 자리 있음');
  if (errors.length) fail('v15.1 새 화면 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

// [v15.2] 오늘의 공부: 하루 분량 · 세 종류 풀기 · 1·3·7일 · 홈
console.log('[7-9] 오늘의 공부 · 다시 온 사람의 홈');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'Asia/Seoul' });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  const T0 = new Date('2027-01-04T09:00:00+09:00').getTime(), day = async (n, h = '#/learn/today') => { await page.clock.setFixedTime(new Date(T0 + n * 864e5)); await page.goto(BASE + h, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(700); };
  await page.clock.install({ time: new Date(T0) });
  // 처음 온 사람: 제목이 보이고 '오늘' 칸은 없음
  await day(0, '#/');
  const h0 = await page.evaluate(() => ({ today: document.getElementById('cn-home-today').hidden, h1: [...document.querySelectorAll('h1')].filter((x) => x.offsetParent).length, faq: [...document.querySelectorAll('.cn-faq-i')].filter((x) => x.offsetParent).length, press: [...document.querySelectorAll('a,button,summary,input')].filter((x) => x.checkVisibility && x.checkVisibility() && x.getClientRects().length).length, h: document.documentElement.scrollHeight }));
  if (!h0.today || h0.h1 !== 1 || h0.faq !== 6 || h0.press > 50) fail('처음 온 사람의 홈 이상: ' + JSON.stringify(h0)); else ok(`처음 온 사람의 홈 (누를 것 ${h0.press}개 · ${(h0.h / 844).toFixed(1)}화면)`);
  // 하루 분량을 끝까지
  await day(0);
  const run = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), q = (s) => document.querySelector(s), get = () => JSON.parse(localStorage.getItem('civil_nav_day')), bad = []; q('[data-td="start"]').click(); await wait(60);
    const L = get().L, kinds = new Set(L.map((x) => x.k)); let wrong = 0; if (L.length !== 12 || kinds.size !== 3 || L[0].k === 'c') bad.push('분량 ' + L.map((x) => x.k).join(''));
    for (let i = 0; i < L.length; i++) {
      const k = L[i].k, S = window.cnToday._state; if (/NaN|undefined/.test(q('#td-body').innerText)) bad.push(i + '번 글자');
      if (k === 'w') { const good = i % 2 === 0, a = S.cur.ans; if (!good) wrong++; q(`[data-td-o="${good ? a : (a + 1) % 4}"]`).click(); if (!q(good ? '.wf-fb.is-ok, .th-say.is-ok' : '.wf-fb.is-bad, .th-say.is-bad')) bad.push(i + '번 채점'); }
      else if (k === 'm') { q('#td-txt').value = '모르겠음'; q('[data-td="show"]').click(); if (!q('.td-ans')) bad.push(i + '번 정답'); const good = i % 2 === 0; if (!good) wrong++; q(`[data-td="${good ? 'yes' : 'no'}"]`).click(); await wait(20); continue; }
      else { S.cur.parts.forEach((p, j) => { q('#td-in-' + j).value = String(+p.ans.toPrecision(7)); }); q('[data-td="check"]').click(); if (!q('.wf-fb.is-ok')) bad.push(i + '번 계산 채점 ' + S.cur.type.id); }
      await wait(20); q('[data-td="next"]').click(); await wait(20);
    }
    const r = window.cnReview.load(); return { bad, wrong, n: Object.keys(r.q).length, log: Object.values(r.log)[0], end: /마쳤어요/.test(q('#td-body').innerText), solved: Object.keys(JSON.parse(localStorage.getItem('civil_nav_prac_progress') || '{}')).length, m: L.filter((x) => x.k === 'm').length };
  });
  if (run.bad.length || run.n !== run.wrong || run.log !== 12 || !run.end || run.solved !== run.m) fail('오늘의 공부 이상: ' + JSON.stringify(run)); else ok(`오늘의 공부 12문제 (필기 · 서술형 · 계산, 틀린 ${run.wrong}개가 다시 볼 목록에)`);
  // 1 → 3 → 7일, 중간에 틀리면 처음부터
  const mk = (id, v) => page.evaluate(([i, o]) => { window.cnReview.mark('w', i, o); const x = window.cnReview.load().q['w:' + i]; return x ? x.n + ' ' + x.d : '빠짐'; }, [id, v]), seq = [];
  const [A, B] = await page.evaluate(() => { const q = window.cnReview.load().q, f = window.cnWritten.LIST.map((x) => x.id).filter((i) => !q['w:' + i]); return [f[0], f[1]]; });
  await day(10); seq.push(await mk(A, false)); await day(11); seq.push(await mk(A, true), await mk(B, false)); await day(14); seq.push(await mk(A, true)); await day(21); seq.push(await mk(A, true), await mk(B, true)); await day(24); seq.push(await mk(B, false));
  if (seq.join() !== '0 2027-01-15,1 2027-01-18,0 2027-01-16,2 2027-01-25,빠짐,1 2027-01-28,0 2027-01-29') fail('다시 보는 날짜 이상: ' + seq.join()); else ok('틀린 문제: 1일 → 3일 → 7일 뒤에 다시, 중간에 틀리면 처음부터');
  // 다시 온 사람의 홈
  await day(25, '#/');
  const h1 = await page.evaluate(async () => { const e = document.getElementById('cn-home-today'), v = (s) => [...document.querySelectorAll(s)].filter((x) => x.offsetParent).length, o = { on: !e.hidden, h1: v('h1'), t: e.innerText, week: e.querySelectorAll('.td-week span').length, faq: v('.cn-faq-i'), press: [...document.querySelectorAll('a,button,summary,input')].filter((x) => x.checkVisibility() && x.getClientRects().length).length, h: document.documentElement.scrollHeight }; document.querySelector('[data-faq-all]').click(); o.all = v('.cn-faq-i'); document.querySelector('[data-td="homego"]').click(); await new Promise((r) => setTimeout(r, 500)); o.hash = location.hash; o.run = !!document.querySelector('#td-body.is-run'); o.rv = JSON.parse(localStorage.getItem('civil_nav_day')).L.filter((x) => x.v).length; return o; });
  if (!h1.on || h1.h1 !== 1 || !/토목기사 제1회 필기/.test(h1.t) || !/다시 볼 때가 된 문제/.test(h1.t) || h1.week !== 7 || h1.faq !== 4 || h1.all < 14 || h1.hash !== '#/learn/today' || !h1.run || !h1.rv || h1.press > 50) fail('다시 온 사람의 홈 이상: ' + JSON.stringify(h1)); else ok(`다시 온 사람의 홈 (누를 것 ${h1.press}개 · ${(h1.h / 844).toFixed(1)}화면) · 시작하기로 바로 풀기`);
  if (errors.length) fail('오늘의 공부 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

// 7-10) 글 모음(guide/) · 채용공고 목록
console.log('[7-10] 글 모음 · 채용공고');
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Asia/Seoul' });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  // 공고 목록은 가짜 자료로 시험
  const kst = (d) => new Date(Date.now() + 9 * 36e5 + d * 864e5).toISOString().slice(0, 10), J = (o) => Object.assign({ id: '1', o: '한국수자원공사', t: '2027년 상반기 신입 채용', f: kst(-2), e: kst(3), r: '대전,충남', h: '정규직', k: '신입', n: 101, u: 'https://example.org/a?b=1&c=2', c: 1 }, o);
  const flat = (i, u, e) => J({ id: '30841' + i, o: '주택관리공단(주)', t: `채용형 인턴 채용공고(주택관리공단 ${u})`, r: '강원', h: '청년인턴(채용형)', k: '신입+경력', n: 2, c: 0, u: '', e: kst(e) });
  const jobs = { v: 1, at: new Date().toISOString(), total: 380, items: [J({ id: '1', t: '지난 공고', e: kst(-1) }), J({ id: '308558', t: '[한국수자원공사] 2027년 상반기 일반직 신입사원 공채', k: '신입+경력', n: 305, u: 'https://www.kwater.or.kr' }), flat(5, '강원지사', 4), flat(6, '강원지사', 4), flat(7, '인천지사', 6),
    J({ id: '308272', o: '한국토지주택공사', t: '2027년 한국토지주택공사(LH) 체험형 청년인턴 신규채용 공고', h: '청년인턴(체험형)', r: '서울,부산,전남광주,경남,제주,강원', n: 780, e: kst(8), c: 0 }), J({ id: '308001', o: '국가철도공단', t: '<b>경력</b> 채용', k: '경력', r: '부산', e: kst(9) }), J({ id: '308354', o: '한국환경공단', t: '한국환경공단 기간제근로자 채용 공고', h: '비정규직', k: '신입+경력', r: '경기', e: kst(9) })] };
  let answer = 200; await ctx.route('https://raw.githubusercontent.com/**', (r) => (answer === 200 ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'text/plain', body: JSON.stringify(jobs) }) : r.fulfill({ status: answer, headers: { 'access-control-allow-origin': '*' }, body: 'x' })));
  // 글: 사이트맵에 적힌 주소가 모두 열리고, 좁은 화면에서 넘치지 않음
  const map = await (await ctx.request.get(BASE + 'sitemap.xml')).text(), urls = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]), site = urls[0], bad = [];
  for (const u of urls.slice(1)) {
    const r = await page.goto(BASE + u.slice(site.length), { waitUntil: 'domcontentloaded' });
    const x = await page.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, h: document.querySelectorAll('h1').length, t: document.title, c: document.querySelector('link[rel=canonical]').href, d: document.querySelector('meta[name=description]').content.length, bad: /undefined|NaN|\[object/.test(document.body.innerText), n: document.body.innerText.length }));
    if (r.status() !== 200 || x.w > 0 || x.h !== 1 || x.c !== u || x.d < 30 || x.bad || x.n < 400) bad.push(u.slice(site.length) + JSON.stringify(x));
  }
  if (urls.length < 25 || bad.length) fail('글 모음 이상: ' + urls.length + ' ' + bad.slice(0, 3).join(' | ')); else ok(`글 모음 ${urls.length - 1}쪽과 사이트맵`);
  // 서술형 글 8쪽: 모든 문항의 제목·답·한 줄 설명이 지금 자료와 같고, 시험 문제 문장은 그대로 싣지 않음
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(600);
  const w8 = await page.evaluate(async () => {
    const sq = (t) => String(t).replace(/\s+/g, ' ').trim(), db = window.PRACTICAL_EXAM_DB; let n = 0, all = '';
    for (const k of ['earthwork', 'tunnel', 'pavement', 'harbor', 'concrete', 'general', 'bridge', 'management']) { const d = new DOMParser().parseFromString(await (await fetch('guide/practical-' + k + '.html')).text(), 'text/html'); n += d.querySelectorAll('.it').length; all += ' ' + sq(d.body.textContent); }
    return { n, db: db.length, miss: db.filter((q) => [q.topic, q.modelAnswer, q.explanation].concat(q.brief ? q.brief.split(/ (?=[②-⑳])/) : []).some((x) => !all.includes(sq(x)))).map((q) => q.rawId), copy: db.filter((q) => sq(q.question).length > 40 && all.includes(sq(q.question))).map((q) => q.rawId) };
  });
  if (w8.n !== w8.db || w8.miss.length || w8.copy.length) fail('서술형 글 이상: ' + JSON.stringify(w8)); else ok(`서술형 글 8쪽 = 지금 자료 (${w8.n}문항)`);
  // 글에서 사이트로: 고른 공식·유형·의견 창이 바로 열림
  const jump = async (h, f) => { await page.goto('about:blank'); await page.goto(BASE + h, { waitUntil: 'load' }); await page.waitForTimeout(900); return page.evaluate(f); };
  const a1 = await jump('#/learn/written?f=ssP', () => window.cnWritten._state.cur && window.cnWritten._state.cur.id), a2 = await jump('#/learn/written?s=4', () => window.cnWritten._state.subj), a3 = await jump('#/learn/calc?t=consol', () => window.cnCalc._state.cur.type.id + ' ' + location.hash), a4 = await jump('#/learn/calc?t=zzz', () => !!window.cnCalc._state.cur), a5 = await jump('#/feedback', () => !document.getElementById('feedback-modal').classList.contains('hidden')), a6 = await jump('#/prep/checklist?goal=kwater', () => new Promise((r) => setTimeout(() => r(document.getElementById('target_company_selector').value + ' ' + location.hash), 600)));
  if (a1 !== 'ssP' || a2 !== 4 || a3 !== 'consol #/learn/calc' || !a4 || !a5 || a6 !== 'kwater #/prep/checklist') fail('글에서 바로 열기 이상: ' + JSON.stringify([a1, a2, a3, a4, a5, a6])); else ok('글에서 고른 공식 · 과목 · 계산 유형 · 목표 기관 · 의견 창 바로 열기');
  // 공고: 홈 한 줄 → 목록 → 고르기
  await page.goto(BASE + '#/', { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500);
  const line = await page.evaluate(() => (document.getElementById('cn-upc-j') || {}).innerText || ''); if (line) await page.click('#cn-upc-j'); await page.waitForTimeout(900);
  const j = await page.evaluate(() => { const b = document.getElementById('cn-jobs'), q = (s) => [...b.querySelectorAll(s)], tx = (x) => x.innerText.replace(/\s+/g, ' '), pick = (v) => { const s = b.querySelector('select'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, o = { top: b.getBoundingClientRect().top, chips: q('[data-jb=kind]').map(tx).join(), li: q('#jb-list > li').map(tx), links: q('#jb-list a').map((x) => x.getAttribute('href').split('/').pop()) };
    b.querySelector('.jb-m summary').click(); o.open = q('.jb-m ul li').map(tx).join('|'); o.w = document.documentElement.scrollWidth - innerWidth;
    pick('전남광주'); o.gj = q('#jb-list > li').map(tx).join('|'); pick(''); q('[data-jb=kind]')[1].click(); o.etc = q('#jb-list > li').map(tx).join('|'); o.tag = q('#jb-list li b b').length; q('[data-jb=kind]')[2].click(); o.all = q('#jb-list > li').length; return o; });
  const good = /건설·토목 공고 3건 ?7일 안에 마감 2건/.test(line.replace(/\s+/g, ' ')) && j.chips === '정규직·인턴 3,계약직·경력 2,전체 5' && j.li.length === 3 && /^D-3 한국수자원공사 · .*까지 토목 ?2027년 상반기 일반직 신입사원 공채 .*정규직 305명 공고 보기 ↗ 내 서류 점수 계산$/.test(j.li[0]) && /주택관리공단 · .*~.* 마감 채용형 인턴 채용공고 3건 .*6명/.test(j.li[1]) && /체험형 청년인턴.*부산.*외 2곳.*780명/.test(j.li[2])
    && j.links[0] === 'recruitview.do?idx=308558' && j.links.length === 5 && /^강원지사 .*\|강원지사 .*\|인천지사 /.test(j.open) && /^D-8 한국토지주택공사/.test(j.gj) && !/\|/.test(j.gj) && /<b>경력<\/b> 채용/.test(j.etc) && /경력만/.test(j.etc) && /기간제근로자/.test(j.etc) && !j.tag && j.all === 5 && j.w <= 0 && j.top >= 0 && j.top < 400;
  if (!good) fail('채용공고 목록 이상: ' + JSON.stringify([line, j])); else ok('채용공고: 홈 한 줄 · 정규직/계약직/지역 고르기 · 비슷한 공고 묶기 · 잡알리오 주소');
  // 목록이 아직 없거나 오래되면 숨김
  const hidden = async () => { await page.evaluate(() => localStorage.removeItem('cn_jobs_cache')); await page.goto(BASE + '#/prep/intel', { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1300); return page.evaluate(() => document.getElementById('cn-jobs').hidden); };
  answer = 404; const n1 = await hidden(); answer = 200; jobs.at = new Date(Date.now() - 12 * 864e5).toISOString(); const n2 = await hidden(); jobs.at = new Date(Date.now() - 3 * 864e5).toISOString(); const n3 = await hidden(), n4 = await page.evaluate(() => document.querySelector('#cn-jobs .cn-upc-chk').innerText);
  if (!n1 || !n2 || n3 || !/3일 전에 모은/.test(n4)) fail('공고가 없을 때·오래됐을 때 이상: ' + JSON.stringify([n1, n2, n3, n4])); else ok('공고가 없으면 숨기고, 오래됐으면 며칠 됐는지 알림');
  // 인터넷이 끊겼을 때: 읽은 글은 그대로, 안 읽은 글은 첫 화면, 홈은 홈
  const sw = await page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready.then(() => new Promise((r) => { if (navigator.serviceWorker.controller) r(true); else navigator.serviceWorker.addEventListener('controllerchange', () => r(true), { once: true }); setTimeout(() => r(!!navigator.serviceWorker.controller), 6000); })));
  if (sw) {
    await page.goto(BASE + 'guide/glossary.html', { waitUntil: 'load' }); await page.waitForTimeout(400); await ctx.setOffline(true);
    const see = async (u) => { try { await page.goto(BASE + u, { waitUntil: 'load' }); await page.waitForTimeout(500); } catch (e) { return String(e).slice(0, 80); } return page.evaluate(() => (document.getElementById('hero-action-hub') ? '홈' : document.querySelector('h1').innerText) + (document.styleSheets.length > 1 ? '' : ' 모양없음')); };
    const o = [await see('guide/glossary.html'), await see('guide/interview.html'), await see('')]; await ctx.setOffline(false);
    if (!/^토목 용어/.test(o[0]) || o[1] !== '홈' || o[2] !== '홈') fail('끊겼을 때 글 모음 이상: ' + JSON.stringify(o)); else ok('인터넷 없이: 읽은 글은 열리고, 홈은 홈 그대로');
  }
  if (errors.length) fail('글 모음·공고 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

// 7-11) 두 창에서 함께 풀기 · 검색 · 휴대폰 첫 화면 · 공식 모양 · 날짜에 맞춰 바뀌는 글
console.log('[7-11] 두 창 · 검색 · 날짜 · 아이콘');
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }), er = [], ask = [];
  await ctx.route('https://cdn.jsdelivr.net/**', (r) => { ask.push(r.request().url()); r.abort(); });
  const jobs = { v: 1, at: new Date().toISOString(), total: 2, items: [{ id: '1', o: "한국환경공단", t: "기간제 '토목' 채용", f: '2027-01-01', e: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), r: '인천', h: '비정규직', k: '신입+경력', n: 2, u: '', c: 1 }, { id: '2', o: '한국토지주택공사', t: '신입 채용', f: '2027-01-01', e: new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10), r: '경남', h: '정규직', k: '신입', n: 9, u: '', c: 1 }] };
  await ctx.route('https://raw.githubusercontent.com/**', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'text/plain', body: JSON.stringify(jobs) }));
  const A = await ctx.newPage(), B2 = await ctx.newPage(); for (const g of [A, B2]) { g.on('pageerror', (e) => er.push(String(e))); await g.goto(BASE, { waitUntil: 'load' }); await g.waitForTimeout(900); }
  // 한쪽에서 남긴 기록을 다른 쪽이 지우지 않음
  const ids = await A.evaluate(() => window.PRACTICAL_EXAM_DB.slice(0, 3).map((q) => q.id)), tg = (g, i) => g.evaluate((x) => window.togglePracticalReviewTag(x), i);
  await tg(A, ids[0]); await tg(B2, ids[1]); await tg(A, ids[2]);
  const kept = await A.evaluate(() => JSON.parse(localStorage.getItem('civil_nav_prac_review_tags') || '[]')); if (ids.some((i) => !kept.includes(i))) fail('두 창에서 풀 때 기록을 잃음: ' + JSON.stringify(kept)); else ok('창 두 개로 풀어도 기록이 모두 남음');
  await B2.close();
  // 홈에서는 수식 프로그램을 받지 않고, 수식이 있는 면접 화면에서 받음. 못 받으면 글자로 보임
  const k0 = ask.filter((u) => /katex\.min\.js/.test(u)).length; await A.evaluate(() => { location.hash = '#/prep/interview'; }); await A.waitForTimeout(1500);
  const k1 = ask.filter((u) => /katex\.min\.js/.test(u)).length, raw = await A.evaluate(() => { const w = document.createTreeWalker(document.getElementById('interview-cheatsheet'), NodeFilter.SHOW_TEXT); let n = 0; while (w.nextNode()) if (/\$[^$\n]{2,}\$|\\frac/.test(w.currentNode.nodeValue)) n++; return n; });
  if (k0 || k1 !== 1 || raw) fail('수식 프로그램 받기 이상: ' + [k0, k1, raw]); else ok('수식 프로그램은 수식이 있는 화면에서만 받음');
  // 쓰는 아이콘이 모두 아이콘 파일에 있음
  const ic = await A.evaluate(async () => { const t = async (u) => (await fetch(u)).text(), css = await t(document.querySelector('link[href*="icons.css"]').href), all = [await t('index.html')].concat(await Promise.all([...document.scripts].map((x) => x.src).filter((x) => x.startsWith(location.origin)).map(t))).join(' '); return [...new Set(all.match(/\bfa-[a-z0-9-]+/g))].filter((n) => !/^fa-(solid|regular)$/.test(n) && !css.includes('.' + n + ':before')); });
  if (ic.length) fail('아이콘 파일에 없는 아이콘 (tools/build_icons.py를 다시 실행하세요): ' + ic.join(', ')); else ok('쓰는 아이콘이 모두 있음');
  // 계산 공식: 분수로 그린 것과 글로 적은 것이 같은 내용
  const fx = await A.evaluate(() => { const n = (h) => h.replace(/<i class="sr-only">루트 <\/i>/g, '√').replace(/<i class="sr-only"> 나누기 <\/i>/g, '/').replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/½/g, '1/2').replace(/→/g, '').replace(/[\s,·×÷/(){}\[\]]/g, ''), C = window.cnCalc; return C.TYPES.filter((t) => !C.FX[t.id] || n(C.FX[t.id].join('')) !== n(t.formula)).map((t) => t.id); });
  if (fx.length) fail('공식 그림과 글이 다름: ' + fx.join(', ')); else ok('계산 공식 55개: 분수 모양 = 글');
  // 한국사능력검정시험: 날짜마다 다음에 볼 수 있는 회차
  const hs = await A.evaluate(() => ['2027-01-02', '2027-01-28', '2027-02-05', '2027-06-01', '2027-08-20'].map((d) => { const h = window.cnHist(d); return h ? (JSON.stringify(h).match(/제(\d+)회/) || [])[1] : ''; }).join());
  if (hs !== '82,82,83,84,85') fail('다음 한능검 회차 이상: ' + hs); else ok('한능검 안내가 날짜에 맞춰 바뀜');
  // 검색 바로 답
  const q = await A.evaluate(() => { const t = (x) => (window.cnQuick(x)[0] || {}).title || '', a = window.cnQuick('환경공단')[0]; return { a: t('개인정보'), b: t('군무원'), c: a.title + '|' + a.action, d: t('광주도시공사'), e: t('농어촌공사'), f: window.cnQuick('토목공사').length, g: t('코레일'), h: t('lh') }; });
  if (!/브라우저에만/.test(q.a) || !/군무원/.test(q.b) || !/^접수 중인 한국환경공단 공고 1건\|quick:jobs:%/.test(q.c) || !/클린아이/.test(q.d) || !/^농어촌공사 채용 기준은 아직/.test(q.e) || q.f || !/^코레일/.test(q.g) || !/^LH/.test(q.h)) fail('검색 바로 답 이상: ' + JSON.stringify(q)); else ok('검색: 기관 이름 · 개인정보 · 군무원');
  await A.evaluate(() => { window.openGlobalSearch(); window.setSearchQuery('환경공단'); document.querySelector('#global-search-results button').click(); }); await A.waitForTimeout(1200);
  const jo = await A.evaluate(() => [location.hash, document.querySelector('#cn-jobs select[data-jb=org]').value, document.querySelectorAll('#jb-list > li').length]); if (jo.join() !== '#/prep/intel#cn-jobs,한국환경공단,1') fail('검색에서 고른 기관만 보이지 않음: ' + jo); else ok('검색에서 고른 기관의 공고만 보임');
  // 처음 온 사람의 오늘의 공부는 고르는 문제부터, 같은 종류가 셋 이어지지 않음
  const first = []; for (let i = 0; i < 4; i++) { await A.evaluate(() => { localStorage.clear(); location.hash = '#/learn/today'; }); await A.reload(); await A.waitForTimeout(600); first.push(await A.evaluate(() => { const b = [...document.querySelectorAll('#td-body button')].find((x) => /시작/.test(x.innerText)); if (b) b.click(); return JSON.parse(localStorage.getItem('civil_nav_day')).L.map((x) => x.k).join(''); })); }
  if (first.some((x) => x[0] !== 'w' || /(.)\1\1/.test(x))) fail('처음 온 사람의 문제 순서 이상: ' + first); else ok('처음 온 사람은 고르는 문제부터');
  if (er.length) fail('스크립트 오류: ' + er.join(' | ')); await ctx.close();
  // 휴대폰: 링크로 바로 들어와도 밀리지 않고, 실기 화면 첫 장에 문제와 답칸이 보임. 검색어가 남으면 알림
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await m.route('https://cdn.jsdelivr.net/**', (r) => r.abort());
  const g = await m.newPage(), e2 = []; g.on('pageerror', (e) => e2.push(String(e)));
  await g.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((x) => { if (!x.hadRecentInput) window.__cls += x.value; })).observe({ type: 'layout-shift', buffered: true }); });
  const cls = []; for (const r of ['#/learn/written', '#/learn/practical', '#/learn/exam', '#/prep/checklist', '#/careers/paths']) { await g.goto('about:blank'); await g.goto(BASE + r, { waitUntil: 'load' }); await g.waitForTimeout(1200); cls.push(await g.evaluate(() => +window.__cls.toFixed(3))); }
  if (cls.some((x) => x > .1)) fail('처음 열 때 화면이 밀림: ' + cls); else ok('링크로 바로 열어도 화면이 밀리지 않음');
  await g.goto('about:blank'); await g.goto(BASE + '#/learn/practical', { waitUntil: 'load' }); await g.waitForTimeout(1000);
  const pr = await g.evaluate(() => { const t = (e) => (e ? Math.round(e.getBoundingClientRect().top) : 9999), a = [...document.querySelectorAll('#practical-exam-section textarea, #practical-exam-section input[type=text]')].filter((x) => x.offsetParent && !/search/.test(x.id)); return { q: t(document.getElementById('practical-question-body-card') || document.querySelector('#practical-exam-section .prac-question-text')), a: a.length ? t(a[0]) : 0, n: a.length, pick: !!document.querySelector('.prac-pick button') }; });
  await g.evaluate(() => window.handlePracticalSearch('도로공사')); await g.waitForTimeout(250); const n1 = await g.evaluate(() => { const x = document.getElementById('prac-search-note'); return [x.hidden, x.innerText.replace(/\s+/g, ' ').trim()]; }); await g.click('#prac-search-note button'); await g.waitForTimeout(250); const n2 = await g.evaluate(() => document.getElementById('prac-search-note').hidden);
  if (!pr.n || pr.a > 800 || !pr.pick || n1[0] || !/‘도로공사’ 검색 결과 1문항만/.test(n1[1]) || !n2) fail('휴대폰 실기 화면 이상: ' + JSON.stringify([pr, n1, n2])); else ok('휴대폰 실기 화면: 첫 장에 답칸이 보이고, 검색 중이면 알림');
  await g.evaluate(() => window.scrollTo(0, 0)); await g.click('#navToggle'); await g.waitForTimeout(350);
  const mn = await g.evaluate(() => { const L = [...document.querySelectorAll('#cn-menu a')]; return { n: L.length, cut: L.filter((x) => x.scrollWidth > x.clientWidth + 1).length, dup: L.length - new Set(L.map((x) => x.getAttribute('href'))).size }; }); if (mn.n < 20 || mn.cut || mn.dup) fail('휴대폰 전체 메뉴 이상: ' + JSON.stringify(mn)); else ok(`휴대폰 전체 메뉴 ${mn.n}개`);
  if (e2.length) fail('휴대폰 스크립트 오류: ' + e2.join(' | ')); await m.close();
}

// [v15.6] 필기 이론 문제 · 받은 의견으로 고친 것 · [v15.7] 여섯 과목
console.log('[7-12] 필기 이론 · 별 3개 · 한글로 쓴 약어');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); await ctx.route('https://cdn.jsdelivr.net/**', (r) => r.abort());
  const g = await ctx.newPage(), er = []; g.on('pageerror', (e) => er.push(String(e))); g.on('dialog', (d) => d.accept());
  const go = async (h, ms = 900) => { await g.goto(BASE + h, { waitUntil: 'load' }); await g.waitForTimeout(ms); };
  await go('#/learn/written?t=wsc16');
  // 자료: 보기 4개와 이유 4개, 겹치는 문제 없음, 첫 보기가 정답, 씨앗이 달라도 정답은 하나
  const th = await g.evaluate(() => {
    const W = window.cnWritten, bad = [], ids = new Set(), qs = new Set(), pos = [0, 0, 0, 0]; let n = 0;
    for (const t of W.TH) {
      if (ids.has(t.id) || qs.has(t.q) || W.LIST.some((x) => x.id === t.id)) bad.push(t.id + ' 겹침'); ids.add(t.id); qs.add(t.q);
      if (!/^(me|su|hy|rc|so|ws|wd|we)[a-g]\d\d$/.test(t.id) || !W.UNIT[t.s] || !W.UNIT[t.s][t.u]) bad.push(t.id + ' 단원'); if (t.o.length !== 4 || new Set(t.o).size !== 4 || t.w.length !== 4 || t.w.some((x) => !/[.)]$/.test(x))) bad.push(t.id + ' 보기나 이유');
      for (let s = 1; s <= 8; s++) { const c = W.build({ i: t.id, s: s * 7919 }); n++; pos[c.ans]++; if (c.list.filter((x) => x.ok).length !== 1 || c.list[c.ans].t !== t.o[0] || c.list[c.ans].why !== t.w[0]) bad.push(t.id + ' 정답'); }
    }
    if (W.TSUBJ.length !== 6 || W.SUBJ.some((_, s) => W.UNIT[s].some((_, u) => W.TH.filter((t) => t.s === s && t.u === u).length < 10))) bad.push('과목이나 단원이 빔');
    return { n, bad: [...new Set(bad)], count: W.TH.length, pos, shown: [...document.querySelectorAll('[data-wf-th]')].map((e) => +e.textContent) };
  });
  if (th.bad.length || th.shown.some((x) => x !== th.count) || Math.min(...th.pos) < th.n * .18) fail('이론 문제 이상: ' + JSON.stringify(th)); else ok(`필기 이론 ${th.count}문항 (보기·이유 4개씩 · 정답 자리 고름 · 화면 숫자 일치)`);
  const ui = await g.evaluate(async () => {
    const W = window.cnWritten, S = W._state, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = [], q = (s) => document.querySelector(s), no = (x, t) => { if (!x) out.push(t); }, click = async (s) => { const e = q(s); if (!e) return out.push('없음 ' + s); e.click(); await wait(40); };
    no(S.cur && S.cur.id === 'wsc16', '주소로 안 열림'); no(q('.wf-top b').textContent === '정수·소독', '답이 되는 이름이 미리 보임');
    await click(`[data-wf-opt="${(S.cur.ans + 1) % 4}"]`); no(/정답은/.test(q('.th-say.is-bad').textContent) && document.querySelectorAll('.is-th small').length === 4, '보기마다 이유가 안 나옴'); no(W.load().w.some((x) => x.i === 'wsc16') && window.cnReview.load().q['w:wsc16'], '틀린 문제에 안 모임');
    await click('[data-wf-mode="twrong"]'); await click(`[data-wf-opt="${S.cur.ans}"]`); no(!W.load().w.some((x) => x.i === 'wsc16'), '다시 맞혀도 안 빠짐');
    const u = q('[data-wf-unit]'); u.value = '2-5'; u.dispatchEvent(new Event('change', { bubbles: true })); await wait(40); no(S.ts === 2 && S.tu === 5 && W.byId[S.cur.id].u === 5, '단원 고르기');
    await click('[data-wf-subj="5"]'); await click('[data-wf-mode="texam"]'); no(S.list.length === 20 && S.list.filter((x) => W.isTh(x.i)).length === 12 && S.list.every((x) => W.byId[x.i].s === 5) && new Set(S.list.map((x) => x.i)).size === 20, '20문항 고르기');
    for (let i = 0; i < 20; i++) { await click(`[data-wf-opt="${i < 9 ? S.cur.ans : (S.cur.ans + 1) % 4}"]`); await click('[data-wf-act="next"]'); } no(/45점.*20문항 가운데 9문항/.test(q('.wf-done-t').textContent) && document.querySelectorAll('.wf-done li').length === 11, '20문항 결과');
    await click('[data-wf-subj="-1"]'); no(document.querySelectorAll('[data-wf-unit] option').length === 37, '단원 수'); await click('[data-wf-mode="texam"]'); const six = [0, 1, 2, 3, 4, 5]; no(S.list.length === 24 && six.every((s) => { const a = S.list.filter((x) => W.byId[x.i].s === s); return a.length === 4 && a.filter((x) => W.isTh(x.i)).length === 2; }), '여섯 과목 24문항 고르기');
    for (let i = 0; i < 24; i++) { await click(`[data-wf-opt="${W.byId[S.cur.id].s === 3 ? (S.cur.ans + 1) % 4 : S.cur.ans}"]`); await click('[data-wf-act="next"]'); } no(/83점.*20문항 정답/.test(q('.wf-done-t').textContent) && document.querySelectorAll('.wf-by span').length === 6 && q('.wf-by .is-low').textContent === '철콘·강구조 0/4' && /평균이 높아도 떨어집니다/.test(q('.wf-done .cn-note').textContent), '과목별 점수');
    await click('[data-wf-subj="0"]'); await click('[data-wf-mode="texam"]'); no(S.list.length === 20 && S.list.filter((x) => W.isTh(x.i)).length === 6, '응용역학 20문항');
    const s = W.summary(); no(s.total === W.LIST.length && s.th.total === W.TH.length && s.done <= s.total && s.th.n > 0, '공식과 이론 기록이 섞임');
    await click('[data-wf-tab="solve"]'); no(!S.cur.th && S.mode === 'mix', '계산 탭에 이론이 나옴'); return out;
  });
  if (ui.length) fail('이론 화면 이상: ' + ui.join(' / ')); else ok('이론 화면: 이유 4개 · 틀린 문제 · 단원 · 20문항 · 여섯 과목 24문항과 과목별 점수 · 계산과 따로');
  const fq = await g.evaluate(() => { window.openGlobalSearch(); window.setSearchQuery('파괴점'); const a = (document.querySelector('#global-search-results strong') || {}).textContent || ''; window.setSearchQuery('icec'); const b = (document.querySelector('#global-search-results strong') || {}).textContent || ''; window.setSearchQuery('측량학'); return [a, b, (document.querySelector('#global-search-results strong') || {}).textContent || '']; }); if (!/필기 이론 · 파괴점/.test(fq[0]) || !/등급/.test(fq[1]) || !/^측량학 이론 문제 \d+문항$/.test(fq[2])) fail('검색 이상: ' + fq); else ok('검색: 이론 문제 · ICEC · 과목 이름');
  // 오늘의 공부(필기만): 여섯 과목이 고르게, 이론도 섞임
  await g.evaluate(() => { localStorage.clear(); localStorage.setItem('civil_nav_review', '{"kind":"w","size":12,"in":1}'); }); await go('#/learn/today'); const td = await g.evaluate(() => { document.querySelector('[data-td="start"]').click(); const W = window.cnWritten, c = [0, 0, 0, 0, 0, 0], L = JSON.parse(localStorage.getItem('civil_nav_day')).L; L.forEach((x) => c[W.byId[x.i].s]++); return [c.join(''), L.filter((x) => W.isTh(x.i)).length]; }); if (td[0] !== '222222' || td[1] !== 6) fail('오늘의 공부 과목 섞기 이상: ' + td); else ok('오늘의 공부: 여섯 과목 두 문제씩, 이론도 섞임');
  // 다른 화면에서 담아도 별은 3개까지
  await g.evaluate(() => localStorage.clear()); await go('#/planner', 1200); const star = []; for (const n of [0, 1, 3]) { star.push(await g.evaluate(async (k) => { const d = window.PLANNER_DATA.con, L = d.p1.concat(d.p2); window.getAllFocusItems().forEach((x) => window.toggleTaskFocus(x.id)); for (let i = 0; i < k; i++) window.toggleTaskFocus(L[i].id); window.pushSeniorPlanToPlanner(); await new Promise((r) => setTimeout(r, 200)); return window.getAllFocusItems().length; }, n)); } if (star.some((x) => x > 3)) fail('별이 3개를 넘음: ' + star); else ok('다른 화면에서 담아도 별은 3개까지');
  // 한글로 쓴 약어 · 예전 기록용 선택지 · 등급 막대 글자
  const k = await g.evaluate(() => { const q = window.PRACTICAL_EXAM_DB.find((x) => x.rawId === 4), a = window.gradeDescAnswer(q, '브이컷').count, b = window.gradeDescAnswer(q, 'V컷').count; return { a, b, old: ['sel_add_license', 'sel_history', 'sel_com'].filter((i) => [...document.getElementById(i).options].some((o) => /need_reselect$/.test(o.value))) }; });
  await g.setViewportSize({ width: 360, height: 780 }); await g.evaluate(() => { location.hash = '#/careers/lifelong'; }); await g.waitForTimeout(700); const tk = await g.evaluate(() => [...document.querySelectorAll('.gr-tk span')].filter((x) => x.offsetHeight > 24).length);
  await g.evaluate(() => { location.hash = '#/learn/practical'; }); await g.waitForTimeout(700); await g.evaluate(() => document.querySelector('.prac-pick button').click()); await g.waitForTimeout(250); const cut = await g.evaluate(() => [...document.querySelectorAll('.prac-toolbar-main button, .mp-bar button')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).length);
  if (!k.a || k.a !== k.b || k.old.length || tk || cut) fail('의견으로 고친 것이 되돌아감: ' + JSON.stringify([k, tk, cut])); else ok('브이컷 = V컷 · 선택지 정리 · 등급 막대 한 줄 · 휴대폰 도구 모두 보임');
  if (er.length) fail('v15.6 스크립트 오류: ' + er.join(' | ')); await ctx.close();
}

// 8) 예외 상황: 손상된 저장 기록 · 문항 데이터 파일 실패 · 없는 주소
console.log('[8] 예외 상황');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('__smoke')) return; sessionStorage.setItem('__smoke', '1');
    const bad = { civil_nav_prac_progress: 'null', civil_nav_recent_views: '"x"', civil_nav_planner_custom: '[null,1]', civil_nav_calc_marks: '{"a":1}', civil_nav_maldda_run: '[1]', civil_nav_firstjob_checks: 'null', civil_nav_written: '{"f":{"ss-p":1},"w":"x","k":[1],"d":3}', civil_nav_grade: '{"c":99,"e":5,"y":"x"}', civil_nav_stage: 'zzz', civil_nav_review: '{"q":{"w:ss-p":3,"x":1,"c:consol":{"n":9,"d":"2027-01-01"}},"log":[1],"size":5}', civil_nav_day: '{"t":1,"L":[null]}', civil_nav_examplan: '{"kind":"p"}' };
    for (const k in bad) localStorage.setItem(k, bad[k]);
  });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE); await page.waitForTimeout(1000);
  for (const r of ['#/learn/practical', '#/learn/calc', '#/planner', '#/planner/firstjob', '#/', '#/nope-route']) {
    await page.evaluate((h) => { location.hash = h; }, r); await page.waitForTimeout(400);
  }
  if (errors.length) fail('손상된 저장 기록에서 오류: ' + errors.slice(0, 3).join(' | ')); else ok('손상된 저장 기록에도 오류 없음');
  const h = await page.evaluate(() => location.hash);
  if (h !== '#/') fail('없는 주소가 홈으로 가지 않음: ' + h); else ok('없는 주소 → 홈');
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route('**/data/practical-db.js*', (r) => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(BASE + '#/learn/practical'); await page.waitForTimeout(1500);
  const shown = await page.evaluate(() => !!document.getElementById('cn-data-missing'));
  if (!shown || errors.length) fail(`문항 데이터 실패 시: 안내=${shown}, 오류=${errors.slice(0, 2).join(' | ')}`); else ok('문항 데이터를 못 받으면 안내 표시');
  await ctx.close();
}

await browser.close();
console.log(failures.length ? `\n실패 ${failures.length}건` : '\n모든 점검 통과');
process.exit(failures.length ? 1 : 0);
