-- الجنس في الحساب (طلب المدير، ٣ ديسمبر ٢٠٢٦، 52591520): يختاره العضو لنفسه من صفحة «حسابي»،
-- ويختار ولي الأمر جنس كل ابن في «الطلائع» (tala_kids.g قائم من ٢٨ نوفمبر).
-- تُسنَد الأصوات والعبارات على أساسه: للبنات الغالب أصوات نسائية، ولا بأس بسماع أصوات الرجال دون أن تغلب (docs/voice-bank.md).
-- العضو يحدّث عمود g في صفه فقط (منحة عمود واحد + سياسة الصف المملوك). آمن للتكرار.
alter table public.profiles add column if not exists g text check (g in ('b','g'));
grant update (g) on public.profiles to authenticated;
drop policy if exists "profiles own gender" on public.profiles;
create policy "profiles own gender" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
