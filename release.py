#!/usr/bin/env python3
"""배포 전 버전 찍기 도구

  python3 tools/release.py          # 글 모음(guide/)을 다시 만들고, 파일 내용으로 버전을 계산해 index.html의 ?v= 와 sw.js(오프라인 캐시 목록)를 갱신
  python3 tools/release.py --check  # 버전과 글 모음이 최신인지, 채용공고 모으기가 되는지 검사만 (자동 점검용, 다르면 실패)

파일을 하나라도 고쳤다면 올리기 전에 꼭 한 번 실행하세요.
그래야 방문자 브라우저가 옛 파일 대신 새 파일을 받고, 설치한 앱에도 '새 버전' 알림이 뜹니다.
"""
import hashlib, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, 'index.html')
SW = os.path.join(ROOT, 'sw.js')
SKIP_DIRS = {'.git', '.github', 'tools', 'tests', 'node_modules', 'guide'}   # guide/는 tools/build_pages.mjs가 만듦
SKIP_FILES = {'sw.js', 'README.md', 'CHANGELOG.md', '.gitignore', '.nojekyll', 'questions.json', 'questions.xlsx', 'sitemap.xml'}
VREF = re.compile(r'((?:href|src)="(?!https?:|//|#|data:|mailto:)[^"?]+)\?v=[^"]*"')


def site_files():
    out = []
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for f in sorted(files):
            if f in SKIP_FILES:
                continue
            out.append(os.path.relpath(os.path.join(base, f), ROOT).replace(os.sep, '/'))
    return out


def local_refs(index_text):
    """index.html이 실제로 불러오는 내 파일 목록 (?v= 떼고)"""
    refs = [m.group(1).split('"', 1)[1] for m in re.finditer(r'((?:href|src)="(?!https?:|//|#|data:|mailto:)[^"]+)"', index_text)]
    return [r for r in refs if not r.startswith(('javascript:', 'guide/')) and '.' in r.split('?')[0]]


def asset_files():
    """아이콘 그림 전부와, css가 실제로 부르는 글꼴만 (바꾸고 남은 옛 글꼴이 저장소에 있어도 버전이 흔들리지 않게)"""
    files = site_files()
    css = ''.join(open(os.path.join(ROOT, f), encoding='utf-8').read() for f in files if f.startswith('css/'))
    fonts = set(re.findall(r'url\(["\']?\.\./(fonts/[^"\')]+)', css))
    return [f for f in files if f in fonts or f.startswith('icons/')]


def version_files(index_text):
    """버전 계산에 쓰는 파일: 사이트가 실제로 쓰는 파일만 (저장소에 zip·메모 같은 다른 파일이 있어도 버전이 흔들리지 않게)"""
    used = {'index.html', '404.html', 'manifest.webmanifest'}
    used.update(r.split('?')[0].lstrip('./') for r in local_refs(index_text))
    used.update(asset_files())
    return sorted(f for f in used if os.path.isfile(os.path.join(ROOT, f)) and f not in SKIP_FILES)


def compute_version():
    idx = open(INDEX, encoding='utf-8').read()
    h = hashlib.sha1()
    for rel in version_files(idx):
        data = open(os.path.join(ROOT, rel), 'rb').read()
        if rel == 'index.html':
            data = VREF.sub(lambda m: m.group(1) + '?v="', data.decode('utf-8')).encode('utf-8')
        h.update(rel.encode())
        h.update(data)
    return h.hexdigest()[:10]


def stray_files():
    """사이트에서 쓰지 않는 파일 (알려 주기만 함)"""
    idx = open(INDEX, encoding='utf-8').read()
    used = set(version_files(idx))
    return [f for f in site_files() if f not in used and not f.startswith(('data/', '.'))]


def stamp_index(text, v):
    return VREF.sub(lambda m: f'{m.group(1)}?v={v}"', text)


def core_list(index_text, v):
    refs = local_refs(index_text)
    extra = asset_files()
    items = ['./', './index.html'] + refs + extra
    seen, out = set(), []
    for x in items:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out


def run(*cmd):
    """다른 도구를 이어서 실행. 그 도구가 없으면 건너뛰고 알려 줌"""
    if not shutil.which(cmd[0]):
        print(f'{cmd[0]}가 없어 {cmd[1]}는 건너뜁니다.')
        return 0
    return subprocess.run(cmd, cwd=ROOT).returncode


def main(argv):
    check = '--check' in argv
    sys.stdout.flush()
    if run('node', 'tools/build_pages.mjs', *(['--check'] if check else [])):   # 검색용 글 모음
        return 1
    if check and run(sys.executable, 'tools/fetch_jobs.py', '--test'):   # 채용공고 모으기 (인증키 없이 시험)
        return 1
    v = compute_version()
    idx = open(INDEX, encoding='utf-8').read()
    sw = open(SW, encoding='utf-8').read()
    new_idx = stamp_index(idx, v)
    core = core_list(new_idx, v)
    new_sw = re.sub(r"const VERSION = '[^']*';", f"const VERSION = '{v}';", sw)
    new_sw = re.sub(r'const CORE = \[.*?\];', 'const CORE = [\n  ' + ',\n  '.join(f"'{x}'" for x in core) + '\n];', new_sw, flags=re.S)
    if check:
        if new_idx != idx or new_sw != sw:
            print(f'버전이 최신이 아닙니다 (계산된 버전 {v}). python3 tools/release.py 를 실행한 뒤 다시 올리세요.')
            return 1
        print(f'버전 최신: {v}')
        extra = stray_files()
        if extra:
            print('참고: 사이트에서 쓰지 않는 파일: ' + ', '.join(extra))
        return 0
    open(INDEX, 'w', encoding='utf-8').write(new_idx)
    open(SW, 'w', encoding='utf-8').write(new_sw)
    print(f'버전 {v} 적용 · 오프라인 저장 파일 {len(core)}개')
    extra = stray_files()
    if extra:
        print('참고: 사이트에서 쓰지 않는 파일이 있어요(지워도 됩니다): ' + ', '.join(extra))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
