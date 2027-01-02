#!/usr/bin/env python3
"""공공기관 토목 채용공고 모으기 (하루 한 번, GitHub Actions가 대신 실행)

  DATA_GO_KR_KEY=인증키 python3 tools/fetch_jobs.py 저장할파일.json [--prev 지난파일.json] [--fresh 시간] [--last]
    --fresh 14   지난 목록이 14시간 안에 받은 것이면 건너뜀
    --last       마지막 시도. 사흘 넘게 새로 받지 못했으면 실패로 끝내 메일로 알림
  python3 tools/fetch_jobs.py --test     # 인터넷과 인증키 없이 스스로 시험

자료: 공공데이터포털 「재정경제부_공공기관 채용정보 조회서비스」 https://www.data.go.kr/data/15125273/openapi.do (무료)
하는 일
  1. 접수 중인 공고를 모두 받아, 분야가 '건설'이거나 제목에 '토목'이 있는 공고만 남깁니다.
  2. 남은 공고는 상세 내용을 열어 '토목'이라는 말이 있는지 봅니다. (있으면 c=1)
  3. 기관·제목·기간·지역·고용형태·인원·원문 주소만 저장합니다. 담당자 이름이나 전화번호는 저장하지 않습니다.
받지 못하면 지난 목록을 그대로 둡니다. (공공데이터포털은 해외에 있는 GitHub 실행 서버의 주소에 따라 접속이 막힐 때가 있음) 인증키는 화면과 파일 어디에도 적지 않습니다.
"""
import datetime as dt, html, json, os, re, sys, time
from urllib import error, parse, request

BASE = os.environ.get('JOBS_API_BASE') or 'https://apis.data.go.kr/1051000/recruitment/'   # 시험할 때만 바꿈
KST = dt.timezone(dt.timedelta(hours=9))
PAGE, MAX_PAGE, MAX_DETAIL = 100, 30, 200   # 하루에 많아야 230번쯤 부름 (개발계정 한도 1,000번)


class KeyProblem(Exception):
    """인증키가 틀렸거나 아직 승인 전"""


class Trouble(Exception):
    """잠깐 안 되는 경우"""


def web(url):
    req = request.Request(url, headers={'User-Agent': 'civil-navigator-jobs/1.0', 'Accept': 'application/json'})
    try:
        with request.urlopen(req, timeout=20) as r:
            return r.status, r.read().decode('utf-8', 'replace')
    except error.HTTPError as e:
        return e.code, e.read().decode('utf-8', 'replace')
    except (error.URLError, TimeoutError, OSError) as e:
        raise Trouble('연결하지 못함: ' + type(e).__name__)   # 주소에는 인증키가 들어 있어 그대로 적지 않음


def call(path, params, key, get=web, tries=3, wait=3):
    k = key if '%' in key else parse.quote(key, safe='')   # 포털이 주는 두 가지 키(Encoding·Decoding)를 모두 받음
    url = BASE + path + '?serviceKey=' + k + '&resultType=json&' + parse.urlencode(params)
    last = ''
    for n in range(tries):
        if n:
            time.sleep(wait * n)
        try:
            code, text = get(url)
        except Trouble as e:
            last = str(e); continue
        m = re.search(r'<returnReasonCode>\s*(\d+)', text)
        why = int(m.group(1)) if m else 0
        if why in (29, 32):
            raise Trouble('이 실행 서버의 인터넷 주소를 받아 주지 않음 (코드 %d)' % why)
        if why in (20, 30, 31) or code in (401, 403) or 'SERVICE_KEY_IS_NOT_REGISTERED' in text:
            raise KeyProblem('인증키를 받아 주지 않음 (코드 %s). 활용신청이 승인됐는지, 키를 빠짐없이 붙여 넣었는지 확인하세요.' % (why or code))
        if why == 22 or code == 429:
            raise Trouble('오늘 부를 수 있는 횟수를 넘음')
        if code != 200:
            last = 'HTTP %s' % code; continue
        try:
            body = json.loads(text)
        except ValueError:
            last = '알 수 없는 답 (코드 %s)' % why; continue
        if isinstance(body, dict) and str(body.get('resultCode', '200')) in ('200', '00', '0'):
            return body
        last = '자료 오류 (%s)' % (body.get('resultCode') if isinstance(body, dict) else '?')
    raise Trouble(last or '답이 없음')


