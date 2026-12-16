// Civil Navigator 자동 점검 — 모든 화면을 열고, 채점기·계산문제·말따먹기 도구·모바일 레이아웃·화면 이동·예외 상황을 확인합니다.
// 실행: (다른 창에서) python3 -m http.server 8080   →   node tests/smoke.mjs
// 환경변수: BASE_URL(기본 http://localhost:8080/), CHROME_PATH(설치된 크롬을 쓸 때)
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:8080/';
const ROUTES = ['#/', '#/learn/practical', '#/learn/calc', '#/learn/exam', '#/learn/basics', '#/learn/course', '#/learn/beam',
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
    await s.ctx.close();
  }
  if (over.length) fail('가로로 넘치는 화면: ' + over.join(', ')); else ok('모든 화면 가로 넘침 없음 (390px·360px)');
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
  if (errors.length) fail('화면 이동 스크립트 오류: ' + errors.join(' | '));
  await ctx.close();
}

// 8) 예외 상황: 손상된 저장 기록 · 문항 데이터 파일 실패 · 없는 주소
console.log('[8] 예외 상황');
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('__smoke')) return; sessionStorage.setItem('__smoke', '1');
    const bad = { civil_nav_prac_progress: 'null', civil_nav_recent_views: '"x"', civil_nav_planner_custom: '[null,1]', civil_nav_calc_marks: '{"a":1}', civil_nav_maldda_run: '[1]', civil_nav_firstjob_checks: 'null' };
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
