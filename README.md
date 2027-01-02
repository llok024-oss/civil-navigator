# Civil Navigator

**바로 쓰기 → https://llok024-oss.github.io/civil-navigator/**

토목기사 필기(공식 106개·이론 622문항)와 실기(서술형 315문항·계산문제 55유형)를 매일 조금씩 풀고, 토목 진로 비교와 채용 준비까지 할 수 있는 무료 사이트입니다.
설치 없이 브라우저에서 열리고, 한 번 방문하면 인터넷이 없어도 쓸 수 있습니다(PWA).

---

## 1. 사이트로 올리기 (GitHub Pages)

1. GitHub에서 새 저장소를 만듭니다. 예: `civil-navigator` (Public)
2. 이 폴더 안의 파일을 **전부** 올립니다. 숨김 파일 `.github/`, `.nojekyll`, `.gitignore`도 포함해야 자동 점검이 동작합니다.
   - 웹 화면에서 끌어다 올리면 점으로 시작하는 폴더(`.github`)는 빠집니다. **GitHub Desktop**이나 `git` 명령으로 올리거나, 그 안의 파일만 Add file → Create new file로 따로 만드세요.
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
> 검색용 글 모음(`guide/`)도 이때 함께 다시 만듭니다([Node.js](https://nodejs.org)가 있어야 함).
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
- `짧은 제목`과 `한 줄 설명`은 꼭 채웁니다. 제목은 목록과 검색용 글에, 설명은 정답 아래에 나옵니다. 제목만으로 답을 알아볼 수 없는 문제(설명에 맞는 이름, 빈칸)는 `짧은 물음`도 적습니다.
- 모범답안을 고치면 `대체정답(JSON)`도 살펴보세요. `{"0": ["다르게 쓴 답"]}`처럼 몇 번째 답(0부터)과 함께 인정할 말을 적습니다.
- 채점방식: `list`(항목 나열, 자동 채점) · `self`(정의·서술, 스스로 판정) · `paired`(빈칸) · `sequence`(순서) · `desc`
- 회차마다 문구가 다르면 `회차별문구` 시트에 적습니다. 회차별 실전모드에서 그 문구로 출제됩니다.
- JSON을 직접 고쳤다면 `python3 tools/build_data.py` 만 실행하면 됩니다.

### 필기 이론 문제
`js/theory.js`에 한 문제씩 들어 있습니다. 쓰는 순서는 파일 맨 위 설명에 있습니다.
- 첫 번째 보기가 정답입니다. 화면에서는 저절로 섞이고, 숫자 보기는 작은 것부터 늘어놓습니다.
- 보기 네 개에 이유를 하나씩 적습니다. 기준 숫자는 확인한 문서를 '근거'에 적습니다.
- `id`는 바꾸지 마세요. 풀이 기록이 id로 저장됩니다. 문항 수를 바꾸면 `index.html`의 `data-wf-th`와 `622`을 찾아 함께 고칩니다.

### 다가오는 일정 (홈 화면)
`data/schedule.js`에 한 줄씩 추가합니다. 날짜가 지나면 홈에서 자동으로 빠지고, 남은 일정이 없으면 개발자 도구 콘솔에 알림이 뜹니다.
`checkedNote`에는 따로 확인한 항목과 날짜를 적습니다(없으면 빈 따옴표). 시험일까지 계획·검색 바로 답·홈 일정·달력 파일은 모두 이 목록을 읽습니다.
한국사능력검정시험 안내(`data-hist`)는 이 목록의 접수·시험 날짜를 읽어 저절로 바뀝니다. 그때까지만 보일 글에는 `data-until="2027-01-14T14:00+09:00"`, 그때부터 보일 글에는 `data-from`과 `hidden`을 붙입니다.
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

### 아이콘
쓰는 아이콘만 `fonts/`와 `css/icons.css`에 들어 있습니다. 새 아이콘(`fa-…`)을 쓰면 `tools/build_icons.py` 위쪽 설명대로 한 번 실행하세요.

### 의견 받을 주소
`js/config.js`의 `CN_FEEDBACK_URL`에 구글 폼·네이버 폼·오픈채팅 링크를 넣으면 '오류 · 불편한 점 알리기' 창에서 그 주소가 열립니다. 비워 두면 '내용 복사하기'만 보입니다.
구글 폼은 답이 미리 채워진 링크(주소에 `entry.숫자=`가 들어 있음)를 넣으면 적은 내용이 답 칸에 자동으로 들어갑니다.

### 채용공고 자동 목록 (처음 한 번만 준비)
공공기관 채용정보(잡알리오)에서 건설·토목 공고를 하루 한 번 모아 '기관별 채용 기준과 공고' 화면과 홈에 보여 줍니다. 비용은 들지 않습니다.
1. [공공데이터포털](https://www.data.go.kr/data/15125273/openapi.do)에 회원가입하고 「재정경제부_공공기관 채용정보 조회서비스」에서 **활용신청**을 누릅니다. 개발계정은 바로 승인되고 하루 1,000번까지 쓸 수 있습니다.
2. 포털의 마이페이지 → 활용신청 현황에서 **일반 인증키**를 복사합니다. (Encoding·Decoding 중 아무거나)
3. 이 저장소의 **Settings → Secrets and variables → Actions → New repository secret**에서 Name에 `DATA_GO_KR_KEY`, Secret에 복사한 키를 넣고 저장합니다. 키를 파일이나 대화창에 적지 마세요.
4. 매일 도는 작업 파일을 만듭니다. [이 링크](https://github.com/llok024-oss/civil-navigator/new/main?filename=.github/workflows/jobs.yml&value=name%3A%20%EC%B1%84%EC%9A%A9%EA%B3%B5%EA%B3%A0%20%EB%AA%A8%EC%9C%BC%EA%B8%B0%0Aon%3A%0A%20%20schedule%3A%0A%20%20%20%20-%20cron%3A%20%2723%2021%20%2A%20%2A%20%2A%27%0A%20%20%20%20-%20cron%3A%20%2741%203%20%2A%20%2A%20%2A%27%0A%20%20%20%20-%20cron%3A%20%2717%209%20%2A%20%2A%20%2A%27%0A%20%20workflow_dispatch%3A%0Apermissions%3A%0A%20%20contents%3A%20write%0Aconcurrency%3A%20jobs-data%0Aenv%3A%0A%20%20DATA_GO_KR_KEY%3A%20%24%7B%7B%20secrets.DATA_GO_KR_KEY%20%7D%7D%0A%20%20GITHUB_TOKEN%3A%20%24%7B%7B%20github.token%20%7D%7D%0A%20%20FRESH_HOURS%3A%20%24%7B%7B%20github.event_name%20%3D%3D%20%27schedule%27%20%26%26%20%2714%27%20%7C%7C%20%27%27%20%7D%7D%0Ajobs%3A%0A%20%20first%3A%0A%20%20%20%20runs-on%3A%20ubuntu-latest%0A%20%20%20%20timeout-minutes%3A%2015%0A%20%20%20%20outputs%3A%0A%20%20%20%20%20%20done%3A%20%24%7B%7B%20steps.get.outputs.done%20%7D%7D%0A%20%20%20%20steps%3A%0A%20%20%20%20%20%20-%20uses%3A%20actions%2Fcheckout%40v4%0A%20%20%20%20%20%20-%20id%3A%20get%0A%20%20%20%20%20%20%20%20run%3A%20bash%20tools%2Fjobs.sh%0A%20%20again%3A%0A%20%20%20%20needs%3A%20first%0A%20%20%20%20if%3A%20needs.first.outputs.done%20%21%3D%20%27yes%27%0A%20%20%20%20runs-on%3A%20ubuntu-latest%0A%20%20%20%20timeout-minutes%3A%2015%0A%20%20%20%20strategy%3A%0A%20%20%20%20%20%20fail-fast%3A%20false%0A%20%20%20%20%20%20max-parallel%3A%201%0A%20%20%20%20%20%20matrix%3A%0A%20%20%20%20%20%20%20%20turn%3A%20%5B2%2C%203%2C%204%2C%205%5D%0A%20%20%20%20steps%3A%0A%20%20%20%20%20%20-%20uses%3A%20actions%2Fcheckout%40v4%0A%20%20%20%20%20%20-%20run%3A%20bash%20tools%2Fjobs.sh%0A%20%20%20%20%20%20%20%20env%3A%0A%20%20%20%20%20%20%20%20%20%20FRESH_HOURS%3A%20%271%27%0A%20%20%20%20%20%20%20%20%20%20LAST%3A%20%24%7B%7B%20matrix.turn%20%3D%3D%205%20%26%26%20%271%27%20%7C%7C%20%27%27%20%7D%7D%0A)를 누르면 내용이 채워진 새 파일 화면이 열리니 **Commit changes**만 누르세요.
   (웹 화면에서 끌어다 올리면 점으로 시작하는 `.github` 폴더는 빠지기 때문에 따로 만듭니다.)
   내용이 비어 있으면 파일 이름을 `.github/workflows/jobs.yml`로 하고 아래를 붙여 넣습니다.
   ```yaml
   name: 채용공고 모으기
   on:
     schedule:
       - cron: '23 21 * * *'
       - cron: '41 3 * * *'
       - cron: '17 9 * * *'
     workflow_dispatch:
   permissions:
     contents: write
   concurrency: jobs-data
   env:
     DATA_GO_KR_KEY: ${{ secrets.DATA_GO_KR_KEY }}
     GITHUB_TOKEN: ${{ github.token }}
     FRESH_HOURS: ${{ github.event_name == 'schedule' && '14' || '' }}
   jobs:
     first:
       runs-on: ubuntu-latest
       timeout-minutes: 15
       outputs:
         done: ${{ steps.get.outputs.done }}
       steps:
         - uses: actions/checkout@v4
         - id: get
           run: bash tools/jobs.sh
     again:
       needs: first
       if: needs.first.outputs.done != 'yes'
       runs-on: ubuntu-latest
       timeout-minutes: 15
       strategy:
         fail-fast: false
         max-parallel: 1
         matrix:
           turn: [2, 3, 4, 5]
       steps:
         - uses: actions/checkout@v4
         - run: bash tools/jobs.sh
           env:
             FRESH_HOURS: '1'
             LAST: ${{ matrix.turn == 5 && '1' || '' }}
   ```
5. **Actions** 탭 → **채용공고 모으기** → **Run workflow**를 누릅니다. 1~2분 뒤 실행 기록의 요약에 '토목이 적힌 공고 ○건을 저장했습니다'가 나오면 끝입니다. 그다음부터는 매일 알아서 돕니다.

알아 둘 것
- 공공데이터포털은 해외에 있는 GitHub 실행 서버의 접속을 막을 때가 있습니다. 그래서 하루 세 번, 한 번에 서버를 바꿔 가며 다섯 번까지 시도하고, 그날 이미 받았으면 건너뜁니다. 못 받은 날은 지난 목록을 그대로 두고 화면에 며칠 전 것인지 적습니다. 사흘 넘게 못 받으면 실패 메일이 옵니다.
- 저장소에 60일 동안 아무 변화가 없으면 GitHub이 자동 실행을 멈춥니다. Actions 탭에서 다시 켜면 됩니다.
- 목록은 `jobs-data` 가지의 `jobs.json`에 따로 저장됩니다(사이트 파일은 바뀌지 않음). 끄고 싶으면 Actions 탭에서 이 작업을 Disable 하세요.

### 검색에 나오게 하기 (처음 한 번만)
`guide/` 폴더의 글과 `sitemap.xml`은 `python3 tools/release.py`를 실행할 때 사이트 자료로 다시 만들어집니다. 직접 고치지 마세요.
- **구글:** [서치 콘솔](https://search.google.com/search-console)에서 속성 추가 → **URL 접두어**에 `https://llok024-oss.github.io/civil-navigator/` → HTML 파일로 확인을 골라 받은 파일을 저장소 맨 위에 올리고 확인 → Sitemaps에 `sitemap.xml` 제출.
- **네이버:** 서치어드바이저는 주소 뒤에 폴더가 붙은 사이트를 받지 않습니다. `llok024-oss.github.io`라는 저장소를 하나 더 만들어 그 맨 위에 네이버 확인 파일을 올리고 `https://llok024-oss.github.io`로 등록해야 합니다.

### 사이트 주소를 바꿨다면 (저장소 이름 변경 등)
- `index.html`에서 `https://llok024-oss.github.io/civil-navigator/`를 새 주소로 모두 바꾸고 `python3 tools/release.py`를 실행합니다. (공유 미리보기·대표 주소·글 모음)
- `js/config.js`의 `CN_JOBS_URL`도 새 저장소 이름으로 바꿉니다.
- `404.html`에서 `/civil-navigator/`를 새 경로로 바꿉니다. (잘못된 주소로 들어온 사람을 홈으로 보내는 페이지)

### 화면 글·기능
- 글과 화면 구성: `index.html`
- 기능: `js/app.js`(기본 기능) · `js/maldda.js`(말따먹기 학습 도구) · `js/calc.js`(계산문제) · `js/written.js`(필기 공식·계산과 이론) · `js/theory.js`(필기 이론 문제) · `js/tools.js`(전단력도·휨모멘트도, 도면 그림, 기술인 등급 계산, 용어 분야) · `js/today.js`(오늘의 공부·다시 온 사람의 첫 화면) · `js/guide.js`(목표별 안내·검색 바로 답·면접 말하기 연습·시험일까지 계획) · `js/jobs.js`(접수 중인 공고) · `js/nav.js`(목차·최근 본 화면) · `js/pwa.js`(설치·백업 알림·일정)
- 디자인: `css/app.css` · `css/site.css`

## 4. 자동 점검

저장소에 올릴 때마다 GitHub Actions(`.github/workflows/check.yml`)가 자동으로 확인합니다.
- 문항 데이터 형식, 버전 찍기와 글 모음을 다시 만들었는지, 채용공고 모으기
- 25개 화면과 글 34쪽이 오류 없이 열리는지
- 오늘의 공부가 하루 분량을 만들고 틀린 문제를 1·3·7일 뒤에 다시 내는지, 채용공고 목록이 없거나 오래됐을 때도 괜찮은지
- 모든 문항의 모범답안이 정답으로 채점되고 엉뚱한 답은 걸러지는지 (회차별 문구 포함)
- 계산문제 55개 유형과 필기 공식 106개가 정상 숫자를 만드는지, 필기 이론 622문항이 보기와 이유를 네 개씩 갖췄는지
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
js/                     app.js · today.js · guide.js · maldda.js · calc.js · written.js · theory.js · tools.js · jobs.js · nav.js · config.js · pwa.js
guide/ sitemap.xml      검색에서 찾는 글 모음 (build_pages.mjs가 자동 생성)
data/questions.json     말따먹기 문항 원본 (여기를 고치거나 엑셀로)
data/practical-db.js    ↑에서 자동 생성 (직접 고치지 않기)
data/schedule.js        다가오는 일정
fonts/ icons/           아이콘 글꼴 · 앱 아이콘 · 공유 미리보기 이미지
manifest.webmanifest    앱 설치 정보
sw.js                   오프라인 캐시 (release.py가 자동 갱신)
tools/                  build_data.py(문항 데이터) · build_pages.mjs(글 모음) · build_icons.py(아이콘) · release.py(버전 찍기) · fetch_jobs.py, jobs.sh(채용공고)
.github/workflows/      check.yml(자동 점검) · jobs.yml(채용공고 모으기)
tests/smoke.mjs         자동 점검
CHANGELOG.md            전체 변경 이력 (화면 아래에는 최근 것만)
```
