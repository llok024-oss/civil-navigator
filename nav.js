/* ===== 정보 탐색 편의: 최근 본 화면 · 홈 검색 · 화면 목차 · 맨 위로 · 링크 복사 · 모바일 표 카드화 ===== */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RECENT = 'civil_nav_recent_views';
  const load = (k, d) => { try { return window.cnKind(JSON.parse(localStorage.getItem(k)), d); } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const toast = (m) => { if (typeof window.showQuickToast === 'function') window.showQuickToast(m); };
  const routeOf = (h) => { h = (h || '#/').split('?')[0]; const p = h.split('#'); return '#' + (p[1] || '/'); };

  // ---------- 최근 본 화면 ----------
  // [v13.5] 글자 크기 (휴대폰): 작게/보통/크게 — 이 기기에만 저장
  (function () {
    const KEY = 'cn_font_scale';
    let cur = 'm';
    try { cur = localStorage.getItem(KEY) || 'm'; } catch (e) {}
    function apply(v) {
      const root = document.documentElement;
      if (v === 's' || v === 'l') root.setAttribute('data-cn-fs', v); else { root.removeAttribute('data-cn-fs'); v = 'm'; }
      document.querySelectorAll('.cn-fs-row [data-fs]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fs === v ? 'true' : 'false'));
    }
    apply(cur);
    document.addEventListener('DOMContentLoaded', () => apply(cur));
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('.cn-fs-row [data-fs]'); if (!b) return;
      cur = b.dataset.fs; try { localStorage.setItem(KEY, cur); } catch (x) {}
      apply(cur);
    });
  })();

  // [v13.5] 휴대폰·태블릿: 아래로 읽을 때는 상단 메뉴·떠 있는 버튼을 숨기고, 위로 올리거나 맨 위에 오면 다시 보여 줌.
  //         글을 입력하는 동안(키보드가 올라온 동안)에도 숨겨서 입력칸과 버튼이 더 많이 보이게 함
  (function () {
    const root = document.documentElement;
    const mq = window.matchMedia('(max-width: 1023.98px)');
    let lastY = window.scrollY, acc = 0, typing = false, idleT = 0;
    const menuOpen = () => { const t = $('navToggle'); return !!(t && t.getAttribute('aria-expanded') === 'true'); };
    const set = (off) => root.classList.toggle('cn-bars-off', !!off && !menuOpen());
    window.addEventListener('scroll', () => {
      const y = window.scrollY, dy = y - lastY; lastY = y;
      if (!mq.matches) { if (root.classList.contains('cn-bars-off')) set(false); return; }
      clearTimeout(idleT);
      if (dy < 0 || y < 80) root.classList.remove('cn-fab-idle');
      if (y >= 80) idleT = setTimeout(() => root.classList.add('cn-fab-idle'), 2500);
      if (y < 80) { acc = 0; if (!typing) set(false); return; }
      if ((dy > 0 && acc < 0) || (dy < 0 && acc > 0)) acc = 0;
      acc += dy;
      if (acc > 24) set(true);
      else if (acc < -24 && !typing) set(false);
    }, { passive: true });
    const isField = (el) => !!(el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]), textarea, [contenteditable="true"]') && !el.closest('[role=dialog]') && !el.closest('header'));
    document.addEventListener('focusin', (e) => { if (mq.matches && isField(e.target)) { typing = true; set(true); } });
    document.addEventListener('focusout', (e) => { if (isField(e.target)) typing = false; });
    window.addEventListener('hashchange', () => { typing = false; acc = 0; clearTimeout(idleT); root.classList.remove('cn-fab-idle'); set(false); });
  })();

  // [v13.4] 주소 → 화면 이름 (하위 탭 표 기준). 표에 없는 화면은 빈 문자열
  function routeLabel(r) {
    const cfg = window.SUBPILL_CONFIG || {};
    for (const k in cfg) { const hit = (cfg[k] || []).find(x => x && x.hash === r); if (hit && hit.title) return hit.title; }
    const top = r.match(/^#\/(learn|careers|prep)$/);   // 상위 메뉴 주소는 첫 하위 탭 화면이 열림
    if (top && cfg[top[1]] && cfg[top[1]][0]) return cfg[top[1]][0].title;
    return '';
  }
  window.cnRouteLabel = routeLabel;
  function knownTitles() { const s = new Set(); const cfg = window.SUBPILL_CONFIG || {}; for (const k in cfg) (cfg[k] || []).forEach(x => { if (x && x.title) s.add(x.title); }); return s; }
  function recordRecent() {
    const r = routeOf(location.hash);
    if (r === '#/' || r === '#' || r.indexOf('#/all') === 0) return;
    setTimeout(() => {
      if (routeOf(location.hash) !== r) return;   // 0.4초 안에 다른 화면으로 넘어갔으면 저장 안 함 (라벨이 다음 화면 것으로 밀리던 문제)
      const cur = $('breadcrumb-current');
      const label = (routeLabel(r) || (cur && cur.textContent) || r).replace(/\s+/g, ' ').trim();
      let arr = load(RECENT, []).filter(x => x && x.h !== r);
      arr.unshift({ h: r, l: label, t: Date.now() });
      save(RECENT, arr.slice(0, 8));
      renderRecent();
    }, 400);
  }
  function renderRecent() {
    const el = $('cn-recent'); if (!el) return;
    const arr = load(RECENT, []);
    if (!arr.length) { el.hidden = true; return; }
    el.hidden = false;
    // 예전 버전에서 어긋나게 저장된 라벨 바로잡기: 표에 있는 화면은 표 이름으로,
    // 표에 없는 화면(직무 상세·단순보 등)이 다른 화면 이름으로 저장돼 있으면 숨김. 홈('홈' 라벨)으로 잘못 남은 기록도 숨김
    const titles = knownTitles();
    el.querySelector('.cn-recent-list').innerHTML = arr.filter(x => x && x.h)
      .map(x => { const t = routeLabel(x.h); return { h: x.h, l: t || (titles.has(x.l) ? '' : x.l) }; })
      .filter(x => x.l && x.l !== '홈').slice(0, 4)
      .map(x => `<a class="cn-chip" href="${esc(x.h)}">${esc(x.l)}</a>`).join('');
  }

  // ---------- [v13.2] 홈 '바로 시작': 푼 기록이 있으면 '이어 풀기 n/315' ----------
  function renderQuickStart() {
    const a = $('cn-qs-prac'); if (!a) return;
    const prog = load('civil_nav_prac_progress', {});
    const solved = Object.keys(prog).filter(k => prog[k] && prog[k].solved).length;
    const total = (window.PRACTICAL_EXAM_DB || []).length || 315;
    const b = a.querySelector('b'), sub = $('cn-qs-prac-sub');
    if (solved > 0) { b.textContent = '이어 풀기'; sub.textContent = solved + ' / ' + total + '문항'; }
    else { b.textContent = '실기 문제'; sub.textContent = total + '문항'; }
  }
  window.addEventListener('hashchange', () => { const h = location.hash; if (!h || h === '#/' || h === '#') renderQuickStart(); });
  document.addEventListener('DOMContentLoaded', renderQuickStart);

  // ---------- [v15.1] 홈 '지금 어느 단계인가요?': 단계마다 먼저 볼 것 3가지 ----------
  const SKEY = 'civil_nav_stage';
  const STAGE = {
    new: [['입학 전에 챙길 것', '수학·물리 복습, 계산기와 노트북 고르기', '#/learn/basics#cn-fresh'], ['그림으로 보는 도면', '도로·옹벽·교량 도면을 번호로 읽기', '#/learn/basics#cn-draw-h'], ['4년 동안 배우는 과목', '학년별 과목과 이어지는 일', '#/learn/basics']],
    mid: [['전단력도·휨모멘트도', '하중을 끌어 옮기면 그림이 바로 바뀜', '#/learn/beam#beam-viz'], ['필기 공식 외우기', '6과목 공식을 카드와 계산문제로', '#/learn/written', 'wf:card'], ['진로 비교', '설계사·시공사·공기업·공무원', '#/careers/paths']],
    exam: [['오늘의 공부', '오늘 풀 문제만 골라 두고, 틀린 것은 다시', '#/learn/today'], ['실기 서술형', '315문항을 나눠서 외우기', '#/learn/practical'], ['시험일까지 공부 계획', '하루에 몇 문항씩 풀지 계산', '#/learn/exam#cn-examplan']],
    job: [['채용요건 진단', '기관마다 필요한 점수와 남은 것', '#/prep/checklist'], ['자소서·NCS·채용 달력', '쓰는 순서와 1년 채용 흐름', '#/prep/docs'], ['면접 말하기 연습', '질문을 뽑아 시간을 재며 연습', '#/prep/interview#cn-talk']],
    work: [['건설기술인 등급 계산', '다음 등급까지 남은 경력', '#/careers/lifelong#cn-grade-box'], ['기술사 시험', '응시자격과 시험 방식', '#/careers/lifelong#cn-pe'], ['연차별로 쌓을 경험', '1·3·5·10년 차에 할 일', '#/careers/lifelong#cn-years']]
  };
  function renderStage(k) {
    const out = $('st-out'); if (!out) return; const l = STAGE[k];
    document.querySelectorAll('[data-st]').forEach((b) => { const on = b.dataset.st === k; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    out.innerHTML = l ? l.map(([t, d, hr, act]) => `<a href="${hr}"${act ? ` data-st-act="${act}"` : ''}><b>${t}</b><small>${d}</small></a>`).join('') : '<p class="st-hint">단계를 고르면 먼저 볼 것 세 가지가 나옵니다.</p>';
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-st],[data-st-act]'); if (!b) return;
    if (b.dataset.stAct) { if (e.ctrlKey || e.metaKey || e.shiftKey || typeof window.cnQuickAct !== 'function') return; e.preventDefault(); window.cnQuickAct(b.dataset.stAct, b.getAttribute('href')); return; }
    const k = b.classList.contains('is-on') ? '' : b.dataset.st; try { if (k) localStorage.setItem(SKEY, k); else localStorage.removeItem(SKEY); } catch (x) {} renderStage(k);
  });
  // [v15.2] 다시 온 사람에게는 단계 고르기를 접어 두고, 질문은 여섯 개만 먼저 보임
  function stageTg() { const s = document.querySelector('.st'), t = s && s.querySelector('[data-st-open]'); if (!t) return; const on = s.classList.contains('is-open'), k = !!s.querySelector('[data-st].is-on'); t.textContent = on ? '접기' : k ? '바꾸기' : '고르기'; t.setAttribute('aria-expanded', on);
    const h = $('st-h'), nm = s.querySelector('[data-st].is-on'); if (h) h.textContent = nm && !on && document.documentElement.classList.contains('cn-back') ? '지금 단계: ' + nm.textContent : '지금 어느 단계인가요?'; s.classList.toggle('is-exam', !!nm && nm.dataset.st === 'exam'); }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-st-open],[data-faq-all],[data-st]'); if (!b) return;
    if (b.dataset.faqAll !== undefined) { const f = b.closest('.cn-faq'), on = f.classList.toggle('is-all'); b.setAttribute('aria-expanded', on); b.textContent = on ? '질문 접기' : '질문 더 보기'; return; }
    if (b.dataset.stOpen !== undefined) b.closest('.st').classList.toggle('is-open'); stageTg();
  });
  window.addEventListener('hashchange', () => setTimeout(stageTg, 30)); document.addEventListener('DOMContentLoaded', () => { setTimeout(stageTg, 30); if (window.innerWidth < 768) document.querySelectorAll('.hm-g').forEach((d) => { d.open = false; }); });
  document.addEventListener('DOMContentLoaded', () => { let k = ''; try { k = localStorage.getItem(SKEY) || ''; } catch (x) {} if (STAGE[k]) renderStage(k); });

  // ---------- [v13.2] 뒤로가기로 돌아오면 읽던 위치로 (Navigation API를 지원하는 브라우저) ----------
  (function () {
    if (!('navigation' in window) || !window.navigation.addEventListener) return;
    const pos = {}; let traverse = false;
    let t = 0;
    window.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { pos[location.hash] = scrollY; }, 120); }, { passive: true });
    window.navigation.addEventListener('navigate', (e) => { traverse = e.navigationType === 'traverse'; if (!traverse) pos[location.hash] = scrollY; });
    window.addEventListener('hashchange', () => {
      if (!traverse) return; traverse = false;
      const y = pos[location.hash]; if (!y) return;
      setTimeout(() => requestAnimationFrame(() => window.scrollTo({ top: y, left: 0, behavior: 'auto' })), 80);
    });
  })();

  // ---------- 홈 검색 ----------
  window.cnHomeSearch = function (q) {
    q = (q || '').trim();
    if (typeof window.openGlobalSearch === 'function') window.openGlobalSearch();
    setTimeout(() => { if (q && typeof window.setSearchQuery === 'function') window.setSearchQuery(q); }, 80);
  };

  // ---------- 화면 목차 ----------
  const SKIP = new Set(['today-section', 'practical-exam-section', 'calc-practice-section', 'written-section', 'closing-cta-section', 'dept-detail-view', 'beam-detail-view']);
  let items = [], activeId = '';
  const short = (t) => { t = t.replace(/\s+/g, ' ').trim(); return t.length > 24 ? t.slice(0, 23) + '…' : t; };
  function visibleSections() { return [...document.querySelectorAll('section[id]')].filter(s => !s.classList.contains('hidden') && s.offsetHeight > 0); }
  function stickyTop() {
    const hdr = document.querySelector('header');
    let top = hdr ? hdr.getBoundingClientRect().height : 64;
    const tab = $('main-tab-nav');
    if (tab && getComputedStyle(tab).display !== 'none' && !tab.classList.contains('hidden')) top += tab.getBoundingClientRect().height;
    return Math.round(top);
  }
  function buildToc() {
    const bar = $('cn-toc'); if (!bar) return;
    const h = location.hash || '#/';
    const secs = visibleSections();
    items = [];
    if (secs.length === 1 && !SKIP.has(secs[0].id) && h.indexOf('#/all') !== 0) {
      const sec = secs[0];
      let heads = [...sec.querySelectorAll('h2, h3')].filter(x => x.offsetParent && !x.hasAttribute('data-toc-off') && !x.closest('details:not([open])') && !x.closest('[role=dialog]') && x.textContent.trim().length > 1);
      const h2 = heads.filter(x => x.tagName === 'H2');
      if (h2.length >= 3) heads = h2;
      heads = heads.slice(0, 16);
      if (heads.length >= 3) {
        heads.forEach((x, i) => { if (!x.id) x.id = 'cn-h-' + sec.id + '-' + i; });
        items = heads;
      }
    }
    if (!items.length) { bar.hidden = true; bar.querySelector('.cn-toc-list').innerHTML = ''; updateFab(); return; }
    bar.querySelector('.cn-toc-list').innerHTML = items.map(x => `<button type="button" class="cn-toc-chip" data-toc="${x.id}">${esc(short(x.textContent))}</button>`).join('');
    bar.hidden = false;
    bar.style.top = stickyTop() + 'px';
    spy(); updateFab();
  }
  function spy() {
    if (!items.length) return;
    const off = stickyTop() + 60;
    let cur = items[0].id;
    for (const x of items) { if (x.getBoundingClientRect().top - off <= 0) cur = x.id; else break; }
    if (cur === activeId) return;
    activeId = cur;
    const bar = $('cn-toc'); if (!bar) return;
    bar.querySelectorAll('.cn-toc-chip').forEach(b => {
      const on = b.dataset.toc === cur; b.classList.toggle('is-on', on);
      if (on) { const list = b.parentElement; const r = b.getBoundingClientRect(), lr = list.getBoundingClientRect(); if (r.left < lr.left || r.right > lr.right) list.scrollTo({ left: list.scrollLeft + r.left - lr.left - 24, behavior: 'smooth' }); }
    });
  }
  function jump(id) { if (typeof window.scrollToSubSection === 'function') window.scrollToSubSection(id, 'smooth'); closeSheet(); }

  // ---------- 링크 복사 ----------
  function copyLink() {
    let r = routeOf(location.hash);
    if (activeId && items.length && window.scrollY > 200) r += '#' + activeId;
    const url = location.href.split('#')[0] + r;
    const done = () => toast('이 화면 링크를 복사했어요. 붙여넣어 공유하세요.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => fallback(url, done));
    else fallback(url, done);
  }
  function fallback(text, done) { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('복사하지 못했어요. 주소창의 주소를 복사하세요.'); } t.remove(); }

  // ---------- 떠 있는 버튼 · 목차 시트 ----------
  function updateFab() {
    const fab = $('cn-fab'); if (!fab) return;
    const y = window.scrollY;
    const anyModal = [...document.querySelectorAll('[role=dialog]')].some(m => !m.classList.contains('hidden') && m.offsetParent !== null);
    fab.querySelector('[data-fab=top]').hidden = y < 700;
    fab.querySelector('[data-fab=toc]').hidden = !(items.length && window.innerWidth < 1024 && y > 300);
    fab.hidden = anyModal || (fab.querySelector('[data-fab=top]').hidden && fab.querySelector('[data-fab=toc]').hidden);
  }
  function openSheet() {
    const sh = $('cn-toc-sheet'); if (!sh || !items.length) return;
    sh.querySelector('.cn-sheet-list').innerHTML = items.map(x => `<button type="button" class="cn-sheet-item${x.id === activeId ? ' is-on' : ''}" data-toc="${x.id}">${esc(x.textContent.replace(/\s+/g, ' ').trim())}</button>`).join('');
    sh.hidden = false; const f = sh.querySelector('.cn-sheet-item.is-on') || sh.querySelector('.cn-sheet-item'); if (f) f.focus();
  }
  function closeSheet() { const sh = $('cn-toc-sheet'); if (sh) sh.hidden = true; }

  // ---------- 모바일 표 카드화 ----------
  function stackTables() {
    document.querySelectorAll('section table, #comparison-table-wrapper table').forEach(t => {
      if (t.dataset.cnStack || t.classList.contains('cn-calc-table')) return;
      const headRow = t.tHead ? t.tHead.rows[0] : (t.rows[0] && t.rows[0].querySelector('th') ? t.rows[0] : null);
      if (!headRow) return;
      const labels = [...headRow.cells].map(c => c.textContent.replace(/\s+/g, ' ').trim());
      if (labels.length < 3) return;
      headRow.classList.add('cn-stack-head');
      [...t.rows].forEach(r => { if (r === headRow) return; let ci = 0; [...r.cells].forEach(c => { c.setAttribute('data-label', labels[ci] || ''); ci += c.colSpan || 1; }); });
      t.classList.add('cn-stack'); t.dataset.cnStack = '1';
      const wrap = t.parentElement;
      if (wrap) [...wrap.children].forEach(ch => { if (ch !== t && /좌우로 스크롤/.test(ch.textContent || '')) ch.classList.add('cn-swipe-hint'); });
    });
  }

  // ---------- [v13.7] 휴대폰: 긴 상자 접기 · 비교표 기관별 접기 · 진단 결과 요약 막대 ----------
  const foldBtn = (open) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cn-fold-b'; b.setAttribute('aria-expanded', String(open)); b.textContent = open ? '접기' : '펼치기'; return b; };
  function setFold(box, b, open) { box.classList.toggle('is-open', open); b.setAttribute('aria-expanded', String(open)); b.textContent = open ? '접기' : '펼치기'; if (b.dataset.n) b.setAttribute('aria-label', b.textContent + ': ' + b.dataset.n); }
  // 접힌 상자를 열고 싶을 때 (바로가기 버튼 등)
  window.cnOpenFold = (id) => { const box = $(id); if (!box) return; const b = box.querySelector('.cn-fold-b'); if (b && !box.classList.contains('is-open')) setFold(box, b, true); };
  // [v14.0] 바로가기·검색으로 온 자리가 접혀 있으면 펼침 (휴대폰 접기 상자, 비교표 행, 진로 비교표, 접이식 글)
  window.cnReveal = (el) => {
    if (!el) return; buildFolds();
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      if (p.tagName === 'DETAILS') p.open = true;
      const b = (p.matches('[data-cn-fold], .cn-fold-row')) ? p.querySelector('.cn-fold-b') : null;
      if (b && !p.classList.contains('is-open')) setFold(p, b, true);
    }
    const qa = el.closest('.qa-item'), qb = qa && qa.querySelector('button[aria-expanded="false"]');
    if (qb && typeof window.toggleQA === 'function') window.toggleQA(qb);
    const t = $('comparison-table-wrapper');
    if (t && t.classList.contains('hidden') && (t.contains(el) || el.id === 'cn-life-table') && typeof window.toggleComparisonTable === 'function') window.toggleComparisonTable();
  };
  function buildFolds() {
    document.querySelectorAll('[data-cn-fold]').forEach(box => {
      if (box.dataset.cnFoldOn) return; const head = box.querySelector('[data-cn-fh]'); if (!head) return;
      box.dataset.cnFoldOn = '1'; let n = head.nextElementSibling; while (n) { n.classList.add('cn-fold-body'); n = n.nextElementSibling; }
      const b = foldBtn(false); b.dataset.n = ((head.matches('h3,h4') ? head : head.querySelector('h3,h4')) || head).textContent.trim(); b.setAttribute('aria-label', '펼치기: ' + b.dataset.n);
      b.addEventListener('click', () => setFold(box, b, !box.classList.contains('is-open')));
      head.insertAdjacentElement('afterend', b);
    });
    const t = $('hire-compare-table');
    if (t && !t.dataset.cnFoldOn && t.tBodies[0]) {
      t.dataset.cnFoldOn = '1';
      [...t.tBodies[0].rows].forEach(r => { const c = r.cells[0], b = foldBtn(false); b.dataset.n = (c.querySelector('p') || c).textContent.trim(); b.setAttribute('aria-label', '펼치기: ' + b.dataset.n); r.classList.add('cn-fold-row'); b.addEventListener('click', () => setFold(r, b, !r.classList.contains('is-open'))); c.appendChild(b); });
    }
  }
  function updateSpecBar() {
    const bar = $('cn-spec-bar'); if (!bar) return;
    const inp = $('spec-input-section'), res = $('recruitment-eligibility-checker');
    let on = false;
    if (window.innerWidth < 768 && inp && res && inp.offsetParent && res.offsetParent) { const H = window.innerHeight; on = inp.getBoundingClientRect().top < H * 0.7 && res.getBoundingClientRect().top > H * 0.85; }
    bar.hidden = !on; document.documentElement.classList.toggle('cn-has-specbar', on);
    if (!on) return;
    const sel = $('target_company_selector'), v = $('tier-verdict-badge');
    $('cn-spec-bar-n').textContent = sel && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent.split('—')[0].trim() : '';
    $('cn-spec-bar-v').textContent = v ? v.textContent.trim() : '';
  }
  document.addEventListener('change', () => setTimeout(updateSpecBar, 60));
  document.addEventListener('click', (e) => { if (e.target.id === 'cn-spec-bar-b') { const r = $('recruitment-eligibility-checker'); if (r) r.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } });

  // ---------- 연결 ----------
  let raf = 0;
  function onScroll() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; spy(); updateFab(); updateSpecBar(); }); }
  // [v14.0] 휴대폰: 짧은 분류 표시(공기업, BIM/토공 …)가 좁은 칸에서 세로로 쪼개지지 않게
  function keepBadges() {
    if (window.innerWidth >= 640) return;
    document.querySelectorAll('main span[class*="rounded"][class*="px-"]:not(.cn-nw)').forEach(s => { if (s.offsetParent && !s.firstElementChild && s.textContent.trim().length <= 12) s.classList.add('cn-nw'); });
  }
  function refresh() { buildFolds(); buildToc(); stackTables(); updateSpecBar(); keepBadges(); }
  // ---------- [v15.5] 휴대폰 메뉴(≡): 모든 화면을 네 묶음으로. 이름은 위쪽 탭(SUBPILL_CONFIG)과 같음 ----------
  const MENU = [['learn', '기사 공부'], ['careers', '진로 비교'], ['prep', '취업 준비'], ['planner', '내 계획']];
  function buildMenu() {
    const box = $('cn-menu'), C = window.SUBPILL_CONFIG; if (!box || !C) return; const h = (location.hash || '').split('?')[0];
    const plain = (t) => esc(t.replace(/^[^가-힣A-Za-z0-9]+/, ''));
    box.innerHTML = MENU.map(([k, t]) => `<div class="cn-mn-g" role="group" aria-label="${t}"><p>${t}</p><div>${C[k].map((x) => `<a href="${x.hash}"${h === x.hash ? ' aria-current="page"' : ''}>${plain(x.label)}</a>`).join('')}${k === 'careers' ? '<button type="button" onclick="openQuizModal()">나에게 맞는 진로 찾기</button>' : ''}</div></div>`).join('')
      + '<a class="cn-mn-all" href="guide/">공식·기출·일정을 글로 읽고 인쇄하기</a>';
  }
  document.addEventListener('DOMContentLoaded', buildMenu); window.addEventListener('hashchange', buildMenu);
  let rt = 0;
  function onRoute() { closeSheet(); activeId = ''; refresh(); clearTimeout(rt); rt = setTimeout(refresh, 450); recordRecent(); }   // 바로 한 번(화면이 뒤늦게 움직이지 않게), 늦게 그려지는 칸을 위해 잠시 뒤 한 번 더
  let tgl = 0;
  document.addEventListener('toggle', (e) => { if (e.target.tagName === 'DETAILS') { clearTimeout(tgl); tgl = setTimeout(buildToc, 120); } }, true);
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-toc]'); if (c) { jump(c.dataset.toc); return; }
    const f = e.target.closest('[data-fab]');
    if (f) { if (f.dataset.fab === 'top') window.scrollTo({ top: 0, behavior: 'smooth' }); else openSheet(); return; }
    if (e.target.closest('[data-cn-copylink]')) { copyLink(); return; }
    if (e.target.id === 'cn-toc-sheet' || e.target.closest('[data-sheet-close]')) closeSheet();
  });
  // ---------- [v14.4] 옆으로 넘기는 단추 줄: 오른쪽에 단추가 더 있으면 끝을 흐리게 해서 넘길 수 있음을 알림 ----------
  const ROWS = '.prac-toolbar-main, #mp-bar';
  const markRow = (el) => el.classList.toggle('cn-more-r', el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
  const markRows = () => document.querySelectorAll(ROWS).forEach(markRow);
  window.cnMarkRows = markRows;
  document.addEventListener('scroll', (e) => { if (e.target && e.target.matches && e.target.matches(ROWS)) markRow(e.target); }, { capture: true, passive: true });
  window.addEventListener('resize', markRows, { passive: true });
  window.addEventListener('hashchange', () => setTimeout(markRows, 250));
  window.addEventListener('load', () => setTimeout(markRows, 400));

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { const bar = $('cn-toc'); if (bar && !bar.hidden) bar.style.top = stickyTop() + 'px'; updateFab(); });
  window.addEventListener('hashchange', onRoute);
  document.addEventListener('DOMContentLoaded', () => { renderRecent(); onRoute(); setInterval(updateFab, 1500); });
  window.cnNav = { buildToc, stackTables, renderRecent, copyLink };
})();
