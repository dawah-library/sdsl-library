#!/usr/bin/env python3
"""إعداد Cloudflare لتخفيف حصة الدوال المجانية (١٠٠ ألف طلب يوميًّا). تشغّله cf-edge.yml يدويًّا.

show   يعرض الحال ولا يغيّر شيئًا.
apply  (١) قاعدة تخزين مؤقت على حافة الشبكة للصفحات العامة المولّدة، فالزيارة المكررة خلال ساعة لا تستهلك دالة؛
       (٢) fail_open: إن نفدت الحصة خُدمت الملفات الثابتة بدل صفحة العطل، و404.html ينقل روابط الكتب إلى التطبيق فيبقى الموقع عاملًا.
undo   يحذف القاعدة التي أضفناها وحدها ويعيد fail_open إلى ما كان عليه قبلها إن حُدد في CE_FAIL_OPEN.
purge  يفرغ المخزن المؤقت كله (purge_everything) — لا يُستعمل إلا عند الضرورة القصوى.
purge-urls  يطهّر مسارات محددة فقط (CE_URLS) — هو المطلوب عند إزالة ملفات بعينها.
purge-host  يطهّر مضيفًا كاملًا (CE_HOSTS، الافتراضي dawahlibrary.org) — أوسع من مسار وأضيق من Purge Everything.
block-paths  يضيف قاعدة WAF تحجب مسارات محددة بالضبط (CE_URLS) — تُكتب قائمة المسارات لا نمط المسار كله.
القاعدة لا تشمل api ولا الحساب والإدارة، ولا تمس قواعد أخرى قائمة؛ ومدة الحفظ من ترويسة الصفحة نفسها (s-maxage)."""
import json, os, sys, urllib.error, urllib.request
CF, T, A = "https://api.cloudflare.com/client/v4", os.environ["T"], os.environ["A"]
DOM, PRJ, REF = "dawahlibrary.org", "sdsl-library", "sdsl_public_pages_cache"
PRE = ["/book/", "/author/", "/hadith/", "/mushaf/", "/shubuhat/", "/post/"]
EXPR = '(http.host eq "%s" and http.request.method in {"GET" "HEAD"} and (%s or http.request.uri.path in {"/sitemap.xml" "/feed.xml"}))' % (DOM, " or ".join('starts_with(http.request.uri.path, "%s")' % p for p in PRE))
RULE = {"ref": REF, "description": "sdsl: public rendered pages (tools/cf-edge.py)", "expression": EXPR, "action": "set_cache_settings", "enabled": True,
        "action_parameters": {"cache": True, "edge_ttl": {"mode": "respect_origin"}, "browser_ttl": {"mode": "respect_origin"}}}
def call(m, p, body=None):
    r = urllib.request.Request(CF + p, method=m, data=json.dumps(body).encode() if body is not None else None, headers={"Authorization": "Bearer " + T, "content-type": "application/json"})
    try: return json.loads(urllib.request.urlopen(r, timeout=40).read() or b"{}")
    except urllib.error.HTTPError as e:
        try: return {"success": False, "http": e.code, "errors": json.loads(e.read()).get("errors")}
        except ValueError: return {"success": False, "http": e.code}
