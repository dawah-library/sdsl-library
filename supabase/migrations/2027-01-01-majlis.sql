-- مجلس المدارسة الجماعي (طلب المدير ١ يناير ٢٠٢٧، docs/madarasa.md). إضافة فقط: لا يُمس جدول ولا دالة قائمة. آمن لإعادة التشغيل.
-- يقوم على القراءة الجماعية القائمة (group_reads/group_members): العضوية والموعد والتذكير منها، وهنا خطة الدروس والتقدم والنقاش.
-- التراجع: 2027-01-01-majlis-down.sql

create table if not exists public.group_study (
  group_id bigint primary key references public.group_reads on delete cascade,
  plan jsonb not null check (pg_column_size(plan) < 200000),
  code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  cur int not null default 1 check (cur between 1 and 1000),
  meet text check (meet is null or (length(meet) < 400 and meet ~ '^https://')),
  at timestamptz not null default now()
);
create table if not exists public.group_done (
  group_id bigint not null references public.group_reads on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  k text not null check (k ~ '^[lx][0-9]{1,4}$'),            -- l3: أتم الدرس الثالث، x2: أدّى تمرين الوحدة الثانية
  score int, total int, at timestamptz not null default now(),
  primary key (group_id, user_id, k)
);
create table if not exists public.group_talk (
  id bigserial primary key,
  group_id bigint not null references public.group_reads on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  n int not null check (n between 1 and 1000),
  kind text not null default 'q' check (kind in ('q','f','a')),  -- سؤال، فائدة، جواب
  parent bigint references public.group_talk on delete cascade,
  body text not null check (length(body) between 2 and 1500),
  hidden boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists group_talk_idx on public.group_talk(group_id, n, id);
create index if not exists group_talk_user_idx on public.group_talk(user_id, at);
create index if not exists group_done_user_idx on public.group_done(user_id);
-- مدارسة العضو الفردية محفوظة في حسابه: صف لكل كتاب، لا يراه غيره
create table if not exists public.study_state (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id text not null check (length(book_id) between 1 and 80),
  data jsonb not null check (pg_column_size(data) < 300000),
  at timestamptz not null default now(),
  primary key (user_id, book_id)
);

alter table public.group_study enable row level security;
alter table public.group_done enable row level security;
alter table public.group_talk enable row level security;
alter table public.study_state enable row level security;
-- جداول المجلس لا تُقرأ ولا تُكتب مباشرة: كل شيء عبر الدوال التالية
revoke all on public.group_study, public.group_done, public.group_talk from anon, authenticated;
revoke all on public.study_state from anon, authenticated;
grant select, insert, update, delete on public.study_state to authenticated;
drop policy if exists "study_state own" on public.study_state;
create policy "study_state own" on public.study_state for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- عضو منضم أو مالك (المدعو الذي لم يقبل لا يُعد)
create or replace function public.md_in(g bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members m where m.group_id = md_in.g and m.user_id = auth.uid() and m.status = 'joined')
      or exists (select 1 from public.group_reads r where r.id = md_in.g and r.owner = auth.uid());
$$;
create or replace function public.md_lead(g bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_reads r where r.id = md_lead.g and r.owner = auth.uid()) or public.is_staff();
$$;

-- إنشاء المجلس. الخاص (invite) يعمل فورًا برابطه؛ والعام (public) يمر باعتماد الإدارة كسائر القراءات الجماعية
create or replace function public.md_create(p_book text, p_title text, p_note text, p_start date, p_days int, p_wd int[], p_pages int, p_time text, p_vis text, p_plan jsonb, p_meet text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g bigint; c text;
begin
  if auth.uid() is null then raise exception 'سجّل الدخول أولًا'; end if;
  if (select count(*) from public.group_reads where owner = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'بلغت حد اليوم في إنشاء المجالس'; end if;
  if jsonb_typeof(p_plan->'L') is distinct from 'array' or jsonb_array_length(p_plan->'L') not between 1 and 1000 then raise exception 'خطة غير صالحة'; end if;
  g := public.gr_create(p_book, p_title, p_note, p_start, least(365, greatest(1, p_days)), 1, p_pages, p_time, case when p_vis = 'public' then 'public' else 'invite' end, '{}', p_vis = 'public');
  if coalesce(array_length(p_wd, 1), 0) between 1 and 6 then perform public.gr_set_days(g, p_wd); end if;
  insert into public.group_study(group_id, plan, meet) values (g, p_plan, nullif(p_meet, '')) returning code into c;
  return jsonb_build_object('id', g, 'code', c);
end $$;

-- فتح المجلس: للعضو كاملًا، ولمن معه رمز الرابط (أو كان المجلس عامًّا) تعريفٌ يسبق الانضمام
create or replace function public.md_get(g bigint, p_code text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r public.group_reads; s public.group_study; i boolean;
begin
  select * into r from public.group_reads x where x.id = md_get.g; select * into s from public.group_study x where x.group_id = md_get.g;
  if r.id is null or s.group_id is null then return null; end if;
  i := public.md_in(md_get.g) or public.is_staff();
  if not i and not (r.visibility = 'public' and r.status = 'active') and (p_code is null or p_code <> s.code) then return null; end if;
  return jsonb_build_object('id', r.id, 'book', r.book_id, 'title', r.title, 'note', r.note, 'start', r.start_date, 'wd', r.week_days, 'time', r.read_time, 'vis', r.visibility, 'status', r.status,
    'in', public.md_in(md_get.g), 'lead', public.md_lead(md_get.g), 'cur', s.cur, 'plan', s.plan,
    'n', (select count(*) from public.group_members m where m.group_id = md_get.g and m.status = 'joined'),
    'owner', (select p.name from public.profiles p where p.id = r.owner),
    'code', case when i then s.code end, 'meet', case when i then s.meet end);
end $$;

create or replace function public.md_join(g bigint, p_code text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r public.group_reads; c text;
begin
  select * into r from public.group_reads x where x.id = md_join.g; select s.code into c from public.group_study s where s.group_id = md_join.g;
  if auth.uid() is null then raise exception 'سجّل الدخول أولًا'; end if;
  if r.id is null or c is null or r.status <> 'active' then raise exception 'المجلس غير مفتوح'; end if;
  if r.visibility <> 'public' and p_code is distinct from c and not exists (select 1 from public.group_members m where m.group_id = md_join.g and m.user_id = auth.uid() and m.status = 'invited') then raise exception 'الانضمام برابط المجلس وحده'; end if;
  if (select count(*) from public.group_members m where m.group_id = md_join.g and m.status = 'joined') >= 200 then raise exception 'اكتمل عدد المجلس'; end if;
  insert into public.group_members(group_id, user_id, status) values (md_join.g, auth.uid(), 'joined')
  on conflict (group_id, user_id) do update set status = 'joined', joined_at = now();
end $$;

create or replace function public.md_mine() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'book', r.book_id, 'cur', s.cur, 'status', r.status, 'lessons', jsonb_array_length(s.plan->'L'),
    'done', (select count(*) from public.group_done d where d.group_id = r.id and d.user_id = auth.uid() and d.k like 'l%')) order by r.created_at desc), '[]'::jsonb)
  from public.group_members m join public.group_reads r on r.id = m.group_id join public.group_study s on s.group_id = r.id
  where m.user_id = auth.uid() and m.status = 'joined' and r.status in ('active','requested');
$$;

create or replace function public.md_done(g bigint, p_k text, p_score int default null, p_total int default null, p_undo boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.md_in(g) then raise exception 'انضم إلى المجلس أولًا'; end if;
  if p_total is not null and (p_total not between 1 and 60 or p_score is null or p_score not between 0 and p_total) then raise exception 'درجة غير صالحة'; end if;
  if p_undo then delete from public.group_done d where d.group_id = md_done.g and d.user_id = auth.uid() and d.k = p_k; return; end if;
  insert into public.group_done(group_id, user_id, k, score, total) values (md_done.g, auth.uid(), p_k, p_score, p_total)
  on conflict (group_id, user_id, k) do update set score = excluded.score, total = excluded.total, at = now();
end $$;

-- لوحة المجلس: الدروس المتمة يراها الأعضاء؛ ودرجات التمارين لصاحبها ولقائد المجلس وحدهما
create or replace function public.md_board(g bigint) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare ld boolean := public.md_lead(md_board.g);
begin
  if not public.md_in(md_board.g) and not ld then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(x order by (x->>'joined')), '[]'::jsonb) from (
    select jsonb_build_object('me', m.user_id = auth.uid(), 'name', coalesce(p.name, 'عضو'), 'joined', m.joined_at,
      'l', (select coalesce(jsonb_agg(substr(d.k, 2)::int), '[]'::jsonb) from public.group_done d where d.group_id = m.group_id and d.user_id = m.user_id and d.k like 'l%'),
      'x', case when ld or m.user_id = auth.uid() then (select coalesce(jsonb_agg(jsonb_build_array(substr(d.k, 2)::int, d.score, d.total)), '[]'::jsonb) from public.group_done d where d.group_id = m.group_id and d.user_id = m.user_id and d.k like 'x%') end) x
    from public.group_members m left join public.profiles p on p.id = m.user_id where m.group_id = md_board.g and m.status = 'joined') t);
end $$;

-- ضبط القائد: الدرس الحالي (ويصل الأعضاءَ إشعار واحد بالانتقال) ورابط اللقاء
create or replace function public.md_set(g bigint, p_cur int default null, p_meet text default null) returns void
language plpgsql security definer set search_path = public as $$
declare s public.group_study; r public.group_reads; t text;
begin
  if not public.md_lead(md_set.g) then raise exception 'لقائد المجلس وحده'; end if;
  select * into s from public.group_study x where x.group_id = md_set.g for update; select * into r from public.group_reads x where x.id = md_set.g;
  if p_meet is not null then update public.group_study x set meet = nullif(trim(p_meet), '') where x.group_id = md_set.g; end if;
  if p_cur is not null and p_cur <> s.cur and p_cur between 1 and jsonb_array_length(s.plan->'L') then
    update public.group_study x set cur = p_cur where x.group_id = md_set.g;
    if p_cur > s.cur then t := s.plan->'L'->(p_cur - 1)->>0;
      insert into public.notifications(user_id, title, body, url)
      select m.user_id, 'درس المجلس الآن: ' || left(coalesce(t, ''), 120), r.title, '#/madarasa/g/' || md_set.g from public.group_members m
      where m.group_id = md_set.g and m.status = 'joined' and m.user_id <> auth.uid()
        and not exists (select 1 from public.notifications n where n.user_id = m.user_id and n.url = '#/madarasa/g/' || md_set.g and n.created_at > now() - interval '6 hours');
    end if;
  end if;
end $$;

create or replace function public.md_say(g bigint, p_n int, p_kind text, p_body text, p_parent bigint default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.md_in(g) then raise exception 'انضم إلى المجلس أولًا'; end if;
  if not exists (select 1 from public.group_reads r where r.id = md_say.g and r.status = 'active') then raise exception 'المجلس غير مفتوح'; end if;
  if (select count(*) from public.group_talk t where t.user_id = auth.uid() and t.at > now() - interval '1 day') >= 60 then raise exception 'بلغت حد اليوم من المشاركات'; end if;
  if p_parent is not null and not exists (select 1 from public.group_talk t where t.id = p_parent and t.group_id = md_say.g and t.n = p_n and t.parent is null) then raise exception 'السؤال غير موجود'; end if;
  insert into public.group_talk(group_id, user_id, n, kind, parent, body) values (md_say.g, auth.uid(), p_n, case when p_parent is null then (case when p_kind = 'f' then 'f' else 'q' end) else 'a' end, p_parent, trim(p_body));
end $$;
create or replace function public.md_talk(g bigint, p_n int) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'k', t.kind, 'p', t.parent, 'b', t.body, 'h', t.hidden, 'at', t.at, 'me', t.user_id = auth.uid(), 'name', coalesce(p.name, 'عضو')) order by t.id), '[]'::jsonb)
  from (select * from public.group_talk x where x.group_id = md_talk.g and x.n = p_n order by x.id desc limit 300) t left join public.profiles p on p.id = t.user_id
  where (public.md_in(md_talk.g) or public.is_staff()) and (not t.hidden or public.md_lead(md_talk.g));
$$;
-- القائد يخفي ويعيد؛ وصاحب المشاركة يحذف مشاركته ما لم يجب عنها غيره (فلا تضيع أجوبة الآخرين)
create or replace function public.md_hide(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
declare t public.group_talk;
begin
  select * into t from public.group_talk x where x.id = p_id;
  if t.id is null then return; end if;
  if t.user_id = auth.uid() and not exists (select 1 from public.group_talk a where a.parent = t.id and a.user_id <> auth.uid()) then delete from public.group_talk x where x.id = p_id;
  elsif public.md_lead(t.group_id) then update public.group_talk x set hidden = not x.hidden where x.id = p_id;
  else raise exception 'غير مسموح'; end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['md_in(bigint)','md_lead(bigint)','md_create(text,text,text,date,int,int[],int,text,text,jsonb,text)','md_join(bigint,text)','md_mine()','md_done(bigint,text,int,int,boolean)','md_board(bigint)','md_set(bigint,int,text)','md_say(bigint,int,text,text,bigint)','md_talk(bigint,int)','md_hide(bigint)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  revoke execute on function public.md_get(bigint,text) from public; grant execute on function public.md_get(bigint,text) to anon, authenticated;
end $$;
