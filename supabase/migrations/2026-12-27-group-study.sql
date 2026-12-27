-- الدراسة الجماعية: موضع القراءة وعلامة «وصلنا هنا» والاختبار الموحد.
-- ملف مراجَع، **لا يُطبَّق** حتى موافقة المالك: فرع المعاينة والإنتاج يشتركان في قاعدة البيانات نفسها.
-- يتبع نمط المجموعة القائم: جداول group_* + سياسات RLS + دوال security definer تتحقق بالعضوية عبر public.gr_member(g).
-- التراجع في group-study-rollback.sql.
-- مكانه المقصود بعد الموافقة: supabase/migrations/2026-12-27-group-study.sql — ولا يُنقل إليه قبلها.

-- ١) موضع كل عضو في (مجموعة، كتاب)
create table if not exists public.group_pos (
  group_id bigint not null references public.group_reads on delete cascade,
  user_id  uuid   not null references auth.users on delete cascade,
  book_id  text   not null check (length(book_id) between 1 and 80),
  vol      int    check (vol between 1 and 200),
  page     int    check (page between 1 and 20000),
  masala   text   check (length(masala) < 200),
  at       timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_pos_group_idx on public.group_pos(group_id, at desc);

-- ٢) علامة المجموعة «وصلنا هنا» يحرّكها مالك القراءة
create table if not exists public.group_mark (
  group_id bigint primary key references public.group_reads on delete cascade,
  book_id  text not null,
  vol      int, page int, masala text,
  at       timestamptz not null default now(),
  set_by   uuid references auth.users on delete set null
);

-- ٣) أسئلة الباب: تُكتب مرة واحدة لكل (مجموعة، كتاب، باب) فيتطابق الجميع
create table if not exists public.group_quiz (
  group_id bigint not null references public.group_reads on delete cascade,
  qkey     text   not null check (length(qkey) between 1 and 120),
  items    jsonb  not null,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  primary key (group_id, qkey)
);

-- ٤) إجابة كل عضو ودرجته ومحاور ضعفه
create table if not exists public.group_quiz_ans (
  group_id bigint not null references public.group_reads on delete cascade,
  user_id  uuid   not null references auth.users on delete cascade,
  qkey     text   not null,
  answers  jsonb  not null,
  score    int    not null default 0 check (score >= 0),
  total    int    not null default 0 check (total >= 0),
  weak     jsonb,
-- ملف مراجَع، **لا يُطبَّق** حتى موافقة المالك: فرع المعاينة والإنتاج يشتركان في قاعدة البيانات نفسها.
-- يتبع نمط المجموعة القائم: جداول group_* + سياسات RLS + دوال security definer تتحقق بالعضوية عبر public.gr_member(g).
-- التراجع في group-study-rollback.sql.
-- مكانه المقصود بعد الموافقة: supabase/migrations/2026-12-27-group-study.sql — ولا يُنقل إليه قبلها.

-- ١) موضع كل عضو في (مجموعة، كتاب)
create table if not exists public.group_pos (
  group_id bigint not null references public.group_reads on delete cascade,
  user_id  uuid   not null references auth.users on delete cascade,
  book_id  text   not null check (length(book_id) between 1 and 80),
  vol      int    check (vol between 1 and 200),
  page     int    check (page between 1 and 20000),
  masala   text   check (length(masala) < 200),
  at       timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_pos_group_idx on public.group_pos(group_id, at desc);

-- ٢) علامة المجموعة «وصلنا هنا» يحرّكها مالك القراءة
create table if not exists public.group_mark (
  group_id bigint primary key references public.group_reads on delete cascade,
  book_id  text not null,
  vol      int, page int, masala text,
-- ملف مراجَع، **لا يُطبَّق** حتى موافقة المالك: فرع المعاينة والإنتاج يشتركان في قاعدة البيانات نفسها.
-- يتبع نمط المجموعة القائم: جداول group_* + سياسات RLS + دوال security definer تتحقق بالعضوية عبر public.gs_member(g).
-- التراجع في group-study-rollback.sql.
-- مكانه المقصود بعد الموافقة: supabase/migrations/2026-12-27-group-study.sql — ولا يُنقل إليه قبلها.

-- ١) موضع كل عضو في (مجموعة، كتاب)
create table if not exists public.group_pos (
  group_id bigint not null references public.group_reads on delete cascade,
  user_id  uuid   not null references auth.users on delete cascade,
  book_id  text   not null check (length(book_id) between 1 and 80),
  vol      int    check (vol between 1 and 200),
  page     int    check (page between 1 and 20000),
  masala   text   check (length(masala) < 200),
  at       timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_pos_group_idx on public.group_pos(group_id, at desc);

-- ملف مراجَع، **لا يُطبَّق** حتى موافقة المالك: فرع المعاينة والإنتاج يشتركان في قاعدة البيانات نفسها.
-- يتبع نمط المجموعة القائم: جداول group_* + سياسات RLS + دوال security definer تتحقق بالعضوية عبر public.gs_member(g).
-- التراجع في group-study-rollback.sql.
-- مكانه المقصود بعد الموافقة: supabase/migrations/2026-12-27-group-study.sql — ولا يُنقل إليه قبلها.

-- ١) موضع كل عضو في (مجموعة، كتاب)
create table if not exists public.group_pos (
  group_id bigint not null references public.group_reads on delete cascade,
  user_id  uuid   not null references auth.users on delete cascade,
  book_id  text   not null check (length(book_id) between 1 and 80),
  vol      int    check (vol between 1 and 200),
  page     int    check (page between 1 and 20000),
  masala   text   check (length(masala) < 200),
  at       timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_pos_group_idx on public.group_pos(group_id, at desc);

-- ٢) علامة المجموعة «وصلنا هنا» يحرّكها مالك القراءة
create table if not exists public.group_mark (
  group_id bigint primary key references public.group_reads on delete cascade,
  book_id  text not null,
  vol      int, page int, masala text,
  at       timestamptz not null default now(),
  set_by   uuid references auth.users on delete set null
);

