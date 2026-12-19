#!/usr/bin/env python3
"""يبني حزمة «personal-skills» لرفعها في حساب Claude، فتعمل المهارات في كل عمل لا في المكتبة وحدها (طلب المدير ٧ ديسمبر ٢٠٢٦).

الاستعمال:
  python3 tools/personal-plugin.py [المخرج.zip]     # الافتراضي dist/personal-skills.zip (مستثنى من git)

ما فيها:
- المهارات الخارجية من tools/vendor-skills.py --global (بلا ملاحظات المشروع، ومسارات SEO على $HOME).
- مهارات الفيديو العربية التي كُتبت للمشروع، مع ملاحظة «خارج المكتبة» في رأس كل منها.
ما لا يدخلها:
- production-types: وصفات استوديو الموقع نفسه، فلا معنى لها خارجه.
- watch-video: مرفوعة في الحساب مهارة مستقلة، فلا تُكرَّر.
الرفع يدوي من المدير: claude.ai ← الإعدادات ← Capabilities ← Skills/Plugins ← رفع الملف (يحل محل personal-skills السابقة).
"""
import json, os, shutil, subprocess, sys, tempfile, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SK = os.path.join(ROOT, ".claude", "skills")
NAME, VERSION = "personal-skills", "1.1.0"
SKIP_GLOBAL = {"watch-video"}
PROJECT = ["sharia-media-guardrails", "video-director", "ar-hooks", "ar-scriptwriting", "ar-kinetic-typography",
           "captions-ar", "color-palettes", "ffmpeg-recipes", "montage-pacing", "motion-design", "platform-formats",
           "sound-design-halal", "thumbnails", "video-qa"]
NOTE = ("\n> **خارج مشروع مكتبة الدعوة:** هذه المهارة كُتبت للمكتبة، ومبادئها عامة. ما فيها عن `motionkit.js` و`tools/` "
        "والاستوديو وأنماط المكتبة خاص بمستودعها؛ وفي غيره طبّق المبادئ بأدوات العمل الحاضر، وللتصيير من HTML استعمل `hyperframes`. "
        "والضوابط في `sharia-media-guardrails` ملزمة في كل محتوى مرئي أو صوتي.\n")


def add_note(path):
    t = open(path, encoding="utf-8").read()
    if "خارج مشروع مكتبة الدعوة" in t:
        return
    end = t.index("\n---", 3) + 4  # بعد الترويسة
    open(path, "w", encoding="utf-8").write(t[:end] + "\n" + NOTE + t[end:])


def main():
    out = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "dist", "personal-skills.zip"))
    tmp = tempfile.mkdtemp(prefix="personal-plugin-")
    p = os.path.join(tmp, NAME)
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "vendor-skills.py"), "--global", p], check=True)
    shutil.rmtree(os.path.join(p, "youtube"), ignore_errors=True)  # قالب الصوت يُنشأ في ~/.claude عند أول استعمال
    shutil.move(os.path.join(p, "skills", "VENDORED.md"), os.path.join(p, "VENDORED.md"))
    for s in SKIP_GLOBAL:
        shutil.rmtree(os.path.join(p, "skills", s), ignore_errors=True)
    for s in PROJECT:
        shutil.copytree(os.path.join(SK, s), os.path.join(p, "skills", s))
        add_note(os.path.join(p, "skills", s, "SKILL.md"))
    n = len([d for d in os.listdir(os.path.join(p, "skills")) if os.path.isdir(os.path.join(p, "skills", d))])
    os.makedirs(os.path.join(p, ".claude-plugin"), exist_ok=True)
    json.dump({"name": NAME, "version": VERSION, "license": "MIT and Apache-2.0 (per skill folder)",
               "description": f"{n} skills: YouTube (11), Arabic short-video craft (14, no music, no living beings), "
                              "coding method (TDD, debugging, plans, verification), design (impeccable, hallmark), "
                              "SEO (16 + agents), security audit, HyperFrames video, humanizer with Arabic patterns."},
              open(os.path.join(p, ".claude-plugin", "plugin.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if os.path.exists(out):
        os.remove(out)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for d, _, fs in os.walk(p):
            for f in fs:
                if "__pycache__" in d or f.endswith(".pyc"):
                    continue
                full = os.path.join(d, f)
                z.write(full, os.path.relpath(full, tmp))
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"ok: {n} مهارة -> {out} ({os.path.getsize(out) // 1024} KB)")


if __name__ == "__main__":
    main()
