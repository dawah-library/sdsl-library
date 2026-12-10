-- وحدة «تفعيل الوصية» (رسالة المدير 52742919، ٣ ديسمبر ٢٠٢٦): توثيق وجه الثبوت ثم التفعيل التلقائي.
-- صف واحد (id=1): الحالة، وجه الثبوت وموثِّقه ووقته، وسجل التنفيذ الكامل (دعوات أُرسلت/قُبلت ومتى).
-- القراءة والكتابة لفريق الإدارة فقط عبر جلساتهم؛ منفّذ الأتمتة يكتب بمفتاح الخدمة (يتجاوز RLS). آمن للتكرار.
create table if not exists public.wasiyya_exec (
  id int primary key default 1 check (id = 1),
  status text not null default 'pending' check (status in ('pending', 'activated', 'done')),
  proof_type text check (proof_type in ('witnesses', 'news', 'document')),
  proof_note text,
  proof_by uuid,
  proof_by_name text,
  proof_at timestamptz,
  activated_at timestamptz,
  log jsonb not null default '[]',
  updated_at timestamptz not null default now()
);
alter table public.wasiyya_exec enable row level security;
drop policy if exists "wasiyya_exec staff read" on public.wasiyya_exec;
create policy "wasiyya_exec staff read" on public.wasiyya_exec for select to authenticated
  using (public.is_staff());
drop policy if exists "wasiyya_exec staff write" on public.wasiyya_exec;
create policy "wasiyya_exec staff write" on public.wasiyya_exec for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
insert into public.wasiyya_exec (id) values (1) on conflict (id) do nothing;
