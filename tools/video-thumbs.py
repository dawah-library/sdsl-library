#!/usr/bin/env python3
"""أغلفة مصغّرة مصمّمة لكل فيديو في «مرئيات الموقع» (توجيه المستخدم ٣ ديسمبر ٢٠٢٦): بمستوى صور يوتيوب الترويجية،
بهوية الموقع (خامة خضراء/ذهبية، شعار، عنوان بخط أميري، شارة المدة)، وتُرفع بجانب الفيديو في إصداره video-<كتاب> باسم <الملف>.jpg
ويُسجَّل اسمها في خانة th بسجل data/video/_list.json. THUMBS_ONLY=<كتاب> لكتاب بعينه، THUMBS_FORCE=1 لإعادة الكل.
يحتاج: pip install pillow arabic-reshaper python-bidi، وffmpeg، وخط Amiri-Bold.ttf (يُنزَّل تلقائيًّا، رخصة OFL)."""
import json, os, re, subprocess, sys, tempfile, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIST = os.path.join(ROOT, "data", "video", "_list.json")
REPO = os.environ.get("GITHUB_REPOSITORY", "dawah-library/sdsl-library")
FONT = os.path.join(ROOT, ".thumbs-font.ttf")
FONT_URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/amiri/Amiri-Bold.ttf"
GOLD = (217, 164, 65, 255); GREEN = (15, 61, 51, 255)
ARD = "٠١٢٣٤٥٦٧٨٩"


def ard(n):
    return "".join(ARD[int(c)] if c.isdigit() else c for c in str(n))


def dur(s):
    s = int(round(s or 0)); return ard("%d:%02d" % (s // 60, s % 60))


def frame(vid, at, out):
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(at), "-i", vid, "-frames:v", "1", "-q:v", "2", out], check=True)


