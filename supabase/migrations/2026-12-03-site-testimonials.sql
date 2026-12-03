-- ٣ ديسمبر ٢٠٢٦ (توجيه المالك صوت 52795962): قسم «قالوا عن الموقع» —
-- ركن تزكيات المشايخ والعلماء (تقريظ نصًّا أو صورة/وثيقة + اسم المزكّي وصفته العلمية ومصدره، تمهيدًا لفيديوهات ترويجية)
-- وركن آراء الزوار (خانة «ما رأيك في الموقع» للعضو + إدخال يدوي للإدارة لمنشورات المنصات)،
-- ولا يظهر شيء قبل اعتماد الإدارة. آمن قابل للتكرار، ولا يمس جدولًا قائمًا.
create table if not exists public.site_testimonials (
  id bigserial primary key,
  kind text not null check (kind in ('scholar','visitor')),
  scholar_name text check (length(scholar_name) <= 120),   -- اسم المزكّي (للتزكيات)
  scholar_title text check (length(scholar_title) <= 200), -- صفته العلمية
  body text check (length(body) <= 8000),                  -- نص التزكية أو الرأي
  doc_url text check (length(doc_url) <= 500),             -- صورة أو وثيقة التقريظ
  source text check (length(source) <= 300),               -- المصدر (كتاب، منصة، رابط…)
  user_id uuid references auth.users on delete set null,   -- العضو صاحب الرأي (للزوار)
  user_name text check (length(user_name) <= 120),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists site_testimonials_pub on public.site_testimonials (kind, status, created_at desc);
create index if not exists site_testimonials_user on public.site_testimonials (user_id, created_at desc);
alter table public.site_testimonials enable row level security;
-- القراءة: المعتمد للجميع (حتى الزائر بلا حساب)، والإدارة تطالع الكل، والعضو يرى رأيه ولو لم يُعتمد
drop policy if exists "site_testimonials read" on public.site_testimonials;
create policy "site_testimonials read" on public.site_testimonials for select using (status = 'approved' or public.is_staff() or (select auth.uid()) = user_id);
-- العضو يكتب رأيه (زائر) ويذهب للاعتماد؛ وتزكيات المشايخ وآراء المنصات تُدخلها الإدارة فقط
drop policy if exists "site_testimonials insert member" on public.site_testimonials;
create policy "site_testimonials insert member" on public.site_testimonials for insert to authenticated
  with check ((kind = 'visitor' and (select auth.uid()) = user_id and status = 'pending') or public.is_staff());
drop policy if exists "site_testimonials update staff" on public.site_testimonials;
create policy "site_testimonials update staff" on public.site_testimonials for update using (public.is_staff()) with check (public.is_staff());
drop policy if exists "site_testimonials delete" on public.site_testimonials;
create policy "site_testimonials delete" on public.site_testimonials for delete using ((select auth.uid()) = user_id or public.is_staff());
