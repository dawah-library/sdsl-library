#!/usr/bin/env python3
"""حارس المهام: جدولة GitHub تفوّت كثيرًا من التشغيلات المجدولة (التذكير الساعي، والاستيراد اليومي…).
يقرأ مواعيد cron من ملفات المهام، ويحسب أطول فاصل متوقع بين تشغيلين، فإن مضى على آخر تشغيل للمهمة (بأي سبب)
أكثر من الفاصل ×١٫٥ (ونصف ساعة سماحًا) شغّلها يدويًا (workflow_dispatch). يعمل كل ٢٠ دقيقة وبعد كل نشر للموقع.
المفاتيح الموقوفة من «الإدارة ← الخدمات والمفاتيح» تحترمها كل مهمة بنفسها (وظيفة gate)، فلا يتجاوزها الحارس."""
import glob, json, os, re, subprocess, datetime
REPO = os.environ.get('GITHUB_REPOSITORY', 'dawah-library/sdsl-library'); ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {'watchdog.yml', 'turathio-batch.yml'}
def gemini_banned():
    """حظر Gemini يُقرأ من ملف الميزانية المركزي (data/gemini-budget.json) الذي نُقل إليه القرار (72210152)، لا من متغير بيئة؛ فقد كان شرط GEMINI_BAN_LIFTED البيئي يتخطى كل مهام Gemini دائمًا لأن المتغير لا يُضبط في الحارس أصلًا."""
    try: return bool(json.load(open(os.path.join(ROOT, 'data', 'gemini-budget.json'), encoding='utf-8')).get('ban', True))
    except Exception: return True
BAN = gemini_banned()
def manual_keys():
    try: return set(json.load(open(os.path.join(ROOT, 'data', 'manual-only.json'), encoding='utf-8')).get('keys', []))
    except Exception: return set()
MANUAL = manual_keys()  # «يدوي فقط» (PR 143): لا يشغّلها الحارس بدل المجدول، فذلك يخالف قرار صاحب الموقع
def gh(*a):
    r = subprocess.run(['gh', *a], capture_output=True, text=True); return r.stdout if r.returncode == 0 else ''
def gap_hours(crons):
    """أطول فاصل بين مواعيد اليوم (بالساعات) لمجموعة cron بسيطة."""
    if not crons: return None
    times = []
    for c in crons:
        m, h, dom, mon, dow = c.split()
        if dow != '*': return 24 * 7
        if h == '*': return 1
        if h.startswith('*/'): return int(h[2:])
        for hh in h.split(','): times.append(int(hh) + int(m) / 60)
    times.sort(); gaps = [b - a for a, b in zip(times, times[1:])] + [24 - times[-1] + times[0]]
    return max(gaps)
def last_due(crons, now, grace_min=75):
    """آخر موعد مجدول بسيط (دقيقة وساعة، وباقي الحقول *) مضى عليه أكثر من grace_min دقيقة؛ None إن لم يوجد أو كان الجدول معقدًا."""
    best = None
    for c in crons:
        try: m, h, dom, mon, dow = c.split()
        except ValueError: continue
        if (dom, mon, dow) != ('*', '*', '*') or not m.isdigit(): continue
        hs = list(range(0, 24, int(h[2:]))) if h.startswith('*/') else ([int(x) for x in h.split(',')] if all(x.isdigit() for x in h.split(',')) else None)
        if hs is None: continue
        for d in (0, 1):
            for hh in hs:
                t = (now - datetime.timedelta(days=d)).replace(hour=hh, minute=int(m), second=0, microsecond=0)
                if t <= now - datetime.timedelta(minutes=grace_min) and (best is None or t > best): best = t
    return best
# النشر على Cloudflare آلي دائمًا (طلب المدير ١٣ ديسمبر ٢٠٢٦): إن أُوقفت مهمة النشر يدويًّا أعادها الحارس ونشر آخر main فورًا.
# (أُوقفت ٦:٥٤ صباح ١٣ ديسمبر بلا سبب مدوَّن، فبقي الموقع الحي على إصدار قديم.)
CF_DEPLOY = 'cf-deploy.yml'
_st = gh('api', f'repos/{REPO}/actions/workflows/{CF_DEPLOY}', '-q', '.state').strip()
if _st and _st != 'active':
    subprocess.run(['gh', 'api', '-X', 'PUT', f'repos/{REPO}/actions/workflows/{CF_DEPLOY}/enable'])
    subprocess.run(['gh', 'workflow', 'run', CF_DEPLOY, '-R', REPO, '--ref', 'main'])
    print(f'أُعيد تفعيل {CF_DEPLOY} (كانت {_st}) ونُشر آخر main')
now = datetime.datetime.now(datetime.timezone.utc); fired = []
for f in sorted(glob.glob(os.path.join(ROOT, '.github', 'workflows', '*.yml'))):
    name = os.path.basename(f); src = open(f, encoding='utf-8').read()
    if name in SKIP or 'workflow_dispatch' not in src: continue
    if 'GEMINI_API_KEY' in src and BAN: continue  # حظر Gemini (63169125): لا يُشغَّل بالحارس أي سير يستعمل مفتاحه حتى يُرفع الحظر رسميًا
    if MANUAL & set(re.findall(r'"\$j"\s+(\w+)', src) + re.findall(r'guard\("(\w+)"', src)): continue
    crons = re.findall(r'cron:\s*"([^"]+)"', src); g = gap_hours(crons)
    if not g: continue
    j = gh('api', f'repos/{REPO}/actions/workflows/{name}/runs?per_page=1', '-q', '.workflow_runs[0] | [.created_at, .status] | @tsv').strip()
    if not j: continue
    t, status = j.split('\t')
    if status in ('queued', 'in_progress', 'pending', 'waiting', 'requested'): continue
    age = (now - datetime.datetime.fromisoformat(t.replace('Z', '+00:00'))).total_seconds() / 3600
    tt = datetime.datetime.fromisoformat(t.replace('Z', '+00:00')); due = last_due(crons, now)
    missed = bool(due and tt < due - datetime.timedelta(minutes=5))  # فاتها موعد مجدول مضى عليه أكثر من ٧٥ دقيقة (جدولة GitHub قد تتأخر ساعة أو أكثر)
    if age > g * 1.5 + 0.5 or missed:
        (os.environ.get('DRY') or gh('workflow', 'run', name, '-R', REPO, '--ref', 'main')); fired.append(f'{name} (آخر تشغيل قبل {age:.1f} ساعة، والمتوقع كل {g:g}' + ('، فاتها موعد مجدول' if missed else '') + ')')
print('شُغّل:' if fired else 'كل المهام في مواعيدها.', *fired, sep='\n')
# مهام لا يعمل الموقع بدونها: إن عُطّلت يدويًّا يُنبَّه في كل دورة حتى تُعاد (عُطّل النشر يومًا دون أن يُلاحَظ، ١٣ ديسمبر ٢٠٢٦)
ESSENTIAL = {'cf-deploy.yml': 'النشر على الموقع'}
for wf, label in ESSENTIAL.items():
    st = gh('api', f'repos/{REPO}/actions/workflows/{wf}', '-q', '.state').strip()
    if st and st != 'active':
        print(f'::error::مهمة «{label}» ({wf}) حالتها {st}: ما يُدمج في main لا يصل إلى الموقع. أعد تفعيلها من GitHub ← Actions، أو بالأمر: gh workflow enable {wf}')