def s(v, n=120):
    v = re.sub(r'\s+', ' ', re.sub(r'<[^>]*>', ' ', html.unescape(str(v if v is not None else '')))).strip()
    return v if len(v) <= n else v[:n - 1].rstrip() + '…'


def day(v):
    d = re.sub(r'\D', '', str(v or ''))[:8]
    try:
        return dt.datetime.strptime(d, '%Y%m%d').date().isoformat() if len(d) == 8 else ''
    except ValueError:
        return ''


def words(x):
    """안에 든 글자를 모두 꺼냄 (상세 항목의 이름이 바뀌어도 '토목'을 찾을 수 있게)"""
    if isinstance(x, dict):
        for v in x.values():
            yield from words(v)
    elif isinstance(x, list):
        for v in x:
            yield from words(v)
    elif isinstance(x, str):
        yield x


def link(v):
    v = str(v or '').strip()
    return v[:500] if re.match(r'https?://[^\s"\'<>]+$', v) else ''


def collect(key, get=web, today=None, wait=3, known=()):
    """known: 지난번에 '토목'을 확인한 공고 번호 (상세를 못 열어도 그대로 둠)"""
    today = today or dt.datetime.now(KST).date()
    rows, total = [], 0
    for page in range(1, MAX_PAGE + 1):
        body = call('list', {'ongoingYn': 'Y', 'numOfRows': PAGE, 'pageNo': page}, key, get, wait=wait)
        part = body.get('result') or []
        rows += [r for r in part if isinstance(r, dict)]
        total = int(body.get('totalCount') or 0)
        if not part or len(rows) >= total:
            break
    if not rows:
        raise Trouble('받은 공고가 0건')
    out, seen, opened, miss = [], set(), 0, 0
    for r in rows:
        sn, end = s(r.get('recrutPblntSn'), 20), day(r.get('pbancEndYmd'))
        title, org, field = s(r.get('recrutPbancTtl')), s(r.get('instNm'), 40), s(r.get('ncsCdNmLst'), 200)
        if not sn or sn in seen or not title or not org or not end or end < today.isoformat():
            continue
        if '건설' not in field and '토목' not in title:
            continue
        seen.add(sn)
        civil = '토목' in title or sn in known
        if not civil and opened < MAX_DETAIL and miss < 3:   # 세 번 이어서 못 열면 그만 엶 (오래 기다리다 전부 놓치지 않게)
            opened += 1
            try:
                civil = any('토목' in w for w in words(call('detail', {'sn': sn}, key, get, tries=2, wait=wait).get('result')))
                miss = 0
            except Trouble:
                miss += 1
        n = re.sub(r'\D', '', str(r.get('recrutNope') or ''))
        out.append({'id': sn, 'o': org, 't': title, 'f': day(r.get('pbancBgngYmd')), 'e': end, 'r': s(r.get('workRgnNmLst'), 80), 'h': s(r.get('hireTypeNmLst'), 60),
                    'k': s(r.get('recrutSeNm'), 20), 'g': s(r.get('acbgCondNmLst'), 60), 'n': int(n) if n and int(n) < 100000 else 0, 'u': link(r.get('srcUrl')), 'c': 1 if civil else 0})
    out.sort(key=lambda x: (x['e'], x['o'], x['t']))
    return {'v': 1, 'at': dt.datetime.now(KST).isoformat(timespec='seconds'), 'total': total or len(rows), 'items': out}


