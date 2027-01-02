/* ===== 접수 중인 공공기관 토목 공고 (#/prep/intel, 홈의 '다가오는 일정') =====
   목록은 GitHub Actions(.github/workflows/jobs.yml)가 잡알리오 자료를 하루 한 번 모아 jobs-data 가지에 올린 jobs.json입니다.
   주소는 js/config.js의 CN_JOBS_URL. 목록이 아직 없거나 열흘 넘게 새로 받지 못하면 아무것도 보이지 않습니다. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), KEY = 'cn_jobs_cache', HOUR = 36e5, DAY = 864e5, FEW = 8;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = { f: 'new', r: '', all: false, etc: false }; let D = null, busy = null;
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
  const REG = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주', '해외'], LONG = { 충청북: '충북', 충청남: '충남', 전라북: '전북', 전라남: '전남', 경상북: '경북', 경상남: '경남' };
  const regs = (x) => { const a = [...new Set(String(x.r || '').split(/[,/·]/).map((v) => v.trim()).filter(Boolean).map((v) => LONG[v.slice(0, 3)] || (REG.indexOf(v.slice(0, 2)) >= 0 ? v.slice(0, 2) : v)))]; return a.indexOf('전국') >= 0 || a.length >= 12 ? ['전국'] : a; };
  const KIND = { new: ['신입·인턴', (x) => /신입/.test(x.k) || /인턴/.test(x.h + x.t)], reg: ['정규직', (x) => String(x.h).split(',').some((v) => v.trim() === '정규직')], all: ['전체', () => true] };
  const live = () => (D && age(D) <= 10 ? D.items.filter((x) => left(x.e) >= 0) : []);

  // ---------- 채용 정보 화면 ----------
  function row(x) {
    const n = left(x.e), d = n === 0 ? '오늘' : 'D-' + n, url = /^https?:\/\//.test(x.u || '') ? x.u : '', g = GOAL.find((v) => x.o.indexOf(v[0]) === 0);
    const meta = [regs(x).slice(0, 4).join('·') + (regs(x).length > 4 ? ` 외 ${regs(x).length - 4}곳` : ''), String(x.h || '').replace(/,/g, '·'), x.k, x.n ? x.n + '명' : ''].filter(Boolean).map(esc).join(' · ');
    return `<li><span class="cn-upc-d${n <= 7 ? ' is-soon' : ''}">${d}</span><span class="cn-upc-b"><small class="jb-o"><strong>${esc(x.o)}</strong> · ${x.f && left(x.f) > 0 ? md(x.f) + '부터 ' : ''}${md(x.e)}까지</small><b>${esc(x.t)}</b><small>${meta}</small></span>
      <span class="cn-upc-as"><a class="cn-upc-a" href="${esc(url || 'https://job.alio.go.kr')}" target="_blank" rel="noopener noreferrer" aria-label="${esc(x.o)} ${esc(x.t)} ${url ? '공고 보기' : '잡알리오에서 찾기'} (새 창)">${url ? '공고 보기' : '잡알리오에서 제목으로 찾기'} ↗</a>${g ? `<button type="button" class="cn-upc-a jb-g" data-jb="goal" data-v="${g[1]}">내 서류 점수 계산</button>` : ''}</span></li>`;
  }
  function draw() {
    const box = $('cn-jobs'); if (!box) return;
    const L = live(); if (!L.length) { box.hidden = true; box.innerHTML = ''; return; }
    const civ = L.filter((x) => x.c), etc = L.filter((x) => !x.c), rs = {}; L.forEach((x) => regs(x).forEach((r) => { if (r !== '전국') rs[r] = (rs[r] || 0) + 1; }));
    if (S.r && !rs[S.r]) S.r = '';
    const inR = (x) => !S.r || regs(x).some((r) => r === S.r || r === '전국'), pick = (a) => a.filter((x) => inR(x) && KIND[S.f][1](x)), A = pick(civ), B = pick(etc), old = age(D), at = new Date(Date.parse(D.at) + 9 * HOUR).toISOString(), hr = +at.slice(11, 13);
    box.innerHTML = `<h3 class="jb-h" id="cn-jobs-h">접수 중인 공공기관 토목 공고</h3>
      <p class="cn-upc-chk">${old >= 2 ? `<b class="jb-old">${old}일 전에 모은 목록입니다.</b> 그 뒤에 올라온 공고는 빠져 있어요.` : `${md(at.slice(0, 10))} ${hr < 12 ? '오전' : '오후'} ${hr % 12 || 12}시에 잡알리오에서 모았습니다.`} 마감 시각과 지원 자격은 공고에서 확인하세요.</p>
      <div class="cn-upc-cats jb-c" role="group" aria-label="공고 고르기">${Object.keys(KIND).map((k) => `<button type="button" data-jb="kind" data-v="${k}" aria-pressed="${k === S.f}">${KIND[k][0]} ${civ.filter((x) => inR(x) && KIND[k][1](x)).length}</button>`).join('')}
        <label><span class="sr-only">근무 지역</span><select data-jb="reg"><option value="">모든 지역</option>${REG.filter((r) => rs[r]).concat(Object.keys(rs).filter((r) => REG.indexOf(r) < 0).sort()).map((r) => `<option value="${esc(r)}"${r === S.r ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label></div>
      ${A.length ? `<ol class="cn-upc-list" id="jb-list">${(S.all ? A : A.slice(0, FEW)).map(row).join('')}</ol>` : `<p class="jb-none" id="jb-list">고른 조건에 맞는 공고가 지금은 없습니다.</p>`}
      <div class="cn-upc-foot">${A.length > FEW ? `<button type="button" data-jb="all" aria-expanded="${S.all}">${S.all ? `마감이 가까운 ${FEW}건만 보기` : `전체 보기 (${A.length}건)`}</button>` : ''}${B.length ? `<button type="button" data-jb="etc" aria-expanded="${S.etc}" aria-controls="jb-etc">${S.etc ? '건설 분야 공고 접기' : `건설 분야 공고 ${B.length}건 더 보기`}</button>` : ''}</div>
      ${S.etc && B.length ? `<div id="jb-etc"><p class="cn-upc-help">분야는 건설인데 공고 요약에 ‘토목’이라는 말이 없는 공고입니다. 토목을 뽑는지는 공고를 열어 확인하세요.</p><ol class="cn-upc-list">${B.map(row).join('')}</ol></div>` : ''}
      <p class="cn-upc-help">공공기관 공고만 모읍니다. 공무원, 지방공기업, 민간 회사 공고는 들어 있지 않아요. 자료: 재정경제부 공공기관 채용정보(공공데이터포털)</p>`;
    box.hidden = false;
  }

  // ---------- 홈: '다가오는 일정' 위에 한 줄 ----------
  function home() {
    const box = $('cn-upcoming'), head = box && box.querySelector('.cn-upc-head'); if (!head) return;
    let a = $('cn-upc-j'); const L = live().filter((x) => x.c), A = L.filter(KIND.new[1]), n = A.filter((x) => left(x.e) <= 7).length;
    if (!A.length || age(D) > 4) { if (a) a.remove(); return; }
    if (!a) { a = document.createElement('a'); a.id = 'cn-upc-j'; a.className = 'jb-home'; a.href = '#/prep/intel#cn-jobs'; head.insertAdjacentElement('afterend', a); }
    a.innerHTML = `<span>접수 중인 공공기관 토목 공고 <b>${A.length}건</b>${n ? `<small>7일 안에 마감 ${n}건</small>` : ''}</span><i aria-hidden="true">›</i>`;
  }
  function show() {
    const h = location.hash || '#/', intel = /^#\/(prep\/intel|all)/.test(h), hm = h === '#/' || h === '#' || h === '#/home'; if (!intel && !hm) return;
    const box = $('cn-jobs'), aim = intel && /#cn-jobs$/.test(h);   // 이 칸으로 바로 온 경우: 채운 뒤에 자리를 맞춤
    const put = () => { const was = !box || box.hidden; if (!intel) { home(); return; } draw(); if (aim && was && box && !box.hidden && typeof window.scrollToSubSection === 'function') setTimeout(() => window.scrollToSubSection('cn-jobs'), 60); };
    if (D) put(); get().then((d) => { D = d || D; put(); });
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button[data-jb]'); if (!t) return; const a = t.dataset.jb, v = t.dataset.v;
    if (a === 'goal') { if (typeof window.cnQuickAct === 'function') window.cnQuickAct('goal:' + v); return; }
    if (a === 'kind') { S.f = v; S.all = false; } else if (a === 'all') S.all = !S.all; else if (a === 'etc') S.etc = !S.etc;
    draw(); const b = [...document.querySelectorAll('#cn-jobs [data-jb]')].find((x) => x.dataset.jb === a && x.dataset.v === v); if (b) b.focus({ preventScroll: true });
    if (a === 'all' && !S.all && typeof window.scrollToSubSection === 'function') window.scrollToSubSection('cn-jobs');
  });
  document.addEventListener('change', (e) => { const t = e.target; if (t && t.dataset && t.dataset.jb === 'reg') { S.r = t.value; S.all = false; draw(); const b = document.querySelector('#cn-jobs select'); if (b) b.focus({ preventScroll: true }); } });
  window.addEventListener('hashchange', () => setTimeout(show, 120));
  window.addEventListener('load', () => setTimeout(show, 700));
  window.cnJobs = { home, show, draw, live, _state: S, _set: (d) => { D = good(d); draw(); home(); } };
})();
