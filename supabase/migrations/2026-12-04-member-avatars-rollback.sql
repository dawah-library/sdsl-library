-- تراجع البند 81: إزالة صور الحسابات
drop view if exists public.public_members;
drop policy if exists "profiles own avatar" on public.profiles;
alter table public.profiles drop column if exists avatar_url;