-- ٣) أسئلة الباب: تُكتب مرة واحدة لكل (مجموعة، كتاب، باب) فيتطابق الجميع
create table if not exists public.group_quiz (
  group_id bigint not null references public.group_reads on delete cascade,
  qkey     text   not null check (length(qkey) between 1 and 120),
  items    jsonb  not null,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  primary key (group_id, qkey)
);

-- ٤) إجابة كل عضو ودرجته ومحاور ضعفه
create table if not exists public.group_quiz_ans (
  group_id bigint not null references public.group_reads on delete cascade,
  user_id  uuid   not null references auth.users on delete cascade,
  qkey     text   not null,
  answers  jsonb  not null,
  score    int    not null default 0 check (score >= 0),
  total    int    not null default 0 check (total >= 0),
  weak     jsonb,
  at       timestamptz not null default now(),
  primary key (group_id, user_id, qkey),
  foreign key (group_id, qkey) references public.group_quiz(group_id, qkey) on delete cascade
);

-- عضوية المجموعة: دالة محلية مستقلة عن توقيع gr_member (كان bigint=text يوقف الهجرة).
create or replace function public.gs_member(g bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
           select 1 from public.group_members m
           where m.group_id = g and m.user_id = auth.uid() and m.status <> 'left')
      or exists (
           select 1 from public.group_reads r
           where r.id = g and r.owner = auth.uid());
$$;

alter table public.group_pos      enable row level security;
alter table public.group_mark     enable row level security;
alter table public.group_quiz     enable row level security;
alter table public.group_quiz_ans enable row level security;

-- القراءة للأعضاء فقط، والكتابة كلها عبر الدوال (لا سياسات إدراج/تحديث مباشرة).
drop policy if exists "group_pos read" on public.group_pos;
create policy "group_pos read" on public.group_pos for select to authenticated
  using (public.gs_member(group_id));

drop policy if exists "group_mark read" on public.group_mark;
create policy "group_mark read" on public.group_mark for select to authenticated
  using (public.gs_member(group_id));

drop policy if exists "group_quiz read" on public.group_quiz;
create policy "group_quiz read" on public.group_quiz for select to authenticated
  using (public.gs_member(group_id));

-- إجابة العضو تُقرأ له وحده؛ والمشرف يرى الدرجات ومحاور الضعف لا الإجابات (انظر gs_quiz_board).
drop policy if exists "group_quiz_ans read own" on public.group_quiz_ans;
create policy "group_quiz_ans read own" on public.group_quiz_ans for select to authenticated
  using (user_id = auth.uid());

