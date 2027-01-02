/* ===== 사이트 운영: 앱 설치(PWA) · 새 버전 알림 · 기록 보호(지속 저장·백업 알림) · 다가오는 일정 ===== */
/* v13.2 — 아이폰 Safari 7일 기록 삭제 안내 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SS = () => window.safeStorage || window.localStorage;
  const get = (k) => { try { return SS().getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { SS().setItem(k, v); } catch (e) {} };
  const isHttp = /^https?:$/.test(location.protocol);
  const standalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const DAY = 86400000;
  const dkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fmt = (iso) => { const [y, m, d] = iso.split('-'); const w = '일월화수목금토'[new Date(+y, +m - 1, +d).getDay()]; return `${y}.${m}.${d}(${w})`; };

  // ---------- 알림 막대 ----------
  // 알림 막대는 화면 아래 한 묶음으로 쌓고, 그 높이만큼 본문·떠 있는 버튼을 위로 올려 가리지 않게 한다
  function stack() {
    let st = $('cn-ops-stack');
    if (!st) { st = document.createElement('div'); st.id = 'cn-ops-stack'; st.className = 'cn-ops-stack'; document.body.appendChild(st); }
    return st;
  }
  function syncSpace() {
    const st = $('cn-ops-stack');
    const h = st && [...st.children].some(b => !b.hidden) ? Math.ceil(st.getBoundingClientRect().height) + 24 : 0;
    document.documentElement.style.setProperty('--cn-ops-h', h + 'px');
    document.documentElement.classList.toggle('cn-has-ops', h > 0);
  }
  function bar(id, html, cls) {
    let el = $(id);
    if (!el) { el = document.createElement('div'); el.id = id; el.className = 'cn-ops-bar ' + (cls || ''); el.setAttribute('role', 'status'); stack().appendChild(el); }
    el.innerHTML = html; el.hidden = false; syncSpace(); return el;
  }
  function hideBar(id) { const el = $(id); if (el) el.hidden = true; syncSpace(); }
  window.addEventListener('resize', () => syncSpace());

  // ---------- 0) [v15.1] 카카오톡 등 앱 안에서 열었을 때 ----------
  // 앱 안 화면은 기록을 크롬·사파리와 따로 저장하므로, 기록이 쌓이기 전에 브라우저로 여는 길을 알려 준다
  const UA = navigator.userAgent;
  const INAPP = /KAKAOTALK/i.test(UA) ? '카카오톡' : /NAVER\(inapp/i.test(UA) ? '네이버 앱' : /Instagram/i.test(UA) ? '인스타그램' : /FBAN|FBAV/.test(UA) ? '페이스북' : /everytime/i.test(UA) ? '에브리타임' : /DaumApps/i.test(UA) ? '다음 앱' : /\bLine\//.test(UA) ? '라인' : '';
  const IN_OFF = 'cn_inapp_off';   // 이 앱 안에서 안내를 닫은 기록 (백업 파일에는 넣지 않음)
  function inappBar(help) {
    const direct = INAPP === '카카오톡' && !help;   // 카카오톡만 단추 하나로 바깥 브라우저를 열 수 있음
    bar('cn-inapp-bar', `<span><b>${INAPP} 안에서 보고 있어요.</b> 여기서 푼 기록은 크롬·사파리로 옮겨지지 않아요. ${direct ? '계속 쓰실 거면 브라우저로 열어 주세요.' : '화면 메뉴(⋮ 또는 ···)에서 <b>다른 브라우저로 열기</b>처럼 적힌 항목을 누르거나, 주소를 복사해 크롬이나 사파리에 붙여 넣으세요.'}</span><div class="cn-inapp-b">${direct ? '<button type="button" data-ops="inapp-open">브라우저로 열기</button>' : ''}<button type="button" data-ops="inapp-copy">주소 복사</button><button type="button" data-ops="inapp-off" aria-label="안내 닫기 (다시 나오지 않음)">닫기</button></div>`, 'is-inapp');
  }
  function inappAct(k) {
    if (k === 'inapp-open') {
      location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
      setTimeout(() => { if (document.visibilityState === 'visible') inappBar(true); }, 1800);   // 안 열렸으면 손으로 여는 방법
    } else if (k === 'inapp-copy') {
      const done = () => { if (typeof window.showQuickToast === 'function') window.showQuickToast('주소를 복사했어요. 크롬이나 사파리에 붙여 넣으세요.'); };
      const old = () => { const t = document.createElement('textarea'); t.value = location.href; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'; document.body.appendChild(t); t.select(); t.setSelectionRange(0, t.value.length); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); if (ok) done(); else window.prompt('이 주소를 길게 눌러 복사하세요.', location.href); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(done, old); else old();
    } else if (k === 'inapp-off') { set(IN_OFF, String(Date.now())); hideBar('cn-inapp-bar'); }
  }
  if (INAPP && !get(IN_OFF)) window.addEventListener('load', () => setTimeout(() => inappBar(false), 600));

  // ---------- 1) 서비스워커: 오프라인 · 새 버전 알림 ----------
  if (isHttp && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        const offer = (w) => {
          if (!w || !navigator.serviceWorker.controller) return;
          bar('cn-update-bar', '<span>새 버전이 준비됐어요.</span><button type="button" data-ops="update">지금 새로고침</button><button type="button" data-ops="close" data-for="cn-update-bar" aria-label="닫기">✕</button>', 'is-info');
          window._cnWaitingSW = w;
        };
        if (reg.waiting) offer(reg.waiting);
        reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
        setInterval(() => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); }, 30 * 60 * 1000);
      }).catch(() => {});
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (window._cnUpdating && !reloaded) { reloaded = true; location.reload(); } });
    });
  }

  // ---------- 2) 기록 보호 ----------
  // 다른 창(탭·설치한 앱)에서 푼 기록이 있으면, 이 창으로 돌아왔을 때 새로 읽어 옛 화면에서 이어 푸는 일을 막는다
  const REC = /^civil_nav_(prac_(progress|wrongs|review_tags)|maldda_(attempts|memorized|sets|sessions)|calc_(stats|wrongs|marks)|written|review|day|examplan|planner_custom|(plan|focus|memo)_task_|specs|add_lic|com|history|ce_state|safety_type|toeic_score|speaking_grade|target_company|firstjob_checks|grade)/;
  let other = false;
  // 쓰던 글이 있으면 지워지지 않게 자동으로 새로 읽지 않고 물어본다
  const typing = () => [...document.querySelectorAll('main textarea, main input[type="text"], main input[type="number"], main input:not([type])')].some((e) => e.offsetParent && e.value.trim() && e.value !== e.defaultValue);
  const reread = () => { try { sessionStorage.setItem('cn_synced', '1'); } catch (e) {} location.reload(); };
  window.addEventListener('storage', (e) => { if (!e.key || (REC.test(e.key) && e.oldValue !== e.newValue)) other = true; });
  const freshen = () => setTimeout(() => {
    if (!other || document.visibilityState !== 'visible') return; other = false;
    if (typing()) bar('cn-sync-bar', '<span>다른 창에서 푼 기록이 있어요.</span><button type="button" data-ops="reread">새로 읽기</button><button type="button" data-ops="close" data-for="cn-sync-bar" aria-label="닫기">✕</button>', 'is-info'); else reread();
  }, 60);
  document.addEventListener('visibilitychange', freshen); window.addEventListener('focus', freshen);
  window.addEventListener('load', () => { try { if (sessionStorage.getItem('cn_synced')) { sessionStorage.removeItem('cn_synced'); setTimeout(() => { if (typeof window.showQuickToast === 'function') window.showQuickToast('다른 창에서 푼 기록을 불러왔어요.'); }, 500); } } catch (e) {} });
  function recordSize() {
    let n = 0;
    try { const p = JSON.parse(get('civil_nav_prac_progress') || '{}'); n += Object.values(p).filter(x => x && x.solved).length; } catch (e) {}
    try { const c = JSON.parse(get('civil_nav_calc_stats') || '{}'); Object.values(c).forEach(x => { n += (x && x.n) || 0; }); } catch (e) {}
    try { const w = JSON.parse(get('civil_nav_written') || '{}').f || {}; Object.values(w).forEach((x) => { n += (Array.isArray(x) && +x[0]) || 0; }); } catch (e) {}
    try { const pl = JSON.parse(get('civil_nav_planner_custom') || '[]'); n += pl.length; } catch (e) {}
    return n;
  }
  // 백업한 날 기록 (기존 '기록 파일 저장' 버튼을 감싼다)
  function wrapExport() {
    const orig = window.exportUserData;
    if (typeof orig !== 'function' || orig._ops) return;
    const w = function () { const r = orig.apply(this, arguments); set('civil_nav_last_backup_at', String(Date.now())); hideBar('cn-backup-bar'); renderRecordsInfo(); return r; };
    w._ops = true; window.exportUserData = w;
  }
  function persistStorage() {
    if (!navigator.storage || !navigator.storage.persist || /firefox/i.test(navigator.userAgent)) return; // 파이어폭스는 권한 창이 떠서 제외
    navigator.storage.persisted().then((p) => { if (!p) navigator.storage.persist().then((ok) => set('civil_nav_storage_persisted', ok ? '1' : '0')).catch(() => {}); }).catch(() => {});
  }
  function backupReminder() {
    const n = recordSize();
    if (n < 10) return;
    if (!get('civil_nav_first_record_at')) { set('civil_nav_first_record_at', String(Date.now())); return; }
    const last = +get('civil_nav_last_backup_at') || 0, first = +get('civil_nav_first_record_at') || Date.now(), nag = +get('civil_nav_backup_nag_at') || 0;
    const now = Date.now();
    const due = last ? (now - last > 30 * DAY) : (now - first > 7 * DAY);
    if (!due || now - nag < 7 * DAY) return;
    const days = last ? Math.floor((now - last) / DAY) : null;
    bar('cn-backup-bar', `<span>📦 ${days ? `마지막 백업 후 ${days}일이 지났어요.` : '아직 기록을 백업한 적이 없어요.'} 기록 파일로 저장해 두면 휴대폰을 바꾸거나 브라우저 기록을 지워도 이어서 풀 수 있어요.</span><button type="button" data-ops="backup">지금 저장</button><button type="button" data-ops="later" aria-label="나중에">나중에</button>`, 'is-warn');
  }
  // 내 기록 창에 백업·설치 상태 한 줄
  function renderRecordsInfo() {
    const modal = $('my-records-modal'); if (!modal) return;
    let box = $('cn-records-ops');
    if (!box) {
      const anchor = modal.querySelector('#backup-file-input'); if (!anchor) return;
      box = document.createElement('div'); box.id = 'cn-records-ops'; box.className = 'cn-records-ops';
      const row = anchor.parentElement; row.parentElement.insertBefore(box, row.nextSibling);
    }
    const last = +get('civil_nav_last_backup_at') || 0;
    let html = `<span>마지막 백업: <b>${last ? new Date(last).toLocaleDateString('ko-KR') + (Math.floor((Date.now() - last) / DAY) ? ` (${Math.floor((Date.now() - last) / DAY)}일 전)` : ' (오늘)') : '아직 없음'}</b></span>`;
    if (recordSize() === 0) html += '<span class="cn-ops-tip">예전 HTML 파일로 풀던 기록은 그 파일에서 <b>기록 파일 저장</b> → 여기서 <b>기록 불러오기</b>로 옮길 수 있어요.</span>';
    if (INAPP) html += `<span class="cn-ops-tip cn-ops-warn">⚠️ 지금 ${INAPP} 안에서 보고 있어요. 여기서 푼 기록은 크롬·사파리로 옮겨지지 않아요. 계속 쓰실 거면 브라우저로 열어 주세요.</span>` + (INAPP === '카카오톡' ? '<button type="button" data-ops="inapp-open">브라우저로 열기</button>' : '<button type="button" data-ops="inapp-copy">주소 복사</button>');
    else if (deferredPrompt) html += '<button type="button" data-ops="install">📲 앱으로 설치</button>';
    else if (isIOS && !standalone() && isHttp) html += '<span class="cn-ops-tip cn-ops-warn">⚠️ 아이폰·아이패드 Safari는 이 사이트를 7일 넘게 열지 않으면 저장된 풀이 기록을 지울 수 있어요. Safari 공유 버튼 → <b>홈 화면에 추가</b>로 설치해 쓰면 지워지지 않고, 그 전에 <b>기록 파일 저장</b>도 해 두세요.</span>';
    box.innerHTML = html;
  }

  // ---------- 3) 앱 설치 안내 ----------
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferredPrompt = e; renderRecordsInfo();
    const visits = +get('civil_nav_visits') || 0, dismissed = +get('civil_nav_install_dismissed_at') || 0;
    if (visits >= 2 && Date.now() - dismissed > 30 * DAY) bar('cn-install-bar', '<span>📲 홈 화면에 설치하면 앱처럼 열리고 인터넷이 없어도 쓸 수 있어요.</span><button type="button" data-ops="install">설치</button><button type="button" data-ops="nodl" aria-label="닫기">✕</button>', 'is-info');
  });
  window.addEventListener('appinstalled', () => { hideBar('cn-install-bar'); deferredPrompt = null; persistStorage(); renderRecordsInfo(); });
  function iosHint() {
    if (INAPP || !isIOS || standalone() || !isHttp) return;
    const visits = +get('civil_nav_visits') || 0, dismissed = +get('civil_nav_install_dismissed_at') || 0;
    if (visits >= 2 && recordSize() >= 5 && Date.now() - dismissed > 30 * DAY) bar('cn-install-bar', '<span>📲 Safari 아래쪽 공유 버튼 → <b>홈 화면에 추가</b>를 누르면 앱처럼 쓰고, 풀이 기록도 더 오래 보관돼요.</span><button type="button" data-ops="nodl" aria-label="닫기">알겠어요</button>', 'is-info');
  }

  // ---------- 4) 예전 파일 기록 옮기기 안내: 모든 첫 방문자에게 막대를 띄우지 않고, 내 기록 창과 홈 '자주 찾는 질문'에서 안내 ----------

  // ---------- 5) 다가오는 일정 ----------
  // [v14.0] 분야별 보기 · 전체 보기 · 내 달력에 넣기(.ics / 구글 달력)
  const SCH_CAT = [['all', '전체'], ['gisa', '토목기사'], ['gov', '공무원'], ['hist', '한능검'], ['corp', '공기업']];
  const catOf = (x) => (/토목기사|큐넷/.test(x.title) ? 'gisa' : /한국사능력검정/.test(x.title) ? 'hist' : /공무원|국가직|지방직|PSAT/.test(x.title) ? 'gov' : 'corp');
  let schAll = false;
  const schCat = () => { const c = get('civil_nav_sched_cat') || 'all'; return SCH_CAT.some((x) => x[0] === c) ? c : 'all'; };
  function upcoming() { const today = dkey(new Date()); return ((window.CN_SCHEDULE && window.CN_SCHEDULE.items) || []).filter((x) => (x.end || x.date) >= today).sort((a, b) => a.date.localeCompare(b.date)); }
  const ymd = (s) => s.replace(/-/g, '');
  const nextDay = (s) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + 1); return dkey(d); };
  const gcal = (x) => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(x.title) + '&dates=' + ymd(x.date) + '/' + ymd(nextDay(x.end || x.date)) + '&details=' + encodeURIComponent((x.who || '') + '\n공식 안내: ' + (x.link || '') + '\n(Civil Navigator · 지원 전 공식 공고를 다시 확인하세요)');
  function icsText(list) {
    const e = (t) => String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const enc = new TextEncoder();
    // 달력 파일 규격: 한 줄은 75바이트까지, 넘으면 다음 줄을 빈칸으로 시작
    const fold = (l) => { let out = '', cur = '', n = 0; for (const ch of l) { const k = enc.encode(ch).length; if (n + k > 73) { out += cur + '\r\n '; cur = ''; n = 1; } cur += ch; n += k; } return out + cur; };
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Civil Navigator//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    list.forEach((x, i) => {
      L.push('BEGIN:VEVENT', 'UID:' + ymd(x.date) + '-' + i + '-' + encodeURIComponent(x.title).replace(/[^A-Za-z0-9]/g, '').slice(0, 24) + '@civil-navigator', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + ymd(x.date), 'DTEND;VALUE=DATE:' + ymd(nextDay(x.end || x.date)),
        'SUMMARY:' + e(x.title), 'DESCRIPTION:' + e((x.who || '') + '\n공식 안내: ' + (x.link || '') + '\n지원 전 공식 공고를 다시 확인하세요.'));
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e('내일: ' + x.title), 'TRIGGER:-PT15H', 'END:VALARM');   // 전날 오전 9시
      if (x.end && x.end !== x.date) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e('오늘 마감: ' + x.title), 'TRIGGER;RELATED=END:-PT15H', 'END:VALARM');   // 마지막 날 오전 9시
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }
  function saveIcs() {
    const c = schCat(), list = upcoming().filter((x) => c === 'all' || catOf(x) === c); if (!list.length) return;
    const url = URL.createObjectURL(new Blob([icsText(list)], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'civil-navigator-schedule.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    if (typeof window.showQuickToast === 'function') window.showQuickToast(`일정 ${list.length}개를 달력 파일로 저장했어요. 파일을 열어 달력 앱에 추가하세요.`);
  }
  function renderSchedule() {
    const data = window.CN_SCHEDULE; if (!data || !Array.isArray(data.items)) return;
    const today = dkey(new Date()), all = upcoming();
    let box = $('cn-upcoming');
    if (!all.length) { if (box) box.hidden = true; if (window.console) console.warn('[Civil Navigator] data/schedule.js에 다가오는 일정이 없습니다. 새 공고 일정을 추가하세요.'); return; }
    const faq = $('cn-home-faq'); if (!faq) return;
    if (!box) { box = document.createElement('section'); box.id = 'cn-upcoming'; box.className = 'cn-upc reveal is-in'; box.setAttribute('aria-labelledby', 'cn-upc-h'); faq.parentNode.insertBefore(box, faq); }
    let c = schCat(); const has = new Set(all.map(catOf)); if (c !== 'all' && !has.has(c)) c = 'all';
    const up = all.filter((x) => c === 'all' || catOf(x) === c), few = window.innerWidth < 640 ? 3 : 5, show = schAll ? up : up.slice(0, few);
    const dday = (x) => { if (x.date <= today && (x.end || x.date) >= today) return x.end && x.end !== x.date ? '진행 중' : '오늘'; const n = Math.round((new Date(x.date + 'T00:00:00') - new Date(today + 'T00:00:00')) / DAY); return 'D-' + n; };
    const soon = (d) => d === '진행 중' || d === '오늘' || /^D-[0-7]$/.test(d);
    let month = '';
    box.innerHTML = `<div class="cn-upc-head"><h2 id="cn-upc-h" class="cn-faq-h">다가오는 일정</h2><span class="cn-upc-chk">확인일 ${esc(data.checked || '')}${data.checkedNote ? ' (' + esc(data.checkedNote) + ')' : ''} · 지원 전 공식 공고를 꼭 확인하세요</span></div>
      <div class="cn-upc-cats" role="group" aria-label="일정 분야">${SCH_CAT.filter((x) => x[0] === 'all' || has.has(x[0])).map((x) => `<button type="button" data-ops="schcat" data-c="${x[0]}" aria-pressed="${x[0] === c}">${x[1]}</button>`).join('')}</div>
      <ol class="cn-upc-list">${show.map((x) => { const d = dday(x), m = x.date.slice(0, 7); let h = ''; if (schAll && m !== month) { month = m; h = `<li class="cn-upc-m">${+m.slice(0, 4)}년 ${+m.slice(5)}월</li>`; }
        return h + `<li><span class="cn-upc-d${soon(d) ? ' is-soon' : ''}">${d}</span><span class="cn-upc-b"><b>${esc(x.title)}</b><small>${fmt(x.date)}${x.end ? ' ~ ' + fmt(x.end) : ''} · ${esc(x.who || '')}</small></span><span class="cn-upc-as">${x.link ? `<a class="cn-upc-a" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${esc(x.src || '공식 안내')} ↗</a>` : ''}${schAll ? `<a class="cn-upc-a" href="${esc(gcal(x))}" target="_blank" rel="noopener noreferrer" aria-label="구글 달력에 추가: ${esc(x.title)}">＋ 구글 달력</a>` : ''}</span></li>`; }).join('')}</ol>
      <div class="cn-upc-foot">${up.length > few ? `<button type="button" data-ops="schall" aria-expanded="${schAll}">${schAll ? `가까운 ${few}개만 보기` : `전체 일정 보기 (${up.length}개)`}</button>` : ''}<button type="button" data-ops="schics">📅 ${c === 'all' ? '모든 일정' : SCH_CAT.find((x) => x[0] === c)[1] + ' 일정'} 달력에 넣기</button></div>
      <p class="cn-upc-help">달력 파일(.ics)을 열면 휴대폰·컴퓨터 달력에 한꺼번에 들어갑니다. 전날 오전 9시와 접수 마지막 날 오전 9시에 알림이 울립니다.</p>`;
    box.hidden = false;
    if (window.cnJobs) window.cnJobs.home();   // 접수 중인 공고 한 줄 (js/jobs.js)
  }

  // ---------- 이벤트 ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-ops]'); if (!t) return;
    if (/^inapp-/.test(t.dataset.ops)) { inappAct(t.dataset.ops); return; }
    const a = t.dataset.ops;
    if (a === 'reread') { reread(); return; }
    if (a === 'update') { window._cnUpdating = true; if (window._cnWaitingSW) window._cnWaitingSW.postMessage({ type: 'SKIP_WAITING' }); else location.reload(); }
    else if (a === 'close') hideBar(t.dataset.for);
    else if (a === 'backup') { if (typeof window.exportUserData === 'function') window.exportUserData(); hideBar('cn-backup-bar'); }
    else if (a === 'later') { set('civil_nav_backup_nag_at', String(Date.now())); hideBar('cn-backup-bar'); }
    else if (a === 'install') { if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.finally(() => { deferredPrompt = null; hideBar('cn-install-bar'); renderRecordsInfo(); }); } }
    else if (a === 'nodl') { set('civil_nav_install_dismissed_at', String(Date.now())); hideBar('cn-install-bar'); }
    else if (a === 'schcat') { set('civil_nav_sched_cat', t.dataset.c); schAll = false; renderSchedule(); }
    else if (a === 'schall') { schAll = !schAll; renderSchedule(); }
    else if (a === 'schics') saveIcs();
    else if (a === 'records') { if (typeof window.openMyRecordsModal === 'function') window.openMyRecordsModal(); }
  });

  document.addEventListener('DOMContentLoaded', () => {
    set('civil_nav_visits', String((+get('civil_nav_visits') || 0) + 1));
    wrapExport();
    const origOpen = window.openMyRecordsModal;
    if (typeof origOpen === 'function' && !origOpen._ops) { const w = function () { const r = origOpen.apply(this, arguments); renderRecordsInfo(); return r; }; w._ops = true; window.openMyRecordsModal = w; }
    renderSchedule();
    if (isHttp && recordSize() > 0) persistStorage();
    setTimeout(() => { backupReminder(); iosHint(); }, 2500);
  });
  window.addEventListener('hashchange', () => { if ((location.hash || '#/') === '#/' || location.hash === '') setTimeout(renderSchedule, 100); });
  window.cnOps = { icsText, upcoming, renderSchedule, recordSize, backupReminder };
})();
