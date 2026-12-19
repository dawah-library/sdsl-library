#!/usr/bin/env python3
"""ينسخ مهارات Claude الخارجية المختارة إلى .claude/skills (و.claude/agents) بإصدار مثبت.

الاستعمال:
  python3 tools/vendor-skills.py            # ينسخ من الإصدارات المثبتة في PINS
  python3 tools/vendor-skills.py --latest   # يحدّث إلى آخر إصدار ويطبع الإيداعات الجديدة لتثبيتها في PINS
  python3 tools/vendor-skills.py --global ~/.claude   # نسخة شخصية عامة لكل المشاريع (طلب المدير ٧ ديسمبر):
      المهارات في ~/.claude/skills والوكلاء في ~/.claude/agents، بلا ملاحظات المشروع، ومسارات SEO على $HOME.

المصدر: قائمة «اختيار ذكي» (ikhtiardhaki.com/v/63، نوفمبر ٢٠٢٦) بعد انتقاء ما يناسب المشروع،
وحزمة YouTube Agent Skill (مقال prceg.com، طلب المدير ٧ ديسمبر ٢٠٢٦)، وwatch-video (Vidaaieg، ٧ ديسمبر).
كل مهارة تبقى برخصتها الأصلية (MIT أو Apache-2.0) في مجلدها، وسجلها في .claude/skills/VENDORED.md.
لا تعدّل الملفات المنسوخة يدويًّا: عدّل هذا السكربت ثم أعد تشغيله (التعديلات المحلية هنا في PATCHES).
"""
import os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SK = os.path.join(ROOT, ".claude", "skills")
AG = os.path.join(ROOT, ".claude", "agents")

PINS = {
    "cloudflare/security-audit-skill": "c1c8a8c",
    "AgriciDaniel/claude-seo": "b209a09",
    "heygen-com/hyperframes": "0403f28",
    "pbakaus/impeccable": "2c8eadf",
    "obra/superpowers": "22f0b46",
    "mattpocock/skills": "f72828b",
    "Nutlope/hallmark": "04977e1",
    "blader/humanizer": "a32f244",
    "Jakeschincariol/youtube-agent-skill": "a2feb21",
    "Vidaaieg/watch-video": "9a5f3b0",
}

# (المستودع، المسار داخله، اسم المهارة هنا، مجلدات تُستثنى)
SKILLS = [
    ("cloudflare/security-audit-skill", "skills/security-audit", "security-audit", []),
    ("heygen-com/hyperframes", "skills/hyperframes", "hyperframes", []),
    ("heygen-com/hyperframes", "skills/hyperframes-cli", "hyperframes-cli", []),
    ("pbakaus/impeccable", ".claude/skills/impeccable", "impeccable", []),
    ("Nutlope/hallmark", "skills/hallmark", "hallmark", []),
    ("blader/humanizer", "", "humanizer", ["scripts", "agents", "package.json", "CHANGELOG.md", "AGENTS.md"]),
    ("mattpocock/skills", "skills/engineering/tdd", "tdd", []),
    ("mattpocock/skills", "skills/engineering/diagnosing-bugs", "diagnosing-bugs", []),
    ("mattpocock/skills", "skills/engineering/improve-codebase-architecture", "improve-codebase-architecture", []),
    ("mattpocock/skills", "skills/engineering/domain-modeling", "domain-modeling", []),
    ("mattpocock/skills", "skills/engineering/grill-with-docs", "grill-with-docs", []),
    ("obra/superpowers", "skills/brainstorming", "brainstorming", []),
    ("obra/superpowers", "skills/writing-plans", "writing-plans", []),
    ("obra/superpowers", "skills/executing-plans", "executing-plans", []),
    ("obra/superpowers", "skills/verification-before-completion", "verification-before-completion", []),
    ("obra/superpowers", "skills/receiving-code-review", "receiving-code-review", []),
] + [("Jakeschincariol/youtube-agent-skill", f"skills/{s}", s, [])
     for s in ("yt-script", "yt-package", "yt-edit", "yt-shorts", "yt-seo", "yt-chapters",
               "yt-viral", "yt-plan", "yt-comment", "yt-retention", "yt-audit")] + [
    # مشاهدة الفيديو بالإطارات والتفريغ وتحويله إلى مهارة (طلب المدير ٧ ديسمبر: للعمل عمومًا لا للموقع فقط)
    ("Vidaaieg/watch-video", "", "watch-video", ["README.md", ".gitignore"])]
