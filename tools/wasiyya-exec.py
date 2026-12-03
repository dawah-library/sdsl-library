#!/usr/bin/env python3
"""منفّذ «تفعيل الوصية» (52742919 و52757926، ٣ ديسمبر ٢٠٢٦): بعد توثيق فريق الإدارة لوجه الثبوت
في جدول wasiyya_exec (status=activated) يتواصل النظام تلقائيًا على مراحل متسلسلة:
  المرحلة ١: أحمد حسن (order=1) — بريد بالخطوات وروابط الدعوات + دعوة GitHub + دعوة Cloudflare.
  التصعيد: إن تعذر إرسال البريد إليه، أو لم يستجب (قبول دعوة GitHub أو عضوية Cloudflare) خلال escalate_hours،
  ينتقل النظام لمن يليه من المفوَّضين المسمّين (order تصاعديًا)، ثم أخيرًا إلى فريق الإدارة (roles).
  يُسجَّل كل شيء في wasiyya_exec.log: من استُهدف (target)، من استجاب (responded)، متى صُعّد (escalate)،
  وكل خطوة (email / github-invite / github-accepted / cloudflare-invite / cloudflare-manual …).
لا رسائل ولا دعوات ما لم يكن status=activated. DRY=1: يطبع ما كان سيفعله بلا أي كتابة ولا إرسال.
المتغيرات: SUPABASE_URL، SUPABASE_SECRET_KEY، RESEND_API_KEY، GH_TOKEN، CLOUDFLARE_API_TOKEN، CLOUDFLARE_ACCOUNT_ID، DRY."""
import json, os, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DRY = os.environ.get("DRY") == "1"
SB_URL = (os.environ.get("SUPABASE_URL") or "https://nqxkkdexpodjjwfdkxoq.supabase.co").rstrip("/")
SB_KEY = os.environ.get("SUPABASE_SECRET_KEY") or ""
RESEND = os.environ.get("RESEND_API_KEY") or ""
GH = os.environ.get("GH_TOKEN") or ""
CF_TOK, CF_ACC = os.environ.get("CLOUDFLARE_API_TOKEN") or "", os.environ.get("CLOUDFLARE_ACCOUNT_ID") or ""
CFG = json.load(open(os.path.join(ROOT, "data", "wasiyya-exec.json"), encoding="utf-8"))
SITE = CFG.get("site", "https://dawahlibrary.org")
ESC_H = int(CFG.get("escalate_hours") or 48)
PROOF_AR = {"witnesses": "شهادة شهود من أعضاء الفريق", "news": "خبر مواقع إخبارية", "document": "مستند مصور"}


def req(method, url, headers=None, body=None, timeout=30):
    h = {"content-type": "application/json"}
    h.update(headers or {})
    r = urllib.request.Request(url, data=(json.dumps(body).encode() if body is not None else None), headers=h, method=method)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return resp.status, resp.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")
    except Exception as e:
        return -1, str(e)


def sb_h():
    h = {"apikey": SB_KEY}
    if not SB_KEY.startswith("sb_"):
        h["Authorization"] = "Bearer " + SB_KEY
    return h


def sb(method, path, body=None):
    return req(method, SB_URL + "/rest/v1/" + path, sb_h(), body)


def log(tag, **kw):
    print("[wasiyya-exec]", tag, json.dumps(kw, ensure_ascii=False)[:400])


def email_of(pid):
    st, b = req("GET", SB_URL + "/auth/v1/admin/users/" + pid, sb_h())
    if st == 200:
        try:
            return (json.loads(b) or {}).get("email") or ""
        except Exception:
            pass
    return ""


def staff_ids():
    code, b = sb("GET", "profiles?select=id,name&role=in.(%s)" % ",".join(CFG.get("admin_team_roles") or ["admin", "editor"]))
    try:
        return json.loads(b) if code == 200 else []
    except Exception:
        return []


MAIL_CSS = "font-family:Tahoma,Arial;line-height:2;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e1d8;border-radius:14px;background:#fffdf8"


