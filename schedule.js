/* =====================================================================
   다가오는 일정 데이터 (홈 화면 '다가오는 일정'에 표시)
   - 날짜(date)가 지나면 홈에서 자동으로 빠집니다. 끝나는 날(end)이 있으면 그날까지 보입니다.
   - 홈에는 가장 가까운 5개만 보이므로, 1년 치를 미리 넣어 두어도 됩니다.
   - 새 공고가 나오면 아래 목록에 한 줄씩 추가하고, checked(확인한 날)를 바꾸세요.
   - 형식: { date: 'YYYY-MM-DD', end: 'YYYY-MM-DD'(선택), title: '제목', who: '누구에게 중요한지', link: '공식 안내 주소', src: '출처' }
   - 본문 곳곳에 적힌 날짜(채용 기준·채용요건 진단 화면)는 따로 고쳐야 합니다. README의 '일정 고치기'를 보세요.
   - 2026-12-16 추가분 출처: 토목기사 = 한국산업인력공단 2027년도 시행계획(공고 제2026-195호),
     국가직 9급·PSAT = 인사혁신처 2027년 일정 발표(2026.11.05), 지방직 = 지방자치단체 인터넷원서접수센터 2027년 일정(2026.11.26),
     한능검 = 국사편찬위원회 2027년도 시행 일정. 각각 서로 다른 출처 두 곳 이상에서 날짜를 대조함.
   - 2027-01-02 추가분 출처: 국가직 7급 1·2차 발표·2차 시험·면접·최종 발표와 9급 시험장소 공고 = 인사혁신처 공고 제2026-595호,
     한국수자원공사 = 2027년 상반기 일반직 신입사원 공채 공고문(잡알리오 308558), 한능검 지역별 접수일 = 제82회 시행 안내.
   ===================================================================== */
