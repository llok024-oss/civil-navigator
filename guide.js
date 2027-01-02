/* ===== [v14.0] 길잡이: 목표별 준비 항목 안내 · 토익 → 서류 점수 환산 · 검색 바로 답 · 면접 말하기 연습 · 시험일 역산 계획 ===== */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { if (v === '' || v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };

  // ---------------------------------------------------------------------
  // 1) 목표별 안내: must=필수, score=점수·가점, prep=준비하면 좋음, ask=공고 확인, none=안 봄
  //    근거: 채용 기준 비교 화면(#/prep/intel)과 같은 공고. 공고가 바뀌면 여기도 함께 고치세요.
  // ---------------------------------------------------------------------
  const LV = { must: '필수', score: '점수', prep: '준비', ask: '공고 확인', none: '안 봄' };
  const BLIND = ['none', '블라인드 채용이라 학점을 보지 않습니다.'];
  const CIVIL_NONE = {
    speaking: ['none', '공무원 시험에서는 쓰지 않습니다.'],
    com: ['none', '컴활 가산점은 없어졌습니다.'],
    gpa: ['none', '서류 심사가 없어 학점을 보지 않습니다.'],
    tool: ['none', '시험과 면접 점수에 들어가지 않습니다.'],
    intern: ['prep', '점수에는 없지만 면접에서 말할 경험이 됩니다.']
  };
  const GOALS = {
    korail: {
      name: '코레일 토목 일반',
      one: '필수 자격은 없습니다. 2027년 상반기부터 서류 점수(어학 40점 + 자격증 60점)로 10배수만 합격합니다.',
      when: '인정 기준일은 2월에 계획된 공고에서 정해집니다. 어학은 취득 후 2년 안의 성적만 인정합니다.',
      items: {
        civil_eng: ['score', '자격증 점수에 들어갑니다. 기사는 원점수 4점(환산 12점)입니다. (2026 상반기 기준)'],
        safety: ['score', '안전 자격증은 1개까지 점수에 넣습니다. 철도토목기사는 철도 직무 점수(원점수 최대 8점)로 따로 들어갑니다.'],
        toeic: ['score', '서류 100점 중 40점입니다. TOEIC 850점이면 만점입니다.'],
        speaking: ['ask', '토익이 아닌 시험의 환산 기준은 공고에서 확인하세요.'],
        history: ['score', '한국사와 컴활은 합쳐서 1개만 점수에 들어갑니다.'],
        com: ['score', '한국사와 컴활은 합쳐서 1개만 점수에 들어갑니다.'],
        gpa: BLIND,
        major_theory: ['prep', '필기 토목일반 30문항(측량학·토질역학·응용역학·토목시공학·철근콘크리트)과 면접에 필요합니다.'],
        tool: ['none', '서류 점수에 없습니다.'],
        intern: ['prep', '서류 점수에는 없지만 자기소개서(필기 합격자만 제출)와 면접에서 씁니다.'],
        cutoff_verify: ['none', '']
      }
    },
    // 한국수자원공사: 2027년 상반기 일반직 신입 공고문(잡알리오 308558) 본문과 붙임 7 기준 (2027.1.2 확인)
    kwater: {
      name: '한국수자원공사 토목',
      one: '필수 자격은 없습니다. 서류 점수(어학 80점 + 자격증 20점)가 높은 순서로 30배수를 뽑고, 합계가 40점이 안 되면 떨어집니다.',
      get when() { return kwOpen() ? '어학은 2025년 3월 24일 이후에 본 시험만, 자격증은 이미 딴 것만 인정합니다. 둘 다 원서 마감(2027년 1월 14일 14시) 전에 나와 있어야 합니다.' : '2027년 상반기 원서접수는 1월 14일에 끝났습니다. 그때는 2025년 3월 24일 이후에 본 어학 시험과 마감 전에 딴 자격증만 인정했습니다. 다음 공고의 기준일을 확인하세요.'; },
      items: {
        civil_eng: ['score', '인정 자격증은 1개에 10점, 2개까지 20점입니다. 토목기사가 들어갑니다.'],
        safety: ['score', '건설안전 · 산업안전 · 콘크리트 · 건설재료시험 · 측량및지형공간정보기사도 1개에 10점입니다. 산업기사와 철도토목 · 지적 · 해양공학 · 응용지질기사는 토목 인정 목록에 없습니다.'],
        toeic: ['score', '서류 100점 중 80점입니다. 토익은 점수 ÷ 990 × 80으로 계산합니다.'],
        speaking: ['score', '토익 점수로 바꿔 계산합니다. 등급을 고르면 서류 점수를 보여 드려요.'],
        history: ['none', '기술 직렬에서는 점수에 넣지 않습니다.'],
        com: ['none', '기술 직렬에서는 점수에 넣지 않습니다.'],
        gpa: BLIND,
        major_theory: ['prep', '필기 직무 40문항 중 30문항이 전공(수리수문학 · 토목시공학 · 상하수도공학)입니다. 나머지 10문항은 공사가 하는 사업에서 나옵니다.'],
        tool: ['none', '서류 점수에 없습니다.'],
        intern: ['prep', '필기 합격자가 쓰는 자기기술서와 면접에 필요합니다. 수자원공사 체험형 인턴을 마쳤다면 서류 가점이나 면제가 있으니 공고를 보세요.'],
        cutoff_verify: ['none', '']
      }
    },
    ex_corp: {
      name: '한국도로공사 5급 토목',
      one: '토목기사와 어학 기준만 갖추면 모두 필기시험을 봅니다. 서류 점수로 떨어뜨리지 않습니다.',
      when: '다음 공고의 접수 마감일까지 최종 합격한 자격만 인정합니다. (지난 공고 마감: 2026년 9월 22일)',
      items: {
        civil_eng: ['must', '토목기사가 있어야 지원할 수 있습니다.'],
        safety: ['score', '필기 부가가점 대상인지 공고 붙임 표에서 확인하세요.'],
        toeic: ['must', 'TOEIC 700 · TEPS 264 · TOEIC Speaking IM2 · OPIc IM1 중 하나가 필요합니다.', '어학 1개 필수'],
        speaking: ['must', '토익 대신 TOEIC Speaking IM2나 영어 OPIc IM1로도 됩니다. 토익이 있으면 없어도 됩니다.', '토익 대신 가능'],
        history: ['score', '필기 부가가점 대상인지 공고 붙임 표에서 확인하세요.'],
        com: ['score', '필기 부가가점 대상인지 공고 붙임 표에서 확인하세요.'],
        gpa: BLIND,
        major_theory: ['prep', '필기는 NCS와 토목 전공입니다. 응용역학·측량학·수리학·토질·철근콘크리트를 준비하세요.'],
        tool: ['none', '서류에서 보지 않습니다.'],
        intern: ['prep', '면접에서 말할 경험이 됩니다.'],
        cutoff_verify: ['must', '자격과 어학이 기준일 안에 나왔는지 공고 원문에서 확인하세요.']
      }
    },
    lh_corp: {
      name: 'LH 5급 토목',
      one: '인정 기사 9종 중 하나가 필수입니다. 서류 점수(어학 70점 + 자격증 30점)로 30배수를 뽑습니다.',
      when: '다음 공고의 인정 기준일까지 발표된 자격·성적만 인정합니다. (지난 공고 기준일: 2026년 9월 28일)',
      items: {
        civil_eng: ['must', '토목기사면 충족합니다. 인정 기사 9종 중 하나면 됩니다.', '기사 1개 필수'],
        safety: ['must', '토목기사가 없으면 건설안전기사 등 9종 중 하나로 지원할 수 있습니다. 산업안전기사는 인정되지 않습니다.', '토목기사 대신 가능'],
        toeic: ['score', '서류 100점 중 70점입니다. 성적이 없거나 565점 미만이면 기본 28점입니다.'],
        speaking: ['ask', '다른 시험의 환산 기준은 공고에서 확인하세요.'],
        history: ['score', '2급 이상이면 배점 만점입니다. 1급과 점수가 같습니다.'],
        com: ['score', '1급과 2급 모두 배점을 줍니다.'],
        gpa: BLIND,
        major_theory: ['prep', '전공 필기 6과목: 응용역학 · 측량학 · 수리수문학 · 철근콘크리트 및 강구조 · 토질 · 상하수도.'],
        tool: ['none', '서류 점수에 없습니다.'],
        intern: ['prep', '면접에서 말할 경험이 됩니다.'],
        cutoff_verify: ['must', '자격과 어학이 기준일 안에 나왔는지 공고 원문에서 확인하세요.']
      }
    },
    nat_9: {
      name: '국가직 9급 일반토목',
      one: '한능검 심화 3급 이상이 필수이고, 필기 4과목(국어·영어·응용역학개론·토목설계)으로 뽑습니다.',
      when: '한능검은 2027년 3월 26일까지 발표된 성적, 가산 자격증은 필기 전날(3월 26일)까지 취득한 것만 인정합니다.',
      items: Object.assign({
        civil_eng: ['score', '필기 과목마다 만점의 5%를 더해 줍니다. 산업기사도 5%입니다.'],
        safety: ['score', '관련 기사·산업기사도 5%입니다. 여러 개여도 하나만 적용되니 인정 종목을 공고에서 확인하세요.'],
        toeic: ['none', '9급은 영어를 필기시험으로 봅니다. 토익은 쓰지 않습니다.'],
        history: ['must', '심화 3급 이상이 필요합니다. ' + window.CN_HIST.n9],
        major_theory: ['prep', '응용역학개론·토목설계가 필기 과목입니다. 과목당 25문항입니다.'],
        cutoff_verify: ['none', '']
      }, CIVIL_NONE)
    },
    seoul_9: {
      name: '지방직 9급 일반토목',
      one: '한능검 심화 3급 이상이 필수이고, 필기 4과목(국어·영어·응용역학개론·토목설계)으로 뽑습니다.',
      when: '필기는 2027년 6월 19일입니다. 성적 인정 기준일과 거주지 요건은 시·도 공고에서 확인하세요.',
      items: Object.assign({
        civil_eng: ['score', '필기 과목마다 만점의 5%를 더해 줍니다. 산업기사도 5%입니다.'],
        safety: ['score', '관련 기사·산업기사도 5%입니다. 여러 개여도 하나만 적용되니 인정 종목을 공고에서 확인하세요.'],
        toeic: ['none', '9급은 영어를 필기시험으로 봅니다. 토익은 쓰지 않습니다.'],
        history: ['must', '심화 3급 이상이 필요합니다. ' + window.CN_HIST.next + '로 미리 따 두면 안전합니다.'],
        major_theory: ['prep', '응용역학개론·토목설계가 필기 과목입니다. 과목당 25문항입니다.'],
        cutoff_verify: ['none', '']
      }, CIVIL_NONE)
    },
    molit_7: {
      name: '국가직 7급 일반토목',
      one: '영어와 한능검 2급이 필수입니다. PSAT 기본(7월 10일)을 따로 보고, 2차(10월 2일)에서 전공 4과목을 봅니다.',
      when: '영어·한능검은 공채 접수 마감일인 2027년 7월 16일까지 발표된 성적만 인정합니다.',
      items: Object.assign({
        civil_eng: ['score', '2차 전공 과목마다 만점의 5%를 더해 줍니다. 산업기사는 3%입니다.'],
        safety: ['score', '관련 기사 5%, 산업기사 3%입니다. 여러 개여도 하나만 적용됩니다.'],
        toeic: ['must', 'TOEIC 700 · TEPS 340 · G-TELP(레벨 2) 65 등 기준 점수가 필요합니다. 2022년 1월 1일 이후에 본 시험만 인정합니다. 성적 유효기간이 끝날 것 같으면 그 전에 국가공무원 채용시스템(gongmuwon.gosi.kr)에 등록해 두세요.'],
        history: ['must', '심화 2급 이상이 필요합니다. 3급이면 다시 봐야 합니다.'],
        major_theory: ['prep', '2차 전공: 물리학개론 · 응용역학 · 수리수문학 · 토질역학.'],
        cutoff_verify: ['none', '']
      }, CIVIL_NONE)
    },
    loc_7: {
      name: '지방직 7급 일반토목',
      one: '영어와 한능검 2급이 필수입니다. 국어 대신 PSAT 기본(7월 10일)을 보고, 전공 필기는 10월 16일입니다.',
      when: '성적 인정 기준일과 거주지 요건은 시·도 공고에서 확인하세요. 원서접수는 2027년 7월 12~16일입니다.',
      items: Object.assign({
        civil_eng: ['score', '전공 필기 과목마다 만점의 5%를 더해 줍니다. 산업기사는 3%입니다.'],
        safety: ['score', '관련 기사 5%, 산업기사 3%입니다. 여러 개여도 하나만 적용됩니다.'],
        toeic: ['must', 'TOEIC 700 · TEPS 340 · G-TELP(레벨 2) 65 등 기준 점수가 필요합니다.'],
        history: ['must', '심화 2급 이상이 필요합니다. 3급이면 다시 봐야 합니다.'],
        major_theory: ['prep', '전공 필기: 물리학개론 · 응용역학 · 수리수문학 · 토질역학.'],
        cutoff_verify: ['none', '']
      }, CIVIL_NONE)
    },
    const_major: {
      name: '대형 시공사',
      one: '회사마다 기준이 다릅니다. 토목기사 + 영어 성적 + 현장실습 경험을 갖추면 대부분의 공고에 지원할 수 있습니다.',
      when: '지원할 회사의 서류 접수 마감일까지 나온 자격·성적만 쓸 수 있습니다.',
      items: {
        civil_eng: ['prep', '회사에 따라 필수 또는 우대입니다. 사실상 기본 자격으로 봅니다.'],
        safety: ['prep', '건설안전기사를 우대하는 회사가 많습니다.'],
        toeic: ['prep', '예: 현대건설 2026년 공고는 TOEIC 700 · TOEIC Speaking 120 · OPIc IM2 중 하나였습니다.'],
        speaking: ['prep', '토익 대신 말하기 성적을 요구하는 회사가 있습니다. 지원할 회사의 공고를 보세요.'],
        history: ['none', '보통 점수에 넣지 않습니다.'],
        com: ['none', '보통 점수에 넣지 않습니다.'],
        gpa: ['prep', '3.0 이상을 지원 요건으로 두는 회사가 있습니다(예: 현대건설).'],
        major_theory: ['prep', '직무면접과 PT면접에서 전공을 묻습니다.'],
        tool: ['prep', '도면을 읽을 줄 알면 면접과 입사 첫 달에 도움이 됩니다.'],
        intern: ['prep', '현장실습·인턴 경험을 비중 있게 봅니다.'],
        cutoff_verify: ['none', '']
      }
    },
    design_major: {
      name: '종합설계사',
      one: '회사마다 기준이 다릅니다. 토목기사 + 전공 학점 + CAD·해석 결과물이 기본입니다.',
      when: '지원할 회사의 서류 접수 마감일까지 나온 자격·성적만 쓸 수 있습니다.',
      items: {
        civil_eng: ['prep', '회사에 따라 필수 또는 우대입니다. 나중에 기술사로 이어지는 첫 자격입니다.'],
        safety: ['none', '설계 직무에서는 보통 보지 않습니다.'],
        toeic: ['ask', '기준을 두는 회사가 있습니다. 지원할 회사의 공고를 보세요.'],
        speaking: ['ask', '기준을 두는 회사가 있습니다. 지원할 회사의 공고를 보세요.'],
        history: ['none', '보통 보지 않습니다.'],
        com: ['none', '보통 보지 않습니다.'],
        gpa: ['prep', '전공 학점(3.5 안팎)과 역학 과목 성적을 보는 곳이 많습니다.'],
        major_theory: ['prep', '기술면접에서 역학 기본을 말로 물어봅니다.'],
        tool: ['prep', '도면이나 구조계산서 1건을 포트폴리오로 보여 주는 것이 가장 확실합니다.'],
        intern: ['prep', '설계사 인턴이나 캡스톤 디자인 경험이 도움이 됩니다.'],
        cutoff_verify: ['none', '']
      }
    },
    safety_major: {
      name: '건설안전 · 시설물진단',
      one: '안전관리자는 법에서 정한 자격이 있어야 선임됩니다. 진단기관은 자격·기술등급·법정 교육을 함께 봅니다.',
      when: '지원할 회사의 서류 접수 마감일까지 나온 자격만 쓸 수 있습니다.',
      items: {
        civil_eng: ['prep', '시설물 진단기관은 토목기사 같은 관련 자격을 봅니다.'],
        safety: ['must', '안전관리자로 선임되려면 건설안전·산업안전기사, 또는 법에서 정한 다른 자격(안전 관련 학위 등)이 필요합니다.'],
        toeic: ['ask', '대형 시공사 안전직은 어학 기준이 있을 수 있습니다.'],
        speaking: ['ask', '대형 시공사 안전직은 어학 기준이 있을 수 있습니다.'],
        history: ['none', '보통 보지 않습니다.'],
        com: ['none', '보통 보지 않습니다.'],
        gpa: ['none', '보통 보지 않습니다.'],
        major_theory: ['prep', '위험성평가와 공종별 위험요인을 전공 지식으로 설명할 수 있어야 합니다.'],
        tool: ['none', '보통 보지 않습니다.'],
        intern: ['prep', '현장 안전관리 실습 경험이 도움이 됩니다.'],
        cutoff_verify: ['none', '']
      }
    }
  };
  window.CN_GOAL_GUIDE = GOALS;

  function goalKey() { const s = $('target_company_selector'); return s && GOALS[s.value] ? s.value : ''; }
  let showNone = false;
  function applyGoal() {
    const box = $('cn-goal'), grid = $('cn-si-grid'); if (!grid) return;
    const k = goalKey(), g = GOALS[k];
    if (box) box.innerHTML = g ? `<p class="cn-goal-t"><b>${esc(g.name)}</b></p><p class="cn-goal-o">${esc(g.one)}</p><p class="cn-goal-w"><span aria-hidden="true">📅</span> ${esc(g.when)}</p>` : '';
    let none = 0;
    grid.querySelectorAll('[data-cn-item]').forEach((el) => {
      const d = (g && g.items[el.dataset.cnItem]) || ['ask', '']; const lv = d[0];
      el.dataset.lv = lv;
      const c = el.querySelector('[data-cn-lv]'), n = el.querySelector('[data-cn-note]');
      if (c) c.textContent = d[2] || LV[lv];
      if (n) { n.textContent = d[1]; n.hidden = !d[1]; }
      const gone = lv === 'none' && el.dataset.cnItem === 'cutoff_verify';   // 기준일 확인칸은 쓰는 목표에서만
      el.hidden = gone || (lv === 'none' && !showNone);
      if (lv === 'none' && !gone) none++;
    });
    const b = $('cn-si-more');
    if (b) { b.hidden = !none; b.setAttribute('aria-expanded', String(showNone)); b.textContent = showNone ? '안 보는 항목 숨기기' : `이 목표에서 안 보는 항목 ${none}개 보기`; }
    toeicOut();
  }
  window.cnApplyGoal = applyGoal;
  document.addEventListener('click', (e) => { if (e.target.id === 'cn-si-more') { showNone = !showNone; applyGoal(); } });

  // ---------------------------------------------------------------------
  // 2) 토익 점수 → 목표 기관 서류 점수
  // ---------------------------------------------------------------------
  const TK = 'civil_nav_toeic_score';
  const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '');
  // [v15.1] 한국수자원공사 서류 점수. 공고 붙임 7: 어학을 1,000점 기준으로 바꾼 뒤 80점으로 환산, 소수 셋째 자리부터 버림
  const SK = 'civil_nav_speaking_grade';
  const SPEAK = { op_al: ['OPIc AL', 942.5], op_ih: ['OPIc IH', 870], op_im3: ['OPIc IM3', 820], op_im2: ['OPIc IM2', 740], op_im1: ['OPIc IM1', 700], op_il: ['OPIc IL', 620], op_nh: ['OPIc NH', 500],
    ts_ah: ['TOEIC Speaking AH', 975], ts_am: ['TOEIC Speaking AM', 945], ts_al: ['TOEIC Speaking AL', 895], ts_ih: ['TOEIC Speaking IH', 815], ts_im3: ['TOEIC Speaking IM3', 750], ts_im2: ['TOEIC Speaking IM2', 700], ts_im1: ['TOEIC Speaking IM1', 660], ts_il: ['TOEIC Speaking IL', 600], ts_nh: ['TOEIC Speaking NH', 480] };
  const speakOf = () => SPEAK[get(SK, '')] || null;
  window.cnSpeakName = () => (speakOf() || [''])[0];
  const cut2 = (x) => Math.floor(x * 100 + 1e-6) / 100;
  const f2 = (x) => x.toFixed(2).replace(/\.?0+$/, '');
  const kwLang = (eq) => cut2(cut2(eq / 990 * 1000) * 80 / 1000);   // 예: 850 → 858.58 → 68.68
  const KW_ADD = ['eng_con', 'eng_mat', 'eng_sur', 'pe_civil'];      // 추가 자격 칸에서 토목 직렬이 인정하는 것 (기술사는 종목 확인 필요)
  const kwCert = (civil, safety, add) => (civil ? 1 : 0) + (safety === 'both' ? 2 : (safety === 'const_safety' || safety === 'ind_safety') ? 1 : 0) + (KW_ADD.includes(add) ? 1 : 0);
  // eq: 토익 기준 점수. 점수 없이 '기준 점수 이상'만 고른 사람은 700점으로 낮춰 잡고 '이상'이라고 적음
  function kwScore(ts, sp, atLeast700, certs) {
    const exact = Math.max(ts || 0, sp || 0), eq = exact || (atLeast700 ? 700 : 0), lang = eq ? kwLang(eq) : 0, lic = Math.min(2, certs) * 10;
    return { eq, more: !exact && eq > 0, lang, lic, sum: cut2(lang + lic) };
  }
  const kwNeed = (lic) => { for (let s = 10; s <= 990; s += 5) if (kwLang(s) + lic >= 40) return s; return 990; };   // 40점을 넘기는 토익 점수
  function kwNow() {   // 지금 화면에 고른 값으로
    const v = (i) => { const e = $(i); return e ? e.value : 'none'; }, c = (i) => { const e = $(i); return !!(e && e.checked); };
    return kwScore(toeicVal(), (speakOf() || [0, 0])[1], c('chk_toeic') || c('chk_speaking'), kwCert(v('sel_civil_eng_state') === 'certified', v('sel_safety_type'), v('sel_add_license')));
  }
  window.cnKwater = { score: kwScore, lang: kwLang, need: kwNeed, cert: kwCert, speak: SPEAK };
  function toeicLine(k, s) {
    if (k === 'korail') { const v = Math.min(s, 850) / 850 * 40; return `코레일 서류 어학 점수: ${f1(v)}점 / 40점` + (s >= 850 ? ' (만점)' : ` · 만점까지 ${850 - s}점`); }
    if (k === 'kwater') { const w = kwNow(); return `수자원공사 서류 어학 점수: ${f2(kwLang(s))}점 / 80점 · 자격증 ${w.lic}점을 더하면 ${f2(cut2(kwLang(s) + w.lic))}점` + (kwLang(s) + w.lic < 40 ? ' (40점 미만은 탈락)' : ''); }
    if (k === 'lh_corp') return s >= 565 ? `LH 서류 어학 점수: ${f1(s / 990 * 70)}점 / 70점` : 'LH 서류 어학 점수: 기본 28점 / 70점 (565점부터 점수에 따라 올라갑니다)';
    if (k === 'ex_corp') return s >= 700 ? '도로공사 어학 기준(700점)을 넘었습니다.' : `도로공사 어학 기준(700점)까지 ${700 - s}점 남았습니다.`;
    if (k === 'molit_7' || k === 'loc_7') return s >= 700 ? '7급 영어 기준(700점)을 넘었습니다.' : `7급 영어 기준(700점)까지 ${700 - s}점 남았습니다.`;
    if (k === 'const_major') return s >= 700 ? '현대건설 2026년 공고 기준(700점)을 넘었습니다. 다른 회사는 공고를 확인하세요.' : `현대건설 2026년 공고 기준(700점)까지 ${700 - s}점 남았습니다.`;
    return '이 목표에는 토익 점수 기준이 정해져 있지 않습니다. 공고를 확인하세요.';
  }
  window.cnToeicLine = toeicLine;
  function toeicVal() { const s = parseInt(get(TK, ''), 10); return s > 0 && s <= 990 ? s : 0; }
  window.cnToeicScore = toeicVal;
  function toeicOut() {
    const o = $('cn-toeic-out'), i = $('cn-toeic-score'); if (!o) return; const s = toeicVal(), bad = !s && i && i.value.trim() !== '';
    o.hidden = !s && !bad; o.textContent = bad ? '토익 점수는 10~990 사이로 넣어 주세요.' : s ? toeicLine(goalKey(), s) : '';
    // 말하기 등급 → 서류 점수 (지금은 수자원공사만 환산표를 공개)
    const b = $('cn-sp-box'), p = $('cn-sp-out'), g = speakOf(), on = goalKey() === 'kwater'; if (!b) return;
    b.hidden = !on; if (p) { p.hidden = !on || !g; p.textContent = g ? `${g[0]} → 토익 ${g[1]}점으로 계산 → 어학 ${f2(kwLang(g[1]))}점 / 80점` + (s ? (s >= g[1] ? ' · 토익 점수가 더 높아 토익으로 계산합니다' : ' · 토익보다 높아 이 점수로 계산합니다') : '') : ''; }
  }
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'cn-toeic-score') return;
    const s = parseInt(e.target.value.trim(), 10), ok = s > 0 && s <= 990;
    put(TK, ok ? String(s) : ''); toeicOut();
    const c = $('chk_toeic'); if (c) c.checked = ok && s >= 700;   // 점수를 지우거나 잘못 넣으면 표시도 끔
    if (typeof window.calculateScore === 'function') window.calculateScore();
  });
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'cn-sp-grade') return;
    put(SK, e.target.value); const g = speakOf(), c = $('chk_speaking'); if (c) c.checked = !!g && g[1] >= 700;   // 칸의 기준: TOEIC Speaking IM2 · OPIc IM1 이상
    toeicOut(); if (typeof window.calculateScore === 'function') window.calculateScore();
  });
  function restoreToeic() { const i = $('cn-toeic-score'); if (i && document.activeElement !== i) i.value = toeicVal() || ''; const g = $('cn-sp-grade'); if (g) g.value = speakOf() ? get(SK, '') : ''; }
  window.cnResetToeic = () => { put(TK, ''); put(SK, ''); restoreToeic(); toeicOut(); };

  // ---------------------------------------------------------------------
  // 3) 점검 결과를 쉬운 말로: 갖춘 것 · 남은 것 · 지금 할 일 하나
  // ---------------------------------------------------------------------
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const md = (s) => { const p = s.split('-'); return (+p[1]) + '월 ' + (+p[2]) + '일'; };
  // 일정 데이터(data/schedule.js)에서 앞으로 남은 첫 항목 — 지난 날짜가 화면에 남지 않게 함
  function nextItem(re) { const t = today(); const a = ((window.CN_SCHEDULE && window.CN_SCHEDULE.items) || []).filter((x) => re.test(x.title) && (x.end || x.date) >= t).sort((x, y) => (x.date < y.date ? -1 : 1)); return a[0] || null; }
  const span = (x) => (x.end ? (x.date.slice(0, 7) === x.end.slice(0, 7) ? md(x.date) + '~' + (+x.end.slice(8)) + '일' : md(x.date) + '~' + md(x.end)) : md(x.date));
  const round = (x) => (x.title.match(/제\d+회/) || [''])[0];
  window.cnNextItem = nextItem;

  function facts(p) {
    const ts = toeicVal(), civil = p.civilEngState ? p.civilEngState === 'certified' : !!p.hasCivilEng;
    const lhList = ['eng_con', 'eng_mat', 'eng_sur', 'eng_rail', 'eng_ocean', 'eng_cadastre', 'eng_geol'];
    const h = p.selHistVal, cs = p.safetyType === 'const_safety' || p.safetyType === 'both';
    const pick = (n) => { const e = $(n); return !!(e && e.checked); };
    return {
      ts, sp: (speakOf() || [0, 0])[1], kwCert: kwCert(civil, p.safetyType, p.addLicVal), pe: p.addLicVal === 'pe_civil', civil, state: p.civilEngState || 'none', safety: !!p.hasSafety, add: p.addLicVal || 'none', grade: p.addLicGrade || 'none',
      anyEng: civil || !!p.hasSafety || p.addLicGrade === 'engineer', rail: p.addLicVal === 'eng_rail',
      lhEng: civil || cs || lhList.includes(p.addLicVal) || String(p.addLicVal || '').indexOf('pe_') === 0,
      lang: !!p.hasToeic || ts >= 700, speak: !!p.hasSpeaking, h3: ['lv1', 'lv2', 'lv3'].includes(h), h2: ['lv1', 'lv2'].includes(h), h, com: !!p.hasCom,
      eng: civil || !!p.isRecognizedEng, ind: !!p.isRecognizedInd, gpa: !!p.hasGpa, tool: !!p.hasTool, intern: !!p.hasIntern, theory: pick('chk_major_theory')
    };
  }
  const kwOf = (f) => kwScore(f.ts, f.sp, f.lang || f.speak, f.kwCert);
  const kwOpen = () => Date.now() < Date.parse('2027-01-14T14:00:00+09:00'), KW_EXAM = '2027-01-30';   // 원서 마감 · 필기 (지나면 안내가 다음 공고 기준으로 바뀜)
  window.cnKwater.open = kwOpen;
  window.cnKwaterScore = (p) => kwOf(facts(p || {}));
  // [이름, 갖췄는지]
  function haveList(k, f) {
    const lic = f.civil ? '토목기사' : (f.safety ? '안전기사' : '기사 자격증');
    switch (k) {
      case 'korail': return { must: [], pts: [[f.ts ? `토익 ${f.ts}점 → ${f1(Math.min(f.ts, 850) / 850 * 40)}점` : '어학 성적 (40점)', f.ts > 0 || f.lang || f.speak], [f.anyEng ? lic : '기사 자격증', f.anyEng], ['한국사 또는 컴활', f.h3 || f.com], ['철도토목기사', f.rail]] };
      case 'kwater': { const w = kwOf(f); return { must: [], pts: [[w.eq ? `어학 ${f2(w.lang)}점${w.more ? ' 이상' : ''} / 80점` : '어학 성적 (80점)', w.eq > 0], ['인정 자격증 1개째 (10점)', w.lic >= 10], ['인정 자격증 2개째 (10점)', w.lic >= 20], [`서류 합계 40점 채우기 (지금 ${f2(w.sum)}점${w.more ? ' 이상' : ''})`, w.sum >= 40]] }; }
      case 'ex_corp': return { must: [['토목기사', f.civil], ['인정 어학 1개', f.lang || f.speak]], pts: [] };
      case 'lh_corp': return { must: [['인정 기사 9종 중 1개', f.lhEng]], pts: [[f.ts ? `토익 ${f.ts}점 → ${f.ts >= 565 ? f1(f.ts / 990 * 70) : 28}점` : '어학 성적 (70점)', f.ts >= 565 || f.lang], ['한능검 2급 이상', f.h2], ['컴활 1·2급', f.com]] };
      case 'nat_9': case 'seoul_9': return { must: [['한능검 심화 3급 이상', f.h3]], pts: [['기사·산업기사 가산점 5%', f.eng || f.ind]] };
      case 'molit_7': case 'loc_7': return { must: [['영어 기준 점수', f.lang], ['한능검 심화 2급 이상', f.h2]], pts: [[f.eng ? '기사 가산점 5%' : (f.ind ? '산업기사 가산점 3%' : '가산점 (기사 5% · 산업기사 3%)'), f.eng || f.ind]] };
      case 'const_major': return { must: [], pts: [['토목기사', f.civil], ['영어 성적', f.lang || f.speak], ['현장실습·인턴', f.intern], ['건설안전기사', f.safety]] };
      case 'design_major': return { must: [], pts: [['토목기사', f.civil], ['전공 학점 3.5', f.gpa], ['CAD·해석 결과물', f.tool], ['전공 기본기', f.theory]] };
      case 'safety_major': return { must: [['안전관리자 선임 자격', f.safety]], pts: [['토목기사', f.civil], ['현장실습·인턴', f.intern]] };
    }
    return { must: [], pts: [] };
  }
  function civilStep(f, why) {
    if (f.state === 'written') { const a = nextItem(/토목기사 제\d회 실기 \(/), b = nextItem(/토목기사 제\d회 실기 원서접수/); return ['토목기사 실기 합격하기', why + (a ? ` 다음 실기는 ${round(a)} ${span(a)}` + (b && b.date < a.date ? `, 접수는 ${span(b)}` : '') + '입니다.' : '')]; }
    if (f.state === 'final') { const a = nextItem(/토목기사.*최종 합격자 발표/); return ['토목기사 실기 결과 확인하기', '최종 합격이 발표되어야 자격으로 인정됩니다.' + (a ? ` 다음 발표는 ${md(a.date)}입니다.` : '')]; }
    const a = nextItem(/토목기사 제\d회 필기 원서접수/); return ['토목기사 따기', why + (a ? ` 다음 필기 접수는 ${round(a)} ${span(a)}입니다.` : ' 접수 일정은 큐넷에서 확인하세요.')];
  }
  function histStep(need, n9) { const h = window.cnHist(); return ['한능검 심화 ' + need + ' 이상 따기', n9 ? window.CN_HIST.n9 : h ? `다음에 볼 수 있는 시험은 제${h.n}회(${h.day})입니다. ${h.how.replace('접수 ', '접수는 ')}입니다.` : '다음 회차 일정은 국사편찬위원회 공지에서 확인하세요.']; }
  const OVER = { nat_9: '2027-03-27', seoul_9: '2027-06-19', molit_7: '2027-07-16', loc_7: '2027-07-16' };
  function nextStep(k, f) {
    if (OVER[k] && today() > OVER[k]) return ['다음 해 시험 일정 확인하기', '2027년 시험은 접수나 필기가 끝났습니다. 다음 해 일정은 보통 연말에 발표됩니다. 그동안 기사 자격증과 한능검을 챙기세요.', '다음 해 시험 공고가 나올 때까지'];
    const LAST = '다음 공고의 접수 마감일 전까지';
    if (k === 'korail') {
      const w = '2027 상반기 공고(2월 계획)의 인정 기준일 전까지';
      if (!f.ts && !f.lang && !f.speak) return ['토익 성적 만들기 (목표 850점)', '서류 100점 중 40점이 어학입니다. 850점을 넘겨도 더 주지 않으니 850점을 목표로 하세요.', w];
      if (!f.anyEng) return civilStep(f, '기사 1개면 자격증 점수 12점(환산)이 생깁니다.').concat(w);
      if (f.ts && f.ts < 850) return [`토익 ${f.ts}점을 850점까지 올리기`, `지금 어학 점수는 ${f1(f.ts / 850 * 40)}점입니다. 850점이면 40점 만점입니다.`, w];
      if (!f.rail) return ['철도토목기사 준비하기', '철도 직무 자격증은 일반 자격증과 따로 점수를 줍니다. 원점수 최대 8점(환산 24점)입니다.', w];
      return ['필기 70문항 준비하기', 'NCS 30 · 토목일반 30 · 철도법령 10문항을 70분에 풉니다. 실기(레일 절손 시 응급조치)도 미리 읽어 두세요.', w];
    }
    if (k === 'kwater') {
      const t = today(), s = kwOf(f), open = kwOpen(), w = open ? '2027년 1월 14일 14시 원서 마감 전까지 나온 성적과 자격증만 인정' : '다음 공고의 접수 마감일 전까지 (지난 공고 마감 2027년 1월 14일)';
      if (!open && t <= KW_EXAM && s.sum >= 40) return ['필기(1월 30일) 준비하기', '서류 발표는 1월 21일입니다. 합격하면 NCS 40문항과 직무 40문항을 각각 40분에 풉니다. 전공 30문항은 수리수문학 · 토목시공학 · 상하수도공학에서 나옵니다.', '필기 2027년 1월 30일'];
      if (!s.eq) return [open ? '갖고 있는 어학 성적 찾기' : '어학 성적 만들기', '서류 100점 중 80점이 어학입니다. 어학이 없으면 자격증을 2개 채워도 20점이라 떨어집니다.' + (open ? ' 2025년 3월 24일 이후에 본 토익 · TOEIC Speaking · OPIc · TEPS 성적이 있는지 확인하세요.' : ' 토익 · TOEIC Speaking · OPIc · TEPS 중에서 자신 있는 시험을 고르세요.'), w];
      if (s.sum < 40) return ['서류 40점 채우기', `지금 ${f2(s.sum)}점입니다. 토익 ${kwNeed(s.lic)}점부터 40점을 채웁니다.` + (s.lic < 20 ? ' 인정 자격증은 1개에 10점입니다.' : ''), w];
      if (open) return [t < '2027-01-07' ? '지원할 유역 한 곳 정하기' : '원서 쓰기 (유역 한 곳만 선택)', '한강 29 · 금강 14 · 영산강·섬진강 30 · 낙동강 28명 중 한 곳만 지원할 수 있습니다. 뽑힌 유역에서 10년 이상 근무하는 것이 원칙이니 살 곳부터 생각하세요.', '원서접수 2027년 1월 7일 ~ 14일 14시'];
      if (!f.civil) return civilStep(f, '인정 자격증은 1개에 10점입니다.').concat(w);
      if (s.lic < 20) return ['인정 자격증 하나 더 따기', '건설안전 · 산업안전 · 콘크리트 · 건설재료시험 · 측량및지형공간정보기사 중 하나면 10점이 더 붙습니다.', w];
      return ['어학 점수 더 올리기', '어학은 만점까지 점수에 비례해 올라갑니다. 토익 100점을 올리면 서류가 약 8점 늘어납니다.', w];
    }
    if (k === 'ex_corp') {
      const w = LAST + ' (지난 공고 마감 2026년 9월 22일)';
      if (!f.civil) return civilStep(f, '토목기사가 없으면 지원할 수 없습니다.').concat(w);
      if (!f.lang && !f.speak) return ['인정 어학 하나 따기', 'TOEIC 700 · TEPS 264 · TOEIC Speaking IM2 · OPIc IM1 중 가장 빨리 딸 수 있는 시험 하나면 됩니다.', w];
      return ['필기(NCS + 토목 전공) 준비하기', '필수 요건을 갖춘 사람은 모두 필기를 봅니다. 응용역학·측량학·수리학·토질·철근콘크리트를 다시 보세요.', '다음 공고 필기시험 전까지'];
    }
    if (k === 'lh_corp') {
      const w = '다음 공고의 인정 기준일 전까지 (지난 공고 기준일 2026년 9월 28일)';
      if (!f.lhEng) return civilStep(f, '인정 기사 9종 중 하나가 있어야 지원할 수 있습니다.').concat(w);
      if (!f.lang && f.ts < 565) return ['토익 점수 올리기', '어학이 서류 100점 중 70점입니다. 성적이 없거나 565점 미만이면 28점만 받습니다.', w];
      if (!f.h2) return ['한능검 심화 2급 이상 따기', '2급이면 배점 만점입니다. ' + histStep('2급')[1], w];
      if (!f.com) return ['컴활 2급 따기', '1급과 2급 모두 배점을 줍니다. 상시시험이라 원하는 날에 볼 수 있습니다.', w];
      return ['필기(NCS + 전공 6과목) 준비하기', '응용역학 · 측량학 · 수리수문학 · 철근콘크리트 및 강구조 · 토질 · 상하수도를 봅니다.', '다음 공고 필기시험 전까지'];
    }
    if (k === 'nat_9' || k === 'seoul_9') {
      const nat = k === 'nat_9', w = nat ? '2027년 3월 26일까지 발표된 성적만 인정' : '시·도 공고의 인정 기준일 전까지 (필기 2027년 6월 19일)';
      if (!f.h3) {
        if (nat) { const h = window.cnHist(); if (!h || h.n !== 82) return ['지방직 9급으로 목표 바꾸기', '국가직 필기(3월 27일) 전에 성적이 나오는 한능검은 접수가 끝났습니다. ' + (today() <= '2027-02-13' ? '이미 접수했다면 2월 13일 시험을 보고, 아니라면 ' : '') + '6월 19일 지방직을 목표로 한능검과 필기를 준비하세요.', '국가직 인정 기준일 2027년 3월 26일']; }
        return histStep('3급', nat).concat(w);
      }
      if (!(f.eng || f.ind)) {
        if (nat) return ['필기 4과목에 집중하기', '이번 국가직 필기(3월 27일) 전에는 기사 최종 발표가 없어 가산점을 새로 받을 수 없습니다. 6월 19일 지방직까지 보면 제1회 기사(4월 18일 실기)로 5%를 받을 수 있습니다.', '필기 2027년 3월 27일'];
        return civilStep(f, '과목마다 만점의 5%를 더해 줍니다. 제1회 시험에 합격하면 6월 19일 필기 전에 가산점을 받을 수 있습니다.').concat('필기 전날(2027년 6월 18일)까지 취득');
      }
      return ['4과목 기출을 시간 재고 풀기', '과목당 25문항, 전체 100문항을 110분에 풉니다. 응용역학개론은 이 사이트의 계산문제로도 연습할 수 있습니다.', nat ? '필기 2027년 3월 27일' : '필기 2027년 6월 19일'];
    }
    if (k === 'molit_7' || k === 'loc_7') {
      const w = k === 'molit_7' ? '2027년 7월 16일까지 발표된 성적만 인정' : '시·도 공고의 인정 기준일 전까지 (접수 2027년 7월 12~16일)';
      if (!f.lang) return ['영어 기준 점수 만들기 (TOEIC 700)', 'TOEIC 700 · TEPS 340 · G-TELP(레벨 2) 65 중 하나면 됩니다.' + (f.ts ? ` 지금 토익 ${f.ts}점이라 ${700 - f.ts}점이 모자랍니다.` : ''), w];
      if (!f.h2) { const h = histStep('2급'); return [h[0], (f.h === 'lv3' ? '지금 3급이라 한 번 더 봐야 합니다. ' : '') + h[1], w]; }
      return ['PSAT 기본 접수 챙기기', 'PSAT 기본은 5월 17~21일에 따로 접수하고 7월 10일에 봅니다. 공채 접수(7월 12~16일)와 별개라 놓치기 쉽습니다.', 'PSAT 기본 접수 2027년 5월 17~21일'];
    }
    const w = '지원할 회사의 서류 접수 마감일 전까지';
    if (k === 'const_major') {
      if (!f.civil) return civilStep(f, '대부분의 시공사가 기본 자격으로 봅니다.').concat(w);
      if (!f.lang && !f.speak) return ['영어 성적 만들기', '회사마다 기준이 다릅니다. TOEIC 700 또는 OPIc IM2를 첫 목표로 잡으세요.', w];
      if (!f.intern) return ['현장실습·인턴 지원하기', '학교 현장실습지원센터와 회사 채용 페이지에서 방학 실습을 찾아보세요.', w];
      return ['자기소개서와 직무면접 준비하기', '현장실습 경험을 상황 → 한 일 → 결과 순서로 정리하고, 기술면접 질문에 소리 내어 답해 보세요.', w];
    }
    if (k === 'design_major') {
      if (!f.civil) return civilStep(f, '회사에 따라 필수 또는 우대입니다.').concat(w);
      if (!f.tool) return ['포트폴리오 1건 만들기', '도면이나 구조계산서 1건이면 충분합니다. 전공 과제를 A4 2~4장으로 정리하세요.', w];
      if (!f.theory) return ['역학 기본기를 말로 설명해 보기', '기술면접은 공식을 외웠는지보다 왜 그런지를 묻습니다. 면접 말하기 연습으로 점검하세요.', w];
      return ['기술면접 말하기 연습하기', '준비 항목을 갖췄습니다. 하루 3문제씩 1분 답변을 연습하세요.', w];
    }
    if (k === 'safety_major') {
      if (!f.safety) return ['건설안전기사 준비하기', '안전관리자 선임 자격이 되는 대표 자격입니다. 안전 관련 학위 등 다른 자격 경로도 산업안전보건법 시행령 별표 4에 있습니다.', w];
      if (!f.civil) return civilStep(f, '시설물 진단기관은 토목 관련 자격을 함께 봅니다.').concat(w);
      return ['위험성평가 면접 준비하기', '공종 하나를 골라 위험요인과 대책을 3가지씩 말해 보세요.', w];
    }
    return null;
  }
  const EXAM = { korail: 'NCS 30 + 토목 30 + 철도법령 10', kwater: 'NCS 40 + 전공 30 + 수행사업 10 · 80분', ex_corp: 'NCS + 토목 전공', lh_corp: 'NCS + 전공 6과목', nat_9: '4과목 100문항 · 110분', seoul_9: '4과목 100문항 · 110분', molit_7: 'PSAT + 전공 4과목', loc_7: 'PSAT(국어 대체) + 전공 4과목', const_major: '직무면접 · PT면접', design_major: '역학 구술 · 포트폴리오', safety_major: '안전 법령 · 위험성평가' };
  const ROUND = { korail: '2027 상반기 공고 예정 (2월 계획)', get kwater() { const t = today(); return kwOpen() ? '접수 2027.1.7~1.14 14시 · 필기 1.30' : t <= KW_EXAM ? '접수 마감 (1.14) · 필기 2027.1.30' : '지난 공고 마감 (2027.1.14) · 다음 공고 대기'; }, ex_corp: '지난 공고 마감 (2026.9.22) · 다음 공고 대기', lh_corp: '지난 공고 마감 (2026.9.29) · 다음 공고 대기', nat_9: '접수 2027.1.25~1.29 · 필기 3.27', seoul_9: '접수 2027.3.22~3.26 · 필기 6.19', molit_7: 'PSAT 접수 5.17~5.21 · 공채 접수 7.12~7.16', loc_7: '접수 2027.7.12~7.16 · 필기 10.16', const_major: '회사별 공고 확인', design_major: '회사별 공고 확인', safety_major: '회사별 공고 확인' };
  // 기존 판정(v)에 쉬운 말을 덮어씀. isEligible 같은 판정값은 그대로 둠
  window.cnPlainVerdict = function (v, k, p) {
    const g = GOALS[k]; if (!g || !v) return v;
    const f = facts(p || {}), L = haveList(k, f), miss = L.must.filter((x) => !x[1]).map((x) => x[0]), got = L.pts.filter((x) => x[1]).length, n = L.pts.length;
    const o = Object.assign({}, v), step = nextStep(k, f), left = L.pts.filter((x) => !x[1]).map((x) => x[0]);
    const isPrep = k === 'const_major' || k === 'design_major';
    if (miss.length) { o.tierBadgeText = `🟡 필수 요건 ${miss.length}개 남음`; o.statusSummaryText = `아직 없는 필수 요건: ${miss.join(', ')}`; }
    else if (L.must.length) { o.tierBadgeText = '🟢 필수 요건 충족'; o.statusSummaryText = '필수 요건을 모두 갖췄습니다.' + (left.length ? ` 더 올릴 수 있는 점수: ${left.join(', ')}` : ' 이제 필기와 면접에 집중하세요.'); }
    else if (k === 'korail') { o.tierBadgeText = `${left.length ? '🟡' : '🟢'} 지원 가능 · 점수 항목 ${got}/${n}`; o.statusSummaryText = '코레일은 필수 자격 없이 지원할 수 있습니다. ' + (left.length ? `서류 점수에서 비어 있는 항목: ${left.join(', ')}` : '서류 점수 항목도 모두 갖췄습니다.'); }
    else if (k === 'kwater') {
      const s = kwOf(f), more = s.more ? ' 이상' : '';
      o.tierBadgeText = s.sum >= 40 ? `🟢 필수 자격 없음 · 서류 ${f2(s.sum)}점${more}` : `🔴 서류 ${f2(s.sum)}점 · 40점 미만은 탈락`;
      o.statusSummaryText = s.sum >= 40 ? `수자원공사는 필수 자격 없이 지원할 수 있습니다. 어학 ${f2(s.lang)}점${more} + 자격증 ${s.lic}점으로 계산했습니다. 서류는 점수가 높은 순서로 30배수를 뽑습니다.` + (s.more ? ' 점수를 몰라 토익 700점으로 계산한 값입니다. 토익 점수나 말하기 등급을 넣으면 정확해집니다.' : '') : `수자원공사는 필수 자격이 없지만 서류 합계가 40점이 안 되면 떨어집니다. 어학 ${f2(s.lang)}점 + 자격증 ${s.lic}점이라 지금은 모자랍니다. 토익 ${kwNeed(s.lic)}점부터 40점을 채웁니다.`;
      if (f.pe) o.statusSummaryText += ' 기술사는 종목에 따라 인정 여부가 다르니 공고 붙임 7에서 확인하세요.';
    }
    else { o.tierBadgeText = `⚪ 준비 항목 ${got}/${n}`; o.statusSummaryText = left.length ? `더 준비하면 좋은 것: ${left.join(', ')}` : '기본 준비 항목을 모두 갖췄습니다. 지원할 회사의 공고를 찾아보세요.'; }
    const needCheck = (k === 'ex_corp' || k === 'lh_corp') && !miss.length && !p.cutoffVerified;
    if (needCheck) o.statusSummaryText += ' 단, 취득일이 공고의 인정 기준일 안인지 원문에서 확인하세요.';
    o.isEligible = !miss.length && !isPrep && !(k === 'kwater' && kwOf(f).sum < 40);   // 40점 미만이면 초록 표시를 하지 않음
    o.needsVerify = false;
    o.roundAvailabilityText = ROUND[k]; o.examBadgeText = EXAM[k];
    o.bonusBadgeText = isPrep ? '우대 사항은 회사 공고 확인' : !n ? (f.h3 || f.com || f.safety ? '부가가점 자격 있음 (공고 확인)' : '부가가점은 공고 붙임 확인') : (n === 1 ? (got ? L.pts[0][0] + ' 있음' : L.pts[0][0] + ' 없음') : `${got}/${n}개 갖춤`);
    o.cnHave = L;
    if (step) { o.actBadgeText = step[0]; o.actDescText = step[1].trim(); o.actDeadlineText = '기한: ' + step[2]; o.actStateText = miss.length ? '필수 요건' : (left.length ? '점수 올리기' : '시험 준비'); }
    return o;
  };
  window.cnRenderHave = function (v) {
    toeicOut();   // 자격증을 바꾸면 합계도 다시
    const el = $('cn-have'); if (!el) return;
    const L = v && v.cnHave; if (!L) { el.innerHTML = ''; return; }
    const row = (t, a) => (a.length ? `<div class="cn-have-g"><span class="cn-have-h">${t}</span><ul>${a.map((x) => `<li class="${x[1] ? 'is-on' : ''}"><i aria-hidden="true">${x[1] ? '✓' : '·'}</i><span>${esc(x[0])}</span><em class="sr-only">${x[1] ? ' 갖춤' : ' 아직 없음'}</em></li>`).join('')}</ul></div>` : '');
    const prep = goalKey() === 'const_major' || goalKey() === 'design_major';
    el.innerHTML = row('필수', L.must) + row(prep ? '준비 항목' : '점수·가점', L.pts);
  };

  // ---------------------------------------------------------------------
  // 4) 검색 바로 답: 자주 찾는 말이면 짧은 답과 갈 화면을 결과 맨 위에 보여 줌
  // ---------------------------------------------------------------------
  // 과목 이름으로 찾으면 그 과목의 이론 문제로 (과목 번호 순서)
  const SUBJ_Q = [/응용\s*역학|구조\s*역학/, /측량학|측량\s*(이론|문제|필기)/, /수리\s*(수문|학)|수문학|개수로|관수로/, /(철근\s*콘크리트|철콘)\s*(이론|문제|필기|공부)|강구조|프리스트레스/, /토질(?!.*기술사)\s*(이론|문제|필기|역학|및|공부|$)/, /상하수도|정수장|하수\s*처리|관망/];
  const subjAnswers = (q) => { const W = window.cnWritten; return W && W.TH ? SUBJ_Q.map((r, s) => [r, s]).filter((x) => x[0].test(q) && W.TSUBJ.includes(x[1])).map(([, s]) => ({ title: `${W.SUBJ[s]} 이론 문제 ${W.TH.filter((x) => x.s === s).length}문항`, desc: '고르고 나면 보기 네 개가 왜 맞고 틀린지 모두 알려 줍니다. 단원도 고를 수 있어요', pillar: '바로 답', hash: '#/learn/written', action: 'quick:wf:th:' + s, quick: true })) : []; };
  // [찾는 말, 제목, 짧은 답, 주소, 동작] — 답을 고치면 연결된 화면의 내용과 맞는지도 확인하세요
  const QA = [
    [/말따먹기|서술형|필답형|실기\s*(공부|문제|기출)|기출\s*문제/, '말따먹기(실기 서술형) 315제 풀기', '검색 · 과목별 · 오늘의 10문제 · 회차별 실전모드 · 암기 카드', '#/learn/practical'],
    [/계산\s*(문제|형|연습)/, '실기 계산문제 55개 유형 연습', '풀 때마다 숫자가 바뀌고 풀이를 단계별로 보여 줍니다', '#/learn/calc'],
    [/이론/, '필기 이론 문제 (6과목 622문항)', '고르고 나면 보기 네 개가 왜 맞고 틀린지 모두 알려 줍니다. 단원을 고르거나, 한꺼번에 풀고 점수를 볼 수 있어요', '#/learn/written', 'wf:th'],
    [/필기(?!구)|CBT/i, '필기 공식·계산 연습 (6과목 106개)', '네 개의 보기에서 고르고, 틀리면 어떤 실수를 했는지 알려 줍니다. 외우기 카드와 공식 모음도 있어요', '#/learn/written', 'wf:mix'],
    [/응용\s*역학|측량학|수리\s*수문|수리학|상하수도|철근\s*콘크리트\s*(공식|계산|필기)|토질\s*(공식|필기)|공식(?!\s*(사이트|홈|누리집|공고|채용|발표|일정|자료|문서|계정|페이지))/, '필기 과목별 공식 외우기와 계산 연습', '응용역학 · 측량학 · 수리수문학 · 철근콘크리트 · 토질 · 상하수도를 과목별로 고를 수 있습니다', '#/learn/written', 'wf:card'],
    [/오늘|매일|하루\s*(분량|공부|몇)|복습|다시\s*풀/, '오늘의 공부: 오늘 풀 문제만 모아 풀기', '필기 · 서술형 · 계산을 섞어 주고, 틀린 문제는 1일 · 3일 · 7일 뒤에 다시 나옵니다', '#/learn/today'],
    [/오답|틀린/, '틀린 문제만 골라 다시 풀기', '말따먹기에서 틀린 문제를 모아 다시 풉니다', '#/learn/practical', 'mp:wrongs'],
    [/암기|플래시\s*카드/, '암기 카드로 넘겨 보기', '글자를 치지 않고 문제와 정답만 넘겨 봅니다', '#/learn/practical', 'mp:card'],
    [/실전\s*모드|모의|회차/, '회차별 실전모드', '한 회차를 끝까지 풀고 한 번에 채점합니다', '#/learn/practical', 'mp:round'],
    [/^(?!.*경력).*(백업|기록(?!\s*관리)|옮기|내보내|불러오|휴대폰을?\s*바꾸|폰을?\s*바꾸)/, '기록 저장하기 · 다른 기기로 옮기기', '내 기록 창에서 파일로 저장하고, 새 기기에서 그 파일을 불러옵니다', '#/', 'records'],
    [/글자\s*크기|글씨|폰트|글자/, '글자 크기 바꾸기', '휴대폰: 오른쪽 위 ☰ 메뉴에서 작게 · 보통 · 크게 / PC: Ctrl 키를 누른 채 + 키', '#/', 'font'],
    [/신분증|준비물|시험장|수험표|필기구|손목시계/, '시험장 체크리스트', '신분증 · 허용 기종 계산기(리셋) · 검은색 필기구 · 수험표 · 손목시계', '#/learn/exam#exam-day'],
    [/계산기/, '시험에 쓸 수 있는 계산기', '큐넷이 공지한 허용 기종만 쓸 수 있습니다. 시험 전에 기종과 리셋 방법을 확인하세요', '#/learn/exam#exam-day'],
    [/응시료|수수료|반값|할인/, '토목기사 응시료 50% 지원 (만 34세 이하)', '한 해 3번까지, 큐넷에서 결제할 때 자동으로 적용됩니다 (2026년 기준 · 2027년 운영 여부는 접수 화면에서 확인)', '#/learn/exam#exam-2027'],
    [/합격\s*률/, '토목기사 합격률: 필기 33.4% · 실기 45.1%', '2025년 시행분 · 한국산업인력공단 2026 국가기술자격 통계연보', '#/learn/exam'],
    [/합격\s*(기준|점수|선)|과락|커트라인/, '토목기사 합격 기준', '필기: 과목마다 40점 이상, 평균 60점 이상 / 실기: 60점 이상', '#/learn/exam'],
    [/^(?!.*기술사).*(응시\s*자격|졸업\s*예정|재학생)/, '토목기사 응시자격 확인하는 순서', '4학년 재학생은 대부분 졸업예정자로 봅니다. 큐넷 응시자격 자가진단에서 먼저 확인하세요', '#/learn/exam'],
    [/기술사/, '기술사 시험: 응시자격과 시험 방식', '기사 취득 뒤 실무 4년, 4년제 졸업 뒤 5년(2027년 시험부터). 필기는 모두 400분, 면접은 30분 정도입니다', '#/careers/lifelong#cn-pe'],
    [/역량\s*지수|icec|(기술인|기술자)\s*등급|등급\s*계산|초급|중급\s*기술|고급\s*기술|특급/, '건설기술인 등급 계산', '자격 · 학력 · 경력을 넣으면 지금 등급과 다음 등급까지 필요한 경력이 나옵니다', '#/careers/lifelong#cn-grade-box'],
    [/전단력|휨\s*모멘트|sfd|bmd|단순보|캔틸레버|보\s*(그림|해석)/i, '하중을 움직여 보는 전단력도 · 휨모멘트도', '단순보 · 캔틸레버 · 양단 고정 · 고정–이동을 고르고 하중을 끌어 옮겨 보세요', '#/learn/beam#beam-viz'],
    [/횡단면도|배근도|표제란|축척|도면/, '그림으로 보는 도면 (도로 · 옹벽 · 교량 · 표제란)', '번호를 누르면 이름과 읽는 법이 나옵니다. 이름 맞히기와 축척 계산도 할 수 있어요', '#/learn/basics#cn-draw-h'],
    [/새내기|신입생|1학년|입학|노트북/, '입학 전에 챙길 것', '복습할 수학 · 물리, 시험에 쓸 수 있는 계산기, 노트북 고르는 기준', '#/learn/basics#cn-fresh'],
    [/대학원|연구실|컨택|석사/, '연구실에 처음 보내는 메일 글', '빈칸만 바꿔 쓰는 메일과 면담에서 물어볼 것', '#/careers/grad#cn-labmail'],
    [/도면|용어/, '도면 읽는 순서와 토목 용어 50개', '표제란 → 평면 → 종단 → 횡단 → 상세 순서로 읽습니다', '#/learn/basics'],
    [/토익|어학|toeic|텝스|오픽|토스|opic/i, '토익 점수를 서류 점수로 바꿔 보기', '코레일은 850점이면 40점 만점, 수자원공사는 80점 · LH는 70점 배점, 도로공사와 7급은 700점 이상 필요', '#/prep/checklist#cn-toeic-score'],
    [/수자원\s*공사|k-?water|수공(?!학)/i, '한국수자원공사(K-water) 토목 채용 기준', '2027년 상반기: 접수 1월 7~14일(마지막 날 14시), 토목 101명. 필수 자격 없이 서류(어학 80점 + 자격증 20점)로 30배수를 뽑고 필기는 1월 30일입니다', '#/prep/intel#intel-kwater'],
    [/군무원/, '군무원 채용 공고를 보는 곳 (새 창)', '이 사이트에는 아직 정리되어 있지 않습니다. 국방부와 육군·해군·공군이 각자 누리집에 공고합니다 (인사혁신처 모음)', '#/', 'open:https://www.mpm.go.kr/mpm/info/fair/recruit/army/army01/'],
    [/취업\s*률/, '학과별 졸업생 취업률은 대학알리미에서 (새 창)', '학교와 학과 계열을 골라 볼 수 있습니다. 이 사이트에는 학과별 취업률이 없습니다', '#/', 'open:https://www.academyinfo.go.kr'],
    [/개인\s*정보|정보\s*(수집|보호|유출)|쿠키|로그인|로그\s*아웃|회원|^가입|아이디|비밀\s*번호/, '가입 없이 쓰고, 기록은 이 브라우저에만 저장됩니다', '푼 기록과 적은 내용을 서버로 보내지 않습니다. 다른 기기로 옮길 때는 기록 파일을 저장해서 불러오세요', '#/', 'records'],
    [/경력\s*신고|최초\s*교육|기본\s*교육|법정\s*교육|기술인\s*교육|교육\s*이수|입사/, '입사 첫 달 체크리스트', '건설기술인 경력 신고 · 법정 기본교육과 최초교육 · 회사 규정 익히기', '#/planner/firstjob'],
    [/자소서|자기\s*소개|지원\s*동기/, '자기소개서 · 1분 자기소개 쓰는 법', '상황 → 과제 → 내가 한 일 → 결과(숫자) → 배운 점 순서로 씁니다', '#/prep/docs'],
    [/ncs|인적성/i, 'NCS · 인적성 준비', '영역별 준비 순서와 1년 채용 흐름', '#/prep/docs#cn-docs-ncs'],
    [/면접/, '면접 말하기 연습', '질문을 하나씩 뽑아 1분 동안 소리 내어 답하고 키워드를 확인합니다', '#/prep/interview#cn-talk'],
    [/공무원.*(연봉|월급|급여|초봉)|봉급|호봉/, '9급 초임 한 해 약 3,601만 원 (2027년)', '봉급과 수당을 합친 세전 금액이고 월평균 300만 원입니다 (인사혁신처 발표)', '#/careers/lifecycle'],
    [/^(?!.*(공무원|봉급|호봉)).*(연봉|초봉|월급|급여|실수령)/, '진로별 초봉 한눈에 보기', '공기업 4,218만(LH)~4,385만(도로공사) 공시 · 시공사와 설계사는 회사별 차이가 큽니다', '#/careers/lifecycle'],
    [/워라밸|야근|근무지|순환|숙소|사택|생활/, '진로별 근무지 · 생활 비교표', '시공사 · 설계사 · 공기업·공무원 · 감리를 근무지, 이동 주기, 근무 시간으로 비교합니다', '#/careers/paths#cn-life-table'],
    [/설치|오프라인|홈\s*화면|^앱$/, '앱처럼 설치하고 인터넷 없이 쓰기', '내 기록 창에서 설치합니다. 아이폰은 Safari 공유 버튼 → 홈 화면에 추가', '#/', 'records'],
    [/계획|역산|며칠|하루에?\s*몇|디데이|d-?day/i, '시험일까지 공부 계획 세우기', '시험을 고르면 하루에 몇 문항씩 풀지, 언제 무엇을 할지 계산해 줍니다', '#/learn/exam#cn-examplan'],
    [/달력|캘린더|알림/, '시험 · 접수 일정을 내 달력에 넣기', '달력 파일을 열면 한꺼번에 들어가고, 전날과 접수 마지막 날에 알림이 울립니다', '#/', 'sched:all'],
    [/오류|피드백|제보|문의|건의/, '오류 · 불편한 점 알리기', '틀린 내용이나 불편한 점을 보내 주세요', '#/', 'feedback']
  ];
  const DAY_ASK = /일정|언제|접수|날짜|시험일|시험\s*장소|발표|디데이|d-?day|몇\s*월|[12]차/i;
  const SUBJ = [
    [/수자원\s*공사|k-?water|수공(?!학)/i, /한국수자원공사/, 'corp'], [/토지주택|(^|[^a-z])lh([^a-z]|$)/i, /한국토지주택공사/, 'corp'],
    [/한능검|한국사/, /한국사능력검정/, 'hist'], [/박람회/, /박람회/, 'corp'], [/인턴/, /인턴/, 'corp'],
    [/지방.*9급|9급.*지방/, /지방직 9급/, 'gov'], [/국가.*9급|9급.*국가/, /국가직 9급/, 'gov'], [/9급/, /9급/, 'gov'],
    [/지방.*7급|7급.*지방/, /지방직 7급|PSAT/, 'gov'], [/7급|psat|피셋/i, /국가직 7급|PSAT/, 'gov'], [/공무원/, /9급|7급|PSAT/, 'gov'],
    [/공기업|채용\s*일정/, /공공기관|공사/, 'corp'], [/기사|필기|실기|큐넷|q-?net/i, /토목기사/, 'gisa']
  ];
  function dayAnswers(q) {
    const ask = DAY_ASK.test(q), s = SUBJ.find((x) => x[0].test(q));
    if (!ask && !/박람회|psat|피셋|인턴/i.test(q)) return [];
    if (!s) return [{ title: '다가오는 시험 · 접수 일정', desc: '토목기사 · 공무원 · 한능검 · 공기업 일정을 분야별로 보고 달력에 넣을 수 있습니다', pillar: '바로 답', hash: '#/', action: 'quick:sched:all', quick: true }];
    const t = today(), step = [/필기/, /실기/, /접수/, /면접/, /최종/, /1차/, /2차/, /시험\s*장소/].filter((r) => r.test(q)), pub = /발표/.test(q);
    let a = ((window.CN_SCHEDULE && window.CN_SCHEDULE.items) || []).filter((x) => s[1].test(x.title) && (x.end || x.date) >= t && step.every((r) => r.test(x.title)) && (!pub || /발표/.test(x.title))).sort((x, y) => (x.date < y.date ? -1 : 1));
    if (!a.length) return !ask ? [] : [{ title: '남은 일정을 찾지 못했어요', desc: '홈의 다가오는 일정이나 공식 누리집에서 확인하세요', pillar: '바로 답', hash: '#/', action: 'quick:sched:' + s[2], quick: true }];
    return a.slice(0, 2).map((x) => {
      const n = Math.round((new Date(x.date + 'T00:00:00') - new Date(t + 'T00:00:00')) / 86400000);
      return { title: x.title + ' · ' + span(x), desc: (n > 0 ? 'D-' + n : (x.end && x.end !== x.date ? '진행 중' : '오늘')) + ' · ' + (x.who || '') + ' · 접수 전에 공식 공고를 다시 확인하세요', pillar: '바로 답', hash: '#/', action: 'quick:sched:' + s[2], quick: true };
    });
  }
  function goalAnswers(q) {
    q = q.replace(/도시\s*공사/g, '');   // '광주도시공사'의 '시공사'에 걸리지 않게
    const keys = /코레일|철도공사/.test(q) ? ['korail'] : /수자원\s*공사|k-?water|수공(?!학)/i.test(q) ? ['kwater'] : /도로공사|도공(?!단)/.test(q) ? ['ex_corp'] : /(^|[^a-z])lh([^a-z]|$)|토지주택/i.test(q) ? ['lh_corp']
      : /9급/.test(q) ? (/지방/.test(q) ? ['seoul_9'] : /국가/.test(q) ? ['nat_9'] : ['nat_9', 'seoul_9'])
      : /7급/.test(q) ? (/지방/.test(q) ? ['loc_7'] : ['molit_7']) : /시공사|건설사|현대건설|대우건설/.test(q) ? ['const_major'] : /설계사|엔지니어링사/.test(q) ? ['design_major'] : /안전\s*관리자|건설안전|시설물\s*진단/.test(q) ? ['safety_major'] : [];
    return keys.map((k) => ({ title: GOALS[k].name + ' — 필요한 것과 내 상태 점검', desc: GOALS[k].one, pillar: '바로 답', hash: '#/prep/checklist', action: 'quick:goal:' + k, quick: true }));
  }
  // 기관 이름으로 찾으면 지금 접수 중인 공고를, 없으면 공고 원문을 볼 곳을 알려 줌
  const AGENCY = /((?:한국|국가|인천국제|[가-힣]{2})?(?:철도공단|농어촌공사|공항공사|교통공사|도시공사|도시개발공사|환경공단|시설공단|가스공사|난방공사|전력공사|수력원자력|석유공사|항만공사)|국토안전관리원)/, LOCAL = /교통공사|도시공사|도시개발공사|시설공단/;
  const NICK = [[/코레일/, '한국철도공사'], [/(^|[^a-z])lh([^a-z]|$)/, '한국토지주택공사'], [/k-?water|수공(?!학)/, '한국수자원공사'], [/한전/, '한국전력공사'], [/한수원/, '한국수력원자력']];
  function agencyAnswers(q) {
    let c = q.replace(/\s+/g, ''); NICK.forEach((x) => { if (x[0].test(q)) c += x[1]; });
    const found = window.cnJobs && window.cnJobs.find ? window.cnJobs.find(c) : null, m = AGENCY.exec(c);
    if (found && found.length) return found.slice(0, 2).map((x) => ({ title: `접수 중인 ${x.o} 공고 ${x.n}건`, desc: x.t, pillar: '바로 답', hash: '#/prep/intel#cn-jobs', action: 'quick:jobs:' + encodeURIComponent(x.o).replace(/'/g, '%27'), quick: true }));
    if (!m || /철도공사|수자원공사|토지주택/.test(c)) return [];
    return [LOCAL.test(m[1]) ? { title: '지방공기업 공고를 모아 둔 클린아이 잡플러스 (새 창)', desc: m[1] + ' 채용 기준은 이 사이트에 아직 정리되어 있지 않습니다', pillar: '바로 답', hash: '#/', action: 'quick:open:https://job.cleaneye.go.kr', quick: true }
      : { title: m[1] + ' 채용 기준은 아직 정리되어 있지 않습니다', desc: (found ? '지금 접수 중인 공고도 목록에 없습니다. ' : '') + '알리오에서 기관의 공고 원문을 확인하세요', pillar: '바로 답', hash: '#/prep/intel#official-bookmarks-map', action: '', quick: true }];
  }
  window.cnQuick = function (raw) {
    const q = String(raw || '').trim().toLowerCase(); if (q.length < 2) return [];
    const money = /연봉|초봉|월급|급여/.test(q);
    const qa = subjAnswers(q).concat(QA.filter((x) => x[0].test(q)).map((x) => ({ title: x[1], desc: x[2], pillar: '바로 답', hash: x[3], action: x[4] ? 'quick:' + x[4] : '', quick: true })));
    const goal = goalAnswers(q), day = dayAnswers(q), jb = /공고|접수\s*중|채용\s*중|모집|잡알리오/.test(q) && window.cnJobs ? window.cnJobs.count() : 0;
    if (jb) return [{ title: `접수 중인 공공기관 건설·토목 공고 ${jb}건`, desc: '정규직과 인턴을 마감이 가까운 순서로 봅니다. 계약직과 지역도 고를 수 있어요', pillar: '바로 답', hash: '#/prep/intel#cn-jobs', action: '', quick: true }].concat(qa, goal).slice(0, 3);
    const ag = agencyAnswers(q);
    return (day.length ? day.concat(ag, qa, goal) : money ? qa.concat(goal) : goal.concat(ag, qa)).slice(0, 3);
  };
  // 주소로 목표 고르기: #/prep/checklist?goal=kwater (글 모음에서 씀)
  const goalAdr = () => { const m = /^#\/prep\/checklist\?goal=(\w+)$/.exec(location.hash || ''); if (!m) return; history.replaceState(history.state, '', '#/prep/checklist'); setTimeout(() => window.cnQuickAct('goal:' + m[1]), 400); };
  window.addEventListener('hashchange', goalAdr); window.addEventListener('load', goalAdr);
  window.cnQuickAct = function (act, hash) {
    const i = act.indexOf(':'), k = i < 0 ? act : act.slice(0, i), v = i < 0 ? '' : act.slice(i + 1);
    const go = (h, fn) => { if ((location.hash || '#/') !== h) location.hash = h; setTimeout(fn, 320); };
    if (k === 'open') { if (/^https:\/\//.test(v)) window.open(v, '_blank', 'noopener'); return; }
    if (k === 'jobs') { if (window.cnJobs) window.cnJobs.only(decodeURIComponent(v)); return; }
    if (k === 'records') { setTimeout(() => window.openMyRecordsModal && window.openMyRecordsModal(), 60); return; }
    if (k === 'feedback') { setTimeout(() => window.openFeedbackModal && window.openFeedbackModal(), 60); return; }
    if (k === 'font') {
      const nav = $('mobileNav'), b = $('navToggle');
      if (b && b.offsetParent && nav) { window.scrollTo(0, 0); if (nav.classList.contains('hidden')) b.click(); const r = nav.querySelector('.cn-fs-row'); if (r) { r.classList.add('cn-flash'); setTimeout(() => r.classList.remove('cn-flash'), 2200); } }
      else if (typeof window.showQuickToast === 'function') window.showQuickToast('Ctrl 키(맥은 ⌘)를 누른 채 + 또는 − 키를 누르면 글자 크기가 바뀝니다.');
      return;
    }
    if (k === 'wf') { const [m, id] = v.split(':'), W = window.cnWritten; if (!W) { location.hash = '#/learn/written'; return; } W.start(m === 'th' ? { tab: 'theory', subj: /^\d$/.test(id || '') ? +id : -1, arg: id } : /^\d$/.test(m) ? { subj: +m } : m === 'one' ? { mode: 'one', arg: id } : m === 'card' || m === 'list' ? { tab: m } : { mode: m || 'mix' }); return; }   // 필기 공식·계산: wf:0~5(과목) · wf:today · wf:wrong · wf:card · wf:one:공식 · wf:th · wf:th:과목(0~5)이나 이론 문제 id
    if (k === 'mp') { if (typeof window.cnMalddaGo === 'function') window.cnMalddaGo(v); else location.hash = hash; return; }
    if (k === 'sched') { put('civil_nav_sched_cat', v); go('#/', () => { if (window.cnOps) window.cnOps.renderSchedule(); if (typeof window.scrollToSubSection === 'function') window.scrollToSubSection('cn-upcoming'); }); return; }
    if (k === 'goal') { go('#/prep/checklist', () => { const s = $('target_company_selector'); if (!s || ![...s.options].some((o) => o.value === v)) return; if (s.value !== v) { s.value = v; showNone = false; if (typeof window.onTargetCompanyChange === 'function') window.onTargetCompanyChange(); applyGoal(); } const t = $('cn-goal'); if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); return; }
    if (hash) location.hash = hash;
  };

  // ---------------------------------------------------------------------
  // 5) 면접 말하기 연습: 화면에 있는 질문을 뽑아 시간을 재고, 끝나면 키워드와 비교
  // ---------------------------------------------------------------------
  const TKEY = 'civil_nav_talk';
  const TALK = { bank: null, f: 'all', sec: 60, rec: false, st: 'idle', cur: null, last: '', end: 0, used: 0, timer: 0, mr: null, url: '', msg: '' };
  const talkLog = () => { try { return JSON.parse(get(TKEY, '{}')) || {}; } catch (e) { return {}; } };
  const hash36 = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const tx = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
  function talkBank() {
    if (TALK.bank) return TALK.bank;
    const out = [], add = (f, q, key, sum, el) => { if (q && key.length) out.push({ id: hash36(q), f, q, key, sum: sum || '', el }); };
    document.querySelectorAll('#interview-question-bank details.cn-qb').forEach((d) => {
      const f = tx(d.querySelector('summary')).replace(/\s*·\s*\d+문항$/, '');
      d.querySelectorAll('li').forEach((li) => add(f, tx(li.querySelector('b')), tx(li.querySelector('span')).split(/\s*→\s*/).filter(Boolean), '', li));
    });
    document.querySelectorAll('#interview-faq-10 .qa-item').forEach((it) => {
      const box = it.querySelector('.qa-answer'); if (!box) return;
      const key = [...box.querySelectorAll('.min-w-0')].map((x) => tx(x)).filter(Boolean);
      add('전공 구술', tx(it.querySelector('h4')).replace(/^Q\.\s*/, ''), key, tx(box.querySelector('p')), it);
    });
    document.querySelectorAll('#situational-interview-guide details').forEach((d) => {
      const q = tx(d.querySelector('summary span:last-of-type')).replace(/^Q\d+\.\s*/, '');
      add('상황면접', q, [...d.querySelectorAll('div > strong.block')].map((x) => tx(x).replace(/^[①-⑤]\s*/, '').replace(/:$/, '') + ': ' + tx(x.nextElementSibling)), '', d);
    });
    return (TALK.bank = out);
  }
  const talkPool = () => { const L = talkLog(); return talkBank().filter((x) => TALK.f === 'all' || (TALK.f === 'again' ? (L[x.id] || {}).lv === 'again' : x.f === TALK.f)); };
  function talkPick() {
    const L = talkLog(), pool = talkPool(); if (!pool.length) return null;
    const fresh = pool.filter((x) => !L[x.id]), src = (fresh.length ? fresh : pool).filter((x) => x.id !== TALK.last || pool.length === 1);
    const a = src.length ? src : pool; return a[Math.floor(Math.random() * a.length)];
  }
  const clock = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function talkStopRec() { const r = TALK.mr; TALK.mr = null; if (r && r.state !== 'inactive') { try { r.stop(); } catch (e) {} } }
  function talkHush() { try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {} }
  function talkReset() { clearInterval(TALK.timer); talkStopRec(); talkHush(); if (TALK.url) { URL.revokeObjectURL(TALK.url); TALK.url = ''; } }
  async function talkRec() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { TALK.msg = '이 브라우저에서는 녹음할 수 없어 시간만 잽니다.'; return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true }), r = new MediaRecorder(s), parts = [];
      r.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
      r.onstop = () => { s.getTracks().forEach((t) => t.stop()); if (TALK.st === 'done' && parts.length) { TALK.url = URL.createObjectURL(new Blob(parts, { type: r.mimeType || 'audio/webm' })); const a = $('cn-talk-audio'); if (a) { a.innerHTML = `<audio controls src="${TALK.url}"></audio><small>이 기기에서만 들을 수 있고, 다음 질문으로 넘어가면 지워집니다.</small>`; } } };
      r.start(); TALK.mr = r;
    } catch (e) { TALK.msg = '마이크를 쓸 수 없어 시간만 잽니다. 브라우저의 마이크 권한을 확인하세요.'; }
  }
  function talkTop() { const b = $('cn-talk'); if (!b) return; const r = b.getBoundingClientRect(); if (r.top > 200 || r.top < 60) window.scrollTo({ top: Math.max(0, r.top + window.pageYOffset - (window.innerWidth < 1024 ? 116 : 128)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  async function talkStart() {
    talkReset(); const q = talkPick(); if (!q) return; talkTop();
    TALK.cur = q; TALK.last = q.id; TALK.msg = ''; TALK.st = 'wait'; talkDraw();
    if (TALK.rec) await talkRec();
    if (TALK.st !== 'wait' || TALK.cur !== q) { talkStopRec(); return; }
    TALK.st = 'run'; TALK.end = Date.now() + TALK.sec * 1000; talkDraw();
    let said = 0;
    TALK.timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((TALK.end - Date.now()) / 1000)), t = $('cn-talk-left'), b = $('cn-talk-bar'), l = $('cn-talk-live');
      if (t) { t.textContent = clock(left); t.classList.toggle('is-low', left <= 10); }
      if (b) b.style.width = Math.max(0, (TALK.end - Date.now()) / (TALK.sec * 10)) + '%';
      if (l && ((left === 30 && TALK.sec > 30) || left === 10) && said !== left) { said = left; l.textContent = left + '초 남았습니다'; }
      if (left <= 0) talkDone(true);
    }, 200);
  }
  function talkDone(timeup) {
    if (TALK.st !== 'run') return; clearInterval(TALK.timer); talkHush();
    TALK.used = Math.min(TALK.sec, Math.max(1, Math.round(TALK.sec - (TALK.end - Date.now()) / 1000))); TALK.st = 'done'; TALK.up = !!timeup;
    talkStopRec(); if (timeup && navigator.vibrate) { try { navigator.vibrate(200); } catch (e) {} }
    talkDraw(); const h = $('cn-talk-key'); if (h) h.focus({ preventScroll: true });
  }
  function talkRate(lv) { const L = talkLog(), id = TALK.cur.id, o = L[id] || { n: 0 }; L[id] = { n: o.n + 1, lv, t: Date.now() }; put(TKEY, JSON.stringify(L)); talkStart0(); }
  function talkStart0() { if (talkPool().length) talkStart(); else { talkReset(); TALK.st = 'idle'; talkDraw(); } }
  function talkDraw() {
    const el = $('cn-talk-body'); if (!el) return; const B = talkBank(), L = talkLog(), q = TALK.cur;
    const n = B.filter((x) => L[x.id]).length, ag = B.filter((x) => (L[x.id] || {}).lv === 'again').length;
    if (TALK.f === 'again' && !ag && TALK.st === 'idle') TALK.f = 'all';
    const fs = [...new Set(B.map((x) => x.f))];
    const head = q ? `<div class="cn-talk-q"><span class="cn-talk-f">${esc(q.f)}</span><p id="cn-talk-qt">${esc(q.q)}</p></div>` : '';
    if (TALK.st === 'idle') {
      el.innerHTML = `<div class="cn-talk-set">
        <label>분야<select id="cn-talk-field"><option value="all">전체 · ${B.length}문항</option>${fs.map((f) => `<option value="${esc(f)}">${esc(f)} · ${B.filter((x) => x.f === f).length}문항</option>`).join('')}${ag ? `<option value="again">⭐ 더 연습할 질문 · ${ag}개</option>` : ''}</select></label>
        <label>시간<select id="cn-talk-sec"><option value="30">30초</option><option value="60">1분</option><option value="90">1분 30초</option><option value="120">2분</option></select></label></div>
        <label class="cn-talk-rec"><input type="checkbox" id="cn-talk-rec"${TALK.rec ? ' checked' : ''}> 내 답을 녹음해서 다시 듣기 <small>(이 기기에서만 재생되고 어디에도 보내지 않아요)</small></label>
        <button type="button" class="cn-talk-go" data-talk="start">질문 뽑기</button>
        <p class="cn-talk-n">${n ? `지금까지 ${n}개 연습 · 더 연습할 질문 ${ag}개` : `구조·지반·수자원·도로·시공·공기업 질문과 전공 구술, 상황면접 ${B.length}개에서 뽑습니다.`}</p>`;
      const a = $('cn-talk-field'), b = $('cn-talk-sec'); a.value = TALK.f; if (!a.value) a.value = 'all'; b.value = String(TALK.sec);
    } else if (TALK.st === 'done') {
      el.innerHTML = head + `<p class="cn-talk-used">${TALK.up ? '시간이 끝났습니다.' : `${TALK.used}초 동안 말했습니다.`}${TALK.msg ? ' ' + esc(TALK.msg) : ''}</p><div id="cn-talk-audio" class="cn-talk-audio"></div>
        <div class="cn-talk-key" id="cn-talk-key" tabindex="-1"><b>핵심 키워드 · 말할 순서</b><ol>${q.key.map((k) => `<li>${esc(k)}</li>`).join('')}</ol>${q.sum ? `<p><b>한 줄 답</b> ${esc(q.sum)}</p>` : ''}${q.f === '전공 구술' ? `<button type="button" class="cn-talk-full" data-talk="full">모범 답변 전체 보기</button>` : ''}</div>
        <p class="cn-talk-ask">빠뜨린 키워드가 있었나요?</p>
        <div class="cn-talk-btns"><button type="button" class="is-again" data-talk="again">더 연습할래요</button><button type="button" class="is-ok" data-talk="ok">잘 말했어요</button></div>
        <button type="button" class="cn-talk-sub" data-talk="quit">연습 끝내기</button>`;
    } else {
      const say = 'speechSynthesis' in window;
      el.innerHTML = head + `<div class="cn-talk-time"><span id="cn-talk-left" role="timer">${clock(TALK.sec)}</span><div class="cn-talk-track"><i id="cn-talk-bar" style="width:100%"></i></div><span id="cn-talk-live" class="sr-only" aria-live="polite"></span></div>
        <p class="cn-talk-used">${TALK.st === 'wait' ? (TALK.rec ? '마이크 권한을 확인하는 중입니다.' : '') : (TALK.mr ? '🔴 녹음 중입니다. ' : '') + '결론부터 말하고 이유 2~3가지를 붙여 보세요.'}${TALK.msg ? ' ' + esc(TALK.msg) : ''}</p>
        <button type="button" class="cn-talk-go" data-talk="done">다 말했어요 · 키워드 보기</button>
        <div class="cn-talk-btns">${say ? '<button type="button" data-talk="say">🔊 질문 듣기</button>' : ''}<button type="button" data-talk="skip">다른 질문</button><button type="button" data-talk="quit">그만하기</button></div>`;
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-talk]'); if (!b) return; const a = b.dataset.talk;
    if (a === 'start' || a === 'skip') talkStart(); else if (a === 'done') talkDone(false); else if (a === 'ok' || a === 'again') talkRate(a === 'ok' ? 'ok' : 'again');
    else if (a === 'quit') { talkReset(); TALK.st = 'idle'; TALK.cur = null; talkDraw(); }
    else if (a === 'say') { talkHush(); try { const u = new SpeechSynthesisUtterance(TALK.cur.q); u.lang = 'ko-KR'; u.rate = 1; window.speechSynthesis.speak(u); } catch (x) {} }
    else if (a === 'full' && TALK.cur && TALK.cur.el) { const el = TALK.cur.el; if (!el.id) el.id = 'cn-tq-' + TALK.cur.id; if (typeof window.scrollToSubSection === 'function') window.scrollToSubSection(el.id); }
  });
  document.addEventListener('change', (e) => { const id = e.target.id; if (id === 'cn-talk-field') TALK.f = e.target.value; else if (id === 'cn-talk-sec') TALK.sec = +e.target.value || 60; else if (id === 'cn-talk-rec') TALK.rec = e.target.checked; });
  function talkShow() {
    const on = /^#\/(prep\/interview|all)/.test(location.hash);
    if (on) { if (TALK.st === 'idle') talkDraw(); }
    else if (TALK.st !== 'idle') { talkReset(); TALK.st = 'idle'; TALK.cur = null; }
  }
  window.cnTalk = { bank: talkBank, state: TALK };

  // ---------------------------------------------------------------------
  // 6) 시험일까지 계획: 시험일을 고르면 하루 분량과 기간별 할 일을 계산 (작성자 제안)
  // ---------------------------------------------------------------------
  const PKEY = 'civil_nav_examplan', WD = '일월화수목금토';
  const SUBJ6 = ['응용역학', '측량학', '수리학 및 수문학', '철근콘크리트 및 강구조', '토질 및 기초', '상하수도공학'];
  const load1 = () => { try { const p = JSON.parse(get(PKEY, 'null')); return p && /^\d{4}-\d\d-\d\d$/.test(p.date || '') && /^\d{4}-\d\d-\d\d$/.test(p.start || '') && (p.kind === 'w' || p.kind === 'p') ? p : null; } catch (e) { return null; } };
  const dd = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const plus = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const mw = (s) => { const d = new Date(s + 'T00:00:00'); return (d.getMonth() + 1) + '.' + d.getDate() + '(' + WD[d.getDay()] + ')'; };
  const rng = (a, b) => (a === b ? mw(a) : mw(a) + ' ~ ' + mw(b));
  const exams = () => ((window.CN_SCHEDULE && window.CN_SCHEDULE.items) || []).filter((x) => /^토목기사 제\d회 (필기시험|실기 \()/.test(x.title) && (x.end || x.date) > today()).sort((a, b) => (a.date < b.date ? -1 : 1));
  const shortT = (t) => t.replace(/\s*\((CBT|필답형)\)$/, '');
  // 기간 나누기 [이름, 시작, 끝, 종류, 과목]
  function phases(p) {
    const D = dd(p.start, p.date), out = []; let at = p.start;
    const put1 = (name, n, k, s) => { if (n <= 0) return; const e = plus(at, n - 1); out.push({ name, a: at, b: e, k, s }); at = plus(e, 1); };
    if (D <= 0) return out;
    const last = D >= 10 ? 3 : D >= 5 ? 2 : D, rest = D - last;
    if (p.kind === 'p') {
      if (D >= 35) { const mock = Math.max(9, Math.round(D * 0.2)), two = Math.round(D * 0.25); put1('1회독', rest - mock - two, 'one'); put1('2회독', two, 'two'); put1('실전 연습', mock, 'mock'); }
      else if (D >= 14) { put1('1회독', rest - 7, 'one'); put1('실전 연습', 7, 'mock'); }
      else put1('실전 연습', rest, 'mock');
    } else if (D >= 21) {
      const rev = Math.max(7, Math.round(D * 0.28)), st = rest - rev, w = SUBJ6.map((s) => (s === p.weak ? 1.6 : 1)), sum = w.reduce((a, b) => a + b, 0); let used = 0, acc = 0;
      SUBJ6.forEach((s, i) => { acc += w[i]; const upto = Math.round(st * acc / sum); put1(s, upto - used, 'subj', s); used = upto; });
      put1('기출 회차 풀기', rev, 'past');
    } else put1('기출 회차 풀기', rest, 'past');
    put1('마지막 정리', last, 'last');
    return out;
  }
  function counts() {
    const m = window.cnMaldda, c = window.cnCalc; let st = {}; try { st = JSON.parse(get('civil_nav_calc_stats', '{}')) || {}; } catch (e) {}
    const types = c ? c.TYPES.length : 0, done = c ? c.TYPES.filter((t) => (st[t.id] || {}).n > 0).length : 0;
    return { left: m && m.left ? m.left() : 0, left2: m && m.left ? m.left(2) : 0, today: m && m.fresh ? m.fresh() : 0, types, tleft: types - done };
  }
  // 오늘 할 일: 남은 문항과 남은 날로 매일 다시 계산
  function todo(p, ph, c) {
    const t = today(), cur = ph.find((x) => x.a <= t && t <= x.b); if (!cur) return null;
    if (cur.k === 'one') {
      const n = dd(t, cur.b) + 1, per = Math.ceil((c.left + c.today) / n), many = per > 20 && c.left2 > 0;
      const day = many ? Math.max(1, Math.ceil(c.left2 / n)) : per, wk = Math.min(c.tleft, Math.ceil(c.tleft / Math.max(1, n / 7)));
      return { cur, day, done: c.today, many, per, wk, act: day ? 'today' : 'mp:wrongs', text: day ? `말따먹기 ${day}문항` : '말따먹기 오답 복습', go: '#/learn/practical', n: Math.max(1, day - c.today) || 5, sub: wk > 20 ? '계산문제는 토질 · 공정관리 · 토공 유형부터 하루 5문제' : wk > 0 ? `이번 주 계산문제 ${wk}유형` : '계산문제 오답 복습' };
    }
    if (cur.k === 'two') return { cur, text: '말따먹기 오답 · 헷갈림 문제', go: '#/learn/practical', act: 'mp:wrongs', sub: '계산문제 실전 5제는 이틀에 한 번' };
    if (cur.k === 'mock') return { cur, text: '회차별 실전모드', go: '#/learn/practical', act: 'mp:round', sub: '1주에 2~3회, 계산문제와 함께 시간을 재고 풀기' };
    if (cur.k === 'subj') { const g = SGO[cur.s]; return { cur, text: cur.s + ' (' + (dd(t, cur.b) ? mw(cur.b) + '까지' : '오늘까지') + ')', go: g ? g[0] : '#/prep/checklist#civil-pe-planner', btn: g ? g[1] : '6과목 점수 점검하기', act: g ? g[2] : '', sub: '개념을 짧게 보고, 가진 기출문제집을 과목별로 반복하세요' }; }
    if (cur.k === 'past') return { cur, text: '기출 한 회 시간 재고 풀기', go: '#/prep/checklist#civil-pe-planner', btn: '과목별 점수 넣어 과락 점검하기', sub: '틀린 문제는 그날 개념까지 다시 보기' };
    return { cur, text: '공식 모음과 오답만 보기', go: p.kind === 'p' ? '#/learn/calc' : '#/learn/written', btn: p.kind === 'p' ? '공식 모음 보기' : '틀린 공식 다시 풀기', act: p.kind === 'p' ? '' : 'wf:wrong', sub: '신분증 · 계산기 · 시험장 위치 확인' };
  }
  // 필기 과목 가운데 이 사이트에서 바로 연습할 수 있는 것
  const SGO = {}; ['응용역학', '측량학', '수리학 및 수문학', '철근콘크리트 및 강구조', '토질 및 기초', '상하수도공학'].forEach((s, i) => { SGO[s] = ['#/learn/written', '이 과목 공식·계산 풀기', 'wf:' + i]; });
  const DO = {
    one: (c, td) => (td ? `말따먹기 하루 ${td.day}문항${td.many ? ' (2회 이상 나온 문항부터)' : ''} · ` + (td.wk > 20 ? '계산문제 하루 5문제' : `계산문제 1주에 ${td.wk}유형`) : '말따먹기와 계산문제를 처음부터 한 번씩'),
    two: () => '틀린 문제와 헷갈림 문제만 다시 · 계산문제 실전 5제를 이틀에 한 번',
    mock: () => '회차별 실전모드를 1주에 2~3회 · 계산문제와 함께 3시간 재고 풀기',
    subj: () => '개념을 짧게 보고 기출을 과목별로 반복 · 공식은 이 사이트의 필기 공식·계산으로 외우기',
    past: () => '여러 회차를 시간 재고 풀기 · 40점 아래로 내려가는 과목부터 다시 보기',
    last: () => '새 문제는 멈추고 공식과 오답만 · 신분증, 허용 기종 계산기(리셋), 시험장 위치 확인'
  };
  let planEdit = false;
  function planForm(p) {
    const ex = exams(); if (!ex.length) return '<p class="cn-note">남은 시험 일정이 없습니다. 다음 해 일정이 나오면 다시 고를 수 있습니다.</p>';
    const pick = (p && ex.find((x) => x.title === p.title)) || ex.find((x) => /실기/.test(x.title) && dd(today(), x.date) > 20) || ex[0];
    return `<p class="cn-note">시험을 고르면 남은 날에 맞춰 하루 분량과 기간별 할 일을 계산합니다. 기간을 나누는 방법은 만든 사람의 제안입니다.</p>
      <div class="cn-pl-f"><label>시험<select id="cn-pl-ex">${ex.map((x) => `<option value="${esc(x.title)}"${x === pick ? ' selected' : ''}>${esc(shortT(x.title))} · ${esc(span(x))}</option>`).join('')}</select></label>
      <label id="cn-pl-dl">내 시험일<input type="date" id="cn-pl-date"></label><label id="cn-pl-wl">가장 약한 과목<select id="cn-pl-weak"><option value="">고르지 않음</option>${SUBJ6.map((s) => `<option${p && p.weak === s ? ' selected' : ''}>${s}</option>`).join('')}</select></label></div>
      <button type="button" class="cn-talk-go" data-pl="make">계획 만들기</button>${p ? '<button type="button" class="cn-talk-sub" data-pl="back">그만두기</button>' : ''}`;
  }
  function planSync() {
    const s = $('cn-pl-ex'); if (!s) return; const x = exams().find((e) => e.title === s.value); if (!x) return;
    const d = $('cn-pl-date'), many = x.end && x.end !== x.date, t1 = plus(today(), 1), min = x.date > t1 ? x.date : t1;
    $('cn-pl-dl').hidden = !many; d.min = min; d.max = x.end || x.date; if (!d.value || d.value < d.min || d.value > d.max) d.value = d.min;
    $('cn-pl-wl').hidden = /실기/.test(x.title);
  }
  function planDraw() {
    const el = $('cn-pl-body'); if (!el) return; const p = load1(), t = today();
    if (!p || planEdit) { el.innerHTML = planForm(p); planSync(); return; }
    const D = dd(t, p.date);
    if (D < 0) { el.innerHTML = `<p class="cn-note"><b>${esc(shortT(p.title))}</b> 시험일이 지났습니다. 수고하셨어요. 다음 시험으로 새 계획을 세울 수 있습니다.</p><button type="button" class="cn-talk-go" data-pl="edit">새 계획 세우기</button>`; return; }
    const ph = phases(p), c = counts(), td = todo(p, ph, c), rnd = round({ title: p.title }), all = (window.CN_SCHEDULE && window.CN_SCHEDULE.items) || [];
    const must = all.filter((x) => (x.end || x.date) >= t && x.date < p.date && x.title.indexOf('토목기사 ' + rnd) === 0 && /원서접수|필기 합격/.test(x.title) && (p.kind === 'p' || /필기 원서접수/.test(x.title)));
    const clash = all.filter((x) => x.date === p.date && !/토목기사/.test(x.title) && /시험/.test(x.title) && !/접수|발표/.test(x.title));
    el.innerHTML = `<div class="cn-pl-top"><span class="cn-pl-d">${D === 0 ? 'D-DAY' : 'D-' + D}</span><div><b>${esc(shortT(p.title))}</b><small>${mw(p.date)}</small></div></div>
      ${D === 0 ? '<p class="cn-pl-today"><b>오늘이 시험일입니다.</b> 신분증과 계산기를 챙기고, 아는 문제부터 풀이 과정을 끝까지 쓰세요.</p>' : td ? `<div class="cn-pl-today"><span>오늘 할 일</span><b>${esc(td.text)}</b>${td.day ? `<div class="cn-pl-bar" role="img" aria-label="오늘 ${Math.min(td.done, td.day)} / ${td.day}문항"><i style="width:${Math.min(100, Math.round(td.done / td.day * 100))}%"></i></div><small>오늘 ${td.done} / ${td.day}문항${td.done >= td.day ? ' · 다 했어요 👏' : ''}</small>` : ''}<small>${esc(td.sub)}</small>
        ${td.many ? `<small class="cn-pl-w">남은 ${c.left}문항을 모두 풀려면 하루 ${td.per}문항이라, 2회 이상 나온 문항부터 풀도록 잡았습니다.</small>` : ''}
        <button type="button" class="cn-talk-go" data-pl="go">${td.btn || (td.day && td.done >= td.day ? '조금 더 풀기' : td.done > 0 && td.day ? '이어서 하기' : '지금 하기')}</button></div>` : ''}
      <ol class="cn-pl-list">${ph.map((x) => `<li class="${x.b < t ? 'is-past' : x.a <= t ? 'is-now' : ''}"><span>${rng(x.a, x.b)}</span><div><b>${esc(x.name)}</b>${x.a <= t && t <= x.b ? ' <em>지금</em>' : ''}${x.b < t || (x.k === 'subj' && !(x.a <= t)) ? '' : `<p>${esc(DO[x.k](c, x.k === 'one' && td && td.cur === x ? td : null))}</p>`}</div></li>`).join('')}<li class="is-exam"><span>${mw(p.date)}</span><div><b>시험일</b></div></li></ol>
      ${must.length ? `<p class="cn-pl-h">놓치면 안 되는 날</p><ul class="cn-list">${must.map((x) => `<li>${esc(x.title)}: <b>${rng(x.date, x.end || x.date)}</b></li>`).join('')}</ul>` : ''}
      ${clash.length ? `<p class="cn-note">⚠️ 같은 날 <b>${esc(clash.map((x) => x.title).join(', '))}</b>도 있습니다. 둘 다 준비한다면 하나는 다른 회차로 잡으세요.</p>` : ''}
      <p class="cn-note">날짜는 2027년 시행계획 기준입니다. 접수 전에 큐넷 공고를 다시 확인하세요.</p>
      <div class="cn-talk-btns"><button type="button" data-pl="edit">시험 바꾸기</button><button type="button" data-pl="del">계획 지우기</button></div>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-pl]'); if (!b) return; const a = b.dataset.pl;
    if (a === 'make') {
      const x = exams().find((q) => q.title === $('cn-pl-ex').value); if (!x) return; const d = $('cn-pl-date').value || x.date;
      put(PKEY, JSON.stringify({ title: x.title, kind: /실기/.test(x.title) ? 'p' : 'w', date: x.end ? d : x.date, start: today(), weak: /실기/.test(x.title) ? '' : $('cn-pl-weak').value })); planEdit = false; planDraw();
      if (typeof window.scrollToSubSection === 'function') window.scrollToSubSection('cn-examplan');
    } else if (a === 'edit') { planEdit = true; planDraw(); } else if (a === 'back') { planEdit = false; planDraw(); }
    else if (a === 'del') { if (window.confirm('이 계획을 지울까요? 풀이 기록은 그대로 남습니다.')) { put(PKEY, null); planEdit = false; planDraw(); } }
    else if (a === 'go') { const p = load1(), td = p && todo(p, phases(p), counts()); if (!td) return; if (td.act === 'today') { const T = window.cnToday, I = T && T.info(); if (I && !(I.D && I.done >= I.N)) return T.go(); if (window.cnMalddaToday) window.cnMalddaToday(td.done >= td.day ? 5 : td.n); } else if (td.act) window.cnQuickAct(td.act, td.go); else location.hash = td.go; }
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'cn-pl-ex') planSync(); });
  function planShow() { const h = location.hash; if (/^#\/(learn\/exam|all)/.test(h)) planDraw(); }
  window.cnPlan = { phases, todo, counts, draw: planDraw };

  function onShow() { if (!/^#\/prep(\/checklist)?(\b|$)/.test(location.hash) && location.hash.indexOf('#/all') !== 0) return; restoreToeic(); applyGoal(); }
  document.addEventListener('change', (e) => { if (e.target.id === 'target_company_selector') { showNone = false; applyGoal(); } });
  window.addEventListener('hashchange', () => { talkShow(); setTimeout(() => { onShow(); planShow(); }, 50); });
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => { restoreToeic(); applyGoal(); talkShow(); planShow(); }, 0));
})();
