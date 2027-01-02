/* ===== 토목기사 실기 계산문제 연습 v2 (시드 고정 무작위 · 소문항 자동채점 · 모드/오답/유형 현황) ===== */
(function () {
  'use strict';
  const KEY = { stats: 'civil_nav_calc_stats', wrongs: 'civil_nav_calc_wrongs', marks: 'civil_nav_calc_marks', today: 'civil_nav_calc_today', last: 'civil_nav_calc_last' };
  const GW = 9.81; // 물의 단위중량 kN/m³

  // ---------- 시드 난수 ----------
  function rngFrom(seed) {
    let a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function Gen(seed) {
    const r = rngFrom(seed);
    return {
      r,
      R(a, b, step) { const n = Math.round((b - a) / step); return +(a + step * Math.floor(r() * (n + 1))).toFixed(6); },
      pick(arr) { return arr[Math.floor(r() * arr.length)]; }
    };
  }
  // 컴퓨터 소수 오차(1350이 1350.0000000000002로 나오는 것)를 없애고 올림·버림
  const ceil = (x) => Math.ceil(x - 1e-9), floor = (x) => Math.floor(x + 1e-9), exact = (x) => Math.abs(x - Math.round(x)) < 1e-9;
  const newSeed = () => (Math.floor(Math.random() * 2147483647) ^ (Date.now() & 0xffff)) >>> 0;

  // ---------- 표시 ----------
  const f = (x, d) => Number(x).toLocaleString('ko-KR', { maximumFractionDigits: d === undefined ? 3 : d, minimumFractionDigits: 0 });
  function fa(x) { // 정답 표시용 유효숫자 정리
    const a = Math.abs(x);
    if (a === 0) return '0';
    if (a >= 1000) return f(x, 1);
    if (a >= 100) return f(x, 2);
    if (a >= 1) return f(x, 3);
    if (a >= 0.01) return f(x, 4);
    return Number(x).toExponential(3).replace('e', ' × 10^');
  }
  const sci = (x, d) => { const s = Number(x).toExponential(d === undefined ? 3 : d).split('e'); return `${s[0]} × 10<sup>${(+s[1])}</sup>`; };
  const log10 = Math.log10, rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;
  const P = (label, ans, unit, opt) => Object.assign({ label, ans, unit, tol: 0.01 }, opt || {});

  // ---------- 문제 유형 ----------
  // make(g) → { q: 문제 HTML, parts: [P(...)], steps: [HTML] }
  const TYPES = [
    // ===== 토질·기초 =====
    {
      id: 'phase', group: '토질·기초', name: '흙의 상관관계 (γd · e · S)',
      formula: 'γ<sub>d</sub> = γ<sub>t</sub>/(1+w), e = G<sub>s</sub>γ<sub>w</sub>/γ<sub>d</sub> − 1, S·e = w·G<sub>s</sub>',
      make(g) {
        let Gs, w, gt, gd, e, S, k = 0;
        do { Gs = g.R(2.60, 2.72, 0.01); w = g.R(10, 30, 1); gt = g.R(17.0, 20.0, 0.1); gd = gt / (1 + w / 100); e = Gs * GW / gd - 1; S = w * Gs / e; k++; } while ((S < 40 || S > 98 || e < 0.3) && k < 200);
        return {
          q: `어떤 흙의 습윤단위중량 γ<sub>t</sub> = ${gt} kN/m³, 함수비 w = ${w}%, 흙입자 비중 G<sub>s</sub> = ${Gs}이다. γ<sub>w</sub> = 9.81 kN/m³일 때 다음을 구하시오.`,
          parts: [P('(1) 건조단위중량 γ<sub>d</sub>', gd, 'kN/m³'), P('(2) 간극비 e', e, ''), P('(3) 포화도 S', S, '%')],
          steps: [`γ<sub>d</sub> = γ<sub>t</sub>/(1+w) = ${gt}/(1+${w / 100}) = <b>${f(gd, 3)} kN/m³</b>`,
            `e = G<sub>s</sub>γ<sub>w</sub>/γ<sub>d</sub> − 1 = ${Gs}×9.81/${f(gd, 3)} − 1 = <b>${f(e, 3)}</b>`,
            `S = w·G<sub>s</sub>/e = ${w / 100}×${Gs}/${f(e, 3)} = <b>${f(S, 1)} %</b>`]
        };
      }
    },
    {
      id: 'consol', group: '토질·기초', name: '압밀침하량 (정규압밀 점토)',
      formula: 'S = C<sub>c</sub>·H/(1+e<sub>0</sub>)·log((σ′<sub>0</sub>+Δσ)/σ′<sub>0</sub>), C<sub>c</sub> ≈ 0.009(LL − 10)',
      make(g) {
        const useLL = g.r() < 0.5;
        const LL = g.R(40, 70, 1), Cc = useLL ? 0.009 * (LL - 10) : g.R(0.25, 0.6, 0.05), e0 = g.R(0.9, 1.5, 0.1), H = g.R(3, 10, 1), p0 = g.R(40, 100, 10), dp = g.R(20, 90, 10);
        const L = log10((p0 + dp) / p0), S = Cc * H / (1 + e0) * L;
        const parts = useLL ? [P('(1) 압축지수 C<sub>c</sub> (Skempton 경험식)', Cc, ''), P('(2) 최종 압밀침하량 S', S * 100, 'cm')] : [P('최종 압밀침하량 S', S * 100, 'cm')];
        return {
          q: `두께 ${H} m인 정규압밀 점토층 중앙의 초기 유효연직응력은 ${p0} kPa이고, 성토로 응력이 ${dp} kPa 증가한다. ${useLL ? `점토의 액성한계 LL = ${LL}%` : `압축지수 C<sub>c</sub> = ${Cc}`}, 초기간극비 e<sub>0</sub> = ${e0}일 때 ${useLL ? '다음을 구하시오. (흐트러지지 않은 시료)' : '최종 압밀침하량(cm)을 구하시오.'}`,
          parts,
          steps: (useLL ? [`C<sub>c</sub> = 0.009(LL − 10) = 0.009 × (${LL} − 10) = <b>${f(Cc, 3)}</b>`] : []).concat([
            `S = C<sub>c</sub>·H/(1+e<sub>0</sub>)·log((σ′<sub>0</sub>+Δσ)/σ′<sub>0</sub>) = ${f(Cc, 3)} × ${H}/(1+${e0}) × log(${p0 + dp}/${p0})`,
            `= ${f(Cc * H / (1 + e0), 4)} × ${f(L, 4)} = ${f(S, 4)} m = <b>${f(S * 100, 2)} cm</b>`])
        };
      }
    },
    {
      id: 'consoltime', group: '토질·기초', name: '압밀 소요시간',
      formula: 't = T<sub>v</sub>·H<sub>dr</sub>²/c<sub>v</sub> (양면배수 H<sub>dr</sub> = H/2, 일면배수 H<sub>dr</sub> = H)',
      make(g) {
        const H = g.R(4, 12, 1), two = g.r() < 0.6, U = g.pick([50, 90]), Tv = U === 50 ? 0.197 : 0.848, cv = g.R(1.0, 5.0, 0.5);
        const Hdr = (two ? H / 2 : H) * 100, tsec = Tv * Hdr * Hdr / (cv * 1e-3), days = tsec / 86400;
        return {
          q: `두께 ${H} m인 점토층이 ${two ? '위아래 모두 모래층(양면배수)' : '위쪽만 모래층(일면배수)'}에 접해 있다. 압밀계수 c<sub>v</sub> = ${cv} × 10<sup>-3</sup> cm²/s일 때 평균압밀도 ${U}%에 도달하는 시간(일)을 구하시오. (T<sub>v</sub>: U=50%일 때 0.197, U=90%일 때 0.848)`,
          parts: [P('소요시간 t', days, '일')],
          steps: [`배수거리 H<sub>dr</sub> = ${two ? `${H}/2 = ${H / 2}` : H} m = ${f(Hdr, 0)} cm`,
            `t = T<sub>v</sub>·H<sub>dr</sub>²/c<sub>v</sub> = ${Tv} × ${f(Hdr, 0)}² / (${cv} × 10<sup>-3</sup>) = ${f(tsec, 0)} s`,
            `${f(tsec, 0)} ÷ 86,400 = <b>${f(days, 1)} 일</b>`]
        };
      }
    },
    {
      id: 'perm_const', group: '토질·기초', name: '투수계수 (정수위 투수시험)',
      formula: 'k = Q·L / (A·h·t)',
      make(g) {
        const L = g.R(10, 20, 1), D = g.pick([5, 7.5, 10]), h = g.R(20, 60, 5), t = g.R(60, 300, 30), Q = g.R(50, 500, 10);
        const A = Math.PI * D * D / 4, k = Q * L / (A * h * t);
        return {
          q: `정수위 투수시험에서 시료 길이 L = ${L} cm, 시료 지름 ${D} cm, 수두차 h = ${h} cm로 ${t}초 동안 ${Q} cm³의 물이 흘렀다. 투수계수 k(cm/s)를 구하시오.`,
          parts: [P('투수계수 k', k, 'cm/s')],
          steps: [`A = π × ${D}²/4 = ${f(A, 3)} cm²`, `k = QL/(Aht) = ${Q} × ${L} / (${f(A, 3)} × ${h} × ${t}) = <b>${sci(k)} cm/s</b>`]
        };
      }
    },
    {
      id: 'perm_fall', group: '토질·기초', name: '투수계수 (변수위 투수시험)',
      formula: 'k = 2.3·a·L/(A·t)·log(h<sub>1</sub>/h<sub>2</sub>)',
      make(g) {
        const d = g.pick([0.5, 0.8, 1.0]), D = g.pick([5, 6, 7.5, 10]), L = g.R(10, 20, 1), h1 = g.R(100, 150, 5), h2 = g.R(40, 90, 5), t = g.R(120, 900, 30);
        const a = Math.PI * d * d / 4, A = Math.PI * D * D / 4, k = a * L / (A * t) * Math.log(h1 / h2);
        return {
          q: `변수위 투수시험에서 스탠드파이프 안지름 ${d} cm, 시료 지름 ${D} cm, 시료 길이 ${L} cm이다. 수위가 ${h1} cm에서 ${h2} cm로 내려가는 데 ${t}초 걸렸다. 투수계수 k(cm/s)를 구하시오.`,
          parts: [P('투수계수 k', k, 'cm/s')],
          steps: [`a = π × ${d}²/4 = ${f(a, 4)} cm², A = π × ${D}²/4 = ${f(A, 3)} cm²`,
            `k = 2.3 aL/(At) · log(h<sub>1</sub>/h<sub>2</sub>) = 2.3 × ${f(a, 4)} × ${L} / (${f(A, 3)} × ${t}) × log(${h1}/${h2})`,
            `= <b>${sci(k)} cm/s</b> (2.3 대신 ln을 쓰면 같은 값)`]
        };
      }
    },
    {
      id: 'flownet', group: '토질·기초', name: '유선망 침투유량',
      formula: 'q = k·H·N<sub>f</sub>/N<sub>d</sub> (단위폭당)',
      make(g) {
        const kc = g.R(1, 9, 1), H = g.R(3, 10, 0.5), Nf = g.R(3, 5, 1), Nd = g.R(8, 14, 1);
        const k = kc * 1e-4 * 0.01, q = k * H * Nf / Nd * 86400;
        return {
          q: `흙댐 아래 기초지반의 유선망에서 유로 수 N<sub>f</sub> = ${Nf}, 등수두면 간격 수 N<sub>d</sub> = ${Nd}이다. 상하류 수위차 H = ${H} m, 투수계수 k = ${kc} × 10<sup>-4</sup> cm/s일 때 댐 길이 1 m당 하루 침투유량(m³/day)을 구하시오.`,
          parts: [P('침투유량 q', q, 'm³/day')],
          steps: [`k = ${kc} × 10<sup>-4</sup> cm/s = ${kc} × 10<sup>-6</sup> m/s`,
            `q = kH·N<sub>f</sub>/N<sub>d</sub> = ${kc} × 10<sup>-6</sup> × ${H} × ${Nf}/${Nd} = ${sci(q / 86400)} m³/s`,
            `× 86,400 = <b>${f(q, 3)} m³/day</b>`]
        };
      }
    },
    {
      id: 'effstress', group: '토질·기초', name: '유효응력 (지하수위 아래)',
      formula: 'σ = Σγ·h, u = γ<sub>w</sub>·h<sub>w</sub>, σ′ = σ − u',
      make(g) {
        const H1 = g.R(1, 3, 0.5), g1 = g.R(16.5, 18.5, 0.5), H2 = g.R(3, 8, 1), gs = g.R(18.0, 20.0, 0.5);
        const s = g1 * H1 + gs * H2, u = GW * H2, se = s - u;
        return {
          q: `지표에서 ${H1} m까지는 모래층(γ<sub>t</sub> = ${g1} kN/m³)이고 지하수위는 모래층 바닥에 있다. 그 아래로 두께 ${H2} m의 포화 점토층(γ<sub>sat</sub> = ${gs} kN/m³)이 있다. 점토층 바닥(깊이 ${H1 + H2} m)에서 다음을 구하시오. (γ<sub>w</sub> = 9.81 kN/m³)`,
          parts: [P('(1) 전응력 σ', s, 'kPa'), P('(2) 간극수압 u', u, 'kPa'), P('(3) 유효응력 σ′', se, 'kPa')],
          steps: [`σ = ${g1}×${H1} + ${gs}×${H2} = <b>${f(s, 2)} kPa</b>`, `u = 9.81 × ${H2} = <b>${f(u, 2)} kPa</b>`, `σ′ = σ − u = <b>${f(se, 2)} kPa</b> (= γ′·h 로 구해도 같음)`]
        };
      }
    },
    {
      id: 'triax', group: '토질·기초', name: '삼축압축시험 (c = 0 모래)',
      formula: 'σ<sub>1</sub> = σ<sub>3</sub> + Δσ<sub>f</sub>, sin φ = (σ<sub>1</sub> − σ<sub>3</sub>)/(σ<sub>1</sub> + σ<sub>3</sub>)',
      make(g) {
        const s3 = g.R(50, 200, 10), phi0 = g.R(28, 38, 1);
        const ds = Math.round(s3 * (Math.pow(Math.tan(rad(45 + phi0 / 2)), 2) - 1));
        const s1 = s3 + ds, phi = deg(Math.asin((s1 - s3) / (s1 + s3)));
        return {
          q: `점착력이 없는 모래에 압밀배수(CD) 삼축압축시험을 하였다. 구속압력 σ<sub>3</sub> = ${s3} kPa, 파괴 시 축차응력 Δσ<sub>f</sub> = ${ds} kPa이었다. 다음을 구하시오.`,
          parts: [P('(1) 파괴 시 최대주응력 σ<sub>1</sub>', s1, 'kPa'), P('(2) 내부마찰각 φ', phi, '°')],
          steps: [`σ<sub>1</sub> = σ<sub>3</sub> + Δσ<sub>f</sub> = ${s3} + ${ds} = <b>${s1} kPa</b>`,
            `sin φ = (σ<sub>1</sub> − σ<sub>3</sub>)/(σ<sub>1</sub> + σ<sub>3</sub>) = ${ds}/${s1 + s3} = ${f(ds / (s1 + s3), 4)}`,
            `φ = <b>${f(phi, 2)}°</b>`]
        };
      }
    },
    {
      id: 'unconf', group: '토질·기초', name: '일축압축강도 · 예민비',
      formula: 'c = q<sub>u</sub>/2 (φ = 0), S<sub>t</sub> = q<sub>u</sub>/q<sub>ur</sub>',
      make(g) {
        const qu = g.R(60, 240, 5), St0 = g.R(2, 9, 0.5), qur = Math.round(qu / St0 * 10) / 10, St = qu / qur;
        return {
          q: `포화 점토의 흐트러지지 않은 시료로 일축압축시험을 하니 q<sub>u</sub> = ${qu} kPa, 같은 흙을 다시 반죽한 시료는 q<sub>ur</sub> = ${qur} kPa이었다. 다음을 구하시오.`,
          parts: [P('(1) 점착력 c (φ = 0)', qu / 2, 'kPa'), P('(2) 예민비 S<sub>t</sub>', St, '')],
          steps: [`c = q<sub>u</sub>/2 = ${qu}/2 = <b>${f(qu / 2, 2)} kPa</b>`, `S<sub>t</sub> = q<sub>u</sub>/q<sub>ur</sub> = ${qu}/${qur} = <b>${f(St, 2)}</b> ${St > 8 ? '(초예민)' : St > 4 ? '(예민)' : '(보통)'}`]
        };
      }
    },
    {
      id: 'rankine', group: '토질·기초', name: '랭킨 토압 (상재하중 포함)',
      formula: 'K<sub>a</sub> = tan²(45° − φ/2), P<sub>a</sub> = ½γH²K<sub>a</sub> + q·K<sub>a</sub>·H',
      make(g) {
        const phi = g.pick([25, 28, 30, 32, 35]), gm = g.pick([17, 18, 19, 20]), H = g.R(3, 8, 0.5), q = g.pick([0, 0, 10, 15, 20]);
        const Ka = Math.pow(Math.tan(rad(45 - phi / 2)), 2), P1 = 0.5 * gm * H * H * Ka, P2 = q * Ka * H, Pa = P1 + P2;
        return {
          q: `높이 ${H} m인 연직 옹벽 배면이 수평인 모래(c = 0, φ = ${phi}°, γ = ${gm} kN/m³)로 채워져 있다.${q ? ` 지표면에 등분포 상재하중 q = ${q} kPa가 작용한다.` : ''} 지하수는 없다. 랭킨 이론으로 다음을 구하시오.`,
          parts: [P('(1) 주동토압계수 K<sub>a</sub>', Ka, ''), P('(2) 벽체 1 m당 주동토압 합력 P<sub>a</sub>', Pa, 'kN/m')],
          steps: [`K<sub>a</sub> = tan²(45° − ${phi}°/2) = <b>${f(Ka, 4)}</b>`, `흙에 의한 토압 = ½ × ${gm} × ${H}² × ${f(Ka, 4)} = ${f(P1, 2)} kN/m`]
            .concat(q ? [`상재하중에 의한 토압 = ${q} × ${f(Ka, 4)} × ${H} = ${f(P2, 2)} kN/m`] : [])
            .concat([`P<sub>a</sub> = <b>${f(Pa, 2)} kN/m</b>`])
        };
      }
    },
    {
      id: 'bearing', group: '토질·기초', name: '얕은기초 극한·허용지지력 (테르자기)',
      formula: 'q<sub>u</sub> = cN<sub>c</sub> + γD<sub>f</sub>N<sub>q</sub> + ½γBN<sub>γ</sub> (연속기초), q<sub>a</sub> = q<sub>u</sub>/F<sub>s</sub>',
      make(g) {
        const T = g.pick([{ phi: 0, Nc: 5.7, Nq: 1.0, Ng: 0 }, { phi: 20, Nc: 17.7, Nq: 7.4, Ng: 5.0 }, { phi: 30, Nc: 37.2, Nq: 22.5, Ng: 19.7 }]);
        const c = T.phi === 0 ? g.R(20, 60, 5) : g.R(0, 20, 5), gm = g.pick([17, 18, 19]), B = g.R(1.5, 3.0, 0.5), Df = g.R(1.0, 2.0, 0.5);
        const qu = c * T.Nc + gm * Df * T.Nq + 0.5 * gm * B * T.Ng;
        return {
          q: `폭 B = ${B} m인 연속기초가 근입깊이 D<sub>f</sub> = ${Df} m에 놓여 있다. 지반은 c = ${c} kPa, φ = ${T.phi}°, γ = ${gm} kN/m³이다. 지지력계수 N<sub>c</sub> = ${T.Nc}, N<sub>q</sub> = ${T.Nq}, N<sub>γ</sub> = ${T.Ng}를 쓰고 안전율 3을 적용하여 다음을 구하시오. (지하수 영향 없음)`,
          parts: [P('(1) 극한지지력 q<sub>u</sub>', qu, 'kPa'), P('(2) 허용지지력 q<sub>a</sub>', qu / 3, 'kPa')],
          steps: [`q<sub>u</sub> = ${c}×${T.Nc} + ${gm}×${Df}×${T.Nq} + 0.5×${gm}×${B}×${T.Ng}`,
            `= ${f(c * T.Nc, 2)} + ${f(gm * Df * T.Nq, 2)} + ${f(0.5 * gm * B * T.Ng, 2)} = <b>${f(qu, 1)} kPa</b>`,
            `q<sub>a</sub> = q<sub>u</sub>/3 = <b>${f(qu / 3, 1)} kPa</b>`]
        };
      }
    },
    {
      id: 'sandcone', group: '토질·기초', name: '들밀도시험 (모래치환법) · 다짐도',
      formula: 'V = W<sub>모래</sub>/γ<sub>모래</sub>, γ<sub>t</sub> = W/V, γ<sub>d</sub> = γ<sub>t</sub>/(1+w), R = γ<sub>d</sub>/γ<sub>dmax</sub> × 100',
      make(g) {
        let Ws, gsand, W, w, gmax, V, gt, gd, R, k = 0;
        do { Ws = g.R(1300, 2000, 10); gsand = g.R(1.35, 1.60, 0.01); V = Ws / gsand; w = g.R(8, 18, 0.5); gmax = g.R(1.80, 2.05, 0.01); W = Math.round(V * gmax * g.R(0.86, 1.0, 0.01) * (1 + w / 100)); gt = W / V; gd = gt / (1 + w / 100); R = gd / gmax * 100; k++; } while ((R < 85 || R > 101) && k < 200);
        return {
          q: `현장 들밀도시험(모래치환법)에서 시험구멍에서 파낸 흙의 무게가 ${W} g, 함수비가 ${w}%였다. 구멍을 채우는 데 든 표준모래는 ${Ws} g이고 표준모래의 단위중량은 ${gsand} g/cm³이다. 실내 다짐시험의 최대건조단위중량이 ${gmax} g/cm³일 때 다음을 구하시오.`,
          parts: [P('(1) 시험구멍의 부피 V', V, 'cm³'), P('(2) 현장 건조단위중량 γ<sub>d</sub>', gd, 'g/cm³'), P('(3) 다짐도 R', R, '%')],
          steps: [`V = ${Ws}/${gsand} = <b>${f(V, 1)} cm³</b>`, `γ<sub>t</sub> = ${W}/${f(V, 1)} = ${f(gt, 3)} g/cm³, γ<sub>d</sub> = ${f(gt, 3)}/(1+${w / 100}) = <b>${f(gd, 3)} g/cm³</b>`,
            `R = ${f(gd, 3)}/${gmax} × 100 = <b>${f(R, 1)} %</b>`]
        };
      }
    },
    {
      id: 'pile_enr', group: '토질·기초', name: '말뚝 허용지지력 (엔지니어링 뉴스 공식)',
      formula: '드롭해머 R<sub>u</sub> = WH/(S+2.54), 단동식 증기해머 R<sub>u</sub> = WH/(S+0.254) [H·S: cm], R<sub>a</sub> = R<sub>u</sub>/6',
      make(g) {
        const drop = g.r() < 0.6, W = g.R(10, 30, 1), H = g.R(100, 300, 10), S = g.R(0.5, 2.5, 0.1);
        const c = drop ? 2.54 : 0.254, Ru = W * H / (S + c), Ra = Ru / 6;
        return {
          q: `무게 W = ${W} kN인 ${drop ? '드롭해머(낙하해머)' : '단동식 증기해머'}를 낙하고 H = ${H} cm에서 떨어뜨려 말뚝을 박았다. 마지막 타격 1회당 관입량 S = ${S} cm일 때 엔지니어링 뉴스 공식으로 다음을 구하시오. (안전율 6)`,
          parts: [P('(1) 극한지지력 R<sub>u</sub>', Ru, 'kN'), P('(2) 허용지지력 R<sub>a</sub>', Ra, 'kN')],
          steps: [`R<sub>u</sub> = WH/(S + ${c}) = ${W} × ${H}/(${S} + ${c}) = <b>${f(Ru, 1)} kN</b>`, `R<sub>a</sub> = R<sub>u</sub>/6 = <b>${f(Ra, 1)} kN</b>`]
        };
      }
    },
    {
      id: 'slope_inf', group: '토질·기초', name: '무한사면 안전율',
      formula: '건조: F<sub>s</sub> = tanφ/tanβ, 지표까지 포화·사면 평행 침투: F<sub>s</sub> = (γ′/γ<sub>sat</sub>)·tanφ/tanβ',
      make(g) {
        const seep = g.r() < 0.5, beta = g.R(15, 28, 1), phi = g.R(30, 38, 1), gs = g.R(18.5, 20.5, 0.5);
        const base = Math.tan(rad(phi)) / Math.tan(rad(beta)), Fs = seep ? (gs - GW) / gs * base : base;
        return {
          q: `점착력이 없는 모래 지반의 무한사면이 수평과 ${beta}°를 이룬다. 흙의 내부마찰각은 ${phi}°${seep ? `, 포화단위중량은 ${gs} kN/m³이고 지하수위가 지표면과 일치하여 사면과 평행하게 침투가 일어난다` : '이고 사면은 건조 상태이다'}. 사면의 안전율을 구하시오. (γ<sub>w</sub> = 9.81 kN/m³)`,
          parts: [P('안전율 F<sub>s</sub>', Fs, '')],
          steps: (seep ? [`γ′ = ${gs} − 9.81 = ${f(gs - GW, 2)} kN/m³`] : []).concat([
            `F<sub>s</sub> = ${seep ? `(${f(gs - GW, 2)}/${gs}) × ` : ''}tan${phi}°/tan${beta}° = ${seep ? `${f((gs - GW) / gs, 4)} × ` : ''}${f(Math.tan(rad(phi)), 4)}/${f(Math.tan(rad(beta)), 4)} = <b>${f(Fs, 3)}</b>`])
        };
      }
    },

    // ===== 콘크리트 =====
    {
      id: 'fcr', group: '콘크리트', name: '배합강도 (표준편차 보정)',
      formula: 'f<sub>ck</sub> ≤ 35: f<sub>cr</sub> = max[f<sub>ck</sub>+1.34s, (f<sub>ck</sub>−3.5)+2.33s], f<sub>ck</sub> > 35: max[f<sub>ck</sub>+1.34s, 0.9f<sub>ck</sub>+2.33s] · 표준편차 보정: 시험 15회 1.16, 20회 1.08, 25회 1.03',
      make(g) {
        const fck = g.pick([21, 24, 27, 30, 35, 40, 45]), s0 = g.R(2.5, 5.0, 0.1), n = g.pick([15, 20, 25, 30]);
        const kf = { 15: 1.16, 20: 1.08, 25: 1.03, 30: 1.0 }[n], s = s0 * kf;
        const a = fck + 1.34 * s, b = fck <= 35 ? (fck - 3.5) + 2.33 * s : 0.9 * fck + 2.33 * s, fcr = Math.max(a, b);
        return {
          q: `설계기준압축강도 f<sub>ck</sub> = ${fck} MPa인 콘크리트의 압축강도 시험을 ${n}회 실시하여 표준편차 ${s0} MPa를 얻었다. 다음을 구하시오.`,
          parts: [P('(1) 보정한 표준편차 s', s, 'MPa'), P('(2) 배합강도 f<sub>cr</sub>', fcr, 'MPa')],
          steps: [`시험 ${n}회 보정계수 ${kf} → s = ${s0} × ${kf} = <b>${f(s, 3)} MPa</b>`,
            `f<sub>ck</sub> + 1.34s = ${fck} + 1.34 × ${f(s, 3)} = ${f(a, 2)} MPa`,
            `${fck <= 35 ? `(f<sub>ck</sub> − 3.5) + 2.33s = ${fck - 3.5}` : `0.9f<sub>ck</sub> + 2.33s = ${f(0.9 * fck, 1)}`} + 2.33 × ${f(s, 3)} = ${f(b, 2)} MPa`,
            `큰 값 → f<sub>cr</sub> = <b>${f(fcr, 2)} MPa</b>`,
            '참고: 현행 KCS 14 20 10은 f<sub>ck</sub> 자리에 호칭강도 f<sub>cn</sub>을 씁니다. 시험에서는 문제에 주어진 기호대로 넣으면 됩니다.']
        };
      }
    },
    {
      id: 'mixdesign', group: '콘크리트', name: '배합설계 (절대용적법) 단위량',
      formula: 'C = W/(W/C), V<sub>a</sub> = 1 − (W/1000 + C/(1000ρ<sub>c</sub>) + 공기량), S = V<sub>a</sub>·(S/a)·ρ<sub>s</sub>·1000, G = V<sub>a</sub>·(1−S/a)·ρ<sub>g</sub>·1000',
      make(g) {
        const W = g.R(160, 180, 5), wc = g.R(0.40, 0.55, 0.01), air = g.R(4.0, 5.5, 0.5), sa = g.R(38, 45, 1), rs = g.R(2.55, 2.65, 0.01), rg = g.R(2.60, 2.70, 0.01);
        const C = W / wc, Va = 1 - (W / 1000 + C / 3150 + air / 100), S = Va * sa / 100 * rs * 1000, G = Va * (1 - sa / 100) * rg * 1000;
        return {
          q: `단위수량 ${W} kg/m³, 물-시멘트비 ${f(wc * 100, 0)}%, 공기량 ${air}%, 잔골재율(S/a) ${sa}%이다. 시멘트 밀도 3.15 g/cm³, 잔골재 표건밀도 ${rs} g/cm³, 굵은골재 표건밀도 ${rg} g/cm³일 때 콘크리트 1 m³의 다음 단위량을 구하시오.`,
          parts: [P('(1) 단위시멘트량 C', C, 'kg'), P('(2) 단위잔골재량 S', S, 'kg'), P('(3) 단위굵은골재량 G', G, 'kg')],
          steps: [`C = ${W}/${wc} = <b>${f(C, 1)} kg</b>`,
            `골재 절대용적 V<sub>a</sub> = 1 − (${W}/1000 + ${f(C, 1)}/3150 + ${air / 100}) = ${f(Va, 4)} m³`,
            `S = ${f(Va, 4)} × ${sa / 100} × ${rs} × 1000 = <b>${f(S, 1)} kg</b>`,
            `G = ${f(Va, 4)} × ${f(1 - sa / 100, 2)} × ${rg} × 1000 = <b>${f(G, 1)} kg</b>`]
        };
      }
    },
    {
      id: 'mixwater', group: '콘크리트', name: '현장배합 보정 (표면수)',
      formula: '표면수량 = 골재량 × 표면수율, 현장 단위수량 = W − 잔골재 표면수 − 굵은골재 표면수',
      make(g) {
        const W = g.R(160, 185, 5), S = g.R(700, 820, 10), G = g.R(950, 1100, 10), s = g.R(1.0, 4.0, 0.5), gg = g.R(0, 1.0, 0.5);
        const ws = S * s / 100, wg = G * gg / 100, W2 = W - ws - wg;
        return {
          q: `시방배합의 단위량이 물 ${W} kg, 잔골재 ${S} kg, 굵은골재 ${G} kg이다. 현장 잔골재의 표면수율은 ${s}%, 굵은골재의 표면수율은 ${gg}%이다. 입도 보정은 하지 않고 표면수만 보정할 때 다음을 구하시오.`,
          parts: [P('(1) 현장 단위수량', W2, 'kg'), P('(2) 현장 단위잔골재량', S + ws, 'kg'), P('(3) 현장 단위굵은골재량', G + wg, 'kg')],
          steps: [`잔골재 표면수 = ${S} × ${s}% = ${f(ws, 1)} kg, 굵은골재 표면수 = ${G} × ${gg}% = ${f(wg, 1)} kg`,
            `물 = ${W} − ${f(ws, 1)} − ${f(wg, 1)} = <b>${f(W2, 1)} kg</b>`,
            `잔골재 = ${S} + ${f(ws, 1)} = <b>${f(S + ws, 1)} kg</b>, 굵은골재 = ${G} + ${f(wg, 1)} = <b>${f(G + wg, 1)} kg</b>`]
        };
      }
    },
    {
      id: 'fm', group: '콘크리트', name: '잔골재 조립률 (FM)',
      formula: 'FM = (80·40·20·10·5·2.5·1.2·0.6·0.3·0.15 mm 체의 가적잔류율 합)/100',
      make(g) {
        const sv = ['10', '5', '2.5', '1.2', '0.6', '0.3', '0.15', '팬'];
        let ret;
        do { ret = [0, g.R(5, 30, 5), g.R(40, 90, 5), g.R(60, 120, 5), g.R(90, 140, 5), g.R(80, 130, 5), g.R(40, 80, 5)]; } while (ret.reduce((a, b) => a + b, 0) > 480);
        ret.push(500 - ret.reduce((a, b) => a + b, 0));
        let cum = 0; const cumP = ret.slice(0, 7).map(x => { cum += x; return cum / 500 * 100; });
        const FM = cumP.reduce((a, b) => a + b, 0) / 100;
        const tbl = '<table class="cn-calc-table is-wide"><tr><th>체 (mm)</th>' + sv.map(x => `<th>${x}</th>`).join('') + '</tr><tr><td>잔류량 (g)</td>' + ret.map(x => `<td>${x}</td>`).join('') + '</tr></table>';
        return {
          q: `잔골재 500 g으로 체가름 시험을 한 결과가 아래와 같다. 조립률(FM)을 구하시오. (80·40·20 mm 체 잔류량은 0)${tbl}`,
          parts: [P('조립률 FM', FM, '')],
          steps: [`가적잔류율(%): ` + sv.slice(0, 7).map((x, i) => `${x}mm ${f(cumP[i], 1)}`).join(', '),
            `FM = (${cumP.map(x => f(x, 1)).join(' + ')})/100 = <b>${f(FM, 2)}</b>`]
        };
      }
    },
    {
      id: 'rc_flex', group: '콘크리트', name: '단철근 직사각형보 공칭휨강도',
      formula: 'a = A<sub>s</sub>f<sub>y</sub>/(0.85f<sub>ck</sub>b), M<sub>n</sub> = A<sub>s</sub>f<sub>y</sub>(d − a/2)',
      make(g) {
        const bar = g.pick([{ n: 'D19', A: 286.5 }, { n: 'D22', A: 387.1 }, { n: 'D25', A: 506.7 }]), cnt = g.R(3, 5, 1), b = g.pick([250, 300, 350, 400]), d = g.R(400, 700, 50), fck = g.pick([24, 27, 30]), fy = 400;
        const As = bar.A * cnt, a = As * fy / (0.85 * fck * b), Mn = As * fy * (d - a / 2) / 1e6;
        return {
          q: `폭 b = ${b} mm, 유효깊이 d = ${d} mm인 단철근 직사각형보에 인장철근 ${cnt}-${bar.n}(1개 단면적 ${bar.A} mm²)가 배치되어 있다. f<sub>ck</sub> = ${fck} MPa, f<sub>y</sub> = ${fy} MPa이고 인장철근이 항복한다고 할 때 다음을 구하시오.`,
          parts: [P('(1) 등가직사각형 응력블록 깊이 a', a, 'mm'), P('(2) 공칭휨강도 M<sub>n</sub>', Mn, 'kN·m')],
          steps: [`A<sub>s</sub> = ${cnt} × ${bar.A} = ${f(As, 1)} mm²`, `a = ${f(As, 1)} × ${fy}/(0.85 × ${fck} × ${b}) = <b>${f(a, 2)} mm</b>`,
            `M<sub>n</sub> = ${f(As, 1)} × ${fy} × (${d} − ${f(a, 2)}/2) = ${f(Mn * 1e6, 0)} N·mm = <b>${f(Mn, 2)} kN·m</b>`]
        };
      }
    },
    {
      id: 'psc', group: '콘크리트', name: 'PSC 보 상·하연 응력',
      formula: 'f = P/A ∓ P·e/Z ± M/Z (Z = bh²/6, 압축 +)',
      make(g) {
        const b = g.pick([300, 400, 500]), h = g.pick([600, 700, 800, 900, 1000]), Pk = g.R(800, 2000, 100), e = Math.min(g.R(100, 250, 10), Math.floor(h / 3 / 10) * 10), M = g.R(50, 250, 10);
        const A = b * h, Z = b * h * h / 6, Pn = Pk * 1000, Mn = M * 1e6;
        const ft = Pn / A - Pn * e / Z + Mn / Z, fb = Pn / A + Pn * e / Z - Mn / Z;
        return {
          q: `폭 ${b} mm, 높이 ${h} mm인 직사각형 PSC 단순보에 긴장력 P = ${Pk} kN이 도심 아래 편심 e = ${e} mm 위치에 작용한다. 지간 중앙 단면의 휨모멘트가 M = ${M} kN·m일 때 상연과 하연 응력을 구하시오. (압축 +, 인장 −)`,
          parts: [P('(1) 상연 응력 f<sub>top</sub>', ft, 'MPa', { tolAbs: 0.03, neg: true }), P('(2) 하연 응력 f<sub>bot</sub>', fb, 'MPa', { tolAbs: 0.03, neg: true })],
          steps: [`A = ${b}×${h} = ${f(A, 0)} mm², Z = bh²/6 = ${f(Z, 0)} mm³`,
            `P/A = ${f(Pn / A, 3)}, Pe/Z = ${f(Pn * e / Z, 3)}, M/Z = ${f(Mn / Z, 3)} (MPa)`,
            `f<sub>top</sub> = ${f(Pn / A, 3)} − ${f(Pn * e / Z, 3)} + ${f(Mn / Z, 3)} = <b>${f(ft, 2)} MPa</b>`,
            `f<sub>bot</sub> = ${f(Pn / A, 3)} + ${f(Pn * e / Z, 3)} − ${f(Mn / Z, 3)} = <b>${f(fb, 2)} MPa</b>`]
        };
      }
    },

    // ===== 토공·건설기계 =====
    {
      id: 'earthwork', group: '토공·건설기계', name: '토량환산 (L · C)',
      formula: '흐트러진 토량 = 본바닥 × L, 다져진 토량 = 본바닥 × C, 본바닥 = 다져진 토량 ÷ C',
      make(g) {
        const L = g.R(1.15, 1.35, 0.05), C = g.R(0.80, 0.95, 0.05), v = g.r() < 0.5;
        if (v) {
          const Vc = g.R(2000, 9000, 500), Vn = Vc / C, Vl = Vn * L;
          return {
            q: `다져진 상태로 ${f(Vc, 0)} m³의 성토를 하려고 한다. 토량변화율 L = ${L}, C = ${C}일 때 다음을 구하시오.`,
            parts: [P('(1) 필요한 본바닥 토량', Vn, 'm³'), P('(2) 운반할 흐트러진 상태 토량', Vl, 'm³')],
            steps: [`본바닥 = ${f(Vc, 0)} ÷ ${C} = <b>${f(Vn, 1)} m³</b>`, `흐트러진 상태 = ${f(Vn, 1)} × ${L} = <b>${f(Vl, 1)} m³</b>`]
          };
        }
        const V0 = g.R(3000, 12000, 500), Vt = g.R(3, 8, 0.5), Vl = V0 * L, n = ceil(Vl / Vt);
        return {
          q: `본바닥 토량 ${f(V0, 0)} m³를 굴착하여 적재량 ${Vt} m³(흐트러진 상태)인 덤프트럭으로 운반한 뒤 다진다. 토량변화율 L = ${L}, C = ${C}일 때 다음을 구하시오.`,
          parts: [P('(1) 운반 토량 (흐트러진 상태)', Vl, 'm³'), P('(2) 덤프트럭 연 운반 대수', n, '대', { tol: 0 }), P('(3) 다진 후 토량', V0 * C, 'm³')],
          steps: [`운반 토량 = ${f(V0, 0)} × ${L} = <b>${f(Vl, 1)} m³</b>`, `대수 = ${f(Vl, 1)} ÷ ${Vt} = ${exact(Vl / Vt) ? `<b>${f(n, 0)} 대</b> (딱 나누어떨어져 올림 없음)` : `${f(Vl / Vt, 2)} → 올림 <b>${f(n, 0)} 대</b>`}`, `다진 후 = ${f(V0, 0)} × ${C} = <b>${f(V0 * C, 1)} m³</b>`]
        };
      }
    },
    {
      id: 'backhoe', group: '토공·건설기계', name: '백호(굴착기) 시간당 작업량',
      formula: 'Q = 3600·q·K·f·E / C<sub>m</sub> (C<sub>m</sub>: 초, 본바닥 기준 f = 1/L)',
      make(g) {
        const q = g.R(0.6, 1.2, 0.1), K = g.R(0.8, 1.1, 0.1), L = g.R(1.15, 1.30, 0.05), E = g.R(0.6, 0.8, 0.05), Cm = g.R(24, 40, 2);
        const fct = 1 / L, Q = 3600 * q * K * fct * E / Cm;
        return {
          q: `버킷 용량 ${q} m³인 백호로 토사를 굴착한다. 버킷계수 K = ${K}, 토량변화율 L = ${L}, 작업효율 E = ${E}, 사이클타임 C<sub>m</sub> = ${Cm}초일 때 본바닥 토량 기준 시간당 작업량(m³/h)을 구하시오.`,
          parts: [P('시간당 작업량 Q', Q, 'm³/h')],
          steps: [`f = 1/L = 1/${L} = ${f(fct, 4)}`, `Q = 3600 × ${q} × ${K} × ${f(fct, 4)} × ${E} / ${Cm} = <b>${f(Q, 2)} m³/h</b>`]
        };
      }
    },
    {
      id: 'dozer', group: '토공·건설기계', name: '불도저 시간당 작업량',
      formula: 'C<sub>m</sub> = l/V<sub>1</sub> + l/V<sub>2</sub> + t (분), Q = 60·q·f·E / C<sub>m</sub>',
      make(g) {
        const q = g.R(2.0, 3.5, 0.1), L = g.R(1.15, 1.30, 0.05), E = g.R(0.6, 0.8, 0.05), l = g.R(20, 60, 5), V1 = g.R(40, 60, 5), V2 = g.R(60, 100, 10), t = 0.25;
        const Cm = l / V1 + l / V2 + t, Q = 60 * q * (1 / L) * E / Cm;
        return {
          q: `불도저로 평균 ${l} m 거리의 토사를 압토한다. 1회 압토량 q = ${q} m³(흐트러진 상태), 전진속도 ${V1} m/분, 후진속도 ${V2} m/분, 기어변속시간 0.25분, 작업효율 ${E}, 토량변화율 L = ${L}일 때 다음을 구하시오.`,
          parts: [P('(1) 사이클타임 C<sub>m</sub>', Cm, '분'), P('(2) 본바닥 기준 시간당 작업량 Q', Q, 'm³/h')],
          steps: [`C<sub>m</sub> = ${l}/${V1} + ${l}/${V2} + 0.25 = <b>${f(Cm, 3)} 분</b>`, `Q = 60 × ${q} × (1/${L}) × ${E} / ${f(Cm, 3)} = <b>${f(Q, 2)} m³/h</b>`]
        };
      }
    },
    {
      id: 'dump', group: '토공·건설기계', name: '덤프트럭 적재량 · 적재 횟수',
      formula: 'q<sub>t</sub> = (T/γ<sub>t</sub>)·L, n = q<sub>t</sub>/(q·K) (올림)',
      make(g) {
        const T = g.pick([8, 10, 15]), gt = g.R(1.6, 1.9, 0.05), L = g.R(1.15, 1.30, 0.05), q = g.R(0.6, 1.2, 0.1), K = g.R(0.8, 1.1, 0.1);
        const qt = T / gt * L, n = ceil(qt / (q * K));
        return {
          q: `적재중량 ${T} t인 덤프트럭에 버킷 용량 ${q} m³(버킷계수 ${K})인 백호로 흙을 싣는다. 흙의 자연상태 단위중량은 ${gt} t/m³, 토량변화율 L = ${L}일 때 다음을 구하시오.`,
          parts: [P('(1) 덤프트럭 1회 적재량 (흐트러진 상태)', qt, 'm³'), P('(2) 백호 적재 횟수', n, '회', { tol: 0 })],
          steps: [`q<sub>t</sub> = (${T}/${gt}) × ${L} = <b>${f(qt, 3)} m³</b>`, `n = ${f(qt, 3)}/(${q} × ${K}) = ${exact(qt / (q * K)) ? `<b>${n} 회</b> (딱 나누어떨어져 올림 없음)` : `${f(qt / (q * K), 2)} → 올림 <b>${n} 회</b>`}`]
        };
      }
    },
    {
      id: 'prismoid', group: '토공·건설기계', name: '토량 산정 (양단면평균법 · 각주공식)',
      formula: '양단면평균 V = (A<sub>1</sub>+A<sub>2</sub>)/2 × L, 각주공식 V = L/6 × (A<sub>1</sub> + 4A<sub>m</sub> + A<sub>2</sub>)',
      make(g) {
        const A1 = g.R(20, 80, 2), A2 = g.R(20, 80, 2), Am = Math.round((A1 + A2) / 2 + g.R(-6, 6, 1)), Lx = g.pick([20, 30, 40, 50]);
        const Va = (A1 + A2) / 2 * Lx, Vp = Lx / 6 * (A1 + 4 * Am + A2);
        return {
          q: `거리 ${Lx} m인 두 측점의 절토 단면적이 각각 ${A1} m², ${A2} m²이고 두 측점 중앙의 단면적이 ${Am} m²이다. 다음을 구하시오.`,
          parts: [P('(1) 양단면평균법 토량', Va, 'm³', { tol: 0.005 }), P('(2) 각주공식 토량', Vp, 'm³', { tol: 0.005 })],
          steps: [`V = (${A1} + ${A2})/2 × ${Lx} = <b>${f(Va, 1)} m³</b>`, `V = ${Lx}/6 × (${A1} + 4×${Am} + ${A2}) = <b>${f(Vp, 1)} m³</b>`]
        };
      }
    },

    // ===== 공정관리 =====
    { id: 'cpm_total', group: '공정·품질관리', name: 'CPM 총 공기 · 주공정선', formula: '전진계산 ES = max(선행 EF), EF = ES + D → 총 공기 = 마지막 EF', make(g) { return cpm(g, 'total'); } },
    { id: 'cpm_float', group: '공정·품질관리', name: 'CPM 여유시간 (TF · FF)', formula: 'TF = LS − ES = LF − EF, FF = (후속 작업 ES 중 최소) − EF', make(g) { return cpm(g, 'float'); } },
    {
      id: 'costslope', group: '공정·품질관리', name: '공기단축 비용경사',
      formula: '비용경사 = (특급비용 − 표준비용)/(표준공기 − 특급공기)',
      make(g) {
        const Tn = g.R(8, 15, 1), Tc = Tn - g.R(2, 5, 1), Cn = g.R(300, 800, 50), Cc = Cn + g.R(100, 500, 50), cut = g.R(1, Tn - Tc, 1);
        const s = (Cc - Cn) / (Tn - Tc);
        return {
          q: `어떤 작업의 표준공기 ${Tn}일, 표준비용 ${Cn}만 원, 특급공기 ${Tc}일, 특급비용 ${Cc}만 원이다. 다음을 구하시오.`,
          parts: [P('(1) 비용경사', s, '만 원/일', { tol: 0.005 }), P(`(2) ${cut}일 단축할 때 추가비용`, s * cut, '만 원', { tol: 0.005 })],
          steps: [`비용경사 = (${Cc} − ${Cn})/(${Tn} − ${Tc}) = ${Cc - Cn}/${Tn - Tc} = <b>${f(s, 2)} 만 원/일</b>`, `추가비용 = ${f(s, 2)} × ${cut} = <b>${f(s * cut, 2)} 만 원</b>`]
        };
      }
    },
    {
      id: 'pert', group: '공정·품질관리', name: 'PERT 기대시간 · 분산',
      formula: 't<sub>e</sub> = (a + 4m + b)/6, σ² = ((b − a)/6)²',
      make(g) {
        const a = g.R(3, 8, 1), m = a + g.R(1, 5, 1), b = m + g.R(2, 8, 1);
        const te = (a + 4 * m + b) / 6, v = Math.pow((b - a) / 6, 2);
        return {
          q: `어떤 작업의 낙관시간 a = ${a}일, 정상시간 m = ${m}일, 비관시간 b = ${b}일이다. 다음을 구하시오.`,
          parts: [P('(1) 기대시간 t<sub>e</sub>', te, '일'), P('(2) 분산 σ²', v, '')],
          steps: [`t<sub>e</sub> = (${a} + 4×${m} + ${b})/6 = <b>${f(te, 2)} 일</b>`, `σ² = ((${b} − ${a})/6)² = <b>${f(v, 3)}</b>`]
        };
      }
    },

    // ===== 물량산출 =====
    {
      id: 'wallvol', group: '물량산출', name: '역T형 옹벽 콘크리트량',
      formula: '단면적 = 벽체(사다리꼴) + 저판(직사각형), 체적 = 단면적 × 연장',
      make(g) {
        const h = g.R(3.0, 6.0, 0.5), t1 = g.R(0.3, 0.4, 0.05), t2 = +(t1 + g.R(0.1, 0.3, 0.05)).toFixed(2), B = g.R(2.4, 4.0, 0.2), tb = g.R(0.4, 0.7, 0.1), Lx = g.pick([10, 15, 20, 30]);
        const Aw = (t1 + t2) / 2 * h, Ab = B * tb, V = (Aw + Ab) * Lx;
        return {
          q: `역T형 옹벽의 벽체는 높이 ${h} m(저판 윗면부터), 상단 두께 ${t1} m, 하단 두께 ${t2} m인 사다리꼴이고, 저판은 폭 ${B} m, 두께 ${tb} m인 직사각형이다. 옹벽 연장 ${Lx} m에 대해 다음을 구하시오. (헌치·전단키 없음)`,
          parts: [P('(1) 단면적', Aw + Ab, 'm²'), P('(2) 콘크리트량', V, 'm³')],
          steps: [`벽체 = (${t1} + ${t2})/2 × ${h} = ${f(Aw, 3)} m², 저판 = ${B} × ${tb} = ${f(Ab, 3)} m²`, `단면적 = <b>${f(Aw + Ab, 3)} m²</b>`, `콘크리트량 = ${f(Aw + Ab, 3)} × ${Lx} = <b>${f(V, 2)} m³</b>`]
        };
      }
    },
    {
      id: 'footing', group: '물량산출', name: '독립기초 콘크리트 · 거푸집 · 터파기',
      formula: '콘크리트 = B×B×h, 거푸집(측면) = 4×B×h, 터파기(연직) = (B+2×여유폭)² × 깊이',
      make(g) {
        const B = g.R(1.8, 3.6, 0.2), h = g.R(0.5, 1.0, 0.1), D = +(h + g.R(0.5, 1.2, 0.1)).toFixed(2), m = g.pick([0.3, 0.5]), n = g.R(2, 8, 1);
        const Vc = B * B * h * n, Fw = 4 * B * h * n, Ve = Math.pow(B + 2 * m, 2) * D * n;
        return {
          q: `한 변 ${B} m, 두께 ${h} m인 정사각형 독립기초 ${n}개를 시공한다. 터파기는 기초 바깥으로 사방 ${m} m씩 여유를 두고 깊이 ${D} m까지 연직으로 판다. 다음을 구하시오. (기둥 부분 제외)`,
          parts: [P('(1) 콘크리트량', Vc, 'm³'), P('(2) 거푸집 면적 (측면)', Fw, 'm²'), P('(3) 터파기량', Ve, 'm³')],
          steps: [`콘크리트 = ${B}×${B}×${h}×${n} = <b>${f(Vc, 3)} m³</b>`, `거푸집 = 4×${B}×${h}×${n} = <b>${f(Fw, 2)} m²</b>`, `터파기 = (${B}+2×${m})² × ${D} × ${n} = <b>${f(Ve, 2)} m³</b>`]
        };
      }
    },
    {
      id: 'rebar', group: '물량산출', name: '철근 중량 (할증 포함)',
      formula: '중량 = 개수 × 길이 × 단위중량(kg/m), 이형철근 할증 3%',
      make(g) {
        const bar = g.pick([{ n: 'D13', w: 0.995 }, { n: 'D16', w: 1.56 }, { n: 'D19', w: 2.25 }, { n: 'D22', w: 3.04 }, { n: 'D25', w: 3.98 }]), cnt = g.R(20, 120, 2), len = g.R(3.0, 12.0, 0.5);
        const W = cnt * len * bar.w;
        return {
          q: `길이 ${len} m인 ${bar.n} 철근(단위중량 ${bar.w} kg/m) ${cnt}개가 필요하다. 다음을 구하시오.`,
          parts: [P('(1) 정미 중량', W, 'kg'), P('(2) 할증 3%를 포함한 소요 중량', W * 1.03, 'kg')],
          steps: [`정미 = ${cnt} × ${len} × ${bar.w} = <b>${f(W, 1)} kg</b>`, `소요 = ${f(W, 1)} × 1.03 = <b>${f(W * 1.03, 1)} kg</b> (${f(W * 1.03 / 1000, 3)} t)`]
        };
      }
    },

    // ===== 구조·역학 =====
    {
      id: 'beam_point', group: '구조·역학', name: '단순보 집중하중 반력 · 최대모멘트',
      formula: 'R<sub>A</sub> = P·b/L, R<sub>B</sub> = P·a/L, M<sub>max</sub> = P·a·b/L',
      make(g) {
        const L = g.R(6, 12, 1), a = g.R(1.5, L - 1.5, 0.5), b = L - a, Pk = g.R(20, 120, 5);
        const RA = Pk * b / L, M = Pk * a * b / L;
        return {
          q: `경간 ${L} m인 단순보의 A 지점에서 ${a} m 떨어진 곳에 집중하중 P = ${Pk} kN이 작용한다. 다음을 구하시오. (자중 무시)`,
          parts: [P('(1) A 지점 반력 R<sub>A</sub>', RA, 'kN'), P('(2) 최대 휨모멘트 M<sub>max</sub>', M, 'kN·m')],
          steps: [`R<sub>A</sub> = P·b/L = ${Pk} × ${f(b, 2)}/${L} = <b>${f(RA, 2)} kN</b>`, `M<sub>max</sub> = R<sub>A</sub> × a = ${f(RA, 2)} × ${a} = <b>${f(M, 2)} kN·m</b>`]
        };
      }
    },
    {
      id: 'bendstress', group: '구조·역학', name: '등분포하중 단순보 휨응력',
      formula: 'M<sub>max</sub> = wL²/8, Z = bh²/6, σ = M/Z',
      make(g) {
        const L = g.R(4, 10, 0.5), w = g.R(10, 40, 5), b = g.pick([250, 300, 350, 400]), h = g.pick([400, 500, 600, 700]);
        const M = w * L * L / 8, Z = b * h * h / 6, s = M * 1e6 / Z;
        return {
          q: `경간 ${L} m인 단순보에 등분포하중 w = ${w} kN/m가 작용한다. 단면이 폭 ${b} mm × 높이 ${h} mm인 직사각형일 때 다음을 구하시오.`,
          parts: [P('(1) 최대 휨모멘트 M<sub>max</sub>', M, 'kN·m'), P('(2) 최대 휨응력 σ', s, 'MPa')],
          steps: [`M<sub>max</sub> = ${w} × ${L}²/8 = <b>${f(M, 2)} kN·m</b>`, `Z = ${b} × ${h}²/6 = ${f(Z, 0)} mm³`, `σ = ${f(M * 1e6, 0)}/${f(Z, 0)} = <b>${f(s, 2)} MPa</b>`]
        };
      }
    },
    {
      id: 'beam', group: '구조·역학', name: '등분포하중 단순보 최대처짐',
      formula: 'I = bh³/12, δ<sub>max</sub> = 5wL⁴/(384EI)',
      make(g) {
        const Lb = g.R(4, 10, 0.5), w = g.R(10, 40, 5), b = g.pick([250, 300, 350, 400]), h = g.pick([400, 450, 500, 550, 600, 700]), E = g.pick([24000, 25000, 27000, 30000]);
        const I = b * Math.pow(h, 3) / 12, d = 5 * w * Math.pow(Lb * 1000, 4) / (384 * E * I);
        return {
          q: `경간 ${Lb} m인 단순보에 등분포하중 w = ${w} kN/m가 작용한다. 단면은 ${b} mm × ${h} mm 직사각형이고 E = ${f(E, 0)} MPa이다. 균열을 무시한 탄성 최대처짐(mm)을 구하시오.`,
          parts: [P('최대처짐 δ', d, 'mm')],
          steps: [`I = ${b} × ${h}³/12 = ${sci(I, 4)} mm⁴`, `w = ${w} kN/m = ${w} N/mm, L = ${f(Lb * 1000, 0)} mm`, `δ = 5 × ${w} × ${f(Lb * 1000, 0)}⁴ / (384 × ${f(E, 0)} × ${sci(I, 4)}) = <b>${f(d, 2)} mm</b>`]
        };
      }
    },
    // ===== [v14.0] 추가 유형 20개 — 각 유형은 문제 글의 숫자만으로 다시 계산해 답이 맞는지 따로 검산함 =====
    {
      id: 'dist21', group: '토질·기초', name: '지중응력 증가량 (2:1 분포법)',
      formula: 'Δσ<sub>z</sub> = q·B·L / {(B+z)(L+z)}',
      make(g) {
        const B = g.R(2, 5, 0.5), L = B + g.R(0, 3, 0.5), q = g.R(80, 250, 10), z = g.R(2, 8, 1), ds = q * B * L / ((B + z) * (L + z));
        return {
          q: `크기 ${B} m × ${L} m인 직사각형 기초에 등분포하중 q = ${q} kPa가 작용한다. 2:1 분포법으로 기초 바닥에서 깊이 ${z} m 되는 곳의 연직응력 증가량(kPa)을 구하시오.`,
          parts: [P('응력 증가량 Δσ<sub>z</sub>', ds, 'kPa')],
          steps: [`깊이 z에서 하중이 퍼진 면적 = (B+z)(L+z) = (${B}+${z})(${L}+${z}) = ${f((B + z) * (L + z), 2)} m²`,
            `Δσ<sub>z</sub> = q·B·L/{(B+z)(L+z)} = ${q} × ${B} × ${L} / ${f((B + z) * (L + z), 2)} = <b>${f(ds, 2)} kPa</b>`]
        };
      }
    },
    {
      id: 'consolU', group: '토질·기초', name: '시간계수 · 평균압밀도',
      formula: 'T<sub>v</sub> = c<sub>v</sub>·t/H<sub>dr</sub>², U = √(4T<sub>v</sub>/π) (U ≤ 60%일 때)',
      make(g) {
        let H, cv, t, two, Hdr, Tv, U, k = 0;
        do { H = g.R(4, 10, 1); cv = g.R(1.0, 6.0, 0.5); t = g.R(30, 300, 10); two = g.r() < 0.6; Hdr = (two ? H / 2 : H) * 100; Tv = cv * 1e-3 * t * 86400 / (Hdr * Hdr); U = Math.sqrt(4 * Tv / Math.PI) * 100; k++; } while ((U < 15 || U > 58) && k < 300);
        return {
          q: `두께 ${H} m인 점토층(${two ? '양면배수' : '일면배수'})의 압밀계수가 c<sub>v</sub> = ${cv} × 10<sup>-3</sup> cm²/s이다. 재하 후 ${t}일이 지났을 때 시간계수 T<sub>v</sub>와 평균압밀도 U(%)를 구하시오. (U ≤ 60%이면 T<sub>v</sub> = πU²/4)`,
          parts: [P('(1) 시간계수 T<sub>v</sub>', Tv, ''), P('(2) 평균압밀도 U', U, '%')],
          steps: [`배수거리 H<sub>dr</sub> = ${two ? `${H}/2 = ${H / 2}` : H} m = ${f(Hdr, 0)} cm, t = ${t} × 86,400 s`,
            `T<sub>v</sub> = c<sub>v</sub>t/H<sub>dr</sub>² = ${cv} × 10<sup>-3</sup> × ${t} × 86,400 / ${f(Hdr, 0)}² = <b>${f(Tv, 4)}</b>`,
            `U = √(4T<sub>v</sub>/π) = √(4 × ${f(Tv, 4)}/π) = <b>${f(U, 1)} %</b> (60% 이하이므로 식을 쓸 수 있음)`]
        };
      }
    },
    {
      id: 'boiling', group: '토질·기초', name: '분사현상 (한계동수경사 · 안전율)',
      formula: 'i<sub>c</sub> = (G<sub>s</sub>−1)/(1+e), F<sub>s</sub> = i<sub>c</sub>/i',
      make(g) {
        const Gs = g.R(2.60, 2.70, 0.01), e = g.R(0.6, 1.0, 0.05), L = g.R(30, 60, 5), h = g.R(8, 24, 1), ic = (Gs - 1) / (1 + e), i = h / L, Fs = ic / i;
        return {
          q: `비중 G<sub>s</sub> = ${Gs}, 간극비 e = ${e}인 모래 시료의 길이가 ${L} cm이다. 물이 아래에서 위로 흐르고 수두차가 ${h} cm일 때 한계동수경사와 분사현상에 대한 안전율을 구하시오.`,
          parts: [P('(1) 한계동수경사 i<sub>c</sub>', ic, ''), P('(2) 안전율 F<sub>s</sub>', Fs, '')],
          steps: [`i<sub>c</sub> = (G<sub>s</sub> − 1)/(1 + e) = (${Gs} − 1)/(1 + ${e}) = <b>${f(ic, 3)}</b>`, `동수경사 i = h/L = ${h}/${L} = ${f(i, 3)}`,
            `F<sub>s</sub> = i<sub>c</sub>/i = ${f(ic, 3)}/${f(i, 3)} = <b>${f(Fs, 2)}</b>`]
        };
      }
    },
    {
      id: 'critheight', group: '토질·기초', name: '인장균열 깊이 · 한계고',
      formula: 'z<sub>c</sub> = (2c/γ<sub>t</sub>)·tan(45°+φ/2), H<sub>c</sub> = 2z<sub>c</sub>',
      make(g) {
        const c = g.R(10, 35, 1), phi = g.R(0, 25, 5), gt = g.R(16.5, 19.5, 0.5), t = Math.tan(rad(45 + phi / 2)), zc = 2 * c / gt * t, Hc = 2 * zc;
        return {
          q: `점착력 c = ${c} kPa, 내부마찰각 φ = ${phi}°, 단위중량 γ<sub>t</sub> = ${gt} kN/m³인 흙을 연직으로 절취한다. 인장균열 깊이와 한계고를 구하시오.`,
          parts: [P('(1) 인장균열 깊이 z<sub>c</sub>', zc, 'm'), P('(2) 한계고 H<sub>c</sub>', Hc, 'm')],
          steps: [`tan(45° + φ/2) = tan(${45 + phi / 2}°) = ${f(t, 3)}`, `z<sub>c</sub> = 2c/γ<sub>t</sub> × tan(45°+φ/2) = 2 × ${c}/${gt} × ${f(t, 3)} = <b>${f(zc, 2)} m</b>`,
            `H<sub>c</sub> = 4c/γ<sub>t</sub> × tan(45°+φ/2) = 2z<sub>c</sub> = <b>${f(Hc, 2)} m</b>`]
        };
      }
    },
    {
      id: 'wallstab', group: '토질·기초', name: '중력식 옹벽 안정 (전도 · 활동)',
      formula: 'P<sub>A</sub> = ½K<sub>A</sub>γH², F<sub>전도</sub> = W·x/(P<sub>A</sub>·H/3), F<sub>활동</sub> = μW/P<sub>A</sub>',
      make(g) {
        const H = g.R(3, 5, 0.5), B = +(H * g.pick([0.4, 0.45, 0.5])).toFixed(2), phi = g.pick([30, 32, 34, 35]), gt = g.R(17, 19, 0.5), mu = g.pick([0.45, 0.5, 0.55]), gc = 24;
        const Ka = Math.pow(Math.tan(rad(45 - phi / 2)), 2), Pa = 0.5 * Ka * gt * H * H, W = B * H * gc, Fo = W * B / 2 / (Pa * H / 3), Fsl = mu * W / Pa;
        return {
          q: `폭 ${B} m, 높이 ${H} m인 직사각형 단면의 콘크리트 중력식 옹벽이 있다. 뒤채움 흙은 φ = ${phi}°, c = 0, γ = ${gt} kN/m³이고 지표면은 수평이다. 콘크리트 단위중량은 ${gc} kN/m³, 바닥 마찰계수는 ${mu}이다. 랭킨 주동토압을 쓰고 수동토압은 무시하여 단위길이(1 m)당 다음을 구하시오.`,
          parts: [P('(1) 주동토압 P<sub>A</sub>', Pa, 'kN/m'), P('(2) 전도에 대한 안전율', Fo, ''), P('(3) 활동에 대한 안전율', Fsl, '')],
          steps: [`K<sub>A</sub> = tan²(45° − φ/2) = tan²(${45 - phi / 2}°) = ${f(Ka, 4)}`, `P<sub>A</sub> = ½K<sub>A</sub>γH² = ½ × ${f(Ka, 4)} × ${gt} × ${H}² = <b>${f(Pa, 2)} kN/m</b> (바닥에서 H/3 높이에 작용)`,
            `W = ${B} × ${H} × ${gc} = ${f(W, 2)} kN/m`, `전도: M<sub>r</sub>/M<sub>o</sub> = ${f(W, 2)} × ${B}/2 ÷ (${f(Pa, 2)} × ${H}/3) = <b>${f(Fo, 2)}</b> (보통 2.0 이상 필요)`,
            `활동: μW/P<sub>A</sub> = ${mu} × ${f(W, 2)}/${f(Pa, 2)} = <b>${f(Fsl, 2)}</b> (보통 1.5 이상 필요)`]
        };
      }
    },
    {
      id: 'platescale', group: '토질·기초', name: '평판재하시험 크기 효과',
      formula: '점토: q<sub>F</sub> = q<sub>P</sub>, S<sub>F</sub> = S<sub>P</sub>·B<sub>F</sub>/B<sub>P</sub> / 모래: q<sub>F</sub> = q<sub>P</sub>·B<sub>F</sub>/B<sub>P</sub>, S<sub>F</sub> = S<sub>P</sub>·{2B<sub>F</sub>/(B<sub>F</sub>+B<sub>P</sub>)}²',
      make(g) {
        const sand = g.r() < 0.5, Bp = 0.3, Bf = g.R(1.5, 4, 0.5), qp = g.R(150, 400, 10), Sp = g.R(4, 12, 1);
        const qf = sand ? qp * Bf / Bp : qp, Sf = sand ? Sp * Math.pow(2 * Bf / (Bf + Bp), 2) : Sp * Bf / Bp;
        return {
          q: `${sand ? '모래' : '점토'} 지반에서 한 변 ${Bp} m인 정사각형 재하판으로 평판재하시험을 하여 극한지지력 ${qp} kPa, 침하량 ${Sp} mm를 얻었다. 같은 지반에 폭 ${Bf} m인 정사각형 기초를 놓을 때 기초의 극한지지력과, 재하시험과 같은 하중강도에서의 침하량을 구하시오.`,
          parts: [P('(1) 기초의 극한지지력', qf, 'kPa'), P('(2) 기초의 침하량', Sf, 'mm')],
          steps: sand ? [`모래: 극한지지력은 폭에 비례 → ${qp} × ${Bf}/${Bp} = <b>${f(qf, 1)} kPa</b>`, `침하량 = ${Sp} × {2 × ${Bf}/(${Bf} + ${Bp})}² = <b>${f(Sf, 2)} mm</b>`]
            : [`점토: 극한지지력은 폭과 무관 → <b>${f(qf, 1)} kPa</b>`, `침하량은 폭에 비례 → ${Sp} × ${Bf}/${Bp} = <b>${f(Sf, 1)} mm</b>`]
        };
      }
    },
    {
      id: 'pilegroup', group: '토질·기초', name: '군말뚝 효율 (컨버스–라바레 식)',
      formula: 'E = 1 − (φ/90)·{(n−1)m + (m−1)n}/(m·n), φ = tan⁻¹(D/S), R<sub>ag</sub> = E·N·R<sub>a</sub>',
      make(g) {
        const m = g.pick([3, 4, 5]), n = g.pick([3, 4]), D = g.pick([0.3, 0.35, 0.4]), S = +(D * g.pick([2.5, 3, 3.5])).toFixed(3), Ra = g.R(200, 500, 10);
        const ph = deg(Math.atan(D / S)), E = 1 - ph / 90 * (((n - 1) * m + (m - 1) * n) / (m * n)), R = E * m * n * Ra;
        return {
          q: `지름 ${D} m인 말뚝을 가로 ${m}개, 세로 ${n}개로 중심간격 ${S} m가 되게 배치했다. 말뚝 1개의 허용지지력이 ${Ra} kN일 때 컨버스–라바레(Converse–Labarre) 식으로 효율과 군말뚝의 허용지지력을 구하시오.`,
          parts: [P('(1) 효율 E', E, ''), P('(2) 군말뚝 허용지지력', R, 'kN')],
          steps: [`φ = tan⁻¹(D/S) = tan⁻¹(${D}/${S}) = ${f(ph, 2)}°`, `E = 1 − (${f(ph, 2)}/90) × {(${n}−1)×${m} + (${m}−1)×${n}}/(${m}×${n}) = <b>${f(E, 3)}</b>`,
            `R<sub>ag</sub> = E·N·R<sub>a</sub> = ${f(E, 3)} × ${m * n} × ${Ra} = <b>${f(R, 0)} kN</b>`]
        };
      }
    },
    {
      id: 'nsf', group: '토질·기초', name: '말뚝의 부마찰력',
      formula: 'Q<sub>ns</sub> = π·D·l<sub>c</sub>·f<sub>s</sub>, f<sub>s</sub> = q<sub>u</sub>/2',
      make(g) {
        const D = g.pick([0.3, 0.35, 0.4, 0.45, 0.5]), lc = g.R(6, 16, 1), qu = g.R(20, 60, 2), Q = Math.PI * D * lc * qu / 2;
        return {
          q: `연약점토층을 관통하여 지지층까지 박은 지름 ${D} m, 연약층 안의 길이 ${lc} m인 말뚝이 있다. 연약점토의 일축압축강도가 ${qu} kPa일 때 말뚝에 작용하는 부마찰력(kN)을 구하시오.`,
          parts: [P('부마찰력 Q<sub>ns</sub>', Q, 'kN')],
          steps: [`f<sub>s</sub> = q<sub>u</sub>/2 = ${qu}/2 = ${qu / 2} kPa`, `Q<sub>ns</sub> = πD·l<sub>c</sub>·f<sub>s</sub> = π × ${D} × ${lc} × ${qu / 2} = <b>${f(Q, 1)} kN</b>`]
        };
      }
    },
    {
      id: 'sanddrain', group: '토질·기초', name: '샌드드레인 영향원 · 평균압밀도',
      formula: 'd<sub>e</sub> = 1.05S (정삼각형), 1.13S (정사각형), U = 1 − (1−U<sub>v</sub>)(1−U<sub>h</sub>)',
      make(g) {
        const tri = g.r() < 0.5, S = g.R(1.5, 3, 0.1), Uv = g.R(15, 40, 1), Uh = g.R(50, 85, 1), de = (tri ? 1.05 : 1.13) * S, U = (1 - (1 - Uv / 100) * (1 - Uh / 100)) * 100;
        return {
          q: `샌드드레인을 간격 ${S} m의 ${tri ? '정삼각형' : '정사각형'}으로 배치했다. 연직방향 압밀도 U<sub>v</sub> = ${Uv}%, 수평방향 압밀도 U<sub>h</sub> = ${Uh}%일 때 영향원의 지름과 전체 평균압밀도를 구하시오.`,
          parts: [P('(1) 영향원 지름 d<sub>e</sub>', de, 'm'), P('(2) 평균압밀도 U', U, '%')],
          steps: [`${tri ? '정삼각형' : '정사각형'} 배치: d<sub>e</sub> = ${tri ? '1.05' : '1.13'} × ${S} = <b>${f(de, 3)} m</b>`, `U = 1 − (1 − ${Uv / 100})(1 − ${Uh / 100}) = ${f(U / 100, 4)} → <b>${f(U, 1)} %</b>`]
        };
      }
    },
    {
      id: 'well', group: '토질·기초', name: '우물의 양수량',
      formula: '깊은 우물: Q = πk(H²−h<sub>0</sub>²)/ln(R/r<sub>0</sub>), 굴착정: Q = 2πkb(H−h<sub>0</sub>)/ln(R/r<sub>0</sub>)',
      make(g) {
        const deep = g.r() < 0.5, kc = g.R(1, 9, 1), H = g.R(10, 20, 1), h0 = H - g.R(2, 5, 0.5), R = g.R(150, 500, 50), r0 = g.pick([0.1, 0.15, 0.2, 0.25]), b = g.R(4, 9, 1), kh = kc * 1e-2 / 100 * 3600;
        const ln = Math.log(R / r0), Q = deep ? Math.PI * kh * (H * H - h0 * h0) / ln : 2 * Math.PI * kh * b * (H - h0) / ln;
        return {
          q: deep ? `불투수층까지 판 깊은 우물(자유수면)에서 원지하수위 H = ${H} m, 우물 수위 h<sub>0</sub> = ${h0} m, 영향원 반지름 R = ${R} m, 우물 반지름 r<sub>0</sub> = ${r0} m, 투수계수 k = ${kc} × 10<sup>-2</sup> cm/s이다. 양수량(m³/h)을 구하시오.`
            : `두께 b = ${b} m인 피압대수층을 관통한 굴착정에서 원수위 H = ${H} m, 우물 수위 h<sub>0</sub> = ${h0} m, 영향원 반지름 R = ${R} m, 우물 반지름 r<sub>0</sub> = ${r0} m, 투수계수 k = ${kc} × 10<sup>-2</sup> cm/s이다. 양수량(m³/h)을 구하시오.`,
          parts: [P('양수량 Q', Q, 'm³/h')],
          steps: [`k = ${kc} × 10<sup>-2</sup> cm/s = ${f(kh, 3)} m/h`, `ln(R/r<sub>0</sub>) = ln(${R}/${r0}) = ${f(ln, 3)}`,
            deep ? `Q = πk(H² − h<sub>0</sub>²)/ln(R/r<sub>0</sub>) = π × ${f(kh, 3)} × (${H}² − ${h0}²)/${f(ln, 3)} = <b>${f(Q, 2)} m³/h</b>` : `Q = 2πkb(H − h<sub>0</sub>)/ln(R/r<sub>0</sub>) = 2π × ${f(kh, 3)} × ${b} × (${H} − ${h0})/${f(ln, 3)} = <b>${f(Q, 2)} m³/h</b>`]
        };
      }
    },
    // ----- 콘크리트 -----
    {
      id: 'strstat', group: '콘크리트', name: '압축강도 표준편차 · 변동계수',
      formula: 's = √{Σ(x<sub>i</sub>−x̄)²/(n−1)}, V = s/x̄ × 100(%)',
      make(g) {
        const n = g.pick([5, 6]), base = g.R(24, 34, 1); let x, m, s;
        do { x = Array.from({ length: n }, () => +(base + g.R(-3, 3, 0.1)).toFixed(1)); m = x.reduce((a, b) => a + b, 0) / n; s = Math.sqrt(x.reduce((a, b) => a + (b - m) * (b - m), 0) / (n - 1)); } while (s < 0.6);
        const SS = s * s * (n - 1), V = s / m * 100;
        return {
          q: `콘크리트 압축강도 시험 결과가 ${x.join(', ')} MPa이다. 평균값, 표준편차(불편분산 이용), 변동계수를 구하시오.`,
          parts: [P('(1) 평균값', m, 'MPa'), P('(2) 표준편차 s', s, 'MPa', { tolAbs: 0.01 }), P('(3) 변동계수 V', V, '%', { tolAbs: 0.05 })],
          steps: [`x̄ = (${x.join(' + ')})/${n} = <b>${f(m, 2)} MPa</b>`, `편차제곱합 Σ(x<sub>i</sub> − x̄)² = ${f(SS, 3)}`,
            `s = √{${f(SS, 3)}/(${n} − 1)} = <b>${f(s, 2)} MPa</b>`, `V = ${f(s, 2)}/${f(m, 2)} × 100 = <b>${f(V, 2)} %</b>`]
        };
      }
    },
    {
      id: 'coldconc', group: '콘크리트', name: '한중콘크리트 타설 완료 온도',
      formula: 'T<sub>2</sub> = T<sub>1</sub> − 0.15(T<sub>1</sub> − T<sub>0</sub>)·t',
      make(g) {
        const T0 = g.R(-10, 2, 1), T1 = g.R(14, 25, 1), t = g.R(1, 2.5, 0.5), T2 = T1 - 0.15 * (T1 - T0) * t;
        return {
          q: `한중콘크리트에서 주위 기온이 ${T0}℃, 비비기 직후의 콘크리트 온도가 ${T1}℃이고, 비빈 뒤부터 타설이 끝날 때까지 ${t}시간 걸렸다. 타설이 끝났을 때의 콘크리트 온도를 구하시오. (운반·타설 중 온도 저하율은 1시간에 온도차의 15%)`,
          parts: [P('타설 완료 온도 T<sub>2</sub>', T2, '℃', { tolAbs: 0.05 })],
          steps: [`T<sub>2</sub> = T<sub>1</sub> − 0.15(T<sub>1</sub> − T<sub>0</sub>)t = ${T1} − 0.15 × (${T1} − (${T0})) × ${t}`, `= ${T1} − ${f(0.15 * (T1 - T0) * t, 3)} = <b>${f(T2, 2)} ℃</b>`]
        };
      }
    },
    // ----- 토공·건설기계 -----
    {
      id: 'roller', group: '토공·건설기계', name: '롤러 시간당 다짐 작업량',
      formula: 'Q = 1000·V·W·H·f·E/N (m³/h)',
      make(g) {
        const V = g.R(2, 5, 0.5), W = g.R(1.6, 2.4, 0.1), H = g.pick([0.2, 0.25, 0.3]), ff = g.pick([0.8, 0.85, 0.9, 1]), E = g.R(0.5, 0.8, 0.05), N = g.R(4, 10, 1), Q = 1000 * V * W * H * ff * E / N;
        return {
          q: `롤러의 다짐속도 ${V} km/h, 1회 유효다짐폭 ${W} m, 한 층의 다짐두께 ${H} m, 토량환산계수 f = ${ff}, 작업효율 E = ${E}, 다짐횟수 ${N}회이다. 시간당 작업량(m³/h)을 구하시오.`,
          parts: [P('작업량 Q', Q, 'm³/h')],
          steps: [`Q = 1000·V·W·H·f·E/N = 1000 × ${V} × ${W} × ${H} × ${ff} × ${E} / ${N}`, `= <b>${f(Q, 1)} m³/h</b>`]
        };
      }
    },
    {
      id: 'fleet', group: '토공·건설기계', name: '백호–덤프트럭 조합 대수',
      formula: 'Q<sub>t</sub> = 60·q<sub>t</sub>·f·E<sub>t</sub>/C<sub>mt</sub>, 필요 대수 = Q<sub>s</sub>/Q<sub>t</sub> (올림)',
      make(g) {
        let Qs, qt, L, E, Cm, Qt, n, k = 0;
        do { Qs = g.R(60, 160, 5); qt = g.R(6, 11, 0.5); L = g.pick([1.2, 1.25, 1.3]); E = g.pick([0.85, 0.9]); Cm = g.R(20, 50, 5); Qt = 60 * qt * (1 / L) * E / Cm; n = Qs / Qt; k++; } while ((Math.abs(n - Math.round(n)) < 0.05 || n < 2 || n > 14) && k < 400);
        return {
          q: `백호의 시간당 작업량이 본바닥 토량으로 ${Qs} m³/h이다. 덤프트럭의 1회 적재량은 흐트러진 토량으로 ${qt} m³, 토량변화율 L = ${L}, 작업효율 ${E}, 1회 사이클타임 ${Cm}분이다. 덤프트럭 1대의 시간당 작업량(본바닥 토량)과 필요한 대수를 구하시오.`,
          parts: [P('(1) 덤프트럭 1대의 작업량', Qt, 'm³/h'), P('(2) 필요 대수', ceil(n), '대', { tol: 0 })],
          steps: [`f = 1/L = 1/${L} = ${f(1 / L, 3)}`, `Q<sub>t</sub> = 60 × ${qt} × ${f(1 / L, 3)} × ${E}/${Cm} = <b>${f(Qt, 2)} m³/h</b>`, `${Qs}/${f(Qt, 2)} = ${f(n, 2)} → 올림하여 <b>${ceil(n)}대</b>`]
        };
      }
    },
    // ----- 도로·수문·암반 -----
    {
      id: 'cbr', group: '도로·수문·암반', name: '설계CBR',
      formula: '설계CBR = 평균CBR − (CBR<sub>max</sub> − CBR<sub>min</sub>)/d<sub>2</sub> (소수점 이하 버림)',
      make(g) {
        const D2 = { 5: 2.48, 6: 2.67, 7: 2.83 }, n = g.pick([5, 6, 7]); let x, m, d, k = 0;
        do { x = Array.from({ length: n }, () => g.R(4, 9, 0.1)); m = x.reduce((a, b) => a + b, 0) / n; d = m - (Math.max(...x) - Math.min(...x)) / D2[n]; k++; } while ((d < 2.2 || Math.abs(d - Math.round(d)) < 0.05) && k < 300);
        return {
          q: `어느 구간의 CBR 시험값이 ${x.join(', ')}이다. 평균 CBR과 설계CBR을 구하시오. (n = ${n}일 때 d<sub>2</sub> = ${D2[n]}, 설계CBR은 소수점 이하를 버린다)`,
          parts: [P('(1) 평균 CBR', m, ''), P('(2) 설계CBR', floor(d), '', { tol: 0 })],
          steps: [`평균 = (${x.join(' + ')})/${n} = <b>${f(m, 2)}</b>`, `설계CBR = ${f(m, 2)} − (${Math.max(...x)} − ${Math.min(...x)})/${D2[n]} = ${f(d, 2)} → 소수점 이하 버림 <b>${floor(d)}</b>`]
        };
      }
    },
    {
      id: 'frost', group: '도로·수문·암반', name: '동결지수 · 동결심도',
      formula: 'F = Σ(영하 온도 × 지속일수), Z = C·√F (cm)',
      make(g) {
        const a = g.R(1, 5, 0.5), b = g.R(4, 9, 0.5), c = g.R(2, 6, 0.5), C = g.pick([3, 4, 5]), F = a * 31 + b * 31 + c * 28, Z = C * Math.sqrt(F);
        return {
          q: `어느 지역의 월평균 기온이 12월(31일) −${a}℃, 1월(31일) −${b}℃, 2월(28일) −${c}℃이고 나머지 달은 영상이다. 정수 C = ${C}일 때 동결지수와 동결심도(cm)를 구하시오.`,
          parts: [P('(1) 동결지수 F', F, '℃·일'), P('(2) 동결심도 Z', Z, 'cm')],
          steps: [`F = ${a}×31 + ${b}×31 + ${c}×28 = <b>${f(F, 1)} ℃·일</b>`, `Z = C√F = ${C} × √${f(F, 1)} = <b>${f(Z, 1)} cm</b>`]
        };
      }
    },
    {
      id: 'rational', group: '도로·수문·암반', name: '합리식 (유달시간 · 첨두유량)',
      formula: 't = 유입시간 + L/V, I = a/(t+b), Q = C·I·A/3.6 (A: km²)',
      make(g) {
        const C = g.R(0.5, 0.8, 0.05), A = g.R(0.2, 1.5, 0.1), t1 = g.pick([5, 7, 10]), V = g.pick([1, 1.2, 1.5, 2]), L = Math.round(V * 60 * g.R(5, 20, 1)), a = g.pick([4500, 5000, 5400, 6000]), b = g.pick([30, 35, 40, 45]);
        const t = t1 + L / V / 60, I = a / (t + b), Q = C * I * A / 3.6;
        return {
          q: `유역면적 ${A} km², 유출계수 ${C}인 배수구역이 있다. 유입시간 ${t1}분, 하수관 길이 ${L} m, 관내 유속 ${V} m/s이고 강우강도식은 I = ${a}/(t + ${b}) (I: mm/h, t: 분)이다. 합리식으로 첨두유량을 구하시오.`,
          parts: [P('(1) 유달시간 t', t, '분'), P('(2) 강우강도 I', I, 'mm/h'), P('(3) 첨두유량 Q', Q, 'm³/s')],
          steps: [`유하시간 = L/V = ${L}/${V} = ${f(L / V, 0)} s = ${f(L / V / 60, 2)}분 → t = ${t1} + ${f(L / V / 60, 2)} = <b>${f(t, 2)}분</b>`, `I = ${a}/(${f(t, 2)} + ${b}) = <b>${f(I, 2)} mm/h</b>`,
            `Q = CIA/3.6 = ${C} × ${f(I, 2)} × ${A}/3.6 = <b>${f(Q, 2)} m³/s</b>`]
        };
      }
    },
    {
      id: 'rqd', group: '도로·수문·암반', name: '코어회수율 · RQD',
      formula: '회수율 = 회수된 코어 길이의 합/굴진 길이, RQD = 10 cm 이상 코어 길이의 합/굴진 길이',
      make(g) {
        const run = g.pick([150, 200, 300]), long = [], short = [], nl = run === 300 ? 8 : run === 200 ? 6 : 5; let sum = 0;
        for (let i = 0; i < nl; i++) long.push(g.R(11, 30, 1)); const ns = g.R(3, 5, 1); for (let i = 0; i < ns; i++) short.push(g.R(3, 9, 1));
        while (long.reduce((a, b) => a + b, 0) + short.reduce((a, b) => a + b, 0) > run * 0.95) long.pop();
        const all = long.concat(short); for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(g.r() * (i + 1)); const t = all[i]; all[i] = all[j]; all[j] = t; }
        sum = all.reduce((a, b) => a + b, 0); const sl = long.reduce((a, b) => a + b, 0);
        return {
          q: `암반을 ${run} cm 굴진하여 회수한 코어의 길이가 ${all.join(', ')} cm이다. 코어회수율과 RQD를 구하시오.`,
          parts: [P('(1) 코어회수율', sum / run * 100, '%'), P('(2) RQD', sl / run * 100, '%')],
          steps: [`회수된 코어 길이의 합 = ${sum} cm → 회수율 = ${sum}/${run} × 100 = <b>${f(sum / run * 100, 1)} %</b>`, `10 cm 이상인 코어: ${all.filter((x) => x >= 10).join(' + ')} = ${sl} cm`, `RQD = ${sl}/${run} × 100 = <b>${f(sl / run * 100, 1)} %</b>`]
        };
      }
    },
    {
      id: 'blast', group: '도로·수문·암반', name: '발파 장약량 (하우저 식)',
      formula: 'L = C·W³ → C = L<sub>1</sub>/W<sub>1</sub>³, L<sub>2</sub> = C·W<sub>2</sub>³',
      make(g) {
        const W1 = g.R(1, 2, 0.1), C0 = g.R(0.2, 0.6, 0.02), L1 = +(C0 * W1 * W1 * W1).toFixed(2), W2 = +(W1 + g.R(0.3, 1.2, 0.1)).toFixed(1), C = L1 / (W1 * W1 * W1), L2 = C * W2 * W2 * W2;
        return {
          q: `최소저항선 ${W1} m로 표준발파를 했더니 장약량이 ${L1} kg이었다. 같은 암반에서 최소저항선을 ${W2} m로 할 때 발파계수 C와 필요한 장약량(kg)을 하우저(Hauser) 식으로 구하시오.`,
          parts: [P('(1) 발파계수 C', C, ''), P('(2) 장약량 L', L2, 'kg')],
          steps: [`C = L/W³ = ${L1}/${W1}³ = <b>${f(C, 3)}</b>`, `L = C·W³ = ${f(C, 3)} × ${W2}³ = <b>${f(L2, 2)} kg</b>`]
        };
      }
    },
    {
      id: 'xr', group: '공정·품질관리', name: 'x̄–R 관리도 관리한계선',
      formula: 'UCL, LCL = x̿ ± A<sub>2</sub>·R̄, R 관리도 UCL = D<sub>4</sub>·R̄',
      make(g) {
        const K = { 3: [1.023, 2.575], 4: [0.729, 2.282], 5: [0.577, 2.115] }, n = g.pick([3, 4, 5]), base = g.R(22, 32, 1), xs = [], rs = [];
        for (let i = 0; i < 5; i++) { xs.push(+(base + g.R(-1.5, 1.5, 0.1)).toFixed(1)); rs.push(g.R(1, 4, 0.1)); }
        const xx = xs.reduce((a, b) => a + b, 0) / 5, rr = rs.reduce((a, b) => a + b, 0) / 5, A2 = K[n][0], D4 = K[n][1];
        return {
          q: `콘크리트 압축강도(MPa)를 시료 크기 n = ${n}으로 5조 시험한 결과가 다음과 같다. 관리한계선을 구하시오. (A<sub>2</sub> = ${A2}, D<sub>4</sub> = ${D4})<table class="cn-calc-table"><thead><tr><th>조</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody><tr><td>평균 x̄</td>${xs.map((v) => `<td>${v}</td>`).join('')}</tr><tr><td>범위 R</td>${rs.map((v) => `<td>${v}</td>`).join('')}</tr></tbody></table>`,
          parts: [P('(1) x̄ 관리도의 상한선 UCL', xx + A2 * rr, 'MPa'), P('(2) x̄ 관리도의 하한선 LCL', xx - A2 * rr, 'MPa'), P('(3) R 관리도의 상한선 UCL', D4 * rr, 'MPa')],
          steps: [`x̿ = (${xs.join(' + ')})/5 = ${f(xx, 3)}, R̄ = (${rs.join(' + ')})/5 = ${f(rr, 3)}`, `UCL = ${f(xx, 3)} + ${A2} × ${f(rr, 3)} = <b>${f(xx + A2 * rr, 2)} MPa</b>`, `LCL = ${f(xx, 3)} − ${A2} × ${f(rr, 3)} = <b>${f(xx - A2 * rr, 2)} MPa</b>`, `R 관리도 UCL = D<sub>4</sub>·R̄ = ${D4} × ${f(rr, 3)} = <b>${f(D4 * rr, 2)} MPa</b>`]
        };
      }
    }
  ];

  // ---------- CPM (여러 네트워크 형태) ----------
  const NETS = [
    { A: [], B: ['A'], C: ['A'], D: ['B'], E: ['B', 'C'], F: ['D', 'E'] },
    { A: [], B: [], C: ['A'], D: ['A', 'B'], E: ['C'], F: ['D'], G: ['E', 'F'] },
    { A: [], B: ['A'], C: ['A'], D: ['A'], E: ['B'], F: ['C', 'D'], G: ['E', 'F'] },
    { A: [], B: [], C: ['A'], D: ['B'], E: ['B'], F: ['C', 'D'], G: ['E'], H: ['F', 'G'] }
  ];
  function cpm(g, kind) {
    let tries = 0, res;
    do {
      const pred = g.pick(NETS), order = Object.keys(pred), d = {};
      order.forEach(k => d[k] = g.R(2, 9, 1));
      const ES = {}, EF = {};
      order.forEach(k => { ES[k] = pred[k].length ? Math.max(...pred[k].map(p => EF[p])) : 0; EF[k] = ES[k] + d[k]; });
      const succ = {}; order.forEach(k => succ[k] = order.filter(x => pred[x].includes(k)));
      const T = Math.max(...order.map(k => EF[k]));
      const LF = {}, LS = {};
      order.slice().reverse().forEach(k => { LF[k] = succ[k].length ? Math.min(...succ[k].map(s => LS[s])) : T; LS[k] = LF[k] - d[k]; });
      const TF = {}, FF = {};
      order.forEach(k => { TF[k] = LS[k] - ES[k]; FF[k] = (succ[k].length ? Math.min(...succ[k].map(s => ES[s])) : T) - EF[k]; });
      res = { pred, order, d, ES, EF, LS, LF, TF, FF, T, succ };
      tries++;
    } while (res.order.filter(k => res.TF[k] > 0).length < 2 && tries < 50);
    const { pred, order, d, ES, EF, LS, LF, TF, FF, T } = res;
    const crit = order.filter(k => TF[k] === 0).join(', ');
    const table = '<table class="cn-calc-table"><tr><th>작업</th><th>선행작업</th><th>소요일수</th></tr>' + order.map(k => `<tr><td>${k}</td><td>${pred[k].join(', ') || '없음'}</td><td>${d[k]}</td></tr>`).join('') + '</table>';
    const steps = ['전진계산 ES/EF: ' + order.map(k => `${k} ${ES[k]}/${EF[k]}`).join(', '), '후진계산 LS/LF: ' + order.map(k => `${k} ${LS[k]}/${LF[k]}`).join(', ')];
    if (kind === 'total') {
      return {
        q: `다음 작업 목록으로 네트워크 공정표(AOA 또는 AON)를 작성했을 때 다음을 구하시오.${table}`,
        parts: [P('(1) 총 공기', T, '일', { tol: 0 }), P('(2) 주공정선에 속한 작업 수', order.filter(k => TF[k] === 0).length, '개', { tol: 0 })],
        steps: steps.concat([`TF = 0인 작업: ${crit}`, `총 공기 = <b>${T} 일</b>, 주공정 작업 <b>${order.filter(k => TF[k] === 0).length} 개</b>`])
      };
    }
    const nc = order.filter(k => TF[k] > 0), target = g.pick(nc);
    const ss = res.succ[target];
    return {
      q: `다음 작업 목록으로 공정표를 작성했을 때 작업 <b>${target}</b>의 여유시간을 구하시오.${table}`,
      parts: [P(`(1) ${target}의 전체여유 TF`, TF[target], '일', { tol: 0 }), P(`(2) ${target}의 자유여유 FF`, FF[target], '일', { tol: 0 })],
      steps: steps.concat([`TF(${target}) = LS − ES = ${LS[target]} − ${ES[target]} = <b>${TF[target]} 일</b>`,
        `FF(${target}) = ${ss.length ? `min(후속 ${ss.join(', ')}의 ES) − EF = ${Math.min(...ss.map(s => ES[s]))}` : `총 공기 ${T}`} − ${EF[target]} = <b>${FF[target]} 일</b>`])
    };
  }

  // ---------- 저장 ----------
  // ---------- [v15.5] 공식을 분수 모양으로 (한 줄에 식 하나). 글자로 적은 formula와 내용이 같아야 한다 (tests/smoke.mjs가 비교) ----------
  const fr = (a, b) => `<span class="wf-fr"><span>${a}</span><i class="sr-only"> 나누기 </i><span>${b}</span></span>`;
  const rt = (x) => `<span class="wf-rt"><i class="sr-only">루트 </i><svg data-type="diagram" viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M.5 12.5 3 11l3 8L9.6.8" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="1.4"/></svg><span>${x}</span></span>`;
  const _ = (a, b) => `${a}<sub>${b}</sub>`, half = fr('1', '2');
  const FX = {
    phase: [`${_('γ', 'd')} = ${fr(_('γ', 't'), '1 + w')}`, `e = ${fr(_('G', 's') + _('γ', 'w'), _('γ', 'd'))} − 1`, `S·e = w·${_('G', 's')}`],
    consol: [`S = ${fr(_('C', 'c') + '·H', '1 + ' + _('e', '0'))} log ${fr(_('σ′', '0') + ' + Δσ', _('σ′', '0'))}`, `${_('C', 'c')} ≈ 0.009(LL − 10)`],
    consoltime: [`t = ${fr(_('T', 'v') + '·' + _('H', 'dr') + '²', _('c', 'v'))}`, `양면배수 ${_('H', 'dr')} = ${fr('H', '2')}`, `일면배수 ${_('H', 'dr')} = H`],
    perm_const: [`k = ${fr('Q·L', 'A·h·t')}`],
    perm_fall: [`k = 2.3 ${fr('a·L', 'A·t')} log ${fr(_('h', '1'), _('h', '2'))}`],
    flownet: [`q = k·H·${fr(_('N', 'f'), _('N', 'd'))} (단위폭당)`],
    effstress: ['σ = Σγ·h', `u = ${_('γ', 'w')}·${_('h', 'w')}`, 'σ′ = σ − u'],
    triax: [`${_('σ', '1')} = ${_('σ', '3')} + ${_('Δσ', 'f')}`, `sin φ = ${fr(`${_('σ', '1')} − ${_('σ', '3')}`, `${_('σ', '1')} + ${_('σ', '3')}`)}`],
    unconf: [`c = ${fr(_('q', 'u'), '2')} (φ = 0)`, `${_('S', 't')} = ${fr(_('q', 'u'), _('q', 'ur'))}`],
    rankine: [`${_('K', 'a')} = tan²(45° − ${fr('φ', '2')})`, `${_('P', 'a')} = ${half}γH²${_('K', 'a')} + q·${_('K', 'a')}·H`],
    bearing: [`${_('q', 'u')} = ${_('cN', 'c')} + ${_('γD', 'f')}${_('N', 'q')} + ${half}${_('γBN', 'γ')} (연속기초)`, `${_('q', 'a')} = ${fr(_('q', 'u'), _('F', 's'))}`],
    sandcone: [`V = ${fr(_('W', '모래'), _('γ', '모래'))}`, `${_('γ', 't')} = ${fr('W', 'V')}`, `${_('γ', 'd')} = ${fr(_('γ', 't'), '1 + w')}`, `R = ${fr(_('γ', 'd'), _('γ', 'dmax'))} × 100`],
    pile_enr: [`드롭해머 ${_('R', 'u')} = ${fr('WH', 'S + 2.54')}`, `단동식 증기해머 ${_('R', 'u')} = ${fr('WH', 'S + 0.254')} [H·S: cm]`, `${_('R', 'a')} = ${fr(_('R', 'u'), '6')}`],
    slope_inf: [`건조: ${_('F', 's')} = ${fr('tanφ', 'tanβ')}`, '지표까지 포화·사면 평행 침투:', `${_('F', 's')} = ${fr('γ′', _('γ', 'sat'))}·${fr('tanφ', 'tanβ')}`],
    fcr: [`${_('f', 'ck')} ≤ 35: ${_('f', 'cr')} = max[${_('f', 'ck')} + 1.34s, (${_('f', 'ck')} − 3.5) + 2.33s]`, `${_('f', 'ck')} > 35: max[${_('f', 'ck')} + 1.34s, 0.9${_('f', 'ck')} + 2.33s]`, '표준편차 보정: 시험 15회 1.16, 20회 1.08, 25회 1.03'],
    mixdesign: [`C = ${fr('W', 'W/C')}`, `${_('V', 'a')} = 1 − (${fr('W', '1000')} + ${fr('C', '1000' + _('ρ', 'c'))} + 공기량)`, `S = ${_('V', 'a')}·(S/a)·${_('ρ', 's')}·1000`, `G = ${_('V', 'a')}·(1 − S/a)·${_('ρ', 'g')}·1000`],
    mixwater: ['표면수량 = 골재량 × 표면수율', '현장 단위수량 = W − 잔골재 표면수 − 굵은골재 표면수'],
    fm: [`FM = ${fr('80·40·20·10·5·2.5·1.2·0.6·0.3·0.15 mm 체의 가적잔류율 합', '100')}`],
    rc_flex: [`a = ${fr(_('A', 's') + _('f', 'y'), '0.85' + _('f', 'ck') + 'b')}`, `${_('M', 'n')} = ${_('A', 's')}${_('f', 'y')}(d − ${fr('a', '2')})`],
    psc: [`f = ${fr('P', 'A')} ∓ ${fr('P·e', 'Z')} ± ${fr('M', 'Z')}`, `Z = ${fr('bh²', '6')}`, '압축 +'],
    earthwork: ['흐트러진 토량 = 본바닥 × L', '다져진 토량 = 본바닥 × C', '본바닥 = 다져진 토량 ÷ C'],
    backhoe: [`Q = ${fr('3600·q·K·f·E', _('C', 'm'))}`, `${_('C', 'm')}: 초, 본바닥 기준 f = ${fr('1', 'L')}`],
    dozer: [`${_('C', 'm')} = ${fr('l', _('V', '1'))} + ${fr('l', _('V', '2'))} + t (분)`, `Q = ${fr('60·q·f·E', _('C', 'm'))}`],
    dump: [`${_('q', 't')} = ${fr('T', _('γ', 't'))}·L`, `n = ${fr(_('q', 't'), 'q·K')} (올림)`],
    prismoid: [`양단면평균 V = ${fr(`${_('A', '1')} + ${_('A', '2')}`, '2')} × L`, `각주공식 V = ${fr('L', '6')} × (${_('A', '1')} + 4${_('A', 'm')} + ${_('A', '2')})`],
    cpm_total: ['전진계산 ES = max(선행 EF)', 'EF = ES + D', '총 공기 = 마지막 EF'],
    cpm_float: ['TF = LS − ES = LF − EF', 'FF = (후속 작업 ES 중 최소) − EF'],
    costslope: [`비용경사 = ${fr('특급비용 − 표준비용', '표준공기 − 특급공기')}`],
    pert: [`${_('t', 'e')} = ${fr('a + 4m + b', '6')}`, `σ² = (${fr('b − a', '6')})²`],
    wallvol: ['단면적 = 벽체(사다리꼴) + 저판(직사각형)', '체적 = 단면적 × 연장'],
    footing: ['콘크리트 = B×B×h', '거푸집(측면) = 4×B×h', '터파기(연직) = (B + 2×여유폭)² × 깊이'],
    rebar: ['중량 = 개수 × 길이 × 단위중량(kg/m)', '이형철근 할증 3%'],
    beam_point: [`${_('R', 'A')} = ${fr('P·b', 'L')}`, `${_('R', 'B')} = ${fr('P·a', 'L')}`, `${_('M', 'max')} = ${fr('P·a·b', 'L')}`],
    bendstress: [`${_('M', 'max')} = ${fr('wL²', '8')}`, `Z = ${fr('bh²', '6')}`, `σ = ${fr('M', 'Z')}`],
    beam: [`I = ${fr('bh³', '12')}`, `${_('δ', 'max')} = ${fr('5wL⁴', '384EI')}`],
    dist21: [`${_('Δσ', 'z')} = ${fr('q·B·L', '(B + z)(L + z)')}`],
    consolU: [`${_('T', 'v')} = ${fr(_('c', 'v') + '·t', _('H', 'dr') + '²')}`, `U = ${rt(fr('4' + _('T', 'v'), 'π'))} (U ≤ 60%일 때)`],
    boiling: [`${_('i', 'c')} = ${fr(_('G', 's') + ' − 1', '1 + e')}`, `${_('F', 's')} = ${fr(_('i', 'c'), 'i')}`],
    critheight: [`${_('z', 'c')} = ${fr('2c', _('γ', 't'))} tan(45° + ${fr('φ', '2')})`, `${_('H', 'c')} = 2${_('z', 'c')}`],
    wallstab: [`${_('P', 'A')} = ${half}${_('K', 'A')}γH²`, `${_('F', '전도')} = ${fr('W·x', _('P', 'A') + '·H/3')}`, `${_('F', '활동')} = ${fr('μW', _('P', 'A'))}`],
    platescale: [`점토: ${_('q', 'F')} = ${_('q', 'P')}`, `${_('S', 'F')} = ${_('S', 'P')}·${fr(_('B', 'F'), _('B', 'P'))}`, `모래: ${_('q', 'F')} = ${_('q', 'P')}·${fr(_('B', 'F'), _('B', 'P'))}`, `${_('S', 'F')} = ${_('S', 'P')}(${fr('2' + _('B', 'F'), `${_('B', 'F')} + ${_('B', 'P')}`)})²`],
    pilegroup: [`E = 1 − ${fr('φ', '90')}·${fr('(n − 1)m + (m − 1)n', 'm·n')}`, `φ = tan⁻¹${fr('D', 'S')}`, `${_('R', 'ag')} = E·N·${_('R', 'a')}`],
    nsf: [`${_('Q', 'ns')} = π·D·${_('l', 'c')}·${_('f', 's')}`, `${_('f', 's')} = ${fr(_('q', 'u'), '2')}`],
    sanddrain: [`${_('d', 'e')} = 1.05S (정삼각형), 1.13S (정사각형)`, `U = 1 − (1 − ${_('U', 'v')})(1 − ${_('U', 'h')})`],
    well: [`깊은 우물: Q = ${fr(`πk(H² − ${_('h', '0')}²)`, `ln(R/${_('r', '0')})`)}`, `굴착정: Q = ${fr(`2πkb(H − ${_('h', '0')})`, `ln(R/${_('r', '0')})`)}`],
    strstat: [`s = ${rt(fr(`Σ(${_('x', 'i')} − x̄)²`, 'n − 1'))}`, `V = ${fr('s', 'x̄')} × 100(%)`],
    coldconc: [`${_('T', '2')} = ${_('T', '1')} − 0.15(${_('T', '1')} − ${_('T', '0')})·t`],
    roller: [`Q = ${fr('1000·V·W·H·f·E', 'N')} (m³/h)`],
    fleet: [`${_('Q', 't')} = ${fr(`60·${_('q', 't')}·f·${_('E', 't')}`, _('C', 'mt'))}`, `필요 대수 = ${fr(_('Q', 's'), _('Q', 't'))} (올림)`],
    cbr: [`설계CBR = 평균CBR − ${fr(`${_('CBR', 'max')} − ${_('CBR', 'min')}`, _('d', '2'))}`, '소수점 이하 버림'],
    frost: ['F = Σ(영하 온도 × 지속일수)', `Z = C·${rt('F')} (cm)`],
    rational: [`t = 유입시간 + ${fr('L', 'V')}`, `I = ${fr('a', 't + b')}`, `Q = ${fr('C·I·A', '3.6')} (A: km²)`],
    rqd: [`회수율 = ${fr('회수된 코어 길이의 합', '굴진 길이')}`, `RQD = ${fr('10 cm 이상 코어 길이의 합', '굴진 길이')}`],
    blast: ['L = C·W³', `C = ${fr(_('L', '1'), _('W', '1') + '³')}`, `${_('L', '2')} = C·${_('W', '2')}³`],
    xr: [`UCL, LCL = x̿ ± ${_('A', '2')}·R̄`, `R 관리도 UCL = ${_('D', '4')}·R̄`]
  };
  const fxHtml = (T) => (FX[T.id] ? `<div class="cc-fx">${FX[T.id].map((x) => `<span>${x}</span>`).join('')}</div>` : T.formula);

  function load(k, def) { try { return window.cnKind(JSON.parse(localStorage.getItem(k)), def); } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  const keyOf = (it) => it.t + ':' + it.s;
  const typeById = (id) => TYPES.find(t => t.id === id);
  function build(it) { const T = typeById(it.t); if (!T) return null; const out = T.make(Gen(it.s)); out.type = T; return out; }
  function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function todaySet() {
    let t = load(KEY.today, null);
    if (!t || t.date !== todayStr()) {
      const st = load(KEY.stats, {});
      // 덜 푼 유형과 정답률 낮은 유형을 우선 섞어 5문제
      const scored = TYPES.map(T => { const s = st[T.id] || { n: 0, ok: 0 }; return { id: T.id, w: (s.n ? (1 - s.ok / s.n) : 1.2) + Math.random() * 0.6 }; }).sort((a, b) => b.w - a.w);
      const groups = {}; const pickList = [];
      scored.forEach(x => { const gname = typeById(x.id).group; if (pickList.length < 5 && (groups[gname] || 0) < 2) { pickList.push(x.id); groups[gname] = (groups[gname] || 0) + 1; } });
      t = { date: todayStr(), set: pickList.map(id => ({ t: id, s: newSeed() })), res: {} };
      save(KEY.today, t);
    }
    return t;
  }

  // ---------- 숫자 입력 해석 · 채점 ----------
  function parseNum(raw) {
    if (raw == null) return NaN;
    let s = String(raw).trim().replace(/,/g, '').replace(/−/g, '-').replace(/\s+/g, '');
    s = s.replace(/[×xX*]10\^?\(?([+-]?\d+)\)?/, 'e$1');
    const m = s.match(/[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i);
    return m ? parseFloat(m[0]) : NaN;
  }
  function decimalsTyped(raw) { const m = String(raw).replace(/,/g, '').match(/\.(\d+)/); return m && !/[eE×xX^]/.test(raw) ? m[1].length : 0; }
  // [v14.4] 오답 힌트. 예전에는 모든 유형에 같은 말(안전율 3, H/3 …)이 나와 공정표 문제에도 토질 힌트가 떴음.
  // [소문항 번호(없으면 -1 = 모두), [내 답 ÷ 정답이 이 값일 때], 힌트] — 공식에 실제로 있는 수만 적는다.
  const HINT_LOG = '2.3 × 상용로그(log) = 자연로그(ln)입니다. 2.3을 빠뜨렸거나 2.3과 ln을 함께 쓰지 않았는지 확인하세요.';
  const HINT_DRAIN = '배수거리를 확인하세요. 양면배수는 H/2, 일면배수는 H입니다.';
  const TYPE_HINT = {
    consol: [[1, [2.3026], '압밀침하량 공식의 log는 상용로그입니다. 자연로그(ln)를 쓰지 않았는지 확인하세요.']],
    consoltime: [[0, [4, 0.25], HINT_DRAIN]],
    consolU: [[0, [4, 0.25], HINT_DRAIN], [1, [2, 0.5], HINT_DRAIN]],
    perm_fall: [[0, [2.3, 1 / 2.3], HINT_LOG]],
    well: [[0, [2.3026], '우물 공식의 분모는 자연로그 ln(R/r<sub>0</sub>)입니다. 상용로그(log)를 쓰지 않았는지 확인하세요.']],
    unconf: [[0, [2], 'φ = 0이면 점착력 c = q<sub>u</sub>/2입니다. 2로 나누었는지 확인하세요.']],
    nsf: [[0, [2], '단위면적당 마찰력 f<sub>s</sub> = q<sub>u</sub>/2입니다. 2로 나누었는지 확인하세요.']],
    bearing: [[1, [3], '허용지지력은 극한지지력을 안전율 3으로 나눈 값입니다.']],
    pile_enr: [[1, [6], '엔지니어링 뉴스 공식의 안전율은 6입니다. 허용지지력 = 극한지지력 ÷ 6 입니다.']],
    critheight: [[0, [0.5], '인장균열 깊이는 (2c/γ<sub>t</sub>)·tan(45° + φ/2)입니다. 2를 빠뜨리지 않았는지 확인하세요.'], [0, [2], '한계고와 바꿔 쓰지 않았는지 확인하세요. 한계고가 인장균열 깊이의 2배입니다.'], [1, [0.5], '한계고는 인장균열 깊이의 2배입니다.']],
    wallstab: [[0, [2], '주동토압은 ½·K<sub>A</sub>·γ·H²입니다. ½을 빠뜨리지 않았는지 확인하세요.'], [1, [1 / 3, 2 / 3], '주동토압은 바닥에서 H/3 높이에 작용합니다. 팔 길이를 확인하세요.'], [1, [0.5], '주동토압의 ½을 빠뜨리지 않았는지 확인하세요.'], [2, [0.5], '주동토압의 ½을 빠뜨리지 않았는지 확인하세요.']],
    fm: [[0, [100], '체별 가적잔류율의 합을 100으로 나누어야 합니다.']],
    psc: [[-1, [-1], '부호가 반대입니다. 이 문제는 압축을 (+)로 적습니다.']],
    prismoid: [[0, [2], '양단면평균법은 두 단면적의 합을 2로 나눈 뒤 길이를 곱합니다.'], [1, [6], '각주공식은 L/6 × (A<sub>1</sub> + 4A<sub>m</sub> + A<sub>2</sub>)입니다. 6으로 나누었는지 확인하세요.']],
    pert: [[0, [6], '세 값의 합(a + 4m + b)을 6으로 나누어야 합니다.'], [1, [6, 36], '분산은 (b − a)/6 을 제곱한 값입니다.']],
    footing: [[1, [0.25, 0.5], '거푸집은 기초 옆면 네 개를 모두 더합니다.']],
    bendstress: [[1, [1 / 6, 6], '단면계수 Z = bh²/6입니다. 6을 알맞게 썼는지 확인하세요.']],
    beam: [[0, [1 / 12, 12], '단면2차모멘트 I = bh³/12입니다. 12를 알맞게 썼는지 확인하세요.']],
    rational: [[2, [3.6], '면적이 km², 강우강도가 mm/h이면 3.6으로 나눕니다.']],
  };
  // 배수와 상관없이, 틀리면 언제나 도움이 되는 한 줄 (공정표는 배수 오차에 뜻이 없음)
  const ALWAYS_HINT = {
    cpm_total: ['선행 작업이 여러 개면 그중 가장 늦은 EF에서 시작합니다.', '총 공기와 길이가 같은 경로에 있는 작업만 셉니다.'],
    cpm_float: ['전체여유 TF = LS − ES입니다. 뒤에서부터 LF·LS를 먼저 구해 보세요.', '자유여유 FF = (후속 작업 ES 중 가장 이른 값) − EF입니다.'],
  };
  function gradePart(p, raw, typeId, idx) {
    const v = parseNum(raw);
    if (!String(raw || '').trim() || isNaN(v)) return { st: 'empty' };
    const a = p.ans;
    let ok;
    if (p.tol === 0) ok = Math.abs(v - a) < 1e-9 || Math.abs(v - Math.round(a)) < 1e-9 && Math.abs(a - Math.round(a)) < 1e-9;
    else if (p.tolAbs != null) ok = Math.abs(v - a) <= p.tolAbs + Math.abs(a) * 0.005;
    else ok = Math.abs(v - a) <= Math.abs(a) * p.tol + 1e-12;
    if (!ok && p.tol !== 0) { const k = decimalsTyped(raw); if (k >= 1 && Math.abs(v - +a.toFixed(k)) < 1e-9 && Math.abs(a) >= Math.pow(10, -k) * 5) ok = true; } // 반올림 인정
    let hint = '';
    if (!ok) {
      const r = a !== 0 ? v / a : NaN, near = (x) => Math.abs(r - x) / Math.abs(x) < 0.02;
      const own = (TYPE_HINT[typeId] || []).find(([i, rs]) => (i === -1 || i === idx) && rs.some(near));
      const always = (ALWAYS_HINT[typeId] || [])[idx];
      if (own) hint = own[2];
      else if (always) hint = always;
      else if ([10, 100, 1000, 1e4, 0.1, 0.01, 0.001, 1e-4, 1e6, 1e-6].some(near)) hint = '정답과 자릿수만 다릅니다. 단위 환산이나 소수점 위치를 확인하세요.';
      else if (near(2) || near(0.5)) hint = '정답의 2배 또는 절반입니다. 2를 곱하거나 나누는 곳을 빠뜨리지 않았는지 확인하세요.';
      else if (near(-1)) hint = '크기는 맞고 부호가 반대입니다. 빼는 순서를 확인하세요.';
    }
    return { st: ok ? 'ok' : 'bad', v, hint };
  }

  // ---------- 상태 ----------
  const S = { mode: 'random', typeId: null, list: [], idx: -1, cur: null, graded: {}, showSteps: false, showHint: false, inputs: {} };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function pickRandomType(fixed) {
    if (fixed) return fixed;
    const st = load(KEY.stats, {});
    const w = TYPES.map(T => { const s = st[T.id] || { n: 0, ok: 0 }; return (s.n === 0 ? 2.2 : 0.6 + (1 - s.ok / s.n) * 1.6) / (1 + (S.list.length && S.list[S.list.length - 1].t === T.id ? 3 : 0)); });
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < TYPES.length; i++) { x -= w[i]; if (x <= 0) return TYPES[i].id; }
    return TYPES[0].id;
  }

  function setMode(mode, typeId) {
    S.mode = mode; S.typeId = typeId || null; S.graded = {}; S.inputs = {};
    if (mode === 'today') { S.list = todaySet().set.slice(); S.idx = 0; const t = todaySet(); const firstOpen = S.list.findIndex((x, i) => !(i in t.res)); if (firstOpen > 0) S.idx = firstOpen; }
    else if (mode === 'wrongs') { S.list = load(KEY.wrongs, []).map(x => ({ t: x.t, s: x.s })); S.idx = 0; }
    else if (mode === 'marks') { S.list = load(KEY.marks, []).slice(); S.idx = 0; }
    else { S.list = [{ t: pickRandomType(mode === 'type' ? typeId : null), s: newSeed() }]; S.idx = 0; }
    save(KEY.last, { mode: (mode === 'wrongs' || mode === 'marks') ? 'random' : mode, typeId: S.typeId });
    openCurrent();
  }
  function openCurrent() {
    S.showSteps = false; S.showHint = false;
    const it = S.list[S.idx];
    S.cur = it ? build(it) : null;
    render();
  }
  function go(delta) {
    const n = S.idx + delta;
    if (n < 0) return;
    if (n >= S.list.length) {
      if (S.mode === 'random' || S.mode === 'type') { S.list.push({ t: pickRandomType(S.mode === 'type' ? S.typeId : null), s: newSeed() }); }
      else { renderDone(); return; }
    }
    S.idx = n; openCurrent();
    const card = $('cc-qcard'); if (card && card.getBoundingClientRect().top < 60) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function sameTypeNew() { const it = S.list[S.idx]; if (!it) return; if (S.mode !== 'random' && S.mode !== 'type') { setMode('type', it.t); return; } S.list.splice(S.idx + 1, 0, { t: it.t, s: newSeed() }); go(1); }

  // 푼 결과 남기기 (이 화면과 '오늘의 공부'가 함께 씀). 같은 문제를 다시 채점하면 오답 목록만 고침
  function record(it, allOk, first) {
    const k = keyOf(it);
    if (first !== false) { const st = load(KEY.stats, {}); const s = st[it.t] || { n: 0, ok: 0 }; s.n++; if (allOk) s.ok++; s.last = Date.now(); st[it.t] = s; save(KEY.stats, st); if (window.cnReview) window.cnReview.mark('c', it.t, allOk); }
    let w = load(KEY.wrongs, []);
    if (allOk) w = w.filter(x => keyOf(x) !== k); else if (!w.some(x => keyOf(x) === k)) w.unshift({ t: it.t, s: it.s, d: Date.now() });
    save(KEY.wrongs, w.slice(0, 200));
  }
  function check() {
    if (!S.cur) return;
    const it = S.list[S.idx], k = keyOf(it);
    const results = S.cur.parts.map((p, i) => gradePart(p, ($('cc-in-' + i) || {}).value, it.t, i));
    S.inputs[k] = S.cur.parts.map((p, i) => ($('cc-in-' + i) || {}).value || '');
    if (results.some(r => r.st === 'empty') && results.every(r => r.st === 'empty')) { flash('답을 숫자로 입력하세요. 단위는 적지 않아도 됩니다.'); return; }
    const okN = results.filter(r => r.st === 'ok').length, allOk = okN === results.length;
    const first = !(k in S.graded);
    S.graded[k] = { results, allOk };
    record(it, allOk, first);
    if (S.mode === 'today') { const t = todaySet(); if (!(S.idx in t.res)) { t.res[S.idx] = allOk; save(KEY.today, t); } }
    S.showSteps = true;
    render();
    const nb = $('cc-next'); if (nb) nb.focus({ preventScroll: true });
  }
  function toggleMark() {
    const it = S.list[S.idx]; if (!it) return;
    let m = load(KEY.marks, []); const k = keyOf(it);
    if (m.some(x => keyOf(x) === k)) m = m.filter(x => keyOf(x) !== k); else m.unshift({ t: it.t, s: it.s });
    save(KEY.marks, m.slice(0, 200)); render();
  }
  function flash(msg) { if (typeof window.showQuickToast === 'function') window.showQuickToast(msg); else { const r = $('cc-flash'); if (r) r.textContent = msg; } }

  // ---------- 렌더 ----------
  function renderHead() {
    const st = load(KEY.stats, {}); let n = 0, ok = 0, tried = 0;
    TYPES.forEach(T => { const s = st[T.id]; if (s && s.n) { tried++; n += s.n; ok += s.ok; } });
    const w = load(KEY.wrongs, []).length, m = load(KEY.marks, []).length, t = todaySet(), td = Object.keys(t.res).length, tok = Object.values(t.res).filter(Boolean).length;
    const el = $('cc-progress');
    if (el) el.innerHTML = `<div class="cc-prog-row"><span>유형 <b>${tried}</b> / ${TYPES.length} 시도</span><span>푼 문제 <b>${n}</b></span><span>정답률 <b>${n ? Math.round(ok / n * 100) : 0}%</b></span><span>오늘의 5제 <b>${td}</b>/5${td ? ` (정답 ${tok})` : ''}</span></div><div class="cc-bar"><i style="width:${Math.round(tried / TYPES.length * 100)}%"></i></div>`;
    const modes = [['today', `⚡ 오늘의 5제 (${td}/5)`], ['random', '🎲 무작위 (약한 유형 우선)'], ['wrongs', `↻ 틀린 문제 (${w})`], ['marks', `🔖 헷갈림 (${m})`]];
    const mb = $('cc-modes');
    if (mb) mb.innerHTML = modes.map(([id, label]) => `<button type="button" class="cc-mode${S.mode === id ? ' is-on' : ''}" data-cc-mode="${id}">${label}</button>`).join('') +
      `<select id="cc-type-select" class="cn-select cc-type-select" aria-label="유형 골라 풀기"><option value="">📋 유형 골라 풀기</option>${groupsHtml(S.mode === 'type' ? S.typeId : '')}</select>`;
  }
  function groupsHtml(sel) {
    const gs = {}; TYPES.forEach(T => (gs[T.group] = gs[T.group] || []).push(T));
    return Object.keys(gs).map(gname => `<optgroup label="${gname}">${gs[gname].map(T => `<option value="${T.id}"${T.id === sel ? ' selected' : ''}>${T.name}</option>`).join('')}</optgroup>`).join('');
  }
  function modeLabel() {
    return { today: '오늘의 5제', random: '무작위', type: '유형 연습', wrongs: '틀린 문제 다시 풀기', marks: '헷갈림 문제' }[S.mode] || '';
  }
  function render() {
    renderHead(); renderSide();
    const box = $('cc-qbody'); if (!box) return;
    const it = S.list[S.idx];
    if (!it || !S.cur) {
      box.innerHTML = `<div class="cc-empty">${S.mode === 'wrongs' ? '틀린 계산문제가 없습니다. 👍' : S.mode === 'marks' ? '헷갈림으로 표시한 문제가 없습니다. 문제 위의 🔖 버튼으로 표시하세요.' : '문제를 불러오지 못했습니다.'}<div style="margin-top:12px"><button type="button" class="cn-btn cn-btn-primary" data-cc-mode="random">무작위로 풀기</button></div></div>`;
      return;
    }
    const k = keyOf(it), gr = S.graded[k], T = S.cur.type, marked = load(KEY.marks, []).some(x => keyOf(x) === k);
    const fixedList = S.mode === 'today' || S.mode === 'wrongs' || S.mode === 'marks';
    const counter = fixedList ? `${S.idx + 1} / ${S.list.length}` : `${S.idx + 1}번째`;
    const prevIn = S.inputs[k] || [];
    const partsHtml = S.cur.parts.map((p, i) => {
      const r = gr && gr.results[i];
      const cls = r ? (r.st === 'ok' ? ' is-ok' : r.st === 'bad' ? ' is-bad' : ' is-warn') : '';
      const fb = r ? (r.st === 'ok' ? `<span class="cc-fb ok">✓ 정답 (${fa(p.ans)}${p.unit ? ' ' + p.unit : ''})</span>` : r.st === 'bad' ? `<span class="cc-fb bad">✕ 정답 ${fa(p.ans)}${p.unit ? ' ' + p.unit : ''}${r.hint ? ` · ${r.hint}` : ''}</span>` : `<span class="cc-fb warn">미입력 · 정답 ${fa(p.ans)}${p.unit ? ' ' + p.unit : ''}</span>`) : '';
      return `<div class="cc-part${cls}"><label class="cc-plabel" for="cc-in-${i}">${p.label}</label><div class="cc-pin"><input id="cc-in-${i}" class="cn-input cc-input" inputmode="decimal" autocomplete="off" placeholder="숫자 입력" value="${esc(prevIn[i] || '')}" data-cc-idx="${i}">${p.neg ? `<button type="button" class="cc-pm" data-cc-act="pm" data-i="${i}" aria-label="부호 바꾸기 (+/−)">±</button>` : ''}<span class="cc-unit">${p.unit || ''}</span></div>${fb}</div>`;
    }).join('');
    const okN = gr ? gr.results.filter(r => r.st === 'ok').length : 0;
    const verdict = gr ? `<div class="cc-verdict ${gr.allOk ? 'ok' : 'bad'}">${gr.allOk ? '✓ 모두 맞았습니다.' : `소문항 ${okN} / ${S.cur.parts.length} 정답 · 틀린 문제에 저장했어요. 같은 숫자로 다시 풀 수 있습니다.`}</div>` : '';
    const nextLabel = fixedList && S.idx >= S.list.length - 1 ? '결과 보기' : '다음 문제';
    box.innerHTML = `
      <div class="cc-qtop">
        <span class="cc-num">${modeLabel()} · ${counter}</span>
        <span class="cn-tag cc-tag">${T.group}</span><span class="cc-tname">${T.name}</span>
        <button type="button" class="cc-mark${marked ? ' is-on' : ''}" data-cc-act="mark" aria-pressed="${marked}" title="헷갈림 표시">🔖 ${marked ? '헷갈림 해제' : '헷갈림'}</button>
      </div>
      <div class="cn-calc-q cc-q">${window.cnNb ? window.cnNb(S.cur.q) : S.cur.q}</div>
      <div class="cc-hintrow"><button type="button" class="cc-link" data-cc-act="hint">${S.showHint ? '공식 힌트 숨기기' : '💡 공식 힌트 보기'}</button>${S.showHint ? `<div class="cc-formula">${fxHtml(T)}</div>` : ''}</div>
      <div class="cc-parts">${partsHtml}</div>
      <p class="cc-help">숫자만 입력하세요. 1.23e-3, 1.23×10^-3도 됩니다. ±1% 안이거나 입력한 자릿수로 반올림한 값이 맞으면 정답입니다.</p>
      <div class="cc-actions">
        <button type="button" class="cn-btn cn-btn-primary" data-cc-act="check">${gr ? '다시 채점' : '채점하기'}</button>
        <button type="button" class="cn-btn" data-cc-act="steps">${S.showSteps ? '풀이 숨기기' : '풀이 보기'}</button>
      </div>
      ${verdict}
      <div id="cn-calc-steps" class="cn-calc-steps"${S.showSteps ? '' : ' hidden'}><ol>${S.cur.steps.map(s => '<li>' + s + '</li>').join('')}</ol></div>
      <div class="cc-nav">
        <button type="button" class="cn-btn" data-cc-act="prev"${S.idx === 0 ? ' disabled' : ''}>← 이전</button>
        <button type="button" class="cn-btn" data-cc-act="same">같은 유형 새 숫자</button>
        <button type="button" id="cc-next" class="cn-btn cn-btn-primary" data-cc-act="next">${nextLabel} →</button>
      </div>`;
    if (typeof window.renderAllMath === 'function') { try { window.renderAllMath(); } catch (e) {} }
  }
  function renderDone() {
    const box = $('cc-qbody'); if (!box) return;
    let html = '';
    if (S.mode === 'today') {
      const t = todaySet(), done = Object.keys(t.res).length, ok = Object.values(t.res).filter(Boolean).length;
      html = `<div class="cc-empty"><div class="cc-done-big">오늘의 5제 ${done === 5 ? '완료' : '진행 중'}</div><p>푼 문제 ${done}/5 · 정답 ${ok}개</p>
        <ul class="cc-done-list">${t.set.map((x, i) => `<li>${i in t.res ? (t.res[i] ? '✓' : '✕') : '·'} ${typeById(x.t).name}</li>`).join('')}</ul>
        <div class="cc-nav"><button type="button" class="cn-btn" data-cc-mode="wrongs">틀린 문제 다시 풀기</button><button type="button" class="cn-btn cn-btn-primary" data-cc-mode="random">무작위로 더 풀기</button></div></div>`;
    } else {
      html = `<div class="cc-empty"><div class="cc-done-big">목록 끝</div><p>${S.mode === 'wrongs' ? '틀린 문제를 모두 확인했어요. 맞힌 문제는 목록에서 빠집니다.' : '표시한 문제를 모두 확인했어요.'}</p><div class="cc-nav"><button type="button" class="cn-btn" data-cc-mode="${S.mode}">처음부터 다시</button><button type="button" class="cn-btn cn-btn-primary" data-cc-mode="random">무작위로 풀기</button></div></div>`;
    }
    box.innerHTML = html; renderHead(); renderSide();
  }
  function renderSide() {
    const el = $('cc-side-list'); if (!el) return;
    const st = load(KEY.stats, {}), gs = {};
    TYPES.forEach(T => (gs[T.group] = gs[T.group] || []).push(T));
    const curT = S.cur && S.cur.type ? S.cur.type.id : '';
    el.innerHTML = Object.keys(gs).map(gname => `<div class="cc-sg"><div class="cc-sg-h">${gname}</div>${gs[gname].map(T => {
      const s = st[T.id] || { n: 0, ok: 0 }; const rate = s.n ? s.ok / s.n : -1;
      const cls = rate < 0 ? 'none' : rate >= 0.8 ? 'good' : rate >= 0.5 ? 'mid' : 'low';
      return `<button type="button" class="cc-si${T.id === curT ? ' is-cur' : ''}" data-cc-type="${T.id}" title="${T.name} 연습"><span class="cc-si-n">${T.name}</span><span class="cc-si-r ${cls}">${s.n ? `${s.ok}/${s.n}` : '–'}</span></button>`;
    }).join('')}</div>`).join('');
  }
  function renderFormulaSheet() {
    const el = $('cc-formulas'); if (!el || el.dataset.done) return;
    const gs = {}; TYPES.forEach(T => (gs[T.group] = gs[T.group] || []).push(T));
    el.innerHTML = Object.keys(gs).map(gname => `<h4 class="cn-h4">${gname}</h4><dl class="cc-fdl">${gs[gname].map(T => `<dt data-cn-index>${T.name}</dt><dd>${fxHtml(T)}</dd>`).join('')}</dl>`).join('');
    el.dataset.done = '1';
  }

  // ---------- 이벤트 ----------
  function onClick(e) {
    const t = e.target.closest('[data-cc-act],[data-cc-mode],[data-cc-type]'); if (!t) return;
    if (t.dataset.ccMode) { setMode(t.dataset.ccMode); return; }
    if (t.dataset.ccType) { setMode('type', t.dataset.ccType); const c = $('cc-qcard'); if (c && window.innerWidth < 1024) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    const a = t.dataset.ccAct;
    if (a === 'check') check();
    else if (a === 'pm') { const x = $('cc-in-' + t.dataset.i); if (x) { const v = x.value.trim().replace(/−/g, '-'); x.value = v.charAt(0) === '-' ? v.slice(1) : '-' + v; x.focus(); } }   // [v14.0] 휴대폰 숫자판에 − 가 없는 경우
    else if (a === 'steps') { S.showSteps = !S.showSteps; const st = $('cn-calc-steps'); if (st) st.hidden = !S.showSteps; t.textContent = S.showSteps ? '풀이 숨기기' : '풀이 보기'; }
    else if (a === 'hint') { S.showHint = !S.showHint; saveInputs(); render(); }
    else if (a === 'prev') { saveInputs(); go(-1); }
    else if (a === 'next') { saveInputs(); go(1); }
    else if (a === 'same') { saveInputs(); sameTypeNew(); }
    else if (a === 'mark') { saveInputs(); toggleMark(); }
  }
  function saveInputs() { const it = S.list[S.idx]; if (!it || !S.cur) return; S.inputs[keyOf(it)] = S.cur.parts.map((p, i) => ($('cc-in-' + i) || {}).value || ''); }
  function onKey(e) {
    if (e.key !== 'Enter' || !e.target.matches('.cc-input')) return;
    e.preventDefault();
    const i = +e.target.dataset.ccIdx, nxt = $('cc-in-' + (i + 1));
    const it = S.list[S.idx];
    if (it && S.graded[keyOf(it)] && !nxt) { go(1); return; }
    if (nxt && !nxt.value) nxt.focus(); else check();
  }
  function onChange(e) { if (e.target.id === 'cc-type-select' && e.target.value) setMode('type', e.target.value); }

  let inited = false;
  function init(force) {
    const root = $('calc-practice-section'); if (!root) return;
    if (!inited) {
      root.addEventListener('click', onClick);
      root.addEventListener('keydown', onKey);
      root.addEventListener('change', onChange);
      inited = true;
    }
    renderFormulaSheet();
    const adr = /^#\/learn\/calc\?t=([\w-]+)$/.exec(location.hash || '');   // 주소로 유형 고르기 (글 모음에서 씀)
    if (adr) { history.replaceState(history.state, '', '#/learn/calc'); if (TYPES.some((t) => t.id === adr[1])) { window._cnCalcPending = null; setMode('type', adr[1]); return; } }
    const pend = window._cnCalcPending;
    if (pend) { window._cnCalcPending = null; setMode(pend); }
    else if (force || !S.cur) { const last = load(KEY.last, null); setMode(last && last.mode ? last.mode : 'today', last && last.typeId); }
    else render();
  }
  function start(mode, typeId) { window._cnCalcPending = mode; if ((location.hash || '').indexOf('#/learn/calc') === 0 && inited) { window._cnCalcPending = null; setMode(mode, typeId); } else location.hash = '#/learn/calc'; }
  function summary() {
    const st = load(KEY.stats, {}); let n = 0, ok = 0; Object.values(st).forEach(s => { n += s.n || 0; ok += s.ok || 0; });
    return { solved: n, correct: ok, wrongs: load(KEY.wrongs, []).length, types: TYPES.length };
  }
  window.cnCalc = { init, start, TYPES, FX, fxHtml, build, record, fmt: fa, gradePart, parseNum, summary, setMode, _state: S };
  window.cnCalcGo = start;
  document.addEventListener('DOMContentLoaded', () => { renderFormulaSheet(); if ((location.hash || '').indexOf('#/learn/calc') === 0) init(); });
  window.addEventListener('hashchange', () => { if ((location.hash || '').indexOf('#/learn/calc') === 0) setTimeout(() => init(), 0); });
})();


(function () {
  const KEY = 'civil_nav_firstjob_checks';
  function load() { try { return window.cnObj(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return {}; } }
  function bind() {
    const box = document.getElementById('cn-firstjob-list'); if (!box || box._bound) return; box._bound = true;
    const st = load();
    box.querySelectorAll('input[type=checkbox]').forEach(cb => {
      cb.checked = !!st[cb.dataset.k];
      cb.addEventListener('change', () => { const s = load(); s[cb.dataset.k] = cb.checked; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} });
    });
  }
  document.addEventListener('DOMContentLoaded', bind);
})();
