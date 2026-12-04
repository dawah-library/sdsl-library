-- صور الحسابات (البند 81): عمود avatar_url في profiles + منظر عام (الاسم والصورة فقط) لعرضهما بجوار التعليقات والمجتمع.
-- اسم العضو ظاهر في الموقع أصلًا بقرار التسجيل («اسم عضو يظهر في الموقع»)، والمنظر لا يضيف سوى الصورة على السطح نفسه.
-- إضافة فقط، لا مساس ببيانات قائمة. التراجع: supabase/migrations/2026-12-04-member-avatars-rollback.sql
alter table public.profiles add column if not exists avatar_url text;

-- العضو يحدّث صورته بنفسه فقط
drop policy if exists "profiles own avatar" on public.profiles;
create policy "profiles own avatar" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
grant update (avatar_url) on public.profiles to authenticated;

-- منظر عام: المعرف والاسم والصورة فقط، بلا البريد ولا الدور ولا الجنس
create or replace view public.public_members as
  select id, name, avatar_url from public.profiles;
grant select on public.public_members to anon, authenticated;
