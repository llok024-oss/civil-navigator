#!/usr/bin/env python3
"""아이콘과 글꼴 파일 줄이기 — 새 아이콘(fa-…)을 썼을 때만 다시 실행합니다.

  npm pack @fortawesome/fontawesome-free@6.4.0 pretendard@1.3.9   # 두 꾸러미를 받아 풀어 둔 뒤
  pip install fonttools brotli
  python3 tools/build_icons.py <fontawesome 폴더> <pretendard 폴더>

하는 일
  1) 화면에서 실제로 쓰는 아이콘만 남긴 fonts/fa-*.woff2
  2) 그 아이콘 규칙과 본문 글꼴(Pretendard) 규칙만 담은 css/icons.css
     본문 글꼴 파일은 지금처럼 jsDelivr에서 필요한 글자 묶음만 받습니다.
"""
import glob, hashlib, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 공식 글꼴: 공식이 보이는 화면에서만 받음
MATH = '@font-face{font-family:KaTeX_Main;font-style:normal;font-weight:400;font-display:swap;src:url(https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/fonts/KaTeX_Main-Regular.woff2) format("woff2")}'
CDN = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/packages/pretendard/dist/web/variable/'


def main(fa, pre):
    src = ''.join(open(f, encoding='utf-8').read() for f in [os.path.join(ROOT, 'index.html')] + glob.glob(os.path.join(ROOT, 'js', '*.js')) + glob.glob(os.path.join(ROOT, 'guide', '*.html')))
    used = set(re.findall(r'\bfa-([a-z0-9-]+)', src))
    css = open(os.path.join(fa, 'css', 'all.min.css'), encoding='utf-8').read()
    head = css[:css.index('*/') + 2]
    rules = re.findall(r'((?:\.fa-[a-z0-9-]+:+before,?)+)\{content:"((?:\\[0-9a-f]+|[^"])+)"\}', css)
    codes, keep = set(), []
    for sel, code in rules:
        names = [n for n in re.findall(r'\.fa-([a-z0-9-]+):', sel) if n in used]
        if names:
            keep.append(','.join(f'.fa-{n}:before' for n in names) + '{content:"' + code + '"}')
            codes.add(int(code[1:], 16) if code.startswith('\\') else ord(code))
    faces = []
    for old in glob.glob(os.path.join(ROOT, 'fonts', 'fa-*.woff2')):
        os.remove(old)
    for i, (name, weight) in enumerate((('fa-regular-400', 400), ('fa-solid-900', 900)), 1):
        tmp = os.path.join(ROOT, 'fonts', f'tmp-{i}.woff2')
        subprocess.run([sys.executable, '-m', 'fontTools.subset', os.path.join(fa, 'webfonts', name + '.ttf' if os.path.exists(os.path.join(fa, 'webfonts', name + '.ttf')) else os.path.join(fa, 'webfonts', name + '.woff2')),
                        '--unicodes=' + ','.join(f'{c:x}' for c in sorted(codes)), '--flavor=woff2', '--layout-features=*', '--output-file=' + tmp], check=True)
        out = f'fa-{i}-{hashlib.md5(open(tmp, "rb").read()).hexdigest()[:10]}.woff2'
        os.replace(tmp, os.path.join(ROOT, 'fonts', out))
        faces.append('@font-face{font-family:"Font Awesome 6 Free";font-style:normal;font-weight:%d;font-display:block;src:url("../fonts/%s") format("woff2")}' % (weight, out))
        print(out, os.path.getsize(os.path.join(ROOT, 'fonts', out)), 'bytes')
    base = ('.fa-regular,.fa-solid{-moz-osx-font-smoothing:grayscale;-webkit-font-smoothing:antialiased;display:inline-block;font-family:"Font Awesome 6 Free";font-style:normal;font-variant:normal;line-height:1;text-rendering:auto}'
            '.fa-regular{font-weight:400}.fa-solid{font-weight:900}'
            + ''.join('.fa-rotate-%d{transform:rotate(%ddeg)}' % (d, d) for d in (90, 180, 270) if f'rotate-{d}' in used))
    p = open(os.path.join(pre, 'dist', 'web', 'variable', 'pretendardvariable-dynamic-subset.css'), encoding='utf-8').read()
    lic = p[:p.index('*/') + 2]
    p = re.sub(r'/\*.*?\*/', '', p, flags=re.S).replace('url(./', 'url(' + CDN)
    p = re.sub(r'\s+', ' ', p).replace(' { ', '{').replace('; }', '}').replace('; ', ';').replace(': ', ':').replace(', ', ',').strip()
    with open(os.path.join(ROOT, 'css', 'icons.css'), 'w', encoding='utf-8') as f:
        f.write('/* tools/build_icons.py가 만듭니다. 직접 고치지 마세요. 쓰는 아이콘만 남긴 Font Awesome + 본문 글꼴 Pretendard */\n' + head + '\n' + ''.join(faces) + '\n' + base + '\n' + ''.join(keep) + '\n' + lic + '\n' + p + '\n' + MATH + '\n')
    print('아이콘', len(keep), '개 · css/icons.css', os.path.getsize(os.path.join(ROOT, 'css', 'icons.css')), 'bytes')
    miss = [n for n in used if not any(re.search(r'\.fa-' + re.escape(n) + r':before', k) for k in keep)]
    print('아이콘이 아닌 이름:', ' '.join(sorted(miss)))


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
