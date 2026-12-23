#!/bin/bash
# اختبار tools/git-save.sh: لا يضيع ناتج مهمة إذا تغيّر سجل تشغيل متتبَّع (tools/aigw-state) ولم يُدرج في الحفظ،
# ولو عدّل main السجل نفسه، ولو تكرر الحفظ في التشغيلة الواحدة (٢٣ ديسمبر ٢٠٢٦: ضاع صفّ التفريغات أيامًا بهذا السبب).
set -u
SRC="$(cd "$(dirname "$0")" && pwd)"; T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
unset GITHUB_REF; export GIT_CONFIG_GLOBAL=/dev/null
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
fail() { echo "✗ $1"; exit 1; }
git init -q --bare -b main "$T/o.git"; git clone -q "$T/o.git" "$T/a" 2>/dev/null; cd "$T/a" || exit 1; git checkout -q -B main
mkdir -p tools/aigw-state data/out; cp "$SRC/git-save.sh" "$SRC/merge-json.py" tools/
echo '{"n":0}' > tools/aigw-state/log.jsonl; echo '{}' > data/out/0.json
git add -A; git commit -qm init; git push -q origin main; git clone -q "$T/o.git" "$T/b"
other() { (cd "$T/b" && git pull -q origin main && echo "{\"other\":$1}" >> tools/aigw-state/log.jsonl && echo "{\"o\":$1}" > "data/o$1.json" && git add -A && git commit -qm "other $1" && git push -q origin HEAD:main) || fail "تجهيز $1"; }
for i in 1 2 3; do
  other $i
  echo "{\"mine\":$i}" >> tools/aigw-state/log.jsonl; echo "{\"i\":$i}" > "data/out/$i.json"
  bash tools/git-save.sh "save $i" data/out >"$T/log" 2>&1 || { cat "$T/log"; fail "الحفظ $i أخفق"; }
  git --git-dir="$T/o.git" cat-file -e "main:data/out/$i.json" 2>/dev/null || { cat "$T/log"; fail "ضاع ناتج الحفظ $i"; }
done
for i in 1 2 3; do git --git-dir="$T/o.git" cat-file -e "main:data/o$i.json" || fail "ضاع إيداع غيرنا $i"; done
git --git-dir="$T/o.git" show main:tools/aigw-state/log.jsonl | grep -q '<<<<' && fail "علامات تعارض في السجل"
echo "✓ git-save: لا ضياع مع سجل متغير وحفظ متكرر"