def mail_html(name, st, gh_link, cf_note, team=False):
    proof = PROOF_AR.get(st.get("proof_type") or "", st.get("proof_type") or "")
    when = (st.get("proof_at") or "")[:10]
    by = st.get("proof_by_name") or ""
    story = SITE + "/#/story"
    if team:
        intro = ("هذا إشعار لفريق الإدارة: فُعّلت آلية الوصية ولم يُسجَّل وصول أي من المفوَّضين المسمّين إلى الأصول بعد "
                 "المراحل المحددة؛ فبادروا بالتواصل المباشر معهم وإتمام الخطوات اليدوية الموثقة في ملحق الوصية.")
    else:
        intro = (f"وثّق فريق إدارة الموقع ثبوت وفاة مؤسس المكتبة <b>عبدالرحمن العماري</b> رحمه الله "
                 f"(وجه الثبوت: {proof}، بتوثيق: {by}، بتاريخ {when}). "
                 "وبموجب وصيته الموثقة — التي أنت من المفوَّضين المسمّين فيها — تُفعَّل اليوم آلية نقل إدارة الموقع وأصوله.")
    return f"""<div dir="rtl" style="{MAIL_CSS}">
<p style="text-align:center;margin:0 0 4px"><img src="{SITE}/assets/logo-sdsl-128.png" width="72" height="72" alt="" style="border-radius:50%"></p>
<h2 style="color:#0f5c4d;text-align:center">المكتبة الدعوية — dawahlibrary.org</h2>
<p>الأخ الكريم {name}، حياك الله.</p>
<p>{intro}</p>
<ol>
<li>مستودع الموقع على GitHub (صلاحية إدارة كاملة): {gh_link}</li>
<li>{cf_note}</li>
<li>النطاق والمسجّل (خطوة يدوية): مراجعة مسجّل النطاق بحساب المؤسس وبريده المسجّل، مع مستند الوفاة الرسمي، وطلب نقل ملكية dawahlibrary.org وتفعيل قفل النقل بعد تمامه. التفاصيل في ملحق الوصية.</li>
</ol>
<p><b>الوصية وملحقها التقني وجرد الأصول</b> منشورة في صفحة «قصة الموقع»، مقيدة بحسابك في الموقع: <a href="{story}">{story}</a></p>
<p>نصيبكم من الأجر في حمل هذه الأمانة عظيم؛ فالموقع صدقة جارية أرادها المؤسس أن تبقى قائمة بعده.</p>
<p style="font-size:12px;color:#888">هذه الرسالة آلية بموجب آلية «تفعيل الوصية» الموثقة في الموقع. للاستفسار راسلوا فريق الإدارة عبر الموقع.</p>
</div>"""


def send_mail(to, name, st, gh_link, cf_note, team=False):
    if not RESEND:
        return False, "RESEND_API_KEY غير موجود"
    body = {"from": "المكتبة الدعوية <noreply@dawahlibrary.org>", "to": to,
            "subject": "وصية موثقة: تفعيل نقل إدارة موقع المكتبة الدعوية (dawahlibrary.org)",
            "html": mail_html(name, st, gh_link, cf_note, team)}
    code, b = req("POST", "https://api.resend.com/emails", {"Authorization": "Bearer " + RESEND}, body)
    return code in (200, 201), ("HTTP %s: %s" % (code, b[:200]))