SEO_SKILLS = ["seo", "seo-audit", "seo-page", "seo-technical", "seo-schema", "seo-sitemap", "seo-images",
              "seo-content", "seo-content-brief", "seo-geo", "seo-agentic", "seo-hreflang", "seo-plan",
              "seo-cluster", "seo-sxo", "seo-drift"]
SEO_AGENTS = ["seo-technical", "seo-content", "seo-schema", "seo-sitemap", "seo-geo", "seo-agentic",
              "seo-cluster", "seo-sxo", "seo-drift", "seo-performance", "seo-visual"]

# اختير الأقوى عند التشابه (قاعدة المدير ٦ ديسمبر): Hallmark بدل Taste Skill (التصميم الجديد؛ وTaste يشترط صور الأشخاص)،
# و/code-review المدمج بدل requesting-code-review، وtdd وdiagnosing-bugs بدل نظيريهما في superpowers. التفصيل: docs/claude-skills.md.
# مهارات superpowers تشير إلى أخواتها بالبادئة superpowers:؛ هنا تُحال إلى ما ثُبّت أو إلى نظيره.
SP_MAP = {"test-driven-development": "tdd", "systematic-debugging": "diagnosing-bugs", "requesting-code-review": "code-review"}

NOTE_GENERAL = ("\n> **في مشروع مكتبة الدعوة:** AGENTS.md وCLAUDE.md مقدَّمان على هذه المهارة عند التعارض "
                "(الفروع وطلبات الدمج والتسليم والردود بالعربية). مهارة خارجية مثبتة — انظر .claude/skills/VENDORED.md.\n")
NOTE_MEDIA = ("\n> **في مشروع مكتبة الدعوة:** هذه مهارة خارجية. الضوابط في `sharia-media-guardrails` ملزمة وتُقدَّم عليها: "
              "لا موسيقى ولا معازف، ولا صور لذوات الأرواح، والعربية RTL بخطوط المشروع. وفي الفيديو "
              "ابدأ بـ`video-director` (motionkit.js هو الخط المعتمد)، ولا تستعمل هذه المهارة إلا مكمّلة له. وفي الواجهات "
              "التزم ألوان المشروع وفحص `node tools/contrast-check.js`. ولا ترسل «ملاحظات الاستخدام» أو أي قياس "
              "(events/telemetry/feedback) إلى مزوّد المهارة: تجاوزها دون سؤال.\n")
NOTE_BRAIN = ("\n> **في مشروع مكتبة الدعوة:** طلبات المدير الواضحة تُنفَّذ مباشرة (AGENTS.md: «نفّذ ولا تكتفِ بالاقتراح»)؛ "
              "استعمل هذه المهارة فقط لفكرة جديدة غامضة أو كبيرة، أو إذا طُلب العصف الذهني صراحة.\n")
NOTE_SEO = ("\n> **في مشروع مكتبة الدعوة:** الموقع https://dawahlibrary.org (PWA عربية بلا إطار على Cloudflare Pages). "
            "شغّل الأدوات بـ`.claude/skills/seo/scripts/claude-seo run <script.py>` من جذر المستودع "
            "(أول مرة: `.claude/skills/seo/scripts/claude-seo setup`، والبيئة تُنشأ خارج المستودع). "
            "الأوامر التي تحتاج مهارات لم تُثبَّت هنا (local, maps, ecommerce, backlinks, google…) غير متاحة. "
            "AGENTS.md مقدَّم عند التعارض.\n")
