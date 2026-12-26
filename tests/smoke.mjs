// Civil Navigator 자동 점검 — 모든 화면을 열고, 채점기·계산문제·말따먹기 도구·모바일 레이아웃(글자 크기·스크롤 시 메뉴 숨김 포함)·화면 이동·예외 상황을 확인합니다.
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
  if (fixed[0] !== '#/learn/practical' || !fixed[1].trim()) fail(`없는 하위 주소 처리 이상: ${fixed}`); else ok('없는 하위 주소 → 첫 화면 주소로 바로잡음');
  await page.evaluate(() => { location.hash = '#/careers/bridge_struct'; }); await page.waitForTimeout(800);
  const crumb = await page.evaluate(() => document.getElementById('global-breadcrumb-nav').innerText.replace(/\s+/g, ' '));
  if (!/진로 비교/.test(crumb) || !/8대 설계 직무/.test(crumb)) fail('직무 상세 이동 경로: ' + crumb); else ok('직무 상세 이동 경로 = 상단 탭 이름');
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