def compose(img, out, title, secs, aspect):
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
    RAQM = ImageFont.Layout.RAQM  # المحرك يشكّل ويُبدّل الاتجاه بنفسه: يُمرَّر النص المنطقي كما هو
    W, H = {"16:9": (1280, 720), "1:1": (1080, 1080)}.get(aspect, (720, 1280))
    im = Image.open(img).convert("RGB")
    sc = max(W / im.width, H / im.height)
    im = im.resize((int(im.width * sc) + 1, int(im.height * sc) + 1))
    x, y = (im.width - W) // 2, (im.height - H) // 2
    im = im.crop((x, y, x + W, y + H))
    if im.getbbox() and sum(im.resize((1, 1)).getpixel((0, 0))) > 620:  # إطار فاتح جدًّا: اعتمه قليلًا ليُقرأ النص
        im = Image.blend(im, Image.new("RGB", im.size, (10, 20, 17)), 0.35)
    # تدرج سفلي داكن
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    gh = int(H * 0.55)
    for i in range(gh):
        d.line([(0, H - gh + i), (W, H - gh + i)], fill=(8, 18, 15, int(235 * (i / gh) ** 1.4)))
    d.rectangle([0, 0, W, int(H * 0.16)], fill=(8, 18, 15, 70))
    im = Image.alpha_composite(im.convert("RGBA"), ov)
    d = ImageDraw.Draw(im)
    # شعار الموقع أعلى اليمين
    logo = os.path.join(ROOT, "assets", "logo-sdsl.png")
    if os.path.exists(logo):
        lg = Image.open(logo).convert("RGBA"); lh = int(H * 0.085); lg.thumbnail((lh * 3, lh))
        px = W - lg.width - int(W * 0.03); py = int(H * 0.03)
        pad = int(lh * 0.35)
        d.rounded_rectangle([px - pad, py - pad, px + lg.width + pad, py + lg.height + pad], radius=pad, fill=(8, 18, 15, 150))
        im.alpha_composite(lg, (px, py)); d = ImageDraw.Draw(im)
    # شارة المدة أسفل اليسار
    fs = int(H * 0.038)
    fd = ImageFont.truetype(FONT, fs, layout_engine=RAQM)
    dt = dur(secs); tw = d.textlength(dt, font=fd)
    bx, by = int(W * 0.03), H - int(H * 0.035) - int(fs * 1.9)
    d.rounded_rectangle([bx, by, bx + tw + fs, by + int(fs * 1.9)], radius=int(fs * 0.5), fill=(8, 18, 15, 200))
    d.text((bx + fs * 0.5, by + fs * 0.12), dt, font=fd, fill=(255, 255, 255, 255))
    # العنوان بخط أميري، يكفّ عن سطرين، مع خط ذهبي فوقه
    t = (title or "").strip()
    size = int(H * 0.075); wrapped = []
    while size > int(H * 0.04):
        f = ImageFont.truetype(FONT, size, layout_engine=RAQM); words = t.split(); lines, cur = [], ""
        for w in words:
            if d.textlength((cur + " " + w).strip(), font=f) > W * 0.88 and cur: lines.append(cur); cur = w
            else: cur = (cur + " " + w).strip()
        lines.append(cur)
        if len(lines) <= 2: wrapped = lines; break
        size -= int(H * 0.006)
    f = ImageFont.truetype(FONT, size, layout_engine=RAQM)
    wrapped = wrapped[:2]
    ty = H - int(H * 0.045) - len(wrapped) * int(size * 1.35)
    d.rounded_rectangle([W - int(W * 0.03) - int(W * 0.14), ty - int(size * 0.28), W - int(W * 0.03), ty - int(size * 0.28) + max(4, int(H * 0.008))], radius=3, fill=GOLD)
    for ln in wrapped:
        d.text((W - int(W * 0.03), ty), ln, font=f, fill=(255, 255, 255, 255), anchor="ra", stroke_width=max(1, size // 28), stroke_fill=(8, 18, 15, 220))
        ty += int(size * 1.35)
    im.convert("RGB").save(out, "JPEG", quality=86)


def sh(*a, ok=True, **kw):
    r = subprocess.run(a, capture_output=True, text=True, **kw)
    if ok and r.returncode != 0: raise RuntimeError(" ".join(a[:3]) + ": " + r.stderr[-200:])
    return r


def main():
    if not os.path.exists(FONT):
        urllib.request.urlretrieve(FONT_URL, FONT)
    L = json.load(open(LIST, encoding="utf-8"))
    only = set(x for x in os.environ.get("THUMBS_ONLY", "").split(",") if x)
    force = os.environ.get("THUMBS_FORCE") == "1"
    made = 0
    tmp = tempfile.mkdtemp()
    for bid, items in L.items():
        if only and bid not in only: continue
        tag = "video-" + bid
        have = sh("gh", "release", "view", tag, "-R", REPO, "--json", "assets", "-q", ".assets[].name", ok=False).stdout.split()
        for v in (items or []):
            if not isinstance(v, dict) or not v.get("f"): continue
            base = re.sub(r"\.mp4$", "", v["f"]); th = base + ".jpg"
            if v.get("th") == th and not force: continue
            vid = os.path.join(tmp, v["f"])
            if not os.path.exists(vid):
                if v["f"] not in have or sh("gh", "release", "download", tag, "-R", REPO, "-p", v["f"], "-O", vid, "--clobber", ok=False).returncode != 0:
                    print("تعذّر تنزيل", v["f"]); continue
            fr = os.path.join(tmp, base + ".png")
            try: frame(vid, min(8, max(1, (v.get("d") or 10) * 0.35)), fr)
            except Exception as e: print("إطار تعذّر", v["f"], str(e)[:120]); continue
            out = os.path.join(tmp, th)
            compose(fr, out, v.get("t") or "", v.get("d") or 0, v.get("aspect") or "9:16")
            if sh("gh", "release", "upload", tag, "-R", REPO, "--clobber", out, ok=False).returncode != 0:
                print("رفع تعذّر", th); continue
            v["th"] = th; made += 1; print("ok", th)
    if made:
        json.dump(L, open(LIST, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        sh("git", "add", "data/video/_list.json", cwd=ROOT)
        if sh("git", "diff", "--cached", "--quiet", cwd=ROOT, ok=False).returncode != 0:
            sh("git", "-c", "user.name=sdsl-bot", "-c", "user.email=bot@dawahlibrary.org", "commit", "-qm", "مرئيات: أغلفة مصغّرة لـ %d مقطعًا" % made, cwd=ROOT)
        else:
            print("السجل محدث أصلًا؛ لا التزام")
        okp = False
        for _ in range(3):
            r = sh("git", "-c", "user.name=sdsl-bot", "-c", "user.email=bot@dawahlibrary.org", "pull", "--rebase", "-X", "theirs", "origin", "main", cwd=ROOT, ok=False)
            print("pull:", (r.stderr or r.stdout)[-300:])
            r = sh("git", "push", "origin", "HEAD:main", cwd=ROOT, ok=False)
            print("push:", (r.stderr or r.stdout)[-300:])
            sh("git", "fetch", "-q", "origin", "main", cwd=ROOT, ok=False)
            remote = sh("git", "rev-parse", "origin/main", cwd=ROOT).stdout.strip()
            local = sh("git", "rev-parse", "HEAD", cwd=ROOT).stdout.strip()
            if r.returncode == 0 and remote == local: okp = True; break
            print("لم يصل الالتزام بعد:", local[:8], "!=", remote[:8])
        if not okp: raise RuntimeError("دفع السجل إلى main تعذّر بعد ٣ محاولات")
    print("الأغلفة الجديدة:", made)


if __name__ == "__main__":
    main()