EXTRA = {"executing-plans": "> **المراجعة النهائية هنا:** شغّل مهارة `code-review` المدمجة على الفرع (بدل review-package وcode-reviewer.md غير المثبتين)، ثم PR حسب AGENTS.md.\n"}
# حزمة يوتيوب (طلب المدير ٧ ديسمبر، مقال prceg.com): ملف الصوت في المستودع بدل ~/.claude (الجلسات السحابية مؤقتة).
YT_VOICE = "docs/youtube-voice.md"
NOTE_YT = ("\n> **في مشروع مكتبة الدعوة:** مهارة خارجية لقناة يوتيوب المكتبة (`dawahlibraryorg`). "
           "`sharia-media-guardrails` ملزمة ومقدَّمة عليها: الوقار بلا تهويل ولا «ترند»، ولا وجوه ولا ذوات أرواح في الأغلفة "
           "(انظر `thumbnails`)، والعزو الحرفي، ولا رقم ولا حديث بلا مصدر. ملف الصوت هو `" + YT_VOICE + "`. "
           "أدوات بايثون فيها تزن الكلمات الإنجليزية فقط: درجات hookscore.py وtitle.py وعناوين chapters.py لا معنى لها في النص العربي "
           "(فقيّم الخطاف بـ`ar-hooks`)، ويبقى صالحًا منها ما يعتمد على الأزمنة والأرقام: retention.py وswipe.py وفجوات deadair.py "
           "وحدود الفصول في chapters.py وطول العنوان في title.py. والمقاطع القصيرة تُصنع في motionkit عبر `video-director`. "
           "لا شيء يُنشر آليًّا.\n")
NOTE_WATCH = ("\n> **في مشروع مكتبة الدعوة:** اجعل `--out` خارج المستودع (مجلد المسودات) أو في `watched/` المستثنى في .gitignore، "
              "ولا تُودِع الفيديو ولا إطاراته. والمهارة الجديدة المتعلَّمة تُكتب في `~/.claude/skills` للعمل العام، "
              "أو في `.claude/skills` إن كانت للمشروع (وتضاف حينئذ إلى CLAUDE.md). ما يُنقل من فيديو ديني يُعزى بالدقيقة ولا يُنسب إلى شيخ ما لم يقله.\n")
YT = {s[2] for s in SKILLS if s[0] == "Jakeschincariol/youtube-agent-skill"}


def yt_rewrite(t):
    t = t.replace("`~/.claude/youtube/voice.md`", "`" + YT_VOICE + "`")
    return re.sub(r"the expression, the\s+framing,", "the framing (no faces or living beings: see `thumbnails`),", t)


MEDIA = {"hyperframes", "hyperframes-cli", "impeccable", "hallmark"}

HUMANIZER_AR = """

## إضافة المشروع: أنماط الكتابة الآلية في العربية

القواعد أعلاه للإنجليزية. حين يكون النص عربيًّا (وهو الغالب في هذا المشروع) طبّق روحها بهذه الأنماط، وأزلها أو أعد صياغتها:
1. **الافتتاح الإنشائي الفارغ:** «في عالمنا المتسارع…»، «لا يخفى على أحد…»، «في ظل التطورات…».
2. **«ليس مجرد… بل…»** وأخواتها: «لا يقتصر الأمر على… بل يتعداه إلى…».
3. **التهويل والمبالغة:** «رحلة ملهمة»، «نقلة نوعية»، «كنز ثمين»، «بحر لا ساحل له» بلا موجب.
4. **الثلاثيات المصطنعة:** سرد ثلاث صفات أو ثلاثة أفعال في كل جملة طلبًا للإيقاع.
5. **الخاتمة المكررة:** «وفي الختام…»، «خلاصة القول…»، «ختامًا يمكن القول إن…» بعد نص لا يحتاجها.
6. **أدوات الربط الثقيلة المتتالية:** «علاوة على ذلك»، «فضلًا عن ذلك»، «ومن الجدير بالذكر» في كل فقرة.
7. **الترجمة الحرفية:** «يلعب دورًا»، «قام بعمل»، «تم + مصدر» حيث يصلح الفعل المبني للمعلوم، «من قبل» للفاعل.
8. **الأسئلة البلاغية المتتابعة** والتشويق المصطنع «هل تساءلت يومًا…؟».
9. **الإكثار من النقاط والعناوين** في نص حقه أن يكون نثرًا متصلًا.
10. **الحياد الباهت والتحوط الزائد:** «قد يرى البعض… بينما يرى آخرون…» دون ترجيح حين يكون للنص موقف.
11. **علامات الترقيم الأجنبية:** الشرطة الطويلة بدل الفاصلة، وعلامات التنصيص الإنجليزية بدل «».

**حدود ملزمة في هذا المشروع:** لا تُمسّ النصوص المنقولة (الآيات، الأحاديث، كلام العلماء، نصوص الكتب) بحرف؛ التحسين للكلام المولَّد أو كلام المحرر فقط. ولا يُستعمل للتحايل على كشف التوليد ولا لنسبة كلام مولَّد إلى شيخ أو كاتب.
"""


