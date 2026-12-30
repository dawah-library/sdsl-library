-- البرامج الدراسية (barnamaj.js، طلب المدير ٣٠ ديسمبر ٢٠٢٦): شهادة إتمام مقرر (course) وشهادة إتمام برنامج (prog).
-- إضافة فقط: لا يُمس issue_cert ولا شهادة قائمة. آمن لإعادة التشغيل. التراجع: 2026-12-30-study-programs-down.sql
-- الثقة: درجة الاختبار تُصحَّح في المتصفح كما في شهادة اختبار الكتاب (quiz)، والخادم يفرض الحد الأدنى للأسئلة والنسبة،
-- ويأخذ عنوان المقرر من جدوله لا من الطلب؛ وشهادة البرنامج لا تصدر إلا إذا وُجدت في الجدول شهادات المقررات كلها لهذا الحساب.

alter table public.certificates drop constraint if exists certificates_kind_check;
alter table public.certificates add constraint certificates_kind_check check (kind in ('quiz','read','group','tala','card','course','prog'));

create table if not exists public.study_programs (
  id text primary key check (length(id) <= 60),
  title text not null check (length(title) <= 120),
  courses jsonb not null default '[]'::jsonb,
  pass_pct int not null default 60 check (pass_pct between 50 and 100),
  min_q int not null default 10 check (min_q between 5 and 50)
);
alter table public.study_programs enable row level security;
drop policy if exists "programs read" on public.study_programs;
create policy "programs read" on public.study_programs for select using (true);
revoke insert, update, delete on public.study_programs from anon, authenticated;

insert into public.study_programs(id, title, courses) values ('bidaya', 'البداية', '[{"id": "bidaya-1", "t": "المرحلة الأولى: العقيدة والتفسير والحديث والفقه والسيرة والآداب"}, {"id": "bidaya-2", "t": "المرحلة الثانية: العقيدة والتفسير والحديث والفقه والسيرة والآداب"}, {"id": "bidaya-3", "t": "المرحلة الثالثة: العقيدة والتفسير والحديث والفقه والسيرة والآداب"}, {"id": "bidaya-4", "t": "قضايا الشباب المعاصرة"}, {"id": "bidaya-5", "t": "شاب يحمل رسالته — التقنية والدعوة والأدب"}, {"id": "bidaya-6", "t": "جيل رباني على بصيرة — الانتماء للدعوة والعمل الجماعي"}, {"id": "bidaya-7", "t": "بصيرة في زمن الفتن — الإيمان والكفر، والولاء والبراء، والشبهات، والسياسة الشرعية"}]'::jsonb)
  on conflict (id) do update set title = excluded.title, courses = excluded.courses;

create or replace function public.issue_prog_cert(k text, r text, nm text default null, sc int default null, nq int default null)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rec public.certificates; pg public.study_programs; ct text; why text; nme text; cd text; ttl text; need int; have int;
begin
  if uid is null then return json_build_object('ok', false, 'err', 'login'); end if;
  if k not in ('course','prog') or r is null or length(r) > 120 then return json_build_object('ok', false, 'err', 'kind'); end if;
  select * into rec from public.certificates c where c.user_id = uid and c.kind = k and c.ref = r;
  if found then return json_build_object('ok', true, 'code', rec.code, 'existing', true); end if;
  if k = 'course' then
    select p.* into pg from public.study_programs p where p.courses @> jsonb_build_array(jsonb_build_object('id', r)) limit 1;
    if not found then return json_build_object('ok', false, 'err', 'course'); end if;
    select e->>'t' into ct from jsonb_array_elements(pg.courses) e where e->>'id' = r limit 1;
    if sc is null or nq is null or nq < pg.min_q or nq > 60 or sc < 0 or sc > nq or sc * 100 < nq * pg.pass_pct then return json_build_object('ok', false, 'err', 'score'); end if;
    ttl := 'مقرر «' || ct || '» من برنامج «' || pg.title || '»';
    why := 'اجتاز الاختبار النهائي لمقرر «' || ct || '» من برنامج «' || pg.title || '» بنسبة ' || round(sc * 100.0 / nq) || '٪';
  else
    select p.* into pg from public.study_programs p where p.id = r;
    if not found then return json_build_object('ok', false, 'err', 'program'); end if;
    need := jsonb_array_length(pg.courses);
    select count(*) into have from public.certificates c where c.user_id = uid and c.kind = 'course' and c.ref in (select e->>'id' from jsonb_array_elements(pg.courses) e);
    if need = 0 or have < need then return json_build_object('ok', false, 'err', 'courses', 'have', have, 'need', need); end if;
    ttl := 'برنامج «' || pg.title || '»';
    why := 'أتمّ برنامج «' || pg.title || '» باجتياز مقرراته كلها (' || need || ')';
  end if;
  nme := nullif(left(btrim(coalesce(nm, '')), 80), '');
  if nme is null then select p.name into nme from public.profiles p where p.id = uid; end if;
  nme := coalesce(nullif(btrim(nme), ''), 'دارس في المكتبة');
  cd := 'DL-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
  insert into public.certificates(user_id, code, kind, ref, title, reason, name, score)
    values (uid, cd, k, r, left(ttl, 200), left(why, 400), nme, case when k = 'course' then round(sc * 100.0 / nq)::int end);
  insert into public.notifications(user_id, title, body, url) values (uid, 'استحققت شهادة', left(why, 400), '#/certs');
  return json_build_object('ok', true, 'code', cd);
end $$;
revoke all on function public.issue_prog_cert(text, text, text, int, int) from public, anon;
grant execute on function public.issue_prog_cert(text, text, text, int, int) to authenticated;
