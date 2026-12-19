-- تشخيص أجوبة المساعد العلمي (توجيه الإدارة 2026-12-01): النموذج الذي أجاب وزمن الإجابة
alter table public.ask_learn add column if not exists mdl text;
alter table public.ask_learn add column if not exists ms_total integer;
