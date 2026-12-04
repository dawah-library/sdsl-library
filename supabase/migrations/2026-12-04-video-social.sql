-- مرئيات: إعجاب عام (حب/إعجاب/لم يعجبني) وتعليقات مُشرَف عليها وبلاغات. إضافة فقط، لا مساس ببيانات قائمة.
-- التراجع: supabase/migrations/2026-12-04-video-social-rollback.sql
alter table public.profiles add column if not exists child_under12 boolean not null default false;

create table if not exists public.video_reactions (
  video_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('love','like','dislike')),
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);
alter table public.video_reactions enable row level security;
drop policy if exists "vr read" on public.video_reactions;
create policy "vr read" on public.video_reactions for select using (true);
drop policy if exists "vr write" on public.video_reactions;
create policy "vr write" on public.video_reactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace view public.video_reaction_counts as
  select video_id, kind, count(*)::int as n from public.video_reactions group by video_id, kind;
grant select on public.video_reaction_counts to anon, authenticated;

create table if not exists public.video_comments (
  id uuid primary key default gen_random_uuid(),
  video_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  status text not null default 'visible' check (status in ('visible','hidden','pending')),
  created_at timestamptz not null default now()
);
create index if not exists video_comments_v on public.video_comments(video_id, created_at desc);
alter table public.video_comments enable row level security;
-- القراءة للأعضاء المسجَّلين فقط، وللمحتوى الظاهر، ولا تظهر لحسابات الأطفال (<12)
drop policy if exists "vc read" on public.video_comments;
create policy "vc read" on public.video_comments for select using (
  auth.uid() is not null and (
    (status = 'visible' and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.child_under12))
    or user_id = auth.uid() or public.is_editor()));
drop policy if exists "vc insert" on public.video_comments;
create policy "vc insert" on public.video_comments for insert with check (
  auth.uid() = user_id and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.child_under12));
drop policy if exists "vc delete" on public.video_comments;
create policy "vc delete" on public.video_comments for delete using (auth.uid() = user_id or public.is_editor());
drop policy if exists "vc mod" on public.video_comments;
create policy "vc mod" on public.video_comments for update using (public.is_editor()) with check (public.is_editor());

create table if not exists public.video_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.video_comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text, created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);
alter table public.video_reports enable row level security;
drop policy if exists "vrep ins" on public.video_reports;
create policy "vrep ins" on public.video_reports for insert with check (auth.uid() = user_id);
drop policy if exists "vrep read" on public.video_reports;
create policy "vrep read" on public.video_reports for select using (public.is_editor());

-- ثلاثة بلاغات تُخفي التعليق تلقائيًا إلى حين مراجعة المشرف
create or replace function public.video_report_autohide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.video_reports where comment_id = new.comment_id) >= 3 then
    update public.video_comments set status = 'hidden' where id = new.comment_id;
  end if;
  return new;
end $$;
drop trigger if exists video_report_autohide on public.video_reports;
create trigger video_report_autohide after insert on public.video_reports for each row execute function public.video_report_autohide();

-- محفوظاتي: مزامنة المحفوظ مع الحساب
create table if not exists public.video_saves (
  video_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);
alter table public.video_saves enable row level security;
drop policy if exists "vs own" on public.video_saves;
create policy "vs own" on public.video_saves for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