def gh_api(method, path, body=None):
    return req(method, "https://api.github.com" + path, {"Authorization": "Bearer " + GH, "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}, body)


def gh_invite(user):
    code, b = gh_api("PUT", "/repos/%s/collaborators/%s" % (CFG["repo"], user), {"permission": "admin"})
    return code in (201, 204), ("HTTP %s: %s" % (code, b[:200]))


def gh_status(user):
    code, _ = gh_api("GET", "/repos/%s/collaborators/%s" % (CFG["repo"], user))
    if code == 204:
        return "accepted"
    code, b = gh_api("GET", "/repos/%s/invitations" % CFG["repo"])
    if code == 200:
        try:
            for inv in json.loads(b):
                if (inv.get("invitee") or {}).get("login", "").lower() == user.lower():
                    return "pending"
        except Exception:
            pass
    return "unknown"


CF_ADMIN_ROLE = "33666b9c79b9a5273fc7344ff42f953d"  # Super Administrator - All Privileges (معرّف ثابت لدى Cloudflare)


def cf_invite(email):
    if not (CF_TOK and CF_ACC):
        return False, "لا رمز Cloudflare"
    code, b = req("POST", "https://api.cloudflare.com/client/v4/accounts/%s/members" % CF_ACC,
                  {"Authorization": "Bearer " + CF_TOK}, {"email": email, "roles": [CF_ADMIN_ROLE], "status": "pending"})
    if code in (200, 201):
        return True, "أُرسلت"
    return False, "HTTP %s: %s" % (code, b[:200])


def has_log(logs, step, pid):
    return any(l.get("step") == step and l.get("pid") == pid and l.get("ok") for l in logs)


def get_log(logs, step, pid):
    for l in reversed(logs):
        if l.get("step") == step and l.get("pid") == pid:
            return l
    return None


def add_log(logs, step, pid, ok, detail):
    logs.append({"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "step": step, "pid": pid, "ok": bool(ok), "detail": str(detail)[:300]})


def hours_since(iso):
    try:
        t = time.mktime(time.strptime(iso[:19], "%Y-%m-%dT%H:%M:%S"))
        return (time.time() - t) / 3600.0
    except Exception:
        return 0.0


def target_person(p, st, logs, changed):
    """استهداف شخص: دعواته ثم بريده. يعيد (responded?, hard_failed?, changed)."""
    pid, name = p["id"], p["name"]
    email = email_of(pid)
    if not email:
        add_log(logs, "email-resolve", pid, False, "تعذر جلب البريد من auth")
        return False, True, True
    gh_user = (p.get("github") or "").strip()

    if "github" in p.get("invite", []) and gh_user and not has_log(logs, "github-invite", pid):
        ok, detail = gh_invite(gh_user)
        add_log(logs, "github-invite", pid, ok, detail)
        changed = True
    elif "github" in p.get("invite", []) and not gh_user and not has_log(logs, "github-manual", pid):
        add_log(logs, "github-manual", pid, True, "لا اسم مستخدم GitHub مسجلًا — يُستكمل يدويًا عندما يرسل الشخص اسمه")
        changed = True

    if "cloudflare" in p.get("invite", []) and not has_log(logs, "cloudflare-invite", pid) and not has_log(logs, "cloudflare-manual", pid):
        ok, detail = cf_invite(email)
        add_log(logs, "cloudflare-invite" if ok else "cloudflare-manual", pid, ok, "أُرسلت دعوة العضوية بالبريد" if ok else detail)
        changed = True

    if not has_log(logs, "email", pid):
        gh_link = ("https://github.com/%s/invitations" % CFG["repo"]) if gh_user else "أنشئ حسابًا على github.com ثم أرسل اسم المستخدم لفريق الإدارة لإرسال الدعوة"
        cf_ok = has_log(logs, "cloudflare-invite", pid)
        cf_note = "دعوة عضوية حساب Cloudflare أُرسلت إلى بريدك؛ اقبلها من الرابط الواصل إليك." if cf_ok else "عضوية Cloudflare: يضيفك الفريق يدويًا، أو تصلك دعوة لاحقًا (الحساب بريد المؤسس)."
        ok, detail = send_mail(email, name, st, gh_link, cf_note)
        add_log(logs, "email", pid, ok, detail)
        changed = True
        if not ok:
            return False, True, changed
    if not has_log(logs, "target", pid):
        add_log(logs, "target", pid, True, "استُهدف بالتواصل (بريد + دعوات)")
        changed = True
    return False, False, changed


def responded(p, logs, changed):
    """يتحقق من علامات الاستجابة ويسجلها. يعيد (responded?, changed)."""
    pid = p["id"]
    if has_log(logs, "responded", pid):
        return True, changed
    gh_user = (p.get("github") or "").strip()
    if gh_user and gh_status(gh_user) == "accepted":
        add_log(logs, "responded", pid, True, "قَبِل دعوة المستودع على GitHub (%s)" % gh_user)
        return True, True
    if gh_user and gh_status(gh_user) == "pending":
        return False, changed
    return False, changed


def main():
    if not SB_KEY:
        log("config-missing", what="SUPABASE_SECRET_KEY"); return 1
    code, b = sb("GET", "wasiyya_exec?id=eq.1&select=*")
    row = (json.loads(b) or [{}])[0] if code == 200 else {}
    st = row.get("status") or "pending"
    logs = list(row.get("log") or [])
    if DRY:
        for p in sorted(CFG["people"], key=lambda x: x.get("order") or 9):
            log("dry-person", name=p["name"], order=p.get("order"), email_resolved=bool(email_of(p["id"])), github=p.get("github") or "(فارغ)")
        log("dry", status=st, staff=[s.get("name") for s in staff_ids()])
        return 0
    if st == "pending":
        log("idle", status=st); return 0
    if st == "done":
        log("complete"); return 0

    changed = False
    people = sorted(CFG["people"], key=lambda x: x.get("order") or 9)

    # من استُهدف سابقًا: تحقق من استجابته أولًا
    any_responded = False
    for p in people:
        if has_log(logs, "target", p["id"]) or has_log(logs, "email", p["id"]):
            r, changed = responded(p, logs, changed)
            any_responded = any_responded or r

    if any_responded:
        new_status = "done"
        code, b = sb("PATCH", "wasiyya_exec?id=eq.1", {"log": logs, "status": new_status, "updated_at": "now()"})
        log("responded-done", http=code); return 0 if code in (200, 204) else 1

    # من يُستهدف الآن؟ أول شخص بترتيب order لم يُستنفد (فشل صلب أو انقضاء المهلة بلا استجابة)
    target = None
    for p in people:
        pid = p["id"]
        tl = get_log(logs, "target", pid) or get_log(logs, "email", pid)
        if not tl:
            target = p; break
        hard_fail = bool(get_log(logs, "email", pid) and not has_log(logs, "email", pid)) or has_log(logs, "email-resolve", pid)
        if hard_fail or hours_since(tl.get("at", "")) >= ESC_H:
            continue  # استُنفد — انتقل لمن يليه
        target = None
        break  # مستهدف حالي ضمن المهلة — لا تصعيد
    if target is None and all((get_log(logs, "target", p["id"]) or get_log(logs, "email", p["id"])) for p in people):
        target = "team"

    if target is None:
        code, b = sb("PATCH", "wasiyya_exec?id=eq.1", {"log": logs, "updated_at": "now()"})
        log("waiting", http=code); return 0

    if target == "team":
        if not has_log(logs, "target", "admin-team"):
            ok_any = False
            for s in staff_ids():
                em = email_of(s["id"])
                if not em:
                    continue
                ok, detail = send_mail(em, s.get("name") or "عضو فريق الإدارة", row,
                                       "https://github.com/%s/invitations" % CFG["repo"],
                                       "عضوية Cloudflare تُدار يدويًا من الفريق.", team=True)
                add_log(logs, "email", s["id"], ok, "فريق الإدارة: " + detail)
                ok_any = ok_any or ok
            add_log(logs, "target", "admin-team", ok_any, "استُهدف فريق الإدارة بعد استنفاد المفوَّضين")
            add_log(logs, "escalate", "admin-team", True, "انتهت مراحل المفوَّضين بلا استجابة مسجّلة")
            changed = True
        new_status = "done"  # آخر مرحلة — يبقى السجل مفتوحًا للفريق
    else:
        prev = [p for p in people if (p.get("order") or 9) < (target.get("order") or 9)]
        if prev:
            add_log(logs, "escalate", target["id"], True, "تصعيد من %s إلى %s" % (prev[-1]["name"], target["name"]))
            changed = True
        _, hard, changed = target_person(target, row, logs, changed)
        if hard:
            add_log(logs, "escalate", target["id"], False, "تعذر الوصول إلى %s — سيُنتقل لمن يليه في الجولة القادمة" % target["name"])
            changed = True
        new_status = "activated"

    code, b = sb("PATCH", "wasiyya_exec?id=eq.1", {"log": logs, "status": new_status, "updated_at": "now()"})
    log("saved", status=new_status, http=code, entries=len(logs), target=(target if isinstance(target, str) else target.get("name")))
    return 0 if code in (200, 204) else 1


if __name__ == "__main__":
    sys.exit(main())
