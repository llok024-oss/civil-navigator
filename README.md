# Civil Navigator

토목공학과 학생을 위한 진로 비교, 토목기사 필기(공식 106개)와 실기(말따먹기 315제·계산문제 55유형) 연습, 채용요건 점검, 기술면접 준비를 한곳에 모은 무료 학습 가이드입니다.
설치 없이 브라우저에서 열리고, 한 번 방문하면 인터넷이 없어도 쓸 수 있습니다(PWA).

---

## 1. 사이트로 올리기 (GitHub Pages)

1. GitHub에서 새 저장소를 만듭니다. 예: `civil-navigator` (Public)
2. 이 폴더 안의 파일을 **전부** 올립니다. 숨김 파일 `.github/`, `.nojekyll`, `.gitignore`도 포함해야 자동 점검이 동작합니다.
   - 웹 화면의 드래그 업로드는 숨김 폴더가 빠질 수 있어 **GitHub Desktop**이나 `git` 명령으로 올리는 것을 권장합니다.
   ```bash
   git init && git add -A && git commit -m "Civil Navigator 첫 배포"
   git branch -M main
   git remote add origin https://github.com/<아이디>/civil-navigator.git
   git push -u origin main
   ```
3. 저장소 **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**
4. 1~2분 뒤 `https://<아이디>.github.io/civil-navigator/` 로 열립니다.

> 주소가 바뀌면 브라우저는 기록을 따로 보관합니다. 예전 HTML 파일로 풀던 기록은
> **그 파일에서 내 기록 → 기록 파일 저장 → 사이트에서 내 기록 → 기록 불러오기**로 옮기세요. (홈의 '자주 찾는 질문'에도 방법이 있습니다.)

## 2. 내 컴퓨터에서 미리 보기

- `index.html`을 더블클릭해도 열립니다. (이때는 오프라인 저장·앱 설치·링크 복사가 동작하지 않습니다.)
- 사이트와 똑같이 보려면 이 폴더에서:
  ```bash
  python3 -m http.server 8080
  ```
  브라우저에서 `http://localhost:8080` 을 엽니다.

## 3. 고치는 법

> **무엇을 고쳤든, 올리기 전에 마지막으로 `python3 tools/release.py`를 실행하세요.**
> 파일 주소에 새 버전 번호(`?v=`)가 붙어 방문자가 옛 파일 대신 새 파일을 받고, 앱으로 설치한 사람에게는 "새 버전" 알림이 뜹니다.
> 잊고 올리면 자동 점검이 실패로 알려 줍니다. 사이트에서 쓰지 않는 파일(zip 등)이 저장소에 있으면 실행할 때 알려 줘요.

### 말따먹기 문제 (엑셀로)
```bash
pip install openpyxl                          # 처음 한 번
python3 tools/build_data.py --export-xlsx     # data/questions.xlsx 생성
# 엑셀에서 고치거나 맨 아래에 새 문제 추가 (id 칸은 비워 두면 자동 번호)
python3 tools/build_data.py --from-xlsx       # 검사 후 data/questions.json · data/practical-db.js 갱신
python3 tools/release.py
```
- `id`는 바꾸지 마세요. 풀이 기록이 id로 저장됩니다.
- 출제회차는 공백으로 구분합니다(예: `26-2 24-1`). 비우면 예상문제가 됩니다.
- 채점방식: `list`(항목 나열, 자동 채점) · `self`(정의·서술, 스스로 판정) · `paired`(빈칸) · `sequence`(순서) · `desc`
- 회차마다 문구가 다르면 `회차별문구` 시트에 적습니다. 회차별 실전모드에서 그 문구로 출제됩니다.
- JSON을 직접 고쳤다면 `python3 tools/build_data.py` 만 실행하면 됩니다.

### 다가오는 일정 (홈 화면)
`data/schedule.js`에 한 줄씩 추가합니다. 날짜가 지나면 홈에서 자동으로 빠지고, 남은 일정이 없으면 개발자 도구 콘솔에 알림이 뜹니다.
`checkedNote`에는 따로 확인한 항목과 날짜를 적습니다(없으면 빈 따옴표). 시험일까지 계획·검색 바로 답·홈 일정·달력 파일은 모두 이 목록을 읽습니다.
본문 곳곳의 날짜는 따로 고쳐야 합니다:
| 어디 | 파일 | 찾을 말 |
|---|---|---|
| 채용 기준 비교표·한능검 안내 | `index.html` | `제82회`, `2027.03.27` |
| 채용요건 진단(기관별 공고 데이터) | `js/app.js` | `TARGET_COMPANY_DB`, `RECRUIT_RULES` |
| 채용요건 진단(목표별 안내·다음 할 일) | `js/guide.js` | `GOALS`, `ROUND`, `nextStep` |
| 한국수자원공사 서류 점수(환산표·마감 시각) | `js/guide.js` | `SPEAK`, `kwScore`, `kwOpen` |
| 건설기술인 등급 기준이 바뀌었을 때 | `js/tools.js` | `CUT`, `CERT`, `EDU`, `ROLE` |
| 기술사 응시자격·시험 방식 | `index.html` | `cn-pe`, `pe-rule-2027` |
| 검색 바로 답 | `js/guide.js` | `const QA` |
| 자주 찾는 질문 | `index.html` | `cn-home-faq` |
| 정보 확인일(화면 위 회색 줄) | `js/config.js` | `CN_CONTENT_CHECKED`, 일부만 확인했으면 `CN_CONTENT_PART` |

