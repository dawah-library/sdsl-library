#!/usr/bin/env python3
"""منفّذ «تفعيل الوصية» (رسالة المدير 52742919، ٣ ديسمبر ٢٠٢٦): بعد توثيق فريق الإدارة لوجه الثبوت
في جدول wasiyya_exec (status=activated) ينفَّذ تلقائيًا:
  ١) بريد لأحمد حسن أولًا ثم المفوَّضين (Resend) فيه شرح الخطوات وروابط الدعوات وما لا يُؤتمت (المسجّل والنطاق).
  ٢) دعوة collaborator على GitHub لمن له اسم مستخدم مسجّل في data/wasiyya-exec.json (صلاحية admin).
  ٣) دعوة عضو على حساب Cloudflare بالبريد إن سمح رمز API الحالي، وإلا تُوثَّق كخطوة يدوية.
  ٤) سجل تنفيذ كامل في wasiyya_exec.log (أُرسلت الدعوة/قُبلت/تعذرت ومتى) — يُحدَّث كل جولة حتى الاكتمال.
لا رسائل ولا دعوات ما لم يكن status=activated. DRY=1: يطبع ما كان سيفعله بلا أي كتابة ولا إرسال.
المتغيرات: SUPABASE_URL، SUPABASE_SECRET_KEY، RESEND_API_KEY، GH_TOKEN، CLOUDFLARE_API_TOKEN، CLOUDFLARE_ACCOUNT_ID، DRY."""
import json, os, re, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DRY = os.environ.get("DRY") == "1"
SB_URL = (os.environ.get("SUPABASE_URL") or "").rstrip("/")
SB_KEY = os.environ.get("SUPABASE_SECRET_KEY") or ""
RESEND = os.environ.get("RESEND_API_KEY") or ""
GH = os.environ.get("GH_TOKEN") or ""
CF_TOK, CF_ACC = os.environ.get("CLOUDFLARE_API_TOKEN") or "", os.environ.get("CLOUDFLARE_ACCOUNT_ID") or ""
CFG = json.load(open(os.path.join(ROOT, "data", "wasiyya-exec.json"), encoding="utf-8"))
SITE = CFG.get("site", "https://dawahlibrary.org")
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
            return json.loads(b).get("email") or ""
        except Exception:
            return ""
    return ""


MAIL_CSS = "font-family:Tahoma,Arial;line-height:2;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e1d8;border-radius:14px;background:#fffdf8"


def mail_html(person, st, gh_link, cf_note):
    proof = PROOF_AR.get(st.get("proof_type") or "", st.get("proof_type") or "")
    when = (st.get("proof_at") or "")[:10]
    by = st.get("proof_by_name") or ""
    story = SITE + "/#/story"
    return f"""<div dir="rtl" style="{MAIL_CSS}">
<p style="text-align:center;margin:0 0 4px"><img src="{SITE}/assets/logo-sdsl-128.png" width="72" height="72" alt="" style="border-radius:50%"></p>
<h2 style="color:#0f5c4d;text-align:center">المكتبة الدعوية — dawahlibrary.org</h2>
<p>الأخ الكريم {person['name']}، حياك الله.</p>
<p>وثّق فريق إدارة الموقع ثبوت وفاة مؤسس المكتبة <b>عبدالرحمن العماري</b> رحمه الله (وجه الثبوت: {proof}، بتوثيق: {by}، بتاريخ {when}).
وبموجب وصيته الموثقة — التي أنت من المفوَّضين المسمّين فيها — تُفعَّل اليوم آلية نقل إدارة الموقع وأصوله.</p>
<p><b>ما أُعدّ لك:</b></p>
<ol>
<li>دعوة إلى مستودع الموقع على GitHub (صلاحية إدارة كاملة): {gh_link}</li>
<li>{cf_note}</li>
<li>النطاق والمسجّل (خطوة يدوية): راجع مسجّل النطاق بحساب المؤسس وبريده المسجّل، مع مستند الوفاة الرسمي، واطلب نقل ملكية النطاق dawahlibrary.org وتفعيل قفل النقل بعد تمامه. التفاصيل في ملحق الوصية.</li>
</ol>
<p><b>الوصية وملحقها التقني وجرد الأصول</b> منشورة في صفحة «قصة الموقع»، مقيدة بحسابك في الموقع: <a href="{story}">{story}</a></p>
<p>نصيبك من الأجر في هذا الأمانة عظيم؛ فالموقع صدقة جارية أرادها المؤسس أن تبقى قائمة بعده.</p>
<p style="font-size:12px;color:#888">هذه الرسالة آلية بموجب آلية «تفعيل الوصية» الموثقة في الموقع. للاستفسار راسل فريق الإدارة عبر الموقع.</p>
</div>"""