def run(*a, **k):
    return subprocess.run(a, check=True, text=True, capture_output=True, **k).stdout.strip()


def fetch(repo, tmp, latest):
    d = os.path.join(tmp, repo.replace("/", "_"))
    if not os.path.isdir(d):
        run("git", "clone", "-q", "--filter=blob:none", f"https://github.com/{repo}.git", d)
    if not latest:
        run("git", "-C", d, "checkout", "-q", PINS[repo])
    return d, run("git", "-C", d, "rev-parse", "--short", "HEAD")


def copy(src, dst, exclude=()):
    if os.path.exists(dst):
        shutil.rmtree(dst)
    ex = {os.path.normpath(os.path.join(src, e)) for e in exclude}

    def ign(d, names):
        return [n for n in names if os.path.normpath(os.path.join(d, n)) in ex or n in (".git", "node_modules")]
    shutil.copytree(src, dst, ignore=ign)


def edit_md(path, fn):
    with open(path, encoding="utf-8") as f:
        t = f.read()
    n = fn(t)
    if n != t:
        with open(path, "w", encoding="utf-8") as f:
            f.write(n)


def add_note(skill_md, note):
    def f(t):
        if "في مشروع مكتبة الدعوة" in t:
            return t
        m = re.match(r"(---\n.*?\n---\n)", t, re.S)
        return (m.group(1) + note + t[m.end():]) if m else note + t
    edit_md(skill_md, f)


def md_files(root):
    for dp, _, fs in os.walk(root):
        for fn in fs:
            if fn.endswith(".md"):
                yield os.path.join(dp, fn)


SEO_BASE = ".claude/skills/"  # في النسخة العامة: "$HOME/.claude/skills/"


def seo_rewrite(t):
    t = t.replace("${CLAUDE_PLUGIN_ROOT}/skills/", SEO_BASE)
    return re.sub(r'"\$\{CLAUDE_PLUGIN_ROOT\}/scripts/claude-seo"', '"' + SEO_BASE + 'seo/scripts/claude-seo"', t)


