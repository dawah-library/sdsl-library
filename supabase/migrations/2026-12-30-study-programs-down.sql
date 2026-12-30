-- تراجع البرامج الدراسية: يحذف الدالة والجدول، ويُبقي شهادات course/prog الصادرة (فالقيد يبقى شاملًا لها).
drop function if exists public.issue_prog_cert(text, text, text, int, int);
drop table if exists public.study_programs;