(function () {
  const QNET = 'https://q-net.or.kr/man004.do?ARTL_SEQ=5283125&BOARD_ID=Q001&gId=&gSite=Q&id=man00402';
  const MPM = 'https://www.korea.kr/multi/visualNewsView.do?newsId=148975475';
  const MPM7 = 'https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4360&mode=view';
  const GOSI = 'https://gongmuwon.gosi.kr';   // 국가공무원 채용시스템 (원서접수·영어성적 등록)
  const KW = 'https://job.alio.go.kr/recruitview.do?idx=308558';
  const LOCAL = 'https://local.gosi.go.kr';
  const HIST = 'https://www.historyexam.go.kr';
  const Q = 'Q-Net', P = '인사혁신처', L = '원서접수센터', H = '국사편찬위원회';
  const civ = '토목기사 응시자';

  window.CN_SCHEDULE = {
    checked: '2026-12-16',
    checkedNote: '1월 접수 일정과 국가직은 2027-01-02 다시 확인',   // 따로 확인한 항목이 있으면 적기 (없으면 빈 따옴표)
    items: [
      // ---- 2026년 마무리
      { date: '2026-12-18', title: '토목기사 2026년 제3회 최종 합격자 발표', who: '3회 실기 응시자 (09:00 발표)', link: 'https://www.q-net.or.kr', src: 'Q-Net' },

      { date: '2026-12-29', title: '2027년 공무원 보수 확정 (국무회의 의결)', who: '공무원 준비생 (9급 초임 연 3,601만 원 수준 · 7~9급 1호봉 봉급 5.9% 인상)', link: 'https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4396&mode=view', src: '인사혁신처' },

      // ---- 공기업 채용 (2026-12-29 확인: LH 인턴 = 인크루트(잡알리오 제공)·링커리어, 박람회 = 공식 누리집·언론 — 각각 두 곳 대조)
      { date: '2026-12-28', end: '2027-01-06', title: 'LH(한국토지주택공사) 체험형 청년인턴 원서접수', who: '780명 모집, 기술직 61명 포함 · 학력 무관 (마지막 날 16시 마감)', link: 'https://www.lh.or.kr', src: 'LH 누리집' },
      { date: '2027-01-07', end: '2027-01-14', title: '한국수자원공사(K-water) 상반기 신입 공채 원서접수', who: '토목 101명 포함 305명 · 필수 자격 없음, 서류는 어학·자격증 점수순 (마지막 날 14시 마감)', link: KW, src: '잡알리오' },
      { date: '2027-01-30', title: '한국수자원공사(K-water) 상반기 신입 공채 필기시험', who: '서류 합격자 (서류 발표 1.21 · NCS 40문항 + 직무 40문항)', link: KW, src: '잡알리오' },
      { date: '2027-01-19', end: '2027-01-21', title: '2027년 공공기관 채용정보박람회', who: '공기업 준비생 (서울 양재 aT센터 · 10~18시, 마지막 날은 17시까지)', link: 'https://publicjob.kr', src: '박람회 누리집' },

      // ---- 토목기사 2027 (기사 정기검정 제1~3회)
      { date: '2027-01-18', end: '2027-01-21', title: '토목기사 제1회 필기 원서접수', who: civ + ' (첫날 10시~마지막 날 18시)', link: QNET, src: Q },
      { date: '2027-02-12', end: '2027-03-02', title: '토목기사 제1회 필기시험 (CBT)', who: civ, link: QNET, src: Q },
      { date: '2027-03-10', title: '토목기사 제1회 필기 합격(예정)자 발표', who: civ + ' (09:00 발표)', link: QNET, src: Q },
      { date: '2027-03-22', end: '2027-03-25', title: '토목기사 제1회 실기 원서접수', who: '제1회 필기 합격자 등', link: QNET, src: Q },
      { date: '2027-04-12', end: '2027-04-15', title: '토목기사 제2회 필기 원서접수', who: civ, link: QNET, src: Q },
      { date: '2027-04-18', title: '토목기사 제1회 실기 (필답형)', who: '전국 동시 시행', link: QNET, src: Q },
      { date: '2027-05-07', end: '2027-05-26', title: '토목기사 제2회 필기시험 (CBT)', who: civ, link: QNET, src: Q },
      { date: '2027-06-02', title: '토목기사 제2회 필기 합격(예정)자 발표', who: civ + ' (09:00 발표)', link: QNET, src: Q },
      { date: '2027-06-04', title: '토목기사 제1회 최종 합격자 발표 (1차)', who: '종목에 따라 1차(6.4) 또는 2차(6.11) — 큐넷에서 확인', link: QNET, src: Q },
      { date: '2027-06-11', title: '토목기사 제1회 최종 합격자 발표 (2차)', who: '종목에 따라 1차(6.4) 또는 2차(6.11) — 큐넷에서 확인', link: QNET, src: Q },
      { date: '2027-06-15', end: '2027-06-18', title: '토목기사 제2회 실기 원서접수', who: '제2회 필기 합격자 등', link: QNET, src: Q },
      { date: '2027-07-10', title: '토목기사 제2회 실기 (필답형)', who: '전국 동시 시행', link: QNET, src: Q },
      { date: '2027-07-20', end: '2027-07-23', title: '토목기사 제3회 필기 원서접수', who: civ, link: QNET, src: Q },
      { date: '2027-08-13', end: '2027-09-01', title: '토목기사 제3회 필기시험 (CBT)', who: civ, link: QNET, src: Q },
      { date: '2027-09-03', title: '토목기사 제2회 최종 합격자 발표 (1차)', who: '종목에 따라 1차(9.3) 또는 2차(9.10) — 큐넷에서 확인', link: QNET, src: Q },
      { date: '2027-09-08', title: '토목기사 제3회 필기 합격(예정)자 발표', who: civ + ' (09:00 발표)', link: QNET, src: Q },
      { date: '2027-09-10', title: '토목기사 제2회 최종 합격자 발표 (2차)', who: '종목에 따라 1차(9.3) 또는 2차(9.10) — 큐넷에서 확인', link: QNET, src: Q },
      { date: '2027-09-21', end: '2027-09-24', title: '토목기사 제3회 실기 원서접수', who: '제3회 필기 합격자 등', link: QNET, src: Q },
      { date: '2027-10-08', end: '2027-10-18', title: '큐넷 서비스 중단 (원서접수·환불·자격증 발급)', who: '10.8(금) 18시 ~ 10.18(월) 9시 — 하반기 공채에 낼 자격증 확인서는 미리 발급', link: QNET, src: Q },
      { date: '2027-11-06', end: '2027-11-14', title: '토목기사 제3회 실기 (필답형)', who: '종목별 11.6(토) 또는 11.14(일) — 수험표 확인', link: QNET, src: Q },
      { date: '2027-12-24', title: '토목기사 제3회 최종 합격자 발표 (1차)', who: '종목에 따라 1차(12.24) 또는 2차(12.31) — 큐넷에서 확인', link: QNET, src: Q },
      { date: '2027-12-31', title: '토목기사 제3회 최종 합격자 발표 (2차)', who: '종목에 따라 1차(12.24) 또는 2차(12.31) — 큐넷에서 확인', link: QNET, src: Q },

      // ---- 국가직 9급·7급, PSAT
      { date: '2027-01-25', end: '2027-01-29', title: '국가직 9급 공채 원서접수', who: '토목직 9급 (첫날 9시~마지막 날 18시)', link: GOSI, src: '원서접수' },
      { date: '2027-03-19', title: '국가직 9급 시험장소 공고', who: '토목직 9급 원서접수자', link: GOSI, src: P },
      { date: '2027-03-26', title: '국가직 9급 한능검 성적 인정 기준일', who: '이날까지 발표된 3급 이상 성적만 인정', link: GOSI, src: P },
      { date: '2027-03-27', title: '국가직 9급 공채 필기시험', who: '토목직 9급 (국어·영어·응용역학개론·토목설계)', link: GOSI, src: P },
      { date: '2027-04-30', title: '국가직 9급 필기 합격자 발표', who: '토목직 9급', link: MPM, src: P },
      { date: '2027-05-17', end: '2027-05-21', title: 'PSAT 기본 원서접수', who: '토목직 7급 1차 (응시 수수료 없음)', link: MPM, src: P },
      { date: '2027-05-27', end: '2027-06-01', title: '국가직 9급 면접시험', who: '필기 합격자', link: MPM, src: P },
      { date: '2027-06-16', title: '국가직 9급 최종 합격자 발표', who: '토목직 9급', link: MPM, src: P },
      { date: '2027-07-10', title: 'PSAT 기본 시험', who: '토목직 7급 (국가직 1차 · 지방직 국어 대체)', link: MPM7, src: P },
      { date: '2027-07-12', end: '2027-07-16', title: '국가직 7급 공채 원서접수', who: '토목직 7급 (영어·한능검 성적은 접수 마감일까지 발표분)', link: GOSI, src: '원서접수' },
      { date: '2027-08-03', title: 'PSAT 기본 합격자 발표', who: '토목직 7급', link: MPM7, src: P },
      { date: '2027-08-20', title: '국가직 7급 1차 합격자 발표', who: '토목직 7급', link: MPM7, src: P },
      { date: '2027-10-02', title: '국가직 7급 2차 시험', who: '토목직 7급 (물리학개론·응용역학·수리수문학·토질역학)', link: MPM7, src: P },
      { date: '2027-11-09', title: '국가직 7급 2차 합격자 발표', who: '토목직 7급', link: MPM7, src: P },
      { date: '2027-11-24', end: '2027-11-27', title: '국가직 7급 면접시험', who: '2차 합격자', link: MPM7, src: P },
      { date: '2027-12-09', title: '국가직 7급 최종 합격자 발표', who: '토목직 7급', link: MPM7, src: P },

      // ---- 지방직 9급·7급 (전국 동시, 1개 지자체만 접수)
      { date: '2027-03-22', end: '2027-03-26', title: '지방직 9급 원서접수', who: '토목직 9급 (전국 동시 시행 — 1개 지자체만 접수)', link: LOCAL, src: L },
      { date: '2027-06-19', title: '지방직 9급 필기시험', who: '토목직 9급 (전국 동시 시행)', link: LOCAL, src: L },
      { date: '2027-07-12', end: '2027-07-16', title: '지방직 7급 원서접수', who: '토목직 7급 (국어는 PSAT 기본으로 대체)', link: LOCAL, src: L },
      { date: '2027-10-16', title: '지방직 7급 필기시험', who: '토목직 7급', link: LOCAL, src: L },

      // ---- 한국사능력검정시험 2027
      { date: '2027-01-12', end: '2027-01-19', title: '한국사능력검정시험 제82회 정기 접수', who: '지역마다 시작일이 다름 (10시부터): 인천·경기 12일, 호남·충청 13일, 영남 14일, 서울·강원·제주 15일 / 15일 13시부터 전국 (마지막 날 17시까지)', link: HIST, src: H },
      { date: '2027-01-26', end: '2027-01-29', title: '한국사능력검정시험 제82회 취소 좌석 접수', who: '정기 접수를 놓친 사람 (첫날 10시~마지막 날 17시)', link: HIST, src: H },
      { date: '2027-02-13', title: '한국사능력검정시험 제82회 (심화)', who: '2027 국가직 9급 한국사 대체(3급 이상)', link: HIST, src: H },
      { date: '2027-02-26', title: '한국사능력검정시험 제82회 성적 발표', who: '9급 응시 예정자', link: HIST, src: H },
      { date: '2027-04-20', end: '2027-04-27', title: '한국사능력검정시험 제83회 정기 접수', who: '기본·심화 모두 시행하는 회차', link: HIST, src: H },
      { date: '2027-05-23', title: '한국사능력검정시험 제83회 (기본·심화)', who: '일요일 시행', link: HIST, src: H },
      { date: '2027-07-06', end: '2027-07-13', title: '한국사능력검정시험 제84회 정기 접수', who: '기본·심화 모두 시행하는 회차', link: HIST, src: H },
      { date: '2027-08-07', title: '한국사능력검정시험 제84회 (기본·심화)', who: '공무원·공기업 가점 준비생', link: HIST, src: H },
      { date: '2027-09-06', end: '2027-09-13', title: '한국사능력검정시험 제85회 정기 접수', who: '심화만 시행', link: HIST, src: H },
      { date: '2027-10-16', title: '한국사능력검정시험 제85회 (심화)', who: '공무원·공기업 가점 준비생', link: HIST, src: H },
      { date: '2027-11-02', end: '2027-11-09', title: '한국사능력검정시험 제86회 정기 접수', who: '심화만 시행', link: HIST, src: H },
      { date: '2027-11-27', title: '한국사능력검정시험 제86회 (심화)', who: '공무원·공기업 가점 준비생', link: HIST, src: H }
    ]
  };

  // ---------- 다음 한능검: 오늘 접수할 수 있는 가장 가까운 회차 ----------
  // 화면 곳곳의 '다음 한능검' 문장이 모두 여기서 나온다. 위 목록에 새 회차(정기 접수 · 시험)를 넣으면 날짜가 지나면서 저절로 바뀐다
  window.cnHist = function (day) {
    const D = new Date(), p = (n) => String(n).padStart(2, '0'), t = day || D.getFullYear() + '-' + p(D.getMonth() + 1) + '-' + p(D.getDate());
    const md = (s) => +s.slice(5, 7) + '월 ' + +s.slice(8) + '일', span = (x) => md(x.date) + (!x.end || x.end === x.date ? '' : '~' + (x.end.slice(0, 7) === x.date.slice(0, 7) ? +x.end.slice(8) + '일' : md(x.end)));
    const L = window.CN_SCHEDULE.items.filter((x) => /^한국사능력검정시험 제\d+회/.test(x.title)), no = (x) => +x.title.match(/제(\d+)회/)[1], find = (n, re) => L.find((x) => no(x) === n && re.test(x.title));
    for (const n of Array.from(new Set(L.map(no))).sort((a, b) => a - b)) {
      const reg = find(n, /정기 접수/), ext = find(n, /취소 좌석/), test = find(n, /회 \(/), pub = find(n, /성적 발표/); if (!reg || !test) continue;
      const late = t > (reg.end || reg.date); if (late && !(ext && t <= (ext.end || ext.date))) continue;
      const how = late ? '취소 좌석 접수 ' + span(ext) : '정기접수 ' + span(reg);
      return { n, late, year: test.date.slice(0, 4), day: md(test.date), how, pub: pub ? md(pub.date) : '', name: '제' + n + '회(' + md(test.date) + ', ' + how + ')' };
    }
    return null;
  };
  (function () {
    const D = new Date(), h = window.cnHist(), now = h && h.n === 82 && !h.late, t = D.getFullYear() * 1e4 + (D.getMonth() + 1) * 100 + D.getDate(), N9 = t <= 20270129;   // N9: 2027년 국가직 9급(3월 26일까지 발표된 성적)에 쓸 수 있는 회차의 접수가 남았는지
    const next = h ? '한능검 ' + h.name : '다음 회차 한능검(일정은 국사편찬위원회 공지 확인)';
    window.CN_HIST = {
      next,
      n9: N9 ? '제82회(2월 13일)가 필기 전 마지막 기회입니다. ' + (h.late ? '정기접수는 끝났고, 취소 좌석 접수가 1월 26일~29일에 있습니다.' : '접수는 1월 12~19일이고 지역마다 시작일이 다릅니다.')
        : '2027년 시험에 쓸 수 있는 제82회는 접수가 끝났습니다. 이미 접수했거나 성적이 있어야 지원할 수 있습니다.' + (h ? ' 다음 해 시험을 준비한다면 ' + next + '로 미리 따 두세요.' : ''),
      faq: h ? '다음에 볼 수 있는 시험은 제' + h.n + '회, ' + h.year + '년 ' + h.day + '입니다(' + h.how + (h.pub ? ', 발표 ' + h.pub : '') + ').' + (h.late ? ' 정기접수는 끝났습니다.' : '') + ' 시험 일정은 바뀔 수 있으니 국사편찬위원회 공지를 꼭 확인하세요.' : '올해 남은 접수가 없습니다. 다음 해 일정은 국사편찬위원회 공지에서 확인하세요.'
    };
    if (typeof document === 'undefined') return;
    // 날짜가 지나면 감추는 글(data-until)과 그때부터 보이는 글(data-from)
    document.querySelectorAll('[data-until]').forEach((e) => { if (Date.now() >= Date.parse(e.dataset.until)) e.style.display = 'none'; });
    document.querySelectorAll('[data-from]').forEach((e) => { if (Date.now() >= Date.parse(e.dataset.from)) e.hidden = false; });
    if (now) return;   // 본문에 적힌 문장이 아직 맞음
    const put = (k, v) => document.querySelectorAll('[data-hist="' + k + '"]').forEach((e) => { if (v === null) e.hidden = true; else e.innerHTML = v; });
    put('faq', window.CN_HIST.faq); put('start', null); put('n9', window.CN_HIST.n9); put('n9s', N9 ? '제82회 심화 2027.02.13[취소 좌석 접수 1.26~1.29]' : '제82회 심화 2027.02.13까지, 접수 끝남');
    put('next', h ? '<b>다음 시험:</b> 제' + h.n + '회 ' + h.year + '년 ' + h.day + ' · ' + h.how + (h.pub ? ' · 발표 ' + h.pub : '') : '<b>다음 시험:</b> 국사편찬위원회 공지에서 확인하세요');
  })();
})();
