-- تقوية جداول تفاعل المرئيات (فحص الصيانة، ٤ ديسمبر ٢٠٢٦) — آمن وقابل للتكرار، بلا حذف بيانات ولا تغيير صلاحيات
alter function public.video_norm(text) set search_path = public, pg_temp;
alter view public.video_reaction_counts set (security_invoker = true); -- سياسة "vr read" تتيح القراءة للجميع، فلا يتغير الناتج
create index if not exists video_comments_user_id_idx on public.video_comments(user_id);
create index if not exists video_reactions_user_id_idx on public.video_reactions(user_id);
create index if not exists video_reports_user_id_idx on public.video_reports(user_id);
create index if not exists video_saves_user_id_idx on public.video_saves(user_id);
-- (select auth.uid()) بدل auth.uid(): تُقيَّم مرة لكل استعلام لا لكل صف، والمعنى واحد
alter policy "vc delete" on public.video_comments using (((select auth.uid()) = user_id) or is_staff());
alter policy "vc insert" on public.video_comments with check (((select auth.uid()) = user_id) and not exists (select 1 from profiles p where p.id = (select auth.uid()) and p.child_under12));
alter policy "vc read" on public.video_comments using (((select auth.uid()) is not null) and (((status = 'visible') and not exists (select 1 from profiles p where p.id = (select auth.uid()) and p.child_under12)) or (user_id = (select auth.uid())) or is_staff()));
alter policy "vr write" on public.video_reactions using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "vrep ins" on public.video_reports with check ((select auth.uid()) = user_id);
alter policy "vs own" on public.video_saves using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
