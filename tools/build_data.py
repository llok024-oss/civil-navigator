#!/usr/bin/env python3
"""토목기사 실기 말따먹기 문항 데이터 빌드 도구

사용법 (저장소 맨 위 폴더에서 실행)
  python3 tools/build_data.py                 # data/questions.json → data/practical-db.js
  python3 tools/build_data.py --export-xlsx   # data/questions.json → data/questions.xlsx (엑셀로 고치기용)
  python3 tools/build_data.py --from-xlsx     # data/questions.xlsx → data/questions.json → data/practical-db.js
  python3 tools/build_data.py --check         # 검사만 하고 파일은 쓰지 않음 (자동 점검용)

엑셀 편집 규칙
  · '문항' 시트 한 줄 = 문제 1개. id는 바꾸지 마세요(풀이 기록이 id로 저장됩니다).
  · 새 문제는 맨 아래에 id를 비워 두고 추가하면 다음 번호(prac_maldda_NNN)가 자동으로 붙습니다.
  · '짧은 제목'과 '한 줄 설명'은 내 말로 짧게 적습니다. 제목은 목록과 검색용 글에, 설명은 정답 아래에 나옵니다.
    '짧은 물음'은 제목만으로 답을 알아볼 수 없는 문제(설명에 맞는 이름 쓰기, 빈칸)에만 적습니다. 검색용 글에 나옵니다.
  · 출제회차는 공백으로 구분: 예) 26-2 24-1 21-3   ('20-4, 5'처럼 쉼표가 들어간 회차는 그대로 둡니다)
  · 출제회차를 비우면 예상문제로 처리됩니다.
  · '회차별문구' 시트는 회차마다 문구가 다른 경우에만 적습니다.
엑셀 편집에는 openpyxl이 필요합니다:  pip install openpyxl
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSON_PATH = os.path.join(ROOT, 'data', 'questions.json')
XLSX_PATH = os.path.join(ROOT, 'data', 'questions.xlsx')
JS_PATH = os.path.join(ROOT, 'data', 'practical-db.js')

GRADING = {'list', 'desc', 'paired', 'sequence', 'self'}
COLS = [  # (엑셀 머리글, 필드, 종류)
    ('id', 'id', 'str'), ('과목', 'subject', 'str'), ('짧은 제목', 'topic', 'str'), ('짧은 물음', 'brief', 'str'), ('문제', 'question', 'str'), ('모범답안', 'modelAnswer', 'str'),
    ('출제회차', 'rounds', 'rounds'), ('채점방식', 'gradingType', 'str'), ('최소항목수', 'minCriteriaRequired', 'int'),
    ('핵심키워드', 'cheatSheetSummary', 'str'), ('한 줄 설명', 'explanation', 'str'), ('예상문제', 'isExpected', 'bool'),
    ('대체정답(JSON)', 'acceptAlso', 'json'), ('빈칸(JSON)', 'slots', 'json'), ('순서정답(JSON)', 'targetSequence', 'json'),
]


def round_key(r):
    m = re.match(r'(\d+)-(\d+)', str(r))
    return (int(m.group(1)), int(m.group(2))) if m else (0, 0)


def load_json():
    with open(JSON_PATH, encoding='utf-8') as f:
        return json.load(f)


def normalize(d):
    """빈도·제목·유형 라벨·회차 목록처럼 다른 값에서 계산되는 필드를 다시 만든다.
    이미 있는 값은 되도록 그대로 두고, 새로 추가된 문제에만 기본값을 채운다."""
    qs = d['questions']
    used = {q['id'] for q in qs if q.get('id')}
    nxt = max([int(re.sub(r'\D', '', i) or 0) for i in used] + [0]) + 1
    for q in qs:
        is_new = not q.get('id')
        if is_new:
            while f'prac_maldda_{nxt:03d}' in used:
                nxt += 1
            q['id'] = f'prac_maldda_{nxt:03d}'
            used.add(q['id'])
        q['rawId'] = int(re.sub(r'\D', '', q['id']) or 0)
        q.setdefault('type', 'desc')
        q['rounds'] = sorted(dict.fromkeys(q.get('rounds') or []), key=round_key, reverse=True)
        if q.get('isExpected') or not q['rounds']:
            q['isExpected'] = True
        else:
            q.pop('isExpected', None)
        q['frequency'] = len(q['rounds'])
        q['typeLabel'] = '예상문제' if q.get('isExpected') else '서술·암기형'
        if is_new or 'isPdfCore' in q:
            q['isPdfCore'] = not q.get('isExpected')
        flat = re.sub(r'\s+', ' ', q['question']).strip()
        if is_new or not q.get('title') or not flat.startswith(q['title'].rstrip('.').strip()[:20]):
            q['title'] = flat[:40] + ('...' if len(flat) > 40 else '')
        q.setdefault('gradingType', 'list')
        # minCriteriaRequired가 비어 있으면 채점기가 문제 문장의 'N가지'를 읽어 정합니다.
        if not q.get('cheatSheetSummary'):
            items = [re.sub(r'^\d+\.\s*', '', x).strip() for x in q['modelAnswer'].split('\n') if x.strip()]
            q['cheatSheetSummary'] = ' / '.join(items)[:160]
        for k in ['topic', 'brief', 'acceptAlso', 'slots', 'targetSequence', 'explanation']:
            if q.get(k) in (None, '', [], {}):
                q.pop(k, None)
    d['rounds'] = sorted({r for q in qs for r in q['rounds']}, key=round_key, reverse=True)
    ids = {q['id'] for q in qs}
    d['variants'] = {k: v for k, v in (d.get('variants') or {}).items() if k in ids and v}
    d['aliases'] = {k: v for k, v in (d.get('aliases') or {}).items() if v in ids and k not in ids}
    return d


def validate(d):
    errs, warns = [], []
    seen = set()
    for i, q in enumerate(d['questions'], 1):
        tag = q.get('id') or f'{i}번째 줄'
        if q.get('id') in seen:
            errs.append(f'{tag}: id 중복')
        seen.add(q.get('id'))
        for f in ['question', 'modelAnswer', 'subject']:
            if not str(q.get(f) or '').strip():
                errs.append(f'{tag}: {f} 비어 있음')
        if q.get('gradingType') not in GRADING:
            errs.append(f'{tag}: 채점방식은 {sorted(GRADING)} 중 하나여야 함 (지금: {q.get("gradingType")})')
        if q.get('gradingType') == 'paired' and not q.get('slots'):
            errs.append(f'{tag}: paired 채점에는 빈칸(JSON)이 필요함')
        if q.get('gradingType') == 'sequence' and not q.get('targetSequence'):
            errs.append(f'{tag}: sequence 채점에는 순서정답(JSON)이 필요함')
        for r in q.get('rounds') or []:
            if not re.match(r'^\d{2}-\d', str(r)):
                errs.append(f'{tag}: 회차 형식 오류 "{r}" (예: 26-2)')
        if re.search(r'\(\s*p\.\s*\d', q.get('question', '') + q.get('modelAnswer', '')):
            warns.append(f'{tag}: 교재 쪽수 표기(p. 0-000)가 남아 있음')
        for f, name in [('topic', '짧은 제목'), ('explanation', '한 줄 설명')]:
            if not str(q.get(f) or '').strip():
                warns.append(f'{tag}: {name}이 비어 있음 (검색용 글과 정답 화면에 나옵니다)')
        if re.search(r'그림|아래\s*표', q.get('question', '')):
            warns.append(f'{tag}: 그림·표를 봐야 하는 문제일 수 있음 (화면에는 그림이 없습니다)')
    for k, v in (d.get('variants') or {}).items():
        for x in v:
            if not re.match(r'^\d{2}-\d', str(x.get('r', ''))) or not str(x.get('q', '')).strip():
                errs.append(f'회차별문구 {k}: 회차 또는 문구가 비어 있음')
    return errs, warns


def write_js(d):
    head = ('/* 자동 생성 파일입니다. 직접 고치지 말고 data/questions.json(또는 questions.xlsx)을 고친 뒤\n'
            '   python3 tools/build_data.py 를 실행하세요. */\n')
    body = (f'window.PRACTICAL_EXAM_DB = {json.dumps(d["questions"], ensure_ascii=False, indent=1)};\n\n'
            f'window.PRACTICAL_EXAM_VARIANTS = {json.dumps(d["variants"], ensure_ascii=False, separators=(",", ":"))};\n\n'
            f'window.PRACTICAL_EXAM_ID_ALIASES = {json.dumps(d["aliases"], ensure_ascii=False)};\n\n'
            f'window.PRACTICAL_EXAM_ROUNDS = {json.dumps(d["rounds"], ensure_ascii=False)};\n')
    with open(JS_PATH, 'w', encoding='utf-8') as f:
        f.write(head + body)


def save_json(d):
    with open(JSON_PATH, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write('\n')


def export_xlsx(d):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter
    wb = Workbook()
    ws = wb.active
    ws.title = '문항'
    ws.append([c[0] for c in COLS])
    for q in d['questions']:
        row = []
        for _, f, kind in COLS:
            v = q.get(f)
            if kind == 'rounds':
                v = ' '.join(v or [])
            elif kind == 'json':
                v = json.dumps(v, ensure_ascii=False) if v else ''
            elif kind == 'bool':
                v = 'O' if v else ''
            row.append('' if v is None else v)
        ws.append(row)
    widths = [16, 16, 30, 40, 60, 60, 26, 10, 10, 40, 50, 8, 30, 30, 20]
    for i, wdt in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = wdt
    for c in ws[1]:
        c.font = Font(bold=True, color='FFFFFF')
        c.fill = PatternFill('solid', fgColor='1E3A8A')
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical='top')
    ws.freeze_panes = 'C2'
    ws2 = wb.create_sheet('회차별문구')
    ws2.append(['id', '회차', '그 회차에 나온 문구'])
    for k, v in d['variants'].items():
        for x in v:
            ws2.append([k, x['r'], x['q']])
    ws2.column_dimensions['A'].width = 16
    ws2.column_dimensions['C'].width = 90
    ws3 = wb.create_sheet('도움말')
    for line in __doc__.strip().split('\n'):
        ws3.append([line])
    ws3.column_dimensions['A'].width = 110
    wb.save(XLSX_PATH)
    print('엑셀로 내보냄:', os.path.relpath(XLSX_PATH, ROOT))


def import_xlsx():
    from openpyxl import load_workbook
    wb = load_workbook(XLSX_PATH)
    ws = wb['문항']
    hdr = [c.value for c in ws[1]]
    idx = {h: i for i, h in enumerate(hdr)}
    old = load_json()
    old_by_id = {q['id']: q for q in old.get('questions', [])}
    qs = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not any(r):
            continue
        rid = str(r[idx['id']] or '').strip() if 'id' in idx else ''
        q = dict(old_by_id.get(rid, {}))  # 엑셀에 없는 내부 필드(isPdfCore 등)는 기존 값 유지
        for h, f, kind in COLS:
            if h not in idx and h == '한 줄 설명' and '해설' in idx:
                h = '해설'      # 예전에 내보낸 엑셀
            if h not in idx and f in q and kind == 'str':
                continue        # 엑셀에 없는 칸은 지금 값을 그대로 둔다
            v = r[idx[h]] if h in idx else None
            if kind == 'rounds':
                v = re.findall(r'\d{2}-\d(?:,\s*\d)?', str(v or ''))
            elif kind == 'json':
                v = json.loads(v) if v not in (None, '') else None
            elif kind == 'bool':
                v = str(v or '').strip().upper() in ('O', 'Y', 'TRUE', '1', '예')
            elif kind == 'int':
                v = int(v) if v not in (None, '') else None
            else:
                v = '' if v is None else str(v).replace('\r\n', '\n')
            q[f] = v
        if not q.get('isExpected'):
            q.pop('isExpected', None)
        qs.append(q)
    var = {}
    if '회차별문구' in wb.sheetnames:
        for r in wb['회차별문구'].iter_rows(min_row=2, values_only=True):
            if r and r[0] and r[1] and r[2]:
                var.setdefault(str(r[0]).strip(), []).append({'r': str(r[1]).strip(), 'q': str(r[2]).strip()})
    return {'questions': qs, 'variants': var, 'aliases': old.get('aliases', {}), 'rounds': []}


def main(argv):
    d = import_xlsx() if '--from-xlsx' in argv else load_json()
    d = normalize(d)
    errs, warns = validate(d)
    for x in warns:
        print('  [확인]', x)
    if errs:
        print(f'\n오류 {len(errs)}개 — 고친 뒤 다시 실행하세요:')
        for x in errs:
            print('  [오류]', x)
        return 1
    print(f'문항 {len(d["questions"])}개 · 기출 회차 {len(d["rounds"])}개 · 회차별 문구 {sum(len(v) for v in d["variants"].values())}건 · 검사 통과')
    if '--check' in argv:
        return 0
    if '--export-xlsx' in argv:
        export_xlsx(d)
        return 0
    save_json(d)
    write_js(d)
    print('만듦:', os.path.relpath(JS_PATH, ROOT), '— 이제 python3 tools/release.py 로 버전을 올려 배포하세요.')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