-- ٥) الدوال (في دوال language sql يُسبَق المعامل باسم الدالة: profiles فيه عمود g فيحجب الاسم)
create or replace function public.gs_pos_set(g bigint, p_book text, p_vol int, p_page int, p_masala text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.gs_member(g) then raise exception 'not a member'; end if;
  insert into public.group_pos(group_id, user_id, book_id, vol, page, masala, at)
  values (g, auth.uid(), p_book, p_vol, p_page, left(coalesce(p_masala,''),190), now())
  on conflict (group_id, user_id) do update
    set book_id = excluded.book_id, vol = excluded.vol, page = excluded.page,
        masala = excluded.masala, at = now();
end $$;

create or replace function public.gs_pos_list(g bigint)
returns table (user_id uuid, name text, book_id text, vol int, page int, masala text, at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.user_id, coalesce(pr.name,'عضو'), p.book_id, p.vol, p.page, p.masala, p.at
  from public.group_pos p
  left join public.profiles pr on pr.id = p.user_id
  where p.group_id = gs_pos_list.g and public.gs_member(gs_pos_list.g)
  order by p.at desc;
$$;

create or replace function public.gs_mark_set(g bigint, p_book text, p_vol int, p_page int, p_masala text default null)
returns void language plpgsql security definer set search_path = public as $$
declare owner_id uuid;
begin
  select owner into owner_id from public.group_reads where id = g;
  if auth.uid() is null or (auth.uid() <> owner_id and not public.is_staff()) then raise exception 'not allowed'; end if;
  insert into public.group_mark(group_id, book_id, vol, page, masala, at, set_by)
  values (g, p_book, p_vol, p_page, left(coalesce(p_masala,''),190), now(), auth.uid())
  on conflict (group_id) do update
    set book_id = excluded.book_id, vol = excluded.vol, page = excluded.page,
        masala = excluded.masala, at = now(), set_by = auth.uid();
end $$;

-- الأسئلة تُكتب مرة واحدة: أول كتابة تفوز، وما بعدها لا يغيّرها (فيتطابق الجميع)
create or replace function public.gs_quiz_put(g bigint, p_key text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare owner_id uuid; cur jsonb;
begin
  select owner into owner_id from public.group_reads where id = g;
  if auth.uid() is null or (auth.uid() <> owner_id and not public.is_staff()) then raise exception 'not allowed'; end if;
  insert into public.group_quiz(group_id, qkey, items, created_by)
  values (g, p_key, p_items, auth.uid())
  on conflict (group_id, qkey) do nothing;
  select items into cur from public.group_quiz where group_id = g and qkey = p_key;
  return cur;
end $$;

create or replace function public.gs_quiz_get(g bigint, p_key text)
returns jsonb language sql stable security definer set search_path = public as $$
  select q.items from public.group_quiz q where q.group_id = g and q.qkey = p_key and public.gs_member(g);
$$;

create or replace function public.gs_quiz_submit(g bigint, p_key text, p_answers jsonb, p_score int, p_total int, p_weak jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.gs_member(g) then raise exception 'not a member'; end if;
  if not exists (select 1 from public.group_quiz where group_id = g and qkey = p_key) then raise exception 'no quiz'; end if;
  insert into public.group_quiz_ans(group_id, user_id, qkey, answers, score, total, weak, at)
  values (g, auth.uid(), p_key, p_answers, greatest(p_score,0), greatest(p_total,0), p_weak, now())
  on conflict (group_id, user_id, qkey) do update
    set answers = excluded.answers, score = excluded.score, total = excluded.total,
        weak = excluded.weak, at = now();
end $$;

-- لوحة المشرف: الدرجة والمحاور فقط، بلا إجابات الأعضاء
create or replace function public.gs_quiz_board(g bigint, p_key text)
returns table (user_id uuid, name text, score int, total int, weak jsonb, at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare owner_id uuid;
begin
  select owner into owner_id from public.group_reads where id = g;
  if auth.uid() is null or (auth.uid() <> owner_id and not public.is_staff()) then raise exception 'not allowed'; end if;
  return query
    select a.user_id, coalesce(pr.name,'عضو'), a.score, a.total, a.weak, a.at
    from public.group_quiz_ans a
    left join public.profiles pr on pr.id = a.user_id
    where a.group_id = g and a.qkey = p_key
    order by a.at desc;
end $$;

-- ٦) الصلاحيات: للمسجَّلين فقط، ولا تنفيذ لغير المسجَّل
revoke execute on function public.gs_member(bigint) from public, anon;
revoke execute on function public.gs_pos_set(bigint,text,int,int,text) from public, anon;
revoke execute on function public.gs_pos_list(bigint) from public, anon;
revoke execute on function public.gs_mark_set(bigint,text,int,int,text) from public, anon;
revoke execute on function public.gs_quiz_put(bigint,text,jsonb) from public, anon;
revoke execute on function public.gs_quiz_get(bigint,text) from public, anon;
revoke execute on function public.gs_quiz_submit(bigint,text,jsonb,int,int,jsonb) from public, anon;
revoke execute on function public.gs_quiz_board(bigint,text) from public, anon;
grant execute on function public.gs_member(bigint) to authenticated;
grant execute on function public.gs_pos_set(bigint,text,int,int,text) to authenticated;
grant execute on function public.gs_pos_list(bigint) to authenticated;
grant execute on function public.gs_mark_set(bigint,text,int,int,text) to authenticated;
grant execute on function public.gs_quiz_put(bigint,text,jsonb) to authenticated;
grant execute on function public.gs_quiz_get(bigint,text) to authenticated;
grant execute on function public.gs_quiz_submit(bigint,text,jsonb,int,int,jsonb) to authenticated;
grant execute on function public.gs_quiz_board(bigint,text) to authenticated;
