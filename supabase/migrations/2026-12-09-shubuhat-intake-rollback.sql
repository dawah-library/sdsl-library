-- تراجع: حذف جدولي أدوات الشبهات وسياسات الصندوق الخاصة بها
drop policy if exists "inbox shubuhat insert" on storage.objects;
drop policy if exists "inbox shubuhat read" on storage.objects;
drop policy if exists "inbox shubuhat update" on storage.objects;
drop table if exists public.shubuhat_resources;
drop table if exists public.shubuhat_intake;
