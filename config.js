/* ===== Civil Navigator 유지보수 설정: 정보 확인일 · 오프라인 수식 대체 ===== */
document.documentElement.classList.add('cn-ready');   // 스크립트가 모두 실행됨 → '불러오는 중' 줄 끄기
document.addEventListener('DOMContentLoaded', () => setTimeout(() => document.documentElement.classList.remove('cn-deep'), 50));   // 링크로 바로 들어온 화면은 다 그린 뒤에 보여 줌 (각 화면이 0~30ms 뒤에 그려짐)
window.CN_FEEDBACK_URL = '';   // 의견 받을 주소 (구글 폼 · 네이버 폼 · 오픈채팅 링크). 비워 두면 의견 창에 '내용 복사하기'만 보임
window.CN_JOBS_URL = 'https://raw.githubusercontent.com/llok024-oss/civil-navigator/jobs-data/jobs.json';   // 접수 중인 공고 목록 (.github/workflows/jobs.yml이 매일 만듦)
window.CN_CONTENT_CHECKED = '2026-12-16';   // 공고·일정·제도 정보를 마지막으로 모두 확인한 날
window.CN_CONTENT_PART = '2027-01-02';   // 그 뒤에 일부만 다시 확인한 날 (모두 확인했으면 위 날짜를 바꾸고 여기는 빈 따옴표)
(function () {
  function daysSince(ymd) { const t = new Date(ymd + 'T00:00:00'); return Math.floor((Date.now() - t.getTime()) / 86400000); }
  function freshRoute() { const h = location.hash || '#/'; return /^#\/learn\/exam|^#\/prep/.test(h); }   // [v13.6] 홈은 '다가오는 일정' 카드에 확인일이 있어 제외
  function showFreshness() {
    const days = daysSince(window.CN_CONTENT_CHECKED);
    let el = document.getElementById('cn-freshness');
    if (!el) {
      el = document.createElement('p'); el.id = 'cn-freshness';
      const main = document.querySelector('main') || document.body;
      main.insertBefore(el, main.firstChild);
    }
    const dot = (x) => String(x || '').replace(/-/g, '.'), d = dot(window.CN_CONTENT_CHECKED), part = dot(window.CN_CONTENT_PART);
    if (days > 180) {
      el.className = 'is-stale';
      el.textContent = '⚠ 공고·시험 일정 정보는 ' + d + ' 기준이며 6개월 이상 지났습니다. 지원 전 반드시 공식 공고를 확인하세요.';
    } else {
      el.className = '';
      el.textContent = '공고·시험 일정 정보 확인일: ' + d + (part ? ' (일부 ' + part + ')' : '') + ' · 지원 전 공식 공고를 꼭 확인하세요.';
    }
    el.hidden = days <= 180 && !freshRoute();   // [v13.5] 일정·채용 화면(시험 안내·취업 준비)에만 표시
  }
  // KaTeX(CDN)를 못 불러온 오프라인 환경에서 $...$ 수식을 읽을 수 있는 글자로 바꿈
  function texToText(t) {
    let s = t;
    for (let i = 0; i < 3; i++) s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)');
    s = s.replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}/g, '$1')
         .replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
         .replace(/\\times/g, '×').replace(/\\cdot/g, '·').replace(/\\sim/g, '~').replace(/\\approx/g, '≈')
         .replace(/\\le(?:q)?\b/g, '≤').replace(/\\ge(?:q)?\b/g, '≥').replace(/\\rightarrow|\\to\b|\\implies/g, '→')
         .replace(/\\mu/g, 'μ').replace(/\\Sigma/g, 'Σ').replace(/\\sigma/g, 'σ').replace(/\\delta/g, 'δ').replace(/\\Delta/g, 'Δ')
         .replace(/\\phi/g, 'φ').replace(/\\gamma/g, 'γ').replace(/\\rho/g, 'ρ').replace(/\\tau/g, 'τ').replace(/\\alpha/g, 'α').replace(/\\beta/g, 'β')
         .replace(/\\%/g, '%').replace(/\\,|\\;|\\!|\\ /g, ' ').replace(/\\circ/g, '°').replace(/\\max/g, 'max').replace(/\\min/g, 'min')
         .replace(/\\bar\{([^{}]*)\}/g, '$1̄').replace(/\^\{([^{}]*)\}/g, '^$1').replace(/_\{([^{}]*)\}/g, '_$1')
         .replace(/\^2\b/g, '²').replace(/\^3\b/g, '³').replace(/[{}]/g, '').replace(/\\/g, '');
    return s;
  }
  function texFallback(root) {
    if (window.renderMathInElement || window.cnKatex !== 'fail') return;   // 아직 안 받았거나 받는 중이면 기다림
    const walker = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    while (walker.nextNode()) { const v = walker.currentNode.nodeValue; if (v && (v.indexOf('$') >= 0 || v.indexOf('\\(') >= 0)) nodes.push(walker.currentNode); }
    nodes.forEach(n => {
      n.nodeValue = n.nodeValue.replace(/\$([^$]{1,160})\$/g, (m, x) => texToText(x)).replace(/\\\(([^)]{1,160})\\\)/g, (m, x) => texToText(x));
    });
  }
  window.cnTexFallback = texFallback;
  document.addEventListener('DOMContentLoaded', showFreshness);   // 그림까지 다 받은 뒤에 넣으면 내용이 한 줄 밀려 내려가므로 먼저
  window.addEventListener('load', function () {
    showFreshness();
    window.addEventListener('hashchange', showFreshness);
    setTimeout(function () { texFallback(document.body); }, 1500);
    window.addEventListener('hashchange', function () { setTimeout(function () { texFallback(document.body); }, 400); });
  });
})();
// [v15.2] 숫자와 단위 사이에서 줄이 바뀌지 않게 (예: '15 km²'). 태그 안은 건드리지 않음
window.cnNb = function (s) { return String(s).replace(/(<[^>]*>)|(\d|<\/su[bp]>) (?=[a-zA-Zμ°℃])/g, function (m, tag, d) { return tag || d + '\u00a0'; }); };