### 의견 받을 주소
`js/config.js`의 `CN_FEEDBACK_URL`에 구글 폼·네이버 폼·오픈채팅 링크를 넣으면 '오류 · 불편한 점 알리기' 창에서 그 주소가 열립니다. 비워 두면 '내용 복사하기'만 보입니다.
구글 폼은 답이 미리 채워진 링크(주소에 `entry.숫자=`가 들어 있음)를 넣으면 적은 내용이 답 칸에 자동으로 들어갑니다.

### 사이트 주소를 바꿨다면 (저장소 이름 변경 등)
- `index.html`에서 `https://llok024-oss.github.io/civil-navigator/`를 새 주소로 모두 바꿉니다. (공유 미리보기·대표 주소)
- `404.html`에서 `/civil-navigator/`를 새 경로로 바꿉니다. (잘못된 주소로 들어온 사람을 홈으로 보내는 페이지)

### 화면 글·기능
- 글과 화면 구성: `index.html`
- 기능: `js/app.js`(기본 기능) · `js/maldda.js`(말따먹기 학습 도구) · `js/calc.js`(계산문제) · `js/written.js`(필기 공식·계산) · `js/tools.js`(전단력도·휨모멘트도, 도면 그림, 기술인 등급 계산, 용어 분야) · `js/guide.js`(목표별 안내·검색 바로 답·면접 말하기 연습·시험일까지 계획) · `js/nav.js`(목차·최근 본 화면) · `js/pwa.js`(설치·백업 알림·일정)
- 디자인: `css/app.css` · `css/site.css`

## 4. 자동 점검

저장소에 올릴 때마다 GitHub Actions(`.github/workflows/check.yml`)가 자동으로 확인합니다.
- 문항 데이터 형식, 버전 찍기 여부
- 24개 화면이 오류 없이 열리는지
- 모든 문항의 모범답안이 정답으로 채점되고 엉뚱한 답은 걸러지는지 (회차별 문구 포함)
- 계산문제 55개 유형과 필기 공식 106개가 정상 숫자를 만드는지
- 실전모드 제출·채점·이력 저장, 서비스워커·manifest
- 뜻이 같은 서술형 답을 맞게 채점하는지, 목표별 안내·토익 환산·시험 계획·말하기 연습·달력 파일·보 그림·도면 그림·등급 계산이 동작하는지
- 휴대폰 화면에서 가로로 넘치는 화면이 없는지

실패하면 저장소 **Actions** 탭에 빨간 ✕와 이유가 표시되고 메일이 옵니다. 내 컴퓨터에서 돌리려면:
```bash
npm install --no-save playwright && npx playwright install chromium
python3 -m http.server 8080 &
node tests/smoke.mjs
```

## 5. 기록 저장에 대해
- 풀이 기록·계획은 **방문한 브라우저 안에만** 저장됩니다(서버로 보내지 않음).
- 폰과 PC는 기록을 공유하지 않습니다. `내 기록 → 기록 파일 저장/불러오기`로 옮깁니다.
- 기록이 10개 이상 쌓였는데 오래 백업하지 않으면 화면 아래에 백업 알림이 뜹니다(7일에 한 번).
- 홈 화면에 설치하면(안드로이드: 설치 버튼, 아이폰: Safari 공유 → 홈 화면에 추가) 앱처럼 열리고 기록도 더 오래 보관됩니다.

## 폴더 구조
```
index.html              화면 (글·구성)
404.html                잘못된 주소로 들어오면 홈(또는 같은 화면)으로 보내 주는 페이지
css/                    base.css · icons.css(아이콘) · app.css · site.css
js/                     app.js · guide.js · maldda.js · calc.js · written.js · tools.js · nav.js · config.js · pwa.js
data/questions.json     말따먹기 문항 원본 (여기를 고치거나 엑셀로)
data/practical-db.js    ↑에서 자동 생성 (직접 고치지 않기)
data/schedule.js        다가오는 일정
fonts/ icons/           아이콘 글꼴 · 앱 아이콘 · 공유 미리보기 이미지
manifest.webmanifest    앱 설치 정보
sw.js                   오프라인 캐시 (release.py가 자동 갱신)
tools/                  build_data.py(문항 데이터) · release.py(버전 찍기)
tests/smoke.mjs         자동 점검
CHANGELOG.md            전체 변경 이력 (화면 아래에는 최근 것만)
```