def send_mail(person, st, gh_link, cf_note):
    if not RESEND:
        return False, "RESEND_API_KEY غير موجود"
    body = {"from": "المكتبة الدعوية <noreply@dawahlibrary.org>", "to": person["_email"],
            "subject": "وصية موثقة: تفعيل نقل إدارة موقع المكتبة الدعوية (dawahlibrary.org)",
            "html": mail_html(person, st, gh_link, cf_note)}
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


def add_log(logs, step, pid, ok, detail):
    logs.append({"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "step": step, "pid": pid, "ok": bool(ok), "detail": str(detail)[:300]})


def main():
    if not (SB_URL and SB_KEY):
        log("config-missing"); return 1
    code, b = sb("GET", "wasiyya_exec?id=eq.1&select=*")
    row = (json.loads(b) or [{}])[0] if code == 200 else {}
    st = row.get("status") or "pending"
    logs = list(row.get("log") or [])
    if DRY:
        log("dry", status=st, people=len(CFG["people"]))
    if st == "pending" and not DRY:
        log("idle", status=st); return 0
    if st == "done" and not DRY:
        log("complete"); return 0

    changed = False
    people = sorted(CFG["people"], key=lambda p: 0 if p.get("first") else 1)
    all_done = True
    for p in people:
        pid, name = p["id"], p["name"]
        email = email_of(pid)
        if DRY:
            log("dry-person", name=name, email_resolved=bool(email), github=p.get("github") or "(فارغ)", invite=p.get("invite"))
            continue
        if not email:
            add_log(logs, "email-resolve", pid, False, "تعذر جلب البريد من auth"); changed = True; all_done = False; continue
        p["_email"] = email

        # دعوة GitHub
        gh_user = (p.get("github") or "").strip()
        if "github" in p.get("invite", []):
            if gh_user:
                gst = gh_status(gh_user)
                if gst == "accepted":
                    if not has_log(logs, "github-accepted", pid):
                        add_log(logs, "github-accepted", pid, True, "قَبِل دعوة المستودع (%s)" % gh_user); changed = True
                else:
                    if not has_log(logs, "github-invite", pid):
                        ok, detail = gh_invite(gh_user)
                        add_log(logs, "github-invite", pid, ok, detail); changed = True
                        if not ok:
                            all_done = False
                    elif gst != "pending":
                        all_done = False
                    else:
                        all_done = False  # دعوة معلّقة لم تُقبل بعد
            else:
                if not has_log(logs, "github-manual", pid):
                    add_log(logs, "github-manual", pid, True, "لا اسم مستخدم GitHub مسجلًا — تُستكمل يدويًا بعد أن يرسل الشخص اسمه"); changed = True

        # دعوة Cloudflare
        if "cloudflare" in p.get("invite", []) and not has_log(logs, "cloudflare-invite", pid) and not has_log(logs, "cloudflare-manual", pid):
            ok, detail = cf_invite(email)
            add_log(logs, "cloudflare-invite" if ok else "cloudflare-manual", pid, ok, detail if not ok else "أُرسلت دعوة العضوية بالبريد"); changed = True
            if not ok:
                all_done = False

        # البريد التعريفي (بعد محاولة الدعوات ليذكر حالتها)
        if not has_log(logs, "email", pid):
            gh_link = ("https://github.com/%s/invitations" % CFG["repo"]) if gh_user else "أنشئ حسابًا على github.com ثم أرسل اسم المستخدم لفريق الإدارة لإرسال الدعوة"
            cf_ok = has_log(logs, "cloudflare-invite", pid)
            cf_note = "دعوة عضوية حساب Cloudflare أُرسلت إلى بريدك؛ اقبلها من الرابط الواصل إليك." if cf_ok else "عضوية Cloudflare: ستصلك دعوة أو يتواصل معك الفريق لإضافتك يدويًا (الحساب بريد المؤسس)."
            ok, detail = send_mail(p, row, gh_link, cf_note)
            add_log(logs, "email", pid, ok, detail); changed = True
            if not ok:
                all_done = False

    if DRY:
        return 0
    new_status = "done" if (all_done and changed) else "activated"
    if st == "done":
        new_status = "done"
    code, b = sb("PATCH", "wasiyya_exec?id=eq.1", {"log": logs, "status": new_status, "updated_at": "now()"})
    log("saved", status=new_status, http=code, entries=len(logs))
    return 0 if code in (200, 204) else 1


if __name__ == "__main__":
    sys.exit(main())
