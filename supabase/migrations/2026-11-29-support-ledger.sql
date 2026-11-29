-- دفتر «ادعم الموقع»: مساهمات الأعضاء ومصروفات الصندوق وتقارير الشفافية. يُنشأ جدول جديد فقط ولا يلمس شيئًا قائمًا. لا بيانات بنكية ولا مفاتيح هنا.
-- الخصوصية: العضو يرى مساهماته هو فقط؛ المصروفات والتقارير المنشورة مقروءة للجميع؛ الإدخال والتعديل للمدير وحده.
create table if not exists public.support_donations (
  id bigserial primary key,
  user_id uuid references auth.users on delete set null,
  donor_label text check (length(donor_label) <= 80),
  anonymous boolean not null default false,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'KWD' check (length(currency) between 2 and 5),
  purpose text check (length(purpose) <= 60),
  method text check (length(method) <= 60),
  note text check (length(note) <= 300),
  donated_on date not null default current_date,
  created_at timestamptz not null default now()
);
create table if not exists public.support_expenses (
  id bigserial primary key,
  category text not null check (length(category) between 2 and 60),
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'KWD' check (length(currency) between 2 and 5),
  note text check (length(note) <= 400),
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);
create table if not exists public.support_reports (
  id bigserial primary key,
  title text not null check (length(title) between 2 and 120),
  period text check (length(period) <= 40),
  body text not null check (length(body) between 2 and 4000),
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.support_donations enable row level security;
alter table public.support_expenses enable row level security;
alter table public.support_reports enable row level security;
drop policy if exists "sup don own read" on public.support_donations;
create policy "sup don own read" on public.support_donations for select using ((select auth.uid()) = user_id or public.is_admin());
drop policy if exists "sup don admin write" on public.support_donations;
create policy "sup don admin write" on public.support_donations for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "sup exp read" on public.support_expenses;
create policy "sup exp read" on public.support_expenses for select using (true);
drop policy if exists "sup exp admin write" on public.support_expenses;
create policy "sup exp admin write" on public.support_expenses for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "sup rep read" on public.support_reports;
create policy "sup rep read" on public.support_reports for select using (published or public.is_admin());
drop policy if exists "sup rep admin write" on public.support_reports;
create policy "sup rep admin write" on public.support_reports for all using (public.is_admin()) with check (public.is_admin());
-- ملخص عام مجمّع بلا أسماء ولا مساهمات فردية
create or replace function public.support_summary() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'donations', coalesce((select jsonb_agg(x) from (select currency, sum(amount) total, count(*) n from public.support_donations group by currency) x), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(x) from (select currency, category, sum(amount) total, count(*) n from public.support_expenses group by currency, category order by sum(amount) desc) x), '[]'::jsonb),
    'donors', (select count(distinct coalesce(user_id::text, donor_label)) from public.support_donations));
$$;
grant execute on function public.support_summary() to anon, authenticated;