def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "show"; bad = 0
    z = (call("GET", "/zones?name=" + DOM).get("result") or [{}])[0].get("id")
    if not z: sys.exit("لا وصول إلى النطاق بهذا المفتاح")
    ep = "/zones/%s/rulesets/phases/http_request_cache_settings/entrypoint" % z
    rs = call("GET", ep); rules = (rs.get("result") or {}).get("rules") or []
    if not rs.get("success") and rs.get("http") != 404: print("::warning::قواعد التخزين غير متاحة لهذا المفتاح:", rs); rules = None
    else: print("قواعد التخزين القائمة:", json.dumps([{k: r.get(k) for k in ("ref", "description", "expression", "enabled")} for r in rules], ensure_ascii=False))
    pj = call("GET", "/accounts/%s/pages/projects/%s" % (A, PRJ)); pc = (((pj.get("result") or {}).get("deployment_configs") or {}).get("production") or {})
    print("fail_open الآن:", pc.get("fail_open"), "" if pj.get("success") else pj)
    if mode in ("apply", "undo") and rules is not None:
        keep = [r for r in rules if r.get("ref") != REF]; new = keep + ([RULE] if mode == "apply" else [])
        # قواعد غيرنا تُعاد كما هي بحقولها المقبولة للكتابة وحدها
        new = [{k: r[k] for k in ("ref", "description", "expression", "action", "action_parameters", "enabled") if k in r} for r in new]
        r = call("PUT", ep, {"rules": new}); print("قاعدة التخزين:", mode, r.get("success"), r.get("errors") or ""); bad |= not r.get("success")
    elif mode in ("apply", "undo"): bad = 1
    want = True if mode == "apply" else {"true": True, "false": False}.get(os.environ.get("CE_FAIL_OPEN", "")) if mode == "undo" else None
    if want is not None and pc.get("fail_open") != want:
        r = call("PATCH", "/accounts/%s/pages/projects/%s" % (A, PRJ), {"deployment_configs": {"production": {"fail_open": want}}})
        print("fail_open ←", want, r.get("success"), r.get("errors") or ""); bad |= not r.get("success")
    if mode == "purge": r = call("POST", "/zones/%s/purge_cache" % z, {"purge_everything": True}); print("تفريغ:", r.get("success"), r.get("errors") or ""); bad |= not r.get("success")
    if mode == "purge-urls":
        # تطهير مسارات محددة لا Purge Everything: مسارات نسبية تُكمَّل بالنطاق، وكل رابط يُتحقق قبل الإرسال
        files = []
        for u in os.environ.get("CE_URLS", "").replace(",", " ").split():
            u = u.strip()
            if not u: continue
            if u.startswith("/"): u = "https://" + DOM + u
            if not u.startswith("https://" + DOM + "/"): print("::warning::تخطّيت رابطًا خارج النطاق:", u); continue
            files.append(u)
        if not files: sys.exit("::error::CE_URLS فارغة")
        print("مسارات التطهير:", json.dumps(files, ensure_ascii=False))
        r = call("POST", "/zones/%s/purge_cache" % z, {"files": files})
        print("تفريغ بالمسارات:", r.get("success"), r.get("errors") or "")
        bad |= not r.get("success")
    if mode == "purge-host":
        hosts = [h.strip() for h in (os.environ.get("CE_HOSTS") or DOM).replace(",", " ").split() if h.strip()]
        print("مضيفو التطهير:", json.dumps(hosts, ensure_ascii=False))
        r = call("POST", "/zones/%s/purge_cache" % z, {"hosts": hosts})
        print("تفريغ بالمضيف:", r.get("success"), r.get("errors") or "")
        bad |= not r.get("success")
    if mode == "block-paths":
        paths = []
        for u in (os.environ.get("CE_URLS") or "").replace(",", " ").split():
            u = u.strip()
            if not u: continue
            paths.append(u if u.startswith("/") else "/" + u.split("/", 3)[-1])
        if not paths: sys.exit("::error::CE_URLS فارغة")
        ep2 = "/zones/%s/rulesets/phases/http_request_firewall_custom/entrypoint" % z
        cur = call("GET", ep2)
        rules2 = ((cur.get("result") or {}).get("rules") or []) if cur.get("success") else []
        REF2 = "sdsl_block_removed_layers"
        expr = "(http.host eq \"%s\" and http.request.uri.path in {%s})" % (DOM, " ".join('"%s"' % x for x in paths))
        rule = {"ref": REF2, "description": "sdsl: block removed tafrigh layers (tools/cf-edge.py)",
                "expression": expr, "action": "block", "enabled": True}
        keep = [{k: r[k] for k in ("ref", "description", "expression", "action", "action_parameters", "enabled") if k in r and r.get("ref") != REF2} for r in rules2]
        r = call("PUT", ep2, {"rules": keep + [rule]})
        print("قاعدة WAF:", json.dumps(rule, ensure_ascii=False))
        print("نتيجة WAF:", r.get("success"), r.get("errors") or "")
        bad |= not r.get("success")
    if bad: sys.exit("::error::لم يكتمل: راجع صلاحيات مفتاح Cloudflare (Cache Rules: Edit، Pages: Edit)")
if __name__ == "__main__": main()
