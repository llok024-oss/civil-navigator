#!/usr/bin/env node
/* 검색용 글 모음 만들기 (guide/ 폴더와 sitemap.xml)

     node tools/build_pages.mjs          # 다시 만들기
     node tools/build_pages.mjs --check  # 최신인지 검사만 (다르면 실패)

   왜 필요한가: 사이트는 한 쪽(index.html) 안에서 화면이 바뀌어, 검색에는 첫 화면 하나만 걸립니다.
   그래서 같은 내용을 주소가 따로 있는 글로도 만들어 둡니다. 내용은 모두 사이트 자료에서 가져오므로
   guide/ 안의 파일은 직접 고치지 마세요. 자료를 고친 뒤 이 도구를 다시 실행하면 됩니다. */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), CHECK = process.argv.includes('--check');

/* ---------- 사이트 자료 읽기 ---------- */
const no = () => {}, cl = { add: no, remove: no, toggle: no, contains: () => false }, el0 = { classList: cl, style: {}, appendChild: no, setAttribute: no };
const win = { addEventListener: no, matchMedia: () => ({ matches: false, addEventListener: no }) };
const box = vm.createContext({ window: win, document: { addEventListener: no, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ ...el0 }), documentElement: el0, body: el0 }, localStorage: { getItem: () => null, setItem: no, removeItem: no }, location: { hash: '', host: '', pathname: '' }, navigator: {}, matchMedia: win.matchMedia, setTimeout: no, setInterval: no, clearTimeout: no, clearInterval: no, requestAnimationFrame: no, innerWidth: 1280, innerHeight: 900, console });
for (const f of ['data/practical-db.js', 'data/schedule.js', 'js/theory.js', 'js/written.js', 'js/calc.js', 'js/tools.js']) vm.runInContext(rd(f), box, { filename: f });
const W = win.cnWritten, C = win.cnCalc, DB = win.PRACTICAL_EXAM_DB, SCH = win.CN_SCHEDULE, G = win.cnTools.grade, IDX = rd('index.html'), CFG = rd('js/config.js');
const SITE = IDX.match(/<link rel="canonical" href="([^"]+)"/)[1], CHECKED = CFG.match(/CN_CONTENT_CHECKED = '([^']+)'/)[1], FB = CFG.match(/CN_FEEDBACK_URL = '([^']*)'/)[1];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), plain = (s) => String(s).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim(), dot = (d) => d.replace(/-/g, '.');
const nb = (s) => String(s).replace(/(<[^>]*>)|(\d|<\/su[bp]>) (?=[a-zA-Zμ°℃])/g, (m, t, d) => t || d + '\u00a0');
// index.html의 한 부분을 꺼냄. 화면 안 단추·계획 칸은 빼고, 앱 안 주소(#/…)는 앱으로 가는 주소로 바꿈
function grab(id, tag = 'div') { const k = IDX.indexOf(`id="${id}"`), i = IDX.lastIndexOf('<' + tag, k), re = new RegExp(`<${tag}\\b|</${tag}>`, 'g'); re.lastIndex = i; let d = 0, m; while ((m = re.exec(IDX))) { d += m[0][1] === '/' ? -1 : 1; if (!d) return IDX.slice(i, m.index + m[0].length); } throw new Error('없는 부분: ' + id); }
const clean = (h) => h.replace(/<!--[\s\S]*?-->/g, '').replace(/<button\b[\s\S]*?<\/button>/g, '').replace(/<i class="fa[^>]*><\/i>/g, '').replace(/ (?:class|style|id|onclick|data-[\w-]+|aria-[\w-]+)="[^"]*"/g, '').replace(/ data-[\w-]+(?=[ >])/g, '').replace(/href="#\//g, 'href="../#/');

/* ---------- 글 틀 ---------- */
const CSS = `:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#fff;color:#0f172a;font:16px/1.75 Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all;overflow-wrap:anywhere}a{color:#1d4ed8;text-underline-offset:3px}
.w{max-width:820px;margin:0 auto;padding:0 18px}.top{border-bottom:1px solid #e2e8f0}.top .w{display:flex;align-items:center;gap:18px;min-height:56px}.top a{display:inline-flex;align-items:center;min-height:56px;color:#0f172a;font-weight:700;text-decoration:none}.ex th{white-space:normal}.top a:first-child{margin-right:auto;font-size:17px;font-weight:800}
main{padding:28px 0 48px}h1{margin:0 0 8px;font-size:29px;line-height:1.35;letter-spacing:-.02em}h2{margin:38px 0 10px;font-size:21px;line-height:1.4;letter-spacing:-.01em}h3,.it h2{margin:0 0 4px;font-size:17px;line-height:1.5;letter-spacing:0}.lead{margin:0 0 18px;color:#475569}.go{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 26px}.btn{display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border:1.5px solid #cbd5e1;border-radius:12px;background:#fff;color:#0f172a;font:inherit;font-weight:700;text-decoration:none;cursor:pointer}.btn.is-main{border-color:#1d4ed8;background:#1d4ed8;color:#fff}
.it{padding:18px 0;border-top:1px solid #e2e8f0}.it p{margin:6px 0 0;color:#334155}.it .m{color:#64748b;font-size:14px}.f{margin:8px 0;padding:10px 14px;border-radius:12px;background:#f1f5f9;font-family:"KaTeX_Main",Cambria,"Times New Roman","Noto Serif KR",serif;font-size:20px;line-height:2;overflow-wrap:anywhere}.f.k{font-family:inherit;font-size:16px;font-weight:600;line-height:1.9}.q{margin:6px 0 10px;padding:0;list-style:none}.ans{margin:10px 0 0;padding:12px 16px;border-radius:12px;background:#f0fdf4;white-space:pre-line}.ex{margin:10px 0 0;padding:12px 16px;border:1px solid #dbe4f0;border-radius:12px}.ex ol{margin:8px 0 0;padding-left:22px}
.it sub,.it sup{font-size:.68em;line-height:0}.cc-fx{display:flex;flex-direction:column;align-items:flex-start;gap:6px}.cc-fx .wf-fr{max-width:100%}.wf-fr{display:inline-flex;flex-direction:column;align-items:stretch;margin:0 .16em;font-size:.9em;line-height:1.28;text-align:center;vertical-align:middle}.wf-fr>span:first-child{padding:0 .3em .1em;border-bottom:1.5px solid currentColor}.wf-fr>span:last-child{padding:.12em .3em 0}.wf-rt{position:relative;display:inline-block;padding-left:.5em;line-height:1.3;vertical-align:middle}.wf-rt>svg{position:absolute;top:0;left:0;width:.52em;height:100%;overflow:visible}.wf-rt>span{display:inline-flex;align-items:center;padding:.08em .15em 0;border-top:1.4px solid currentColor}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.try{display:inline-flex;align-items:center;min-height:44px;margin-top:4px;font-weight:700;text-decoration:none}ul,ol{padding-left:22px}li{margin:5px 0}.tb{overflow-x:auto;margin:12px 0}table{width:100%;border-collapse:collapse;font-size:15px}th,td{padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top}th{background:#f1f5f9;white-space:nowrap}td p{margin:0 0 6px}.past{color:#64748b}.past th{background:none;font-weight:400}.past a,.past .note{color:inherit}dl{margin:0}dt{margin-top:14px;font-weight:800}dd{margin:2px 0 0;color:#334155}.ls{margin:0;padding:0;list-style:none}.ls li{margin:0;border-top:1px solid #e2e8f0}.ls a{display:block;padding:14px 0;color:#0f172a;font-weight:700;text-decoration:none}.ls a:hover{color:#1d4ed8}.ls small{display:block;color:#64748b;font-size:14px;font-weight:400}
.note{color:#64748b;font-size:14px}.old{padding:12px 16px;border-radius:12px;background:#fef3c7;color:#78350f;font-weight:700}footer{border-top:1px solid #e2e8f0;padding:22px 0 40px;color:#64748b;font-size:14px}@media(max-width:600px){h1{font-size:24px}.f{font-size:18px}th,td{padding:9px 8px;font-size:14px}}
@media print{.top,.go,.more,.try,footer{display:none}main{padding:0}.it{break-inside:avoid;padding:10px 0}.w{max-width:none;padding:0}body{font-size:12.5px}.f{font-size:15px}}`;
const pages = [];
function page(slug, o) {   // o: title 검색에 보일 제목, h 큰 제목, d 설명, lead, go [[글자, 주소]], body, print, group, css 이 쪽에만 쓰는 모양
  const url = SITE + 'guide/' + (slug === 'index' ? '' : slug + '.html'), d = esc(plain(o.d)), t = esc(o.title);
  const btn = (o.go || []).map(([a, b], i) => `<a class="btn${i ? '' : ' is-main'}" href="../${b}">${a}</a>`).join('') + (o.print ? '<button type="button" class="btn" onclick="print()">인쇄</button>' : '');
  pages.push({ slug, url, title: o.title, group: o.group, name: o.name || o.h, desc: o.s || '', html: `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t} · Civil Navigator</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}icons/og-image.png?v=3">
<meta property="og:locale" content="ko_KR">
<link rel="icon" type="image/svg+xml" href="../icons/icon.svg">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>${CSS}${o.css || ''}</style>
</head>
<body>
<header class="top"><div class="w"><a href="../">Civil Navigator</a><a href="./">글 모음</a><a href="../#/learn/today">오늘의 공부</a></div></header>
<main><div class="w">
<h1>${o.h}</h1>
<p class="lead">${o.lead}</p>
${btn ? `<div class="go">${btn}</div>` : ''}
${o.body}
@@MORE:${o.group || ''}:${slug}@@
</div></main>
<footer><div class="w">학부생이 만든 비영리 학습 자료입니다. ${FB ? '틀린 곳을 찾으면 <a href="../#/feedback">알려 주세요</a>.' : '틀린 곳이 있을 수 있으니 시험이나 지원 전에는 공식 자료를 한 번 더 확인하세요.'}</div></footer>
</body>
</html>
` });
}

/* ---------- 필기 공식 (과목별) ---------- */
const WS = ['written-mechanics', 'written-surveying', 'written-hydraulics', 'written-concrete', 'written-soil', 'written-water-supply'];
W.SUBJ.forEach((nm, s) => {
  const L = W.LIST.filter((x) => x.s === s);
  page(WS[s], { group: 'w', name: `${nm} 공식 ${L.length}개`, s: L.slice(0, 4).map((x) => plain(x.name)).join(', ') + ' 등', title: `토목기사 필기 ${nm} 공식 ${L.length}개 정리`, h: `토목기사 필기 ${nm} 공식 ${L.length}개`, d: `토목기사 필기 ${nm}에서 계산문제로 나오는 공식 ${L.length}개. 기호의 뜻과 헷갈리기 쉬운 점, 숫자를 넣은 풀이를 함께 적었습니다.`, lead: '기호의 뜻과 헷갈리기 쉬운 점을 함께 적었습니다. 외운 뒤에는 숫자가 매번 바뀌는 네 개 보기 문제로 확인해 보세요.', go: [['문제로 풀어 보기', '#/learn/written?s=' + s]], print: 1,
    body: L.map((x, i) => { const q = W.build({ i: x.id, s: 20270102 + i }); return `<section class="it"><h2>${i + 1}. ${x.name}</h2><div class="f">${x.f}</div><p class="m">${x.v}</p><p>${x.tip}</p><div class="ex"><b>예</b> ${nb(q.p.q)}<ol>${q.p.st.map((y) => `<li>${nb(y)}</li>`).join('')}</ol></div><a class="try" href="../#/learn/written?f=${x.id}">이 공식 문제 풀어 보기</a></section>`; }).join('\n') });
});

/* ---------- 필기 이론 (과목별) ---------- */
const TS = ['theory-mechanics', 'theory-surveying', 'theory-hydraulics', 'theory-concrete', 'theory-soil', 'theory-water-supply'], TN = { 3: ' 철근콘크리트의 기준 숫자는 콘크리트구조기준(2012년) 원문에서 확인하고, 그 뒤 바뀐 값은 지금 기준(KDS 14 20)으로 적었습니다.', 5: ' 기준 숫자는 상수도·하수도설계기준(2022년)에서 확인하고 근거를 적었습니다.' }, N4 = ['①', '②', '③', '④'];
W.TSUBJ.forEach((s) => {
  const nm = W.SUBJ[s], L = W.TH.filter((x) => x.s === s), slug = TS[s]; if (!slug) throw new Error('새 과목: ' + nm); let i = 0;
  page(slug, { group: 't', css: '.o{margin:10px 0 0;padding:0;list-style:none}.o li{margin:0;padding:9px 12px;border-radius:10px}.o li.y{background:#f0fdf4}.o small{display:block;color:#475569;font-size:14.5px;line-height:1.65}', name: `${nm} 이론 ${L.length}문항`, s: W.UNIT[s].join(', '), title: `토목기사 필기 ${nm} 이론 문제 ${L.length}문항 (정답과 해설)`, h: `토목기사 필기 ${nm} 이론 문제 ${L.length}문항`, d: `토목기사 필기 ${nm} 이론을 단원별로 묻는 문제 ${L.length}문항. 정답뿐 아니라 나머지 보기가 왜 틀린지도 한 줄씩 적었습니다.`, lead: `보기 네 개가 왜 맞고 틀린지 모두 적었습니다. 기출문제를 옮긴 것이 아니라 새로 만든 문제입니다.${TN[s] || ''} 답을 가리고 풀려면 사이트에서 연습하세요.`, go: [['답을 가리고 풀어 보기', '#/learn/written?t=' + s], ['공식과 계산 문제', '#/learn/written?s=' + s]], print: 1,
    body: W.UNIT[s].map((un, u) => `<h2>${un}</h2>` + L.filter((x) => x.s === s && x.u === u).map((x) => { i++; const q = W.build({ i: x.id, s: 20270102 + i * 7 }); return `<section class="it"><h3>${i}. ${nb(x.q)}</h3><ul class="o">${q.list.map((o, k) => `<li${o.ok ? ' class="y"' : ''}>${N4[k]} ${o.ok ? `<b>${nb(o.t)}</b> (정답)` : nb(o.t)}<small>${nb(o.why)}</small></li>`).join('')}</ul>${x.src ? `<p class="m">근거: ${x.src}</p>` : ''}</section>`; }).join('\n')).join('\n') });
});

/* ---------- 실기 서술형 (분야별) ---------- */
const PS = { '토공 및 지반/기초': ['practical-earthwork', '토공·지반·기초'], '터널공': ['practical-tunnel', '터널'], '도로 및 포장공': ['practical-pavement', '도로·포장'], '항만 및 수자원': ['practical-harbor', '항만·수자원'], '콘크리트공': ['practical-concrete', '콘크리트'], '일반토목시공': ['practical-general', '일반 시공'], '교량공': ['practical-bridge', '교량'], '시공관리 및 품질/안전': ['practical-management', '시공관리·품질·안전'] };
for (const k of Object.keys(PS)) if (!DB.some((q) => q.subject === k)) throw new Error('분야 이름이 바뀜: ' + k);
if (DB.some((q) => !PS[q.subject])) throw new Error('새 분야: ' + [...new Set(DB.map((q) => q.subject))].filter((k) => !PS[k]));
for (const [k, [slug, nm]] of Object.entries(PS)) {
  const L = DB.filter((q) => q.subject === k).sort((a, b) => (a.isExpected ? 1 : 0) - (b.isExpected ? 1 : 0) || (b.frequency || 1) - (a.frequency || 1) || (a.id < b.id ? -1 : 1)), n = L.filter((q) => !q.isExpected).length;
  const miss = L.filter((q) => !q.topic || !q.explanation); if (miss.length) throw new Error('짧은 제목이나 한 줄 설명이 없음: ' + miss.map((q) => q.id));
  page(slug, { group: 'p', name: `${nm} ${L.length}문항`, s: `기출 ${n}문항${L.length > n ? `, 예상 ${L.length - n}문항` : ''}`, title: `토목기사 실기 말따먹기 ${nm} ${L.length}문항 (정답과 한 줄 설명)`, h: `토목기사 실기 서술형(말따먹기) ${nm} ${L.length}문항`, d: `토목기사 실기 필답형에 나온 ${nm} 서술형 ${L.length}문항의 답을 쉬운 말로 쓰고 왜 그런지 한 줄씩 설명했습니다. 많이 나온 순서로 정리하고 나온 회차를 적었습니다.`, lead: '많이 나온 문제부터 적었습니다. 괄호 안은 나온 회차입니다(24-1은 2024년 1회). 답은 시험에 쓰는 말을 살려 쉬운 말로 썼고, 왜 그런지 한 줄씩 덧붙였습니다. 시험에 나온 문제 문장은 연습 화면에서 볼 수 있습니다.', go: [['답을 가리고 연습하기', '#/learn/practical'], ['오늘 풀 문제만 보기', '#/learn/today']], print: 1,
    body: L.map((q, i) => `<section class="it"><h2>${i + 1}. ${esc(q.topic)}</h2><p class="m">${q.isExpected ? '예상문제' : `${q.frequency || 1}번 나옴${(q.rounds || []).length ? ` (${esc(q.rounds.join(', '))})` : ''}`}</p>${q.brief ? `<p>${esc(q.brief).replace(/ (?=[②-⑳])/g, '<br>')}</p>` : ''}<div class="ans">${esc(q.modelAnswer)}</div><p>${esc(q.explanation)}</p></section>`).join('\n') });
}

/* ---------- 실기 계산문제 (분야별) ---------- */
const CSLUG = { '토질·기초': 'calc-soil', '콘크리트': 'calc-concrete', '토공·건설기계': 'calc-earthwork', '공정·품질관리': 'calc-schedule', '물량산출': 'calc-quantity', '구조·역학': 'calc-structure', '도로·수문·암반': 'calc-road-hydrology' };
[...new Set(C.TYPES.map((t) => t.group))].forEach((g) => {
  const L = C.TYPES.filter((t) => t.group === g), slug = CSLUG[g]; if (!slug) throw new Error('새 분야: ' + g);
  page(slug, { group: 'c', name: `${g} ${L.length}개 유형`, s: L.slice(0, 4).map((x) => plain(x.name)).join(', ') + (L.length > 4 ? ' 등' : ''), title: `토목기사 실기 계산문제 ${g} ${L.length}개 유형 (공식과 풀이)`, h: `토목기사 실기 계산문제: ${g}`, d: `토목기사 실기 필답형 계산문제 가운데 ${g} ${L.length}개 유형의 공식, 예제, 단계별 풀이를 정리했습니다.`, lead: '유형마다 공식과 예제, 풀이를 하나씩 실었습니다. 사이트에서는 숫자가 매번 바뀌고 답을 채점해 줍니다.', go: [['숫자를 바꿔 풀어 보기', '#/learn/calc']], print: 1,
    body: L.map((t, j) => { const b = C.build({ t: t.id, s: 7001 + j * 13 }); return `<section class="it"><h2>${j + 1}. ${t.name}</h2><div class="f k">${C.fxHtml(t)}</div><div class="ex"><b>예제</b> <div class="tb">${nb(b.q)}</div><ul class="q">${b.parts.map((p) => `<li>${p.label}${p.unit ? ` <small>(${p.unit})</small>` : ''}</li>`).join('')}</ul><b>풀이</b><ol>${b.steps.map((x) => `<li>${nb(x)}</li>`).join('')}</ol></div><a class="try" href="../#/learn/calc?t=${t.id}">숫자를 바꿔 풀어 보기</a></section>`; }).join('\n') });
});

/* ---------- 시험과 채용 일정 ---------- */
const WD = '일월화수목금토', day = (s) => { const d = new Date(s + 'T00:00:00Z'); return `${d.getUTCMonth() + 1}.${d.getUTCDate()}(${WD[d.getUTCDay()]})`; }, span = (x) => day(x.date) + (x.end && x.end !== x.date ? '~' + day(x.end) : '');
const exam = clean(grab('exam-guide-section', 'section')), tbl = exam.match(/<table>[\s\S]*?<\/table>/g);
const e27 = clean(grab('exam-2027')), lis = e27.match(/<ul>[\s\S]*?<\/ul>/)[0], eday = clean(grab('exam-day')).match(/<ul>[\s\S]*?<\/ul>/)[0];
page('exam-2027', { group: 'i', name: '2027년 토목기사 시험일정과 합격 기준', s: '접수·시험·발표 날짜, 과목, 합격률', title: '2027년 토목기사 시험일정 · 합격 기준 · 합격률', h: '2027년 토목기사 시험일정과 합격 기준', d: '2027년 토목기사 제1회·제2회·제3회 필기와 실기의 원서접수, 시험, 합격 발표 날짜. 과목, 합격 기준, 2025년 합격률도 정리했습니다.', lead: `한국산업인력공단 2027년도 시행계획(공고 제2026-195호) 기준입니다. ${dot(CHECKED)}에 확인했습니다. 접수하기 전에 큐넷에서 한 번 더 확인하세요.`, go: [['시험일까지 공부 계획 세우기', '#/learn/exam#cn-examplan'], ['응시자격과 준비 순서', '#/learn/exam']],
  body: `<h2>2027년 일정</h2><div class="tb">${tbl[1]}</div>${lis}<p class="note">출처: <a href="https://q-net.or.kr/man004.do?ARTL_SEQ=5283125&amp;BOARD_ID=Q001&amp;gId=&amp;gSite=Q&amp;id=man00402" rel="noopener">큐넷 2027년도 시행계획 공고</a></p><h2>과목과 합격 기준</h2><div class="tb">${tbl[0]}</div><h2>시험장에 가져갈 것</h2>${eday}` });
const by = {}, NOTE = (SCH.checkedNote || '').replace(/(\d{4})-(\d\d)-(\d\d)/g, (m, a, b, c) => `${a}.${+b}.${+c}`); SCH.items.filter((x) => (x.end || x.date) >= '2027-01-01').sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((x) => { (by[x.date.slice(0, 7)] = by[x.date.slice(0, 7)] || []).push(x); });
page('schedule-2027', { group: 'i', name: '2027년 토목 시험·채용 일정', s: '토목기사, 9급·7급, 한능검, 공기업을 달마다', title: '2027년 토목 시험·채용 일정 (토목기사, 9급·7급, 한능검, 공기업)', h: '2027년 토목 시험·채용 일정', d: '토목기사, 국가직·지방직 9급과 7급 토목직, 한국사능력검정시험, 공기업 채용의 접수·시험·발표 날짜를 달마다 정리했습니다.', lead: `확인한 날: ${dot(SCH.checked || CHECKED)}${NOTE ? ` (${esc(NOTE)})` : ''}. 날짜는 바뀔 수 있으니 지원하기 전에 공식 안내를 확인하세요.`, go: [['가까운 일정만 보기', '#/'], ['내 시험까지 계획 세우기', '#/learn/exam#cn-examplan']], print: 1,
  body: Object.keys(by).map((m) => `<h2>${+m.slice(0, 4)}년 ${+m.slice(5)}월</h2><div class="tb"><table><tbody>${by[m].map((x) => `<tr data-e="${x.end || x.date}"><th scope="row">${span(x)}</th><td>${x.link ? `<a href="${esc(x.link)}" rel="noopener">${esc(x.title)}</a>` : esc(x.title)}<br><span class="note">${esc(x.who || '')}</span></td></tr>`).join('')}</tbody></table></div>`).join('') + `<script>(function () { var t = new Date(Date.now() + 324e5).toISOString().slice(0, 10), r = document.querySelectorAll('tr[data-e]'); for (var i = 0; i < r.length; i++) if (r[i].getAttribute('data-e') < t) r[i].className = 'past'; })();</script>` });

/* ---------- 면접 · 용어 · 등급 ---------- */
const qb = grab('interview-question-bank'), qs = [...qb.matchAll(/<details class="cn-qb"[^>]*><summary>([\s\S]*?)<\/summary>\s*<ol>([\s\S]*?)<\/ol>/g)].map((m) => [plain(m[1]), [...m[2].matchAll(/<li><b>([\s\S]*?)<\/b><span>([\s\S]*?)<\/span><\/li>/g)].map((x) => [x[1], x[2]])]), qn = qs.reduce((a, x) => a + x[1].length, 0);
if (qn < 30) throw new Error('면접 질문을 못 읽음 ' + qn);
page('interview', { group: 'i', name: `토목 기술면접 질문 ${qn}개`, s: '구조, 지반, 수자원, 도로, 시공, 공기업', title: `토목 기술면접 질문 ${qn}개와 답변 키워드`, h: `토목 기술면접 질문 ${qn}개와 답변 키워드`, d: `설계사·시공사·공기업 토목 기술면접에 대비한 질문 ${qn}개. 구조, 지반, 수자원, 도로, 시공 분야별로 답에 들어갈 키워드와 말할 순서를 적었습니다.`, lead: '모범답안을 외우기보다 키워드 세 개와 말할 순서만 잡고 자기 말로 답해 보세요. 숫자와 기준은 최신 설계기준에서 확인하세요.', go: [['시간을 재고 말해 보기', '#/prep/interview#cn-talk']], print: 1, body: qs.map(([h, l]) => `<h2>${h}</h2>` + l.map(([q, a]) => `<section class="it"><h3>${q}</h3><p>${a}</p></section>`).join('')).join('\n') });
const gl = [...IDX.slice(IDX.indexOf('<div class="cn-glossary">')).split('</div>')[0].matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)];
if (gl.length < 40) throw new Error('용어를 못 읽음 ' + gl.length);
page('glossary', { group: 'i', name: `토목 용어 ${gl.length}개`, s: '발주처, 성과품, 시방서, 기성처럼 처음 듣는 말', title: `토목 용어 ${gl.length}개 쉬운 설명 (신입생·신입사원용)`, h: `토목 용어 ${gl.length}개, 쉬운 말로`, d: `발주처, 성과품, 시방서, 기성, 토공, 옹벽, 암거처럼 토목 수업과 현장에서 자주 나오는 용어 ${gl.length}개를 쉬운 말로 풀었습니다.`, lead: '수업과 현장에서 자주 나오는 말을 짧게 풀었습니다.', go: [['도면을 그림으로 읽어 보기', '#/learn/basics#cn-draw-h']], print: 1, body: `<dl>${gl.map((x) => `<dt>${x[1]}</dt><dd>${x[2]}</dd>`).join('')}</dl>` });
const yr = (c, cut) => { const y = G.yearsTo(c, 20, 1, 0, cut); return y === 0 ? '바로' : isFinite(y) && y < 41 ? `약 ${G.ym(y)}` : '경력만으로는 안 됨'; }, src = clean(grab('cn-grade-box')).match(/<details>[\s\S]*?<\/details>/)[0].replace(/<summary>[\s\S]*?<\/summary>/, '').replace(/<\/?details>/g, '');
page('engineer-grade', { group: 'i', name: '건설기술인 등급 기준', s: '초급·중급·고급·특급까지 걸리는 기간', title: '건설기술인 등급 기준과 역량지수 (초급·중급·고급·특급)', h: '건설기술인 등급은 어떻게 정해질까', d: '건설기술인 등급은 자격, 학력, 경력, 교육 점수를 더한 역량지수로 정합니다. 토목기사, 기술사, 산업기사, 자격증이 없을 때 등급마다 몇 년이 걸리는지 계산했습니다.', lead: '자격, 학력, 경력, 교육 점수를 더한 역량지수로 초급부터 특급까지 나눕니다. 설계·시공 기술인은 35점이 초급, 55점이 중급, 65점이 고급, 75점이 특급입니다.', go: [['내 등급 계산하기', '#/careers/lifelong#cn-grade-box']],
  body: `<h2>4년제 졸업 기준, 등급까지 걸리는 경력</h2><div class="tb"><table><thead><tr><th>가진 자격</th><th>초급</th><th>중급</th><th>고급</th><th>특급</th></tr></thead><tbody>${[['기술사', 40], ['기사', 30], ['산업기사', 20], ['자격증 없음', 10]].map(([n, c]) => `<tr><th scope="row">${n}</th>${[35, 55, 65, 75].map((k) => `<td>${yr(c, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">토목·건설 관련 학과 4년제 졸업(학력 20점), 참여기술인으로 일한 경력, 교육 점수 없이 계산했습니다. 기술사는 실무 경력을 쌓은 뒤에 딸 수 있어 표보다 늦어집니다.</p><h2>알아 둘 것</h2>${src}` });

/* ---------- 한국수자원공사 공고 ---------- */
const kw = clean(grab('intel-kwater', 'tr')).match(/<td>[\s\S]*?<\/td>/g).map((x) => x.slice(4, -5).trim());
page('kwater-2027', { group: 'i', name: '한국수자원공사 2027년 상반기 토목 채용', s: '인원, 서류 배점, 필기, 면접', title: '한국수자원공사 2027년 상반기 토목 채용 정리 (서류 배점·필기·면접)', h: '한국수자원공사 2027년 상반기 토목 채용', d: '한국수자원공사(K-water) 2027년 상반기 일반직 5급 토목 101명 채용. 유역별 인원, 서류 어학 80점·자격증 20점 배점, 필기와 면접, 접수 기간을 공고문에서 정리했습니다.', lead: '접수는 2027년 1월 7일(목)부터 1월 14일(목) 14시까지입니다. 공고문을 2027년 1월 2일에 확인했습니다.', go: [['내 서류 점수 계산하기', '#/prep/checklist?goal=kwater']],
  body: `<p class="old" id="old" hidden>이 공고의 접수는 끝났습니다. 다음 공고를 준비할 때 참고하세요.</p><script>if (Date.now() > Date.parse('2027-01-14T14:00:00+09:00')) document.getElementById('old').hidden = false;</script><div class="tb"><table><tbody>${[['지원 조건', kw[1]], ['서류', kw[2]], ['필기와 면접', kw[3]], ['근무', kw[4]]].map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b.replace(/<br>· <a [\s\S]*?<\/a>/g, '').replace(/<br>· <\/p>/g, '</p>').replace(/^· |(<p>)· /g, '$1').replace(/<br>· /g, '<br>')}</td></tr>`).join('')}</tbody></table></div><p class="note">출처: <a href="https://job.alio.go.kr/recruitview.do?idx=308558" rel="noopener">한국수자원공사 채용 공고문(잡알리오)</a></p>` });

/* ---------- 글 모음 첫 쪽 ---------- */
const GR = [['w', '토목기사 필기 공식'], ['t', '토목기사 필기 이론 문제'], ['p', '토목기사 실기 서술형(말따먹기)'], ['c', '토목기사 실기 계산문제'], ['i', '시험 일정과 취업']];
const list = (g, not) => pages.filter((p) => p.group === g && p.slug !== not).map((p) => `<li><a href="${p.slug}.html">${p.name}${p.desc ? `<small>${esc(p.desc)}</small>` : ''}</a></li>`).join('');
page('index', { title: '토목기사 공식·기출 정리와 토목 시험 일정 글 모음', h: '글 모음', d: `토목기사 필기 공식 ${W.LIST.length}개와 이론 ${W.TH.length}문항, 실기 서술형 ${DB.length}문항, 계산문제 ${C.TYPES.length}개 유형, 2027년 시험 일정, 면접 질문을 글로 모았습니다.`, lead: '사이트에 있는 내용을 읽고 인쇄하기 좋게 글로 옮겼습니다. 문제를 풀고 채점하려면 사이트에서 연습하세요.', go: [['오늘의 공부 시작하기', '#/learn/today'], ['사이트 첫 화면', '']], body: GR.map(([g, h]) => `<h2>${h}</h2><ul class="ls">${list(g)}</ul>`).join('') });
pages.forEach((p) => { p.html = p.html.replace(/@@MORE:(\w*):[\w-]*@@/, (m, g) => (g ? `<div class="more"><h2>함께 볼 글</h2><ul class="ls">${list(g, p.slug)}</ul></div>` : '')).replace(/[ \t]+\n/g, '\n'); if (/undefined|NaN|@@/.test(p.html)) throw new Error('빈 값: ' + p.slug); });

/* ---------- 쓰기 ---------- */
const out = pages.map((p) => ['guide/' + p.slug + '.html', p.html]), old = fs.existsSync(path.join(ROOT, 'sitemap.xml')) ? rd('sitemap.xml') : '', t = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const same = (f, h) => fs.existsSync(path.join(ROOT, f)) && rd(f) === h, last = (u, keep) => { const m = old.match(new RegExp('<loc>' + u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</loc><lastmod>([^<]+)')); return keep && m ? m[1] : t; };
const homeDay = (IDX.match(/프로그램 수정일: (\d{4})\.(\d\d)\.(\d\d)/) || []).slice(1).join('-') || t;
out.push(['sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${SITE}</loc><lastmod>${homeDay}</lastmod></url>\n${pages.map((p) => `<url><loc>${p.url}</loc><lastmod>${last(p.url, same('guide/' + p.slug + '.html', p.html))}</lastmod></url>`).join('\n')}\n</urlset>\n`]);
const diff = out.filter(([f, h]) => !same(f, h)).map((x) => x[0]), dir = path.join(ROOT, 'guide'), extra = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => !out.some((o) => o[0] === 'guide/' + f)) : [];
if (CHECK) { if (diff.length || extra.length) { console.log('글 모음이 최신이 아닙니다. node tools/build_pages.mjs 를 실행하세요: ' + diff.concat(extra).slice(0, 5).join(', ')); process.exit(1); } console.log(`글 모음 ${pages.length}쪽 최신`); process.exit(0); }
fs.mkdirSync(dir, { recursive: true }); extra.forEach((f) => fs.unlinkSync(path.join(dir, f))); out.forEach(([f, h]) => fs.writeFileSync(path.join(ROOT, f), h));
console.log(`글 모음 ${pages.length}쪽과 sitemap.xml을 만들었습니다 (바뀐 파일 ${diff.length}개, 모두 ${Math.round(out.reduce((a, x) => a + Buffer.byteLength(x[1]), 0) / 1024)}KB)`);
