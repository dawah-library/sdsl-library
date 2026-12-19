-- أرقام معايير الرد لكل بطاقة شبهات: للمشرفين فقط (is_staff)، خارج data/shubuhat.json العام. إضافة فقط.
-- التراجع: supabase/migrations/2026-12-08-shubuhat-std-rollback.sql
create table if not exists public.shubuhat_std (
  id text primary key,
  std int[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.shubuhat_std enable row level security;
drop policy if exists "shubuhat_std staff read" on public.shubuhat_std;
create policy "shubuhat_std staff read" on public.shubuhat_std for select using (public.is_staff());
drop policy if exists "shubuhat_std admin write" on public.shubuhat_std;
create policy "shubuhat_std admin write" on public.shubuhat_std for all using (public.is_admin()) with check (public.is_admin());
revoke all on public.shubuhat_std from anon;
grant select on public.shubuhat_std to authenticated;
grant insert, update on public.shubuhat_std to authenticated;
