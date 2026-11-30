-- الشهادات الرقمية وبطاقات التشجيع. الصورة تُرسم في متصفح العضو ولا تُخزَّن؛ يُحفظ سجل صغير فقط.
-- التشغيل: انسخ هذا الملف كله في Supabase > SQL Editor > Run. آمن لإعادة التشغيل.
create table if not exists public.certificates (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  code text not null unique,
  kind text not null check (kind in ('quiz','read','group','tala','card')),
  ref text not null check (length(ref) <= 120),
  title text not null check (length(title) <= 200),
  reason text not null check (length(reason) <= 400),
  name text not null check (length(name) between 1 and 80),
  score int, created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
alter table public.certificates enable row level security;
drop policy if exists "certs own or staff read" on public.certificates;
create policy "certs own or staff read" on public.certificates for select using ((select auth.uid()) = user_id or public.is_staff());
-- لا إدراج ولا تعديل من الواجهة: الإصدار عبر الدالة وحدها
revoke insert, update, delete on public.certificates from anon, authenticated;

create or replace function public.issue_cert(k text, r text, ttl text, nm text, sc int default null, nq int default null)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rec public.certificates; br public.book_reads; nme text; cd text; why text;
begin
  if uid is null then return json_build_object('ok', false, 'err', 'login'); end if;
  if k not in ('quiz','read') or r is null or length(r) > 120 then return json_build_object('ok', false, 'err', 'kind'); end if;
  select * into rec from public.certificates c where c.user_id = uid and c.kind = k and c.ref = r;
  if found then return json_build_object('ok', true, 'code', rec.code, 'existing', true); end if;
  select * into br from public.book_reads b where b.user_id = uid and b.book_id = r;
  if k = 'read' then
    if br.done_at is null then return json_build_object('ok', false, 'err', 'notdone'); end if;
    why := 'أتمّ قراءة كتاب «' || left(ttl, 120) || '» في المكتبة';
  else
    -- الاختبار يُصحَّح في المتصفح، فيُشترط معه نشاط قراءة مسجَّل على الخادم لهذا الكتاب (٢٠٪ من صفحاته على الأقل)
    if sc is null or nq is null or nq < 8 or sc * 100 < nq * 80 or sc > nq then return json_build_object('ok', false, 'err', 'score'); end if;
    if br.user_id is null or br.total <= 0 or cardinality(br.pages) < ceil(br.total * 0.2) then return json_build_object('ok', false, 'err', 'noread'); end if;
    why := 'أتمّ اختبار كتاب «' || left(ttl, 120) || '» بنسبة ' || round(sc * 100.0 / nq) || '٪';
  end if;
  nme := nullif(left(btrim(coalesce(nm, '')), 80), '');
  if nme is null then select p.name into nme from public.profiles p where p.id = uid; end if;
  nme := coalesce(nullif(btrim(nme), ''), 'قارئ المكتبة');
  cd := 'DL-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
  insert into public.certificates(user_id, code, kind, ref, title, reason, name, score)
    values (uid, cd, k, r, left(ttl, 200), why, nme, case when k = 'quiz' then round(sc * 100.0 / nq)::int end);
  insert into public.notifications(user_id, title, body, url)
    values (uid, 'استحققت شهادة', why, '#/certs');
  return json_build_object('ok', true, 'code', cd);
end $$;
revoke execute on function public.issue_cert(text,text,text,text,int,int) from public, anon;
grant execute on function public.issue_cert(text,text,text,text,int,int) to authenticated;

-- التحقق العلني: يعرض الرمز والاسم والسبب والتاريخ فقط
create or replace function public.verify_cert(cd text)
returns table(code text, kind text, title text, reason text, name text, created_at timestamptz)
language sql security definer set search_path = public stable as $$
  select c.code, c.kind, c.title, c.reason, c.name, c.created_at from public.certificates c where c.code = upper(btrim(cd)) limit 1;
$$;
revoke execute on function public.verify_cert(text) from public;
grant execute on function public.verify_cert(text) to anon, authenticated;
