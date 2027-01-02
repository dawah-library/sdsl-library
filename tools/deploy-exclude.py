#!/usr/bin/env python3
"""يستبعد مسودات «بداية» غير المعتمدة وكتاب dvbidaya-l2 من حزمة النشر قبل رفعها (يُنقلها جانبًا ولا يحذفها من المستودع).
الاعتماد: درس يُنشر فقط إذا كان st='ok' في data/bidaya/index.json. الفشل في قراءة الفهرس يوقف النشر (فشل مغلقًا).
يُشغَّل من جذر الموقع داخل مهمة cf-deploy بعد البناء وقبل wrangler pages deploy؛ يكتب القائمة في /tmp/excluded.txt للفحص اللاحق."""
import json, os, shutil, sys
from pathlib import Path
OMIT = ('data/books/dvbidaya-l2.json', 'drive-inbox/dvbidaya-l2.json', 'prep-queue/dvbidaya-l2.json')
# كتاب «البداية» المستوى الثاني يدخل النشر إذا أُظهر في الفهرس (موافقة المدير ٢ يناير ٢٠٢٧)
if any(b.get('id') == 'dvbidaya-l2' and not b.get('hidden') for b in json.loads(Path('data/catalog.json').read_text(encoding='utf-8'))['books']):
    OMIT = OMIT[1:]
ASIDE = Path('/tmp/excluded-aside')
try:
    ix = json.loads(Path('data/bidaya/index.json').read_text(encoding='utf-8'))
    approved = {k for k, v in ix['lessons'].items() if isinstance(v, dict) and v.get('st') == 'ok'}
except Exception as e:
    print(f'::error::تعذر قراءة data/bidaya/index.json أو دروسه ({e}) — أُوقف النشر حتى لا تُنشر المسودات كلها')
    sys.exit(1)
moved = []
def aside(p):
    dst = ASIDE / p
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(p, dst)
    moved.append(p)
for pat in ('data/bidaya/src/*', 'data/bidaya/l/*'):
    for f in sorted(Path('.').glob(pat)):
        if not f.is_file():
            continue
        p = str(f)
        if pat.endswith('src/*') or f.stem not in approved:
            aside(p)
for p in OMIT:
    if Path(p).is_file():
        aside(p)
for f in [*sorted(Path('data/tafsir').glob('_*.json')), *sorted(Path('data/tafsir/loc').glob('*.json')), *sorted(Path('data/sharh').glob('_pend-*.json')), *sorted(Path('data/sharh').glob('_old-*.json'))]:  # فوائد لم تُراجع بعد (sharh-mashayikh.py)
    aside(str(f))
if not moved:
    print('::error::لم يُستبعد أي ملف رغم غياب دروس معتمدة — حالة غير متوقعة، أُوقف النشر')
    sys.exit(1)
# مسودات بوابة التشكيل وتقاريرها للتدقيق في المستودع، لا لخدمة الزائر من Pages.
drafts = Path('data/draft')
if drafts.exists() or drafts.is_symlink():
    if not drafts.is_dir() or drafts.is_symlink():
        sys.exit('::error::data/draft is not the expected directory; publication stopped')
    draft_files = sorted(str(f) for f in drafts.rglob('*') if f.is_file() or f.is_symlink())
    dst = ASIDE / drafts
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(drafts, dst)
    moved.extend(draft_files)
    if drafts.exists() or drafts.is_symlink():
        sys.exit('::error::data/draft remains in the publish tree')
# حزمة النشر تجاوزت حد Cloudflare Pages (٢٠ ألف ملف، ٢٧ ديسمبر): مجلدات التجهيز الداخلية
# (إعدادات الطابور ومصورات scan-inbox الخام) لا يقرؤها الزائر من النشر، فتُخرج من الحزمة مؤقتًا.
# data/tfedit (١ يناير): مسودات تفريغ غير منشورة — تُخرج من الحزمة، وغيابها يُفحص 404 بعد الرفع.
for d in ('prep-queue', 'scan-inbox', 'books-intake', 'data/tfedit', 'vols-hidden'):  # books-intake: حزم تسليم مُبين (ليست من خدمة الموقع)؛ سابقًا data/idx-ner: فهرس الأعلام المساعد (١٥٣٦ ملفًا) — يُعاد متى انتقل إلى R2
    dp = Path(d)
    if dp.is_dir():
        files = sorted(str(f) for f in dp.rglob('*') if f.is_file())
        dst = ASIDE / d
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(d, dst)
        moved.extend(files)
# ملفات عمل عامة لا يقرؤها الزائر من الاستضافة (٢٨ ديسمبر، لحد ٢٠ ألف ملف): مدخلات أدوات (idx-ner، fmt، quran-check)،
# وما تقرؤه الواجهة من المستودع مباشرة (alam في alam.js، proof في proof.js، hadith/dw في hadith.js). ليست سرية، فلا تدخل فحص الحجب ملفًا ملفًا
# (كان يطيل كل نشر دقائق). قبل إضافة مجلد هنا: تأكد أن الواجهة وapi لا يطلبانه من الموقع.
OPS = ('data/idx-ner', 'data/fmt', 'data/quran-check', 'data/alam', 'data/proof', 'data/hadith/dw')
light = 0
for d in OPS:
    if Path(d).is_dir():
        light += sum(1 for f in Path(d).rglob('*') if f.is_file())
        (ASIDE / d).parent.mkdir(parents=True, exist_ok=True)
        shutil.move(d, ASIDE / d)
        if Path(d).exists(): sys.exit(f'::error::{d} remains in the publish tree')
print(f'::notice::أُخرج من النشر {light} ملف عمل لا يقرؤه الزائر من الاستضافة')
# إثبات ما قبل الرفع: كل مسار حُسب للاستبعاد يجب أن يغيب فعلًا عن شجرة النشر، وإلا أُوقف النشر
leftover = [p for p in moved if Path(p).exists()]
if leftover:
    print(f'::error::بقيت {len(leftover)} مسارات كان يجب استبعادها: {leftover[:5]} — أُوقف النشر')
    sys.exit(1)
Path('/tmp/excluded.txt').write_text('\n'.join(moved) + '\n', encoding='utf-8')
print(f'::notice::استُبعد من النشر {len(moved)} ملفًا غير معتمد (دروس معتمدة تُنشر: {len(approved)})')
