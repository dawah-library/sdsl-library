#!/usr/bin/env python3
"""فحص الأسرار في الملفات المتتبَّعة (بلا خدمات خارجية). يفشل إن وجد مفتاحًا حقيقيًّا؛ ولا يطبع المفتاح نفسه أبدًا."""
import re, subprocess, sys
PAT = {
 "google": r"AIza[0-9A-Za-z_-]{35}", "github": r"gh[pousr]_[0-9A-Za-z]{36,}|github_pat_[0-9A-Za-z_]{40,}",
 "groq": r"gsk_[0-9A-Za-z]{40,}", "openai-like": r"sk-[0-9A-Za-z_-]{32,}", "resend": r"re_[0-9A-Za-z]{24,}",
 "cloudflare-r2": r"(?i)r2_secret_access_key\s*[:=]\s*['\"][0-9a-f]{40,}", "private-key": r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
 "supabase-secret": r"sb_secret_[0-9A-Za-z_-]{20,}", "jwt-service": r"eyJ[A-Za-z0-9_-]{30,}\.eyJ[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{20,}",
}
files = subprocess.run(["git", "ls-files"], capture_output=True, text=True).stdout.split("\n")
bad = []
for f in files:
    if not f or f.endswith((".png", ".jpg", ".jpeg", ".gif", ".webp", ".woff2", ".pdf", ".mp3", ".ico")): continue
    try: t = open(f, encoding="utf-8", errors="ignore").read()
    except Exception: continue
    for k, p in PAT.items():
        if re.search(p, t): bad.append((f, k))
for f, k in bad: print("::error file=%s::يشبه مفتاحًا (%s)؛ لا يُطبع" % (f, k))
sys.exit(1 if bad else 0)
