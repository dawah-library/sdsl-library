-- الوثائق المقيّدة للموقع (الوصية وملحقها التقني وجرد الأصول؛ اعتماد المدير ٣ ديسمبر ٢٠٢٦):
-- لا يقرأها إلا فريق الإدارة ومن فوّضهم المدير بالحساب (allowed)، ولا يكتبها إلا فريق الإدارة.
-- المحتوى نفسه لا يُودع في المستودع العام إطلاقًا؛ يُدرج عبر جلسة الإدارة المصادقَة فقط. آمن للتكرار.
create table if not exists public.site_docs (
  key text primary key,
  title text not null,
  body text not null,
  allowed uuid[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.site_docs enable row level security;
drop policy if exists "site_docs read" on public.site_docs;
create policy "site_docs read" on public.site_docs for select to authenticated
  using (public.is_staff() or (select auth.uid()) = any(allowed));
drop policy if exists "site_docs staff write" on public.site_docs;
create policy "site_docs staff write" on public.site_docs for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