def tell(done, text, kind=''):
    """화면과 GitHub 실행 기록에 결과를 남김. done=yes면 다른 서버로 다시 시도하지 않음"""
    print((f'::{kind}::' if kind else '') + text)
    for env, line in (('GITHUB_OUTPUT', 'done=' + ('yes' if done else 'no')), ('GITHUB_STEP_SUMMARY', text)):
        if os.environ.get(env):
            with open(os.environ[env], 'a', encoding='utf-8') as f:
                f.write(line + '\n')


def main(argv):
    if '--test' in argv:
        return test()
    if not argv or argv[0].startswith('-'):
        print(__doc__); return 2
    opt = lambda name, d='': argv[argv.index(name) + 1] if name in argv else d
    try:
        prev = json.load(open(opt('--prev'), encoding='utf-8')); old = len(prev['items'])
        age = (dt.datetime.now(KST) - dt.datetime.fromisoformat(prev['at'])).total_seconds() / 3600
    except (OSError, ValueError, KeyError, TypeError):
        prev, old, age = {'items': []}, 0, float('inf')
    key = ''.join((os.environ.get('DATA_GO_KR_KEY') or '').split())
    if not key:
        tell(True, '인증키(DATA_GO_KR_KEY)가 아직 없어 건너뜁니다. README의 「채용공고 자동 목록」을 보세요.', 'notice'); return 0
    if age < float(opt('--fresh', '0') or 0):
        tell(True, '%d시간 안에 받은 목록이 있어 건너뜁니다.' % max(1, round(age))); return 0
    try:
        data = collect(key, known={x.get('id') for x in prev['items'] if isinstance(x, dict) and x.get('c')})
        if not data['items'] and old >= 10:   # 갑자기 0건이면 자료 모양이 바뀐 것일 수 있음
            raise Trouble('토목·건설 공고가 갑자기 0건')
    except KeyProblem as e:
        tell(True, str(e), 'error'); return 1
    except Trouble as e:
        late = '--last' in argv and age > 72
        why = ' (' + str(e) + ')'
        tell(False, (('아직 한 번도 받지 못했습니다.' if not old else '사흘 넘게 새로 받지 못했습니다.') + why + ' 공공데이터포털이 해외 서버의 접속을 막은 것일 수 있으니 몇 시간 뒤에 다시 실행해 보세요.') if late
             else '공고를 받지 못했습니다.' + why + (' 지난 목록을 그대로 둡니다.' if old else ''), 'error' if late else 'warning')
        return 1 if late else 0
    with open(argv[0], 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    tell(True, '접수 중인 공고 %d건 가운데 건설 분야 %d건, 그중 토목이 적힌 공고 %d건을 저장했습니다.' % (data['total'], len(data['items']), sum(x['c'] for x in data['items'])))
    return 0


def test():
    """가짜 답으로 거르기·정리·오류 처리를 확인"""
    T, ok = dt.date(2027, 1, 3), []
    def row(sn, t, f='건설', e='20270114', **k):
        return dict({'recrutPblntSn': sn, 'instNm': '한국시험공사', 'recrutPbancTtl': t, 'pbancBgngYmd': '20270102', 'pbancEndYmd': e, 'ncsCdNmLst': f, 'hireTypeNmLst': '정규직',
                     'workRgnNmLst': '대전,충남', 'recrutSeNm': '신입', 'recrutNope': 3, 'srcUrl': 'https://example.org/a?b=1&c=2'}, **k)
    rows = [row(1, '신입직원 채용'), row(2, '토목직 공개채용', f='사업관리'), row(3, '사무직 채용', f='경영.회계.사무'), row(4, '지난 공고', e='20270102'), row(5, '건축 시설관리', e='20270105'),
            row(6, '  <b>체험형</b>&nbsp;청년인턴 &amp; 모집 ', recrutNope='약 12명', srcUrl='javascript:alert(1)'), row(1, '신입직원 채용'), row(7, '날짜 없음', e='')] + [row(100 + i, '행정 %d' % i, f='보건.의료') for i in range(150)]
    detail = {1: {'aplyQlfcCn': '토목기사 소지자', 'scrnprcdrMthdExpln': '담당 홍길동 042-000-0000'}, 5: {'aplyQlfcCn': '건축기사'}, 6: {'files': [{'atchFileNm': '직무기술서(토목).pdf'}]}}
    calls = []
    def fake(url):
        q = dict(parse.parse_qsl(parse.urlsplit(url).query)); calls.append(q)
        if '/detail' in url:
            return 200, json.dumps({'resultCode': 200, 'result': detail.get(int(q['sn']))}, ensure_ascii=False)
        p = int(q['pageNo']); return 200, json.dumps({'resultCode': 200, 'totalCount': len(rows), 'result': rows[(p - 1) * 100:p * 100]}, ensure_ascii=False)
    d = collect('ab+/=', fake, T, 0); it = {x['id']: x for x in d['items']}
    ok.append(('두 쪽을 모두 받음', d['total'] == len(rows) and sum('pageNo' in c for c in calls) == 2))
    ok.append(('인증키가 그대로 전달됨', all(c['serviceKey'] == 'ab+/=' for c in calls)))
    ok.append(('건설·토목만, 지난 공고와 겹친 공고 빼기', sorted(it) == ['1', '2', '5', '6']))
    ok.append(('상세에서 토목 찾기', [it[k]['c'] for k in ('1', '2', '5', '6')] == [1, 1, 0, 1]))
    ok.append(('마감 빠른 순서', [x['id'] for x in d['items']][0] == '5'))
    ok.append(('글자 정리', it['6']['t'] == '체험형 청년인턴 & 모집' and it['6']['n'] == 12 and it['6']['u'] == ''))
    ok.append(('담당자·전화번호 저장 안 함', '홍길동' not in json.dumps(d, ensure_ascii=False) and '042-' not in json.dumps(d)))
    def expect(name, kind, answer):
        try:
            collect('k', lambda u: answer, T, 0); ok.append((name, False))
        except kind as e:
            ok.append((name, 'k' != str(e)))
    expect('등록 안 된 키', KeyProblem, (200, '<OpenAPI_ServiceResponse><cmmMsgHeader><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>'))
    expect('승인 전(403)', KeyProblem, (403, 'Forbidden'))
    expect('막힌 서버 주소', Trouble, (200, '<returnReasonCode>32</returnReasonCode>'))
    expect('횟수 초과', Trouble, (200, '<returnReasonCode>22</returnReasonCode>'))
    expect('서버 오류', Trouble, (500, 'Unexpected errors'))
    expect('깨진 답', Trouble, (200, '<html>점검 중</html>'))
    expect('빈 목록', Trouble, (200, '{"resultCode":200,"totalCount":0,"result":[]}'))
    tried = []
    def half(url):
        if '/detail' in url:
            tried.append(1); return 500, ''
        return fake(url)
    many = rows + [row(300 + i, '신입 채용 %d' % i) for i in range(20)]; keep, rows[:] = rows[:], many
    d2 = collect('k', half, T, 0, known={'5'}); rows[:] = keep
    ok.append(('상세가 안 열리면 세 번 만에 그만두고 목록은 저장', len(tried) == 6 and len(d2['items']) == 24))
    ok.append(('지난번에 확인한 토목은 그대로', [x['c'] for x in d2['items'] if x['id'] in ('2', '5')] == [1, 1]))
    enc = []; collect('a%2Bb%3D', lambda u: (enc.append(u), fake(u))[1], T, 0); ok.append(('인코딩된 키를 두 번 바꾸지 않음', 'serviceKey=a%2Bb%3D&' in enc[0]))
    bad = [n for n, r in ok if not r]
    print('채용공고 모으기 시험 %d개 가운데 %d개 통과' % (len(ok), len(ok) - len(bad)) + (': ' + ', '.join(bad) if bad else ''))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
