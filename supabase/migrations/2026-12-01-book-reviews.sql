-- ١ ديسمبر ٢٠٢٦ (توجيه الإدارة، صوت 42629641): مراجعات الكتب — زر في آخر كل كتاب يكتب فيه القارئ مراجعته
-- بتقويم مسحي (حجم الكتاب، تحقيق العنوان والمقدمة، الفائدة، درجة الإعجاب) وخانة حرة (مواضع الأخطاء ومزايا المواضع)،
-- خاصة به كأوراقه الشخصية يعود إليها، أو عامة تُنشر باعتماد الإدارة؛ والإدارة تطالع الكل للتصحيح وعرضه على المؤلفين.
-- آمن قابل للتكرار، ولا يمس جدولًا قائمًا.
create table if not exists public.book_reviews (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  user_name text,
  book_id text not null check (length(book_id) <= 80),
  size smallint check (size between 1 and 5),        -- حجم الكتاب (١ ضخم جدًا … ٥ مناسب)
  intro smallint check (intro between 1 and 5),      -- وفاء العنوان والمقدمة بموضوع الكتاب
  benefit smallint check (benefit between 1 and 5),  -- الفائدة العلمية
  liking smallint check (liking between 1 and 5),    -- درجة الإعجاب
  notes text check (length(notes) <= 6000),          -- خانة حرة: مواضع خطأ أو تميز بالصفحات
  is_public boolean not null default false,
  status text not null default 'private' check (status in ('private','pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (user_id, book_id)                          -- مراجعة واحدة لكل عضو في الكتاب يحدّثها متى شاء
);
create index if not exists book_reviews_book on public.book_reviews (book_id, is_public, status, created_at desc);
create index if not exists book_reviews_user on public.book_reviews (user_id, created_at desc);
alter table public.book_reviews enable row level security;
-- القراءة: المعتمدة العامة للجميع، ومراجعة العضو نفسه، والإدارة تطالع الكل (الخاصة والعامة) للتصحيح وعرضها على المؤلفين
drop policy if exists "book_reviews read" on public.book_reviews;
create policy "book_reviews read" on public.book_reviews for select using ((is_public and status = 'approved') or (select auth.uid()) = user_id or public.is_staff());
drop policy if exists "book_reviews insert own" on public.book_reviews;
create policy "book_reviews insert own" on public.book_reviews for insert to authenticated with check ((select auth.uid()) = user_id and status in ('private','pending'));
drop policy if exists "book_reviews update" on public.book_reviews;
create policy "book_reviews update" on public.book_reviews for update using ((select auth.uid()) = user_id or public.is_staff())
  with check (public.is_staff() or ((select auth.uid()) = user_id and status in ('private','pending')));  -- تعديل العضو يعيد العامة إلى الانتظار
drop policy if exists "book_reviews delete" on public.book_reviews;
create policy "book_reviews delete" on public.book_reviews for delete using ((select auth.uid()) = user_id or public.is_staff());
