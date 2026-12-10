-- ٩ ديسمبر ٢٠٢٦: سجلا الشبهات وموارد الردود (أدوات الإدارة، طلب المالك) — خاصة تمامًا، خارج المستودع العام.
-- القراءة والكتابة: المشرفون (is_staff) أو فريق الشبهات (has_perm('shubuhat')). التراجع: 2026-12-09-shubuhat-intake-rollback.sql
create table if not exists public.shubuhat_intake (
  id text primary key,
  kind text not null default 'text',
  t text not null,
  x text not null default '',
  ax text not null default '',
  cn text,
  st text not null default 'new',
  ans text not null default '',
  audio text not null default '',
  by text not null default '',
  at timestamptz not null default now()
);
alter table public.shubuhat_intake enable row level security;
drop policy if exists "shubuhat_intake team read" on public.shubuhat_intake;
create policy "shubuhat_intake team read" on public.shubuhat_intake for select to authenticated using (public.is_staff() or public.has_perm('shubuhat'));
drop policy if exists "shubuhat_intake team write" on public.shubuhat_intake;
create policy "shubuhat_intake team write" on public.shubuhat_intake for all to authenticated using (public.is_staff() or public.has_perm('shubuhat')) with check (public.is_staff() or public.has_perm('shubuhat'));
revoke all on public.shubuhat_intake from anon;
-- خانة «ضع سؤالًا أو شبهة» العامة: إدخال فقط بلا قراءة، بقيم مقيدة (kind=public, st=new)، والسجل لا يظهر إلا للإدارة
drop policy if exists "shubuhat_intake public insert" on public.shubuhat_intake;
create policy "shubuhat_intake public insert" on public.shubuhat_intake for insert to anon, authenticated with check (kind = 'public' and st = 'new' and length(t) > 0 and length(t) <= 2000);
grant insert on public.shubuhat_intake to anon;
grant select, insert, update on public.shubuhat_intake to authenticated;

create table if not exists public.shubuhat_resources (
  id text primary key,
  kind text not null default 'link',
  t text not null,
  u text not null default '',
  links jsonb not null default '[]',
  files jsonb not null default '[]',
  to_ref text,
  to_title text not null default '',
  tp text not null default '',
  n text not null default '',
  kd text not null default '',
  st text not null default 'new',
  ans text not null default '',
  by text not null default '',
  at timestamptz not null default now()
);
alter table public.shubuhat_resources enable row level security;
drop policy if exists "shubuhat_resources team read" on public.shubuhat_resources;
create policy "shubuhat_resources team read" on public.shubuhat_resources for select to authenticated using (public.is_staff() or public.has_perm('shubuhat'));
drop policy if exists "shubuhat_resources team write" on public.shubuhat_resources;
create policy "shubuhat_resources team write" on public.shubuhat_resources for all to authenticated using (public.is_staff() or public.has_perm('shubuhat')) with check (public.is_staff() or public.has_perm('shubuhat'));
revoke all on public.shubuhat_resources from anon;
grant select, insert, update on public.shubuhat_resources to authenticated;

-- صندوق inbox الخاص: يقبل فريق الشبهات رفعًا وقراءة وتحديثًا (المقاطع الصوتية والملفات المرفوعة من الأداتين)
drop policy if exists "inbox shubuhat insert" on storage.objects;
create policy "inbox shubuhat insert" on storage.objects for insert to authenticated with check (bucket_id = 'inbox' and (public.has_perm('shubuhat') or public.is_staff()));
drop policy if exists "inbox shubuhat read" on storage.objects;
create policy "inbox shubuhat read" on storage.objects for select to authenticated using (bucket_id = 'inbox' and (public.has_perm('shubuhat') or public.is_staff()));
drop policy if exists "inbox shubuhat update" on storage.objects;
create policy "inbox shubuhat update" on storage.objects for update to authenticated using (bucket_id = 'inbox' and (public.has_perm('shubuhat') or public.is_staff()));

-- صيغ مقاطع الشبهات وملفات الموارد
update storage.buckets set allowed_mime_types = (select array_agg(distinct m) from unnest(coalesce(allowed_mime_types,'{}') || array['audio/webm','video/webm','audio/ogg','audio/mp4','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain','text/markdown','image/png','image/jpeg','video/mp4']) m) where id = 'inbox';
