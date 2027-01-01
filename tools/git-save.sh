#!/bin/bash
# حفظ نتائج مهام GitHub Actions في المستودع مع حل التعارض تلقائيًا إن عدّل أحد الملفات نفسها في الوقت ذاته.
# الاستخدام: bash tools/git-save.sh "رسالة الحفظ" مسار1 مسار2 ...
msg="$1"; shift
# لا يحفظ في main إلا تشغيل على main: تشغيل فرع (طلب دمج أو فرع وكيل) كان يرفع إيداعات الفرع نفسها إلى main
if [ -n "${GITHUB_REF:-}" ] && [ "${GITHUB_REF}" != "refs/heads/main" ] && [ "${GIT_SAVE_ANY_BRANCH:-}" != "1" ]; then echo "تشغيل على ${GITHUB_REF}: لا يُحفظ في main"; exit 0; fi
# ملف واجهة مضغوط (نسخة الموقع المنشورة) لا يُكتب فوق أصله المقروء (ق-٨٥)
case " $* " in *.js\ *) if [ -f tools/check-readable.py ]; then python3 tools/check-readable.py || exit 1; fi;; esac
git config user.name "sdsl-bot"; git config user.email "sdsl-bot@users.noreply.github.com"; git config core.quotepath off
# بقايا تعارض من استرجاع autostash (ملف تشغيل غير محفوظ عدّله main أيضًا، كسجل tools/aigw-state) تترك الفهرس «غير مدموج»
# فتفشل كل محاولة تالية بـ«Cannot autostash» ويضيع ناتج التشغيل (١٢ ديسمبر)؛ فتُعاد هذه الملفات إلى نسخة الإيداع، ونسختها المحلية باقية في stash.
# وتُنظَّف قبل الإيداع وبعد الرفع أيضًا (٢٣ ديسمبر): الحفظ الثاني في التشغيلة نفسها كان يفشل إيداعه ويُطبع «حُفظ» وقد ضاع الناتج.
clean_unmerged() {
  git status | grep -q "rebase in progress" && return 0
  git -c core.quotepath=off diff -z --name-only --diff-filter=U | while IFS= read -r -d '' f; do
    git checkout -q HEAD -- "$f" 2>/dev/null || { git rm -q --cached -- "$f" >/dev/null 2>&1; rm -f -- "$f"; }
  done
}
clean_unmerged
for p in "$@" data/usage; do [ -e "$p" ] && git add -A "$p"; done
git diff --cached --quiet && { echo "لا تغييرات"; exit 0; }
git commit -q -m "$msg" || { echo "تعذر الإيداع"; exit 1; }
for i in 1 2 3 4 5 6; do
  clean_unmerged
  git fetch -q origin main
  # ملف غير متتبع هنا صار متتبعًا في main أثناء التشغيل (عدّاد tools/aigw-state، ٧ ديسمبر) يُفشل rebase لأن autostash لا يشمل غير المتتبع؛ فيُضمّ إلى إيداعنا ويُدمج تعارضه كسائر الملفات
  ov=$(git ls-files -z --others --exclude-standard | while IFS= read -r -d '' f; do git cat-file -e "origin/main:$f" 2>/dev/null && printf '%s\0' "$f"; done | xargs -0 -r printf '%s\n')
  if [ -n "$ov" ]; then printf '%s\n' "$ov" | while IFS= read -r f; do git add -- "$f"; done; git commit -q --amend --no-edit; fi
  # --autostash: تغييرات غير مُدرجة خارج المسارات المحفوظة (ملفات تشغيل) كانت تُفشل rebase فيضيع ناتج التشغيل كله (٢ ديسمبر: تفريغ ٥٥ دقيقة)
  if git rebase -q --autostash origin/main; then git push -q origin HEAD:main && { clean_unmerged; echo "حُفظ"; exit 0; }; sleep 3; continue; fi
  # أسماء الملفات العربية تُطبع مقتبسة بأرقام ثمانية ما لم يُعطَّل quotepath، فكانت git add تفشل ودارت الحلقة بلا نهاية (٢٨ نوفمبر ٢٠٢٦)؛ لذا -z وquotepath=off وسقف للمحاولات
  n=0
  while git status | grep -q "rebase in progress"; do
    n=$((n+1)); [ $n -gt 40 ] && { echo "تجاوز سقف محاولات دمج التعارض"; git rebase --abort >/dev/null 2>&1; break; }
    git -c core.quotepath=off diff -z --name-only --diff-filter=U | while IFS= read -r -d '' f; do
      # تعارض حذف/تعديل: إن حذفه إيداعنا فلا «نسخة لنا» فيُحذف، وإلا تُدمج أو تؤخذ نسختنا
      if ! git cat-file -e ":3:$f" 2>/dev/null; then git rm -q --cached -- "$f" >/dev/null 2>&1; rm -f -- "$f"; continue; fi
      case "$f" in *.json) python3 tools/merge-json.py "$f" || git checkout --theirs -- "$f" ;; *) git checkout --theirs -- "$f" ;; esac
      git add -- "$f"
    done
    GIT_EDITOR=true git rebase --continue >/dev/null 2>&1 || { git diff -z --name-only --diff-filter=U | grep -qz . || { git rebase --skip >/dev/null 2>&1 || break; }; }
  done
  git push -q origin HEAD:main && { clean_unmerged; echo "حُفظ بعد دمج التعارض"; exit 0; }
  sleep 5
done
echo "تعذر الحفظ"; exit 1