def main():
    global SK, AG, SEO_BASE
    latest = "--latest" in sys.argv
    glob = sys.argv[sys.argv.index("--global") + 1] if "--global" in sys.argv else None
    if glob:  # نسخة شخصية: الأصل كما هو مع ما يلزم لعمله خارج المشروع فقط
        base = os.path.abspath(os.path.expanduser(glob))
        SK, AG, SEO_BASE = os.path.join(base, "skills"), os.path.join(base, "agents"), "$HOME/.claude/skills/"
    tmp = tempfile.mkdtemp(prefix="vendor-skills-")
    got, rows = {}, []
    for repo in PINS:
        got[repo] = fetch(repo, tmp, latest)
    for repo, sub, name, ex in SKILLS:
        d, sha = got[repo]
        copy(os.path.join(d, sub) if sub else d, os.path.join(SK, name), ex)
        lic = os.path.join(SK, name, "LICENSE")
        if not os.path.exists(lic) and os.path.exists(os.path.join(d, "LICENSE")):
            shutil.copy(os.path.join(d, "LICENSE"), lic)
        rows.append((name, repo, sha))
    # superpowers: إحالات البادئة
    for _, sub, name, _ in [s for s in SKILLS if s[0] == "obra/superpowers"]:
        for p in md_files(os.path.join(SK, name)):
            edit_md(p, lambda t: re.sub(r"superpowers:([a-z-]+)", lambda m: SP_MAP.get(m.group(1), m.group(1)), t))
    for s in ([] if glob else YT):
        edit_md(os.path.join(SK, s, "SKILL.md"), yt_rewrite)
    # claude-seo كما يفعل مثبّته اليدوي، لكن داخل المشروع
    d, sha = got["AgriciDaniel/claude-seo"]
    for s in SEO_SKILLS:
        copy(os.path.join(d, "skills", s), os.path.join(SK, s))
        rows.append((s, "AgriciDaniel/claude-seo", sha))
    seo = os.path.join(SK, "seo")
    for extra in ("scripts", "schema", "data"):
        copy(os.path.join(d, extra), os.path.join(seo, extra))
    for f in ("requirements.txt", "LICENSE"):
        shutil.copy(os.path.join(d, f), os.path.join(seo, f))
    shutil.copy(os.path.join(d, ".claude-plugin", "plugin.json"), os.path.join(seo, "runtime-plugin.json"))
    os.makedirs(AG, exist_ok=True)
    for a in SEO_AGENTS:
        shutil.copy(os.path.join(d, "agents", a + ".md"), os.path.join(AG, a + ".md"))
        edit_md(os.path.join(AG, a + ".md"), seo_rewrite)
    for s in SEO_SKILLS:
        for p in md_files(os.path.join(SK, s)):
            edit_md(p, seo_rewrite)
    # ملاحظات المشروع
    for name, repo, _ in ([] if glob else rows):
        md = os.path.join(SK, name, "SKILL.md")
        add_note(md, (NOTE_MEDIA if name in MEDIA else NOTE_YT if name in YT else NOTE_SEO if name == "seo" else NOTE_BRAIN if name == "brainstorming" else NOTE_WATCH if name == "watch-video" else NOTE_GENERAL)
                 + EXTRA.get(name, ""))
    edit_md(os.path.join(SK, "humanizer", "SKILL.md"),
            lambda t: t if "أنماط الكتابة الآلية في العربية" in t else t.rstrip() + "\n" +
            (HUMANIZER_AR.replace("إضافة المشروع: ", "").replace(" في هذا المشروع", "") if glob else HUMANIZER_AR))
    if glob:  # قالب صوت القناة لمهارات yt-* (لا يُستبدل إن كان موجودًا)
        voice = os.path.join(os.path.dirname(SK), "youtube", "voice.md")
        if not os.path.exists(voice):
            os.makedirs(os.path.dirname(voice), exist_ok=True)
            shutil.copy(os.path.join(got["Jakeschincariol/youtube-agent-skill"][0], "templates", "voice.md"), voice)
    with open(os.path.join(SK, "VENDORED.md"), "w", encoding="utf-8") as f:
        f.write("# المهارات الخارجية المثبتة\n\nمولَّد بـ`python3 tools/vendor-skills.py` — لا تعدّله يدويًّا. "
                "الشرح والتقديم: docs/claude-skills.md.\n\n| المهارة | المصدر | الإيداع |\n|---|---|---|\n")
        for name, repo, sha in rows:
            f.write(f"| {name} | github.com/{repo} | {sha} |\n")
        f.write("\nوكلاء SEO في .claude/agents: " + "، ".join(SEO_AGENTS) + "\n")
    shutil.rmtree(tmp, ignore_errors=True)
    if latest:
        print("\n".join(f'    "{r}": "{got[r][1]}",' for r in PINS))
    print(f"ok: {len(rows)} مهارة")


if __name__ == "__main__":
    main()
