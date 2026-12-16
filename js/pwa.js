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
  function recordSize() {
    let n = 0;
    try { const p = JSON.parse(get('civil_nav_prac_progress') || '{}'); n += Object.values(p).filter(x => x && x.solved).length; } catch (e) {}
    try { const c = JSON.parse(get('civil_nav_calc_stats') || '{}'); Object.values(c).forEach(x => { n += (x && x.n) || 0; }); } catch (e) {}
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
    if (deferredPrompt) html += '<button type="button" data-ops="install">📲 앱으로 설치</button>';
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
    if (!isIOS || standalone() || !isHttp) return;
    const visits = +get('civil_nav_visits') || 0, dismissed = +get('civil_nav_install_dismissed_at') || 0;
    if (visits >= 2 && recordSize() >= 5 && Date.now() - dismissed > 30 * DAY) bar('cn-install-bar', '<span>📲 Safari 아래쪽 공유 버튼 → <b>홈 화면에 추가</b>를 누르면 앱처럼 쓰고, 풀이 기록도 더 오래 보관돼요.</span><button type="button" data-ops="nodl" aria-label="닫기">알겠어요</button>', 'is-info');
  }

  // ---------- 4) 예전 파일 기록 옮기기 안내: 모든 첫 방문자에게 막대를 띄우지 않고, 내 기록 창과 홈 '자주 찾는 질문'에서 안내 ----------

  // ---------- 5) 다가오는 일정 ----------
  function renderSchedule() {
    const data = window.CN_SCHEDULE; if (!data || !Array.isArray(data.items)) return;
    const today = dkey(new Date());
    const up = data.items.filter(x => (x.end || x.date) >= today).sort((a, b) => a.date.localeCompare(b.date));
    let box = $('cn-upcoming');
    if (!up.length) { if (box) box.hidden = true; if (window.console) console.warn('[Civil Navigator] data/schedule.js에 다가오는 일정이 없습니다. 새 공고 일정을 추가하세요.'); return; }
    const faq = $('cn-home-faq'); if (!faq) return;
    if (!box) { box = document.createElement('section'); box.id = 'cn-upcoming'; box.className = 'cn-upc reveal is-in'; box.setAttribute('aria-labelledby', 'cn-upc-h'); faq.parentNode.insertBefore(box, faq); }
    const dday = (x) => { if (x.date <= today && (x.end || x.date) >= today) return '진행 중'; const n = Math.round((new Date(x.date + 'T00:00:00') - new Date(today + 'T00:00:00')) / DAY); return n === 0 ? 'D-DAY' : 'D-' + n; };
    box.innerHTML = `<div class="cn-upc-head"><h2 id="cn-upc-h" class="cn-faq-h">다가오는 일정</h2><span class="cn-upc-chk">확인일 ${esc(data.checked || '')} · 지원 전 공식 공고를 꼭 확인하세요</span></div>
      <ol class="cn-upc-list">${up.slice(0, 5).map(x => `<li><span class="cn-upc-d${dday(x) === '진행 중' || /^D-(DAY|[0-7])$/.test(dday(x)) ? ' is-soon' : ''}">${dday(x)}</span><span class="cn-upc-b"><b>${esc(x.title)}</b><small>${fmt(x.date)}${x.end ? ' ~ ' + fmt(x.end) : ''} · ${esc(x.who || '')}</small></span>${x.link ? `<a class="cn-upc-a" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">${esc(x.src || '공식 안내')} ↗</a>` : ''}</li>`).join('')}</ol>`;
    box.hidden = false;
  }

  // ---------- 이벤트 ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-ops]'); if (!t) return;
    const a = t.dataset.ops;
    if (a === 'update') { window._cnUpdating = true; if (window._cnWaitingSW) window._cnWaitingSW.postMessage({ type: 'SKIP_WAITING' }); else location.reload(); }
    else if (a === 'close') hideBar(t.dataset.for);
    else if (a === 'backup') { if (typeof window.exportUserData === 'function') window.exportUserData(); hideBar('cn-backup-bar'); }
    else if (a === 'later') { set('civil_nav_backup_nag_at', String(Date.now())); hideBar('cn-backup-bar'); }
    else if (a === 'install') { if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.finally(() => { deferredPrompt = null; hideBar('cn-install-bar'); renderRecordsInfo(); }); } }
    else if (a === 'nodl') { set('civil_nav_install_dismissed_at', String(Date.now())); hideBar('cn-install-bar'); }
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
  window.cnOps = { renderSchedule, recordSize, backupReminder };
})();
