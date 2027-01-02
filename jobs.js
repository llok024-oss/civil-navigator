/* ===== 접수 중인 공공기관 건설·토목 공고 (#/prep/intel, 홈의 '다가오는 일정') =====
   목록은 GitHub Actions(.github/workflows/jobs.yml)가 잡알리오 자료를 하루 한 번 모아 jobs-data 가지에 올린 jobs.json입니다.
   주소는 js/config.js의 CN_JOBS_URL. 목록이 아직 없거나 열흘 넘게 새로 받지 못하면 아무것도 보이지 않습니다. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), KEY = 'cn_jobs_cache', HOUR = 36e5, DAY = 864e5, FEW = 8;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = { f: 'reg', r: '', o: '', all: false }; let D = null, busy = null, moved = false;
  const GOAL = [['한국철도공사', 'korail'], ['한국수자원공사', 'kwater'], ['한국도로공사', 'ex_corp'], ['한국토지주택공사', 'lh_corp']];
  const kst = (t) => new Date((t || Date.now()) + 9 * HOUR).toISOString().slice(0, 10), W = '일월화수목금토';
  const md = (s) => `${+s.slice(5, 7)}.${+s.slice(8)}(${W[new Date(s + 'T00:00:00Z').getUTCDay()]})`, left = (s) => Math.round((Date.parse(s) - Date.parse(kst())) / DAY), age = (d) => Math.floor((Date.now() - Date.parse(d.at)) / DAY);

  // ---------- 받기: 3시간 안에 받은 것은 다시 받지 않음. 못 받으면 지난번 것을 씀 ----------
  const good = (d) => (d && d.v === 1 && Array.isArray(d.items) && !isNaN(Date.parse(d.at)) ? { at: String(d.at), total: +d.total || 0, items: d.items.filter((x) => x && x.t && x.o && /^\d{4}-\d\d-\d\d$/.test(x.e)) } : null);
  const read = () => { try { const c = JSON.parse(localStorage.getItem(KEY)); return c && c.t > 0 && c.t <= Date.now() + HOUR ? { t: c.t, d: good(c.d) } : null; } catch (e) { return null; } };
  const keep = (d) => { try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: d ? Object.assign({ v: 1 }, d) : null })); } catch (e) { /* 저장 못 해도 보여 주는 데는 문제없음 */ } };
  function get() {
    if (busy) return busy;
    const c = read(), url = String(window.CN_JOBS_URL || '').trim();
    if (!url || !window.fetch || (c && Date.now() - c.t < (c.d ? 3 : 6) * HOUR)) return Promise.resolve(c && c.d);
    const stop = window.AbortController ? new AbortController() : null, tm = setTimeout(() => stop && stop.abort(), 8000);
    busy = fetch(url, { cache: 'no-cache', credentials: 'omit', signal: stop ? stop.signal : undefined })
      .then((r) => (r.ok ? r.json() : r.status === 404 ? null : Promise.reject(r.status))).then((j) => { const d = good(j); keep(d); return d; })
      .catch(() => c && c.d).then((d) => { clearTimeout(tm); busy = null; return d; });
    return busy;
  }

  // ---------- 나누기 ----------
  const REG = ['서울', '부산', '대구', '인천', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남광주', '경북', '경남', '제주', '해외'];
  const LONG = { 광주: '전남광주', 전남: '전남광주', 전라남: '전남광주', 전라북: '전북', 충청북: '충북', 충청남: '충남', 경상북: '경북', 경상남: '경남' };
  const regs = (x) => { const a = [...new Set(String(x.r || '').split(/[,/·]/).map((v) => v.trim()).filter(Boolean).map((v) => (REG.indexOf(v) >= 0 ? v : LONG[v.slice(0, 3)] || LONG[v.slice(0, 2)] || (REG.indexOf(v.slice(0, 2)) >= 0 ? v.slice(0, 2) : v))))]; return a.indexOf('전국') >= 0 || a.length >= 16 ? ['전국'] : a; };
  // 신입 구분은 거의 모두 '신입+경력'으로 올라와서, 고용형태로 나눔. 경력만 뽑는 공고는 계약직 쪽에 함께 둠
  const main = (x) => x.k !== '경력' && /인턴/.test(x.h) || x.k !== '경력' && String(x.h).split(',').some((v) => v.trim() === '정규직');
  const KIND = { reg: ['정규직·인턴', main], etc: ['계약직·경력', (x) => !main(x)], all: ['전체', () => true] };
  const live = () => (D && age(D) <= 10 ? D.items.filter((x) => left(x.e) >= 0) : []);
  const org = (x) => x.o.replace(/\(주\)|㈜|주식회사/g, '').trim();
  const title = (x) => { const o = org(x); let t = x.t.trim(); [`[${x.o}]`, `[${o}]`, x.o, o].forEach((p) => { if (t.indexOf(p) === 0) t = t.slice(p.length).trim(); }); return t || x.t; };
  // 같은 기관이 지사마다 따로 올린 비슷한 공고(3건 이상)는 한 줄로 묶음
  const UNIT = /(본부|지사|지부|센터|사업소|사업단|지원단|처)$/, bare = (x) => title(x).replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(Boolean);
  const same = (x) => bare(x).filter((w) => !UNIT.test(w)), like = (x) => org(x) + '|' + same(x).join('').replace(/공고$/, '');
  const only = (x) => [bare(x).filter((w) => UNIT.test(w)).join(' '), (title(x).match(/\([^)]*\)/g) || []).map((v) => v.slice(1, -1).replace(org(x), '').trim()).join(', ')].filter(Boolean).join(' · ') || title(x);
  function rows(a) {
    const m = new Map(); a.forEach((x) => { const k = like(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    const out = []; m.forEach((v) => { if (v.length > 2) out.push(v); else v.forEach((x) => out.push([x])); });
    return out.sort((p, q) => (p[0].e < q[0].e ? -1 : p[0].e > q[0].e ? 1 : 0));
  }

  // ---------- 채용 정보 화면 ----------
  const place = (a) => (a.length < 6 ? a.join('·') : a.slice(0, 4).join('·') + ` 외 ${a.length - 4}곳`), dday = (e) => { const n = left(e); return `<span class="cn-upc-d${n <= 7 ? ' is-soon' : ''}">${n === 0 ? '오늘' : 'D-' + n}</span>`; };
  // 공고 번호가 잡알리오 주소의 번호와 같음 (2027-01-02에 수자원공사 308558, LH 308272로 확인)
  const link = (x) => (/^\d{4,9}$/.test(x.id || '') ? 'https://job.alio.go.kr/recruitview.do?idx=' + x.id : /^https?:\/\//.test(x.u || '') ? x.u : 'https://job.alio.go.kr');
  const see = (x) => `<a class="cn-upc-a" href="${esc(link(x))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(org(x))} ${esc(title(x))} 공고 보기 (새 창)">공고 보기 ↗</a>`;
  const until = (x) => `${x.f && left(x.f) > 0 ? md(x.f) + '부터 ' : ''}${md(x.e)}까지`, civ = (x) => (x.c ? '<em class="jb-t">토목</em>' : '');
  const kind = (x, n) => `<span class="cn-nw">${esc(String(x.h || '').replace(/,/g, '·') + (n ? ` ${n.toLocaleString('en-US')}명` : ''))}</span>`;   // 줄 끝에 인원만 따로 떨어지지 않게
  const meta = (x) => [esc(place(regs(x))), x.k === '경력' ? '경력만' : '', x.g && !/무관/.test(x.g) ? esc('학력 ' + x.g.replace(/,/g, '·')) : '', kind(x, x.n)].filter(Boolean).join(' · ');
  function row(v) {
    const x = v[0];
    if (v.length > 1) {
      return `<li class="jb-m">${dday(x.e)}<details><summary><span class="cn-upc-b"><small class="jb-o"><strong>${esc(org(x))}</strong> · ${md(x.e)}${v[v.length - 1].e !== x.e ? '~' + md(v[v.length - 1].e) : ''} 마감</small><b>${v.some((y) => y.c) ? civ({ c: 1 }) : ''}${esc(same(x).join(' '))} ${v.length}건</b><small>${esc(place([...new Set(v.reduce((a, y) => a.concat(regs(y)), []))]))} · ${kind(x, v.reduce((a, y) => a + (y.n || 0), 0))}</small></span><span class="jb-x" aria-hidden="true"></span></summary>
        <ul>${v.map((y) => `<li><span><b>${civ(y)}${esc(only(y))}</b><small>${esc(place(regs(y)))} · ${until(y)}${y.n ? ` · ${y.n}명` : ''}</small></span>${see(y)}</li>`).join('')}</ul></details></li>`;
    }
    // 서류 점수 계산은 계산 방법을 확인해 둔 신입 공채에만
    const g = /고졸|전문직|특수직|기간제|인턴|제한경쟁|무기|촉탁|경력/.test(x.t) ? null : GOAL.find((k) => x.o.indexOf(k[0]) === 0);
    return `<li>${dday(x.e)}<span class="cn-upc-b"><small class="jb-o"><strong>${esc(org(x))}</strong> · ${until(x)}</small><b>${civ(x)}${esc(title(x))}</b><small>${meta(x)}</small></span>
      <span class="cn-upc-as">${see(x)}${g ? `<button type="button" class="cn-upc-a jb-g" data-jb="goal" data-v="${g[1]}">내 서류 점수 계산</button>` : ''}</span></li>`;
  }
  function draw() {
    const box = $('cn-jobs'); if (!box) return;
    const L = live(); if (!L.length) { box.hidden = true; box.innerHTML = ''; return; }
    const rs = {}; L.forEach((x) => regs(x).forEach((r) => { if (r !== '전국') rs[r] = (rs[r] || 0) + 1; }));
    const os = [...new Set(L.map(org))].sort((a, b) => a.localeCompare(b, 'ko'));
    if (S.r && !rs[S.r]) S.r = ''; if (S.o && os.indexOf(S.o) < 0) S.o = '';
    const inR = (x) => (!S.o || org(x) === S.o) && (!S.r || regs(x).some((r) => r === S.r || r === '전국')), pick = (k) => rows(L.filter((x) => inR(x) && KIND[k][1](x))), A = pick(S.f), old = age(D), at = new Date(Date.parse(D.at) + 9 * HOUR).toISOString(), hr = +at.slice(11, 13);
    box.innerHTML = `<h3 class="jb-h" id="cn-jobs-h">접수 중인 공공기관 건설·토목 공고</h3>
      <p class="cn-upc-chk">${old >= 2 ? `<b class="jb-old">${old}일 전에 모은 목록입니다.</b> 그 뒤에 올라온 공고는 빠져 있어요.` : `${md(at.slice(0, 10))} ${hr < 12 ? '오전' : '오후'} ${hr % 12 || 12}시에 잡알리오에서 모았습니다.`} <em class="jb-t">토목</em>은 공고 요약에 토목이라는 말이 있다는 표시입니다. 표시가 없어도 뽑을 수 있으니 공고를 열어 확인하세요.</p>
      <div class="cn-upc-cats jb-c" role="group" aria-label="공고 고르기">${Object.keys(KIND).map((k) => `<button type="button" data-jb="kind" data-v="${k}" aria-pressed="${k === S.f}">${KIND[k][0]} ${pick(k).length}</button>`).join('')}
        <label><span class="sr-only">근무 지역</span><select data-jb="reg"><option value="">모든 지역</option>${REG.filter((r) => rs[r]).concat(Object.keys(rs).filter((r) => REG.indexOf(r) < 0).sort()).map((r) => `<option value="${esc(r)}"${r === S.r ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>
        <label><span class="sr-only">기관</span><select data-jb="org"><option value="">모든 기관</option>${os.map((o) => `<option value="${esc(o)}"${o === S.o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label></div>
      ${A.length ? `<ol class="cn-upc-list" id="jb-list">${(S.all ? A : A.slice(0, FEW)).map(row).join('')}</ol>` : `<p class="jb-none" id="jb-list">고른 조건에 맞는 공고가 지금은 없습니다.</p>`}
      ${A.length > FEW ? `<div class="cn-upc-foot"><button type="button" data-jb="all" aria-expanded="${S.all}">${S.all ? `마감이 가까운 ${FEW}건만 보기` : `전체 보기 (${A.length}건)`}</button></div>` : ''}
      <p class="cn-upc-help">직무 분야가 ‘건설’인 공공기관 공고입니다. 공무원과 민간 회사 공고는 들어 있지 않아요. 지방공기업 공고는 <a href="https://job.cleaneye.go.kr" target="_blank" rel="noopener noreferrer">클린아이 잡플러스 ↗</a>에서 볼 수 있습니다. 자료: 재정경제부 공공기관 채용정보(공공데이터포털)</p>`;
    box.hidden = false;
  }

  // ---------- 홈: '다가오는 일정' 위에 한 줄 ----------
  function home() {
    const box = $('cn-upcoming'), head = box && box.querySelector('.cn-upc-head'); if (!head) return;
    let a = $('cn-upc-j'); const A = rows(live().filter(main)), n = A.filter((v) => left(v[0].e) <= 7).length;
    if (!A.length || age(D) > 4) { if (a) a.remove(); return; }
    if (!a) { a = document.createElement('a'); a.id = 'cn-upc-j'; a.className = 'jb-home'; a.href = '#/prep/intel#cn-jobs'; head.insertAdjacentElement('afterend', a); }
    a.innerHTML = `<span>접수 중인 공공기관 건설·토목 공고 <b>${A.length}건</b>${n ? `<small>7일 안에 마감 ${n}건</small>` : ''}</span><i aria-hidden="true">›</i>`;
  }
  function show() {
    const h = location.hash || '#/', intel = /^#\/(prep\/intel|all)/.test(h), hm = h === '#/' || h === '#' || h === '#/home'; if (!intel && !hm) return;
    const box = $('cn-jobs'), aim = intel && /#cn-jobs$/.test(h);   // 이 칸으로 바로 온 경우: 채운 뒤에 자리를 맞춤 (그사이 직접 움직였으면 그대로 둠)
    const put = () => {
      if (!intel) { home(); return; } const was = !box || box.hidden || !!box.querySelector('.jb-wait'); stay(box, draw);
      if (aim && was && !moved && box && !box.hidden && typeof window.scrollToSubSection === 'function') setTimeout(() => { const t = box.getBoundingClientRect().top; if (t < 0 || t > 200) window.scrollToSubSection('cn-jobs'); }, 60);
    };
    if (!D) { const c = read(); D = c && c.d; }   // 저장해 둔 목록이 있으면 바로 보여 주고, 새 목록은 뒤에서 받음. 없으면 '불러오고 있어요'를 그대로 둠
    if (D || !String(window.CN_JOBS_URL || '').trim() || navigator.onLine === false) put();
    get().then((d) => { D = d || D; put(); });
  }
  // 목록이 채워지며 높이가 바뀌어도, 그 아래를 보고 있으면 보던 자리를 그대로 둠
  function stay(box, fn) {
    const ref = box && box.nextElementSibling, y = ref ? ref.getBoundingClientRect().top : 1e9; fn();
    if (ref && window.scrollY > 0 && y < innerHeight * .7) { const d = ref.getBoundingClientRect().top - y; if (d) window.scrollBy({ top: d, behavior: 'instant' }); }
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button[data-jb]'); if (!t) return; const a = t.dataset.jb, v = t.dataset.v;
    if (a === 'goal') { if (typeof window.cnQuickAct === 'function') window.cnQuickAct('goal:' + v); return; }
    if (a === 'kind') { S.f = v; S.all = false; } else if (a === 'all') S.all = !S.all;
    draw(); const b = [...document.querySelectorAll('#cn-jobs [data-jb]')].find((x) => x.dataset.jb === a && x.dataset.v === v); if (b) b.focus({ preventScroll: true });
    if (a === 'all' && !S.all && typeof window.scrollToSubSection === 'function') window.scrollToSubSection('cn-jobs');
  });
  document.addEventListener('change', (e) => { const t = e.target; if (t && t.dataset && (t.dataset.jb === 'reg' || t.dataset.jb === 'org')) { const k = t.dataset.jb; S[k === 'reg' ? 'r' : 'o'] = t.value; S.all = !!S.o; if (S.o) S.f = 'all'; draw(); const b = document.querySelector(`#cn-jobs select[data-jb="${k}"]`); if (b) b.focus({ preventScroll: true }); } });
  // 검색에서 기관 이름으로 찾기: [{ o: 기관, n: 공고 수, t: 마감이 가장 가까운 공고 }], 목록을 아직 못 받았으면 null
  function find(q) {
    if (!D) { const c = read(); D = c && c.d; } const L = live(); if (!L.length) return null; const c = String(q || '').replace(/\s+/g, '').toLowerCase();
    return [...new Set(L.map(org))].filter((o) => { const s = o.replace(/\s+/g, '').toLowerCase(), core = s.replace(/^(한국|국가)/, ''); return (core.length > 3 && c.includes(core)) || (c.length > 3 && s.includes(c)); })
      .map((o) => { const A = rows(L.filter((x) => org(x) === o)), x = A[0][0]; return { o, n: A.length, t: title(x) + ' · ' + until(x) }; }).sort((a, b) => b.n - a.n);
  }
  function onlyOrg(o) { S.o = o; S.r = ''; S.f = 'all'; S.all = true; const h = '#/prep/intel#cn-jobs'; if (location.hash === h) { draw(); if (typeof window.scrollToSubSection === 'function') window.scrollToSubSection('cn-jobs'); } else location.hash = h; }
  ['wheel', 'touchmove', 'keydown', 'mousedown'].forEach((k) => window.addEventListener(k, () => { moved = true; }, { passive: true, capture: true }));
  window.addEventListener('hashchange', () => { moved = false; setTimeout(show, 0); });
  document.addEventListener('DOMContentLoaded', () => { if (/^#\/prep\/intel/.test(location.hash)) setTimeout(show, 0); });
  window.addEventListener('load', () => setTimeout(() => { if (!/^#\/prep\/intel/.test(location.hash)) show(); }, 700));
  window.cnJobs = { home, show, draw, live, find, only: onlyOrg, get: () => get().then((d) => { D = d || D; return D; }), count: () => rows(live().filter(main)).length, _state: S, _set: (d) => { D = good(d); draw(); home(); } };
})();
