#!/usr/bin/env bash
# 채용공고 목록을 받아 jobs-data 가지에 jobs.json 하나로 올림 (.github/workflows/jobs.yml이 실행)
#   FRESH_HOURS  이 시간 안에 받은 목록이 있으면 건너뜀    LAST=1  마지막 시도 (오래 못 받았으면 실패로 알림)
set -euo pipefail
work=$(mktemp -d); mkdir "$work/new"
if git fetch -q --depth 1 origin jobs-data 2>/dev/null; then git show FETCH_HEAD:jobs.json > "$work/prev.json" 2>/dev/null || true; fi
python3 tools/fetch_jobs.py "$work/new/jobs.json" --prev "$work/prev.json" --fresh "${FRESH_HOURS:-0}" ${LAST:+--last}
[ -s "$work/new/jobs.json" ] || exit 0
cd "$work/new"
git init -q -b jobs-data
git add jobs.json
git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit -qm "채용공고 $(TZ=Asia/Seoul date '+%F %H:%M')"
git push -qf "${PUSH_URL:-https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git}" jobs-data
echo 'jobs-data 가지에 올렸습니다.'
