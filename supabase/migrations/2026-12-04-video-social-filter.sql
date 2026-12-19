-- فلتر التعليقات على الخادم: يمنع الإدراج إن احتوى النص مصطلحًا محظورًا (بعد تطبيع التشكيل والتطويل). إضافة فقط.
create table if not exists public.video_blocked_terms (term text primary key);
alter table public.video_blocked_terms enable row level security;
drop policy if exists "vbt staff" on public.video_blocked_terms;
create policy "vbt staff" on public.video_blocked_terms for all using (public.is_staff()) with check (public.is_staff());
insert into public.video_blocked_terms(term) values
 ('كلب'),('حمار'),('قذر'),('لعن'),('زبال'),('حقير'),('اخرس'),('تفو'),('خنزير'),('غبي'),('احمق'),('سخيف'),('عاهر'),('شرموط'),('ابن الحرام'),('يلعن'),('fuck'),('shit'),('bitch'),('porn')
 on conflict do nothing;

create or replace function public.video_norm(t text) returns text language sql immutable as $$
  select lower(regexp_replace(translate(t, 'أإآىةـ', 'ااايه'), '[ًٌٍَُِّْـ]', '', 'g'))
$$;

create or replace function public.video_comment_filter() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.video_blocked_terms b where position(public.video_norm(b.term) in public.video_norm(new.body)) > 0) then
    raise exception 'comment_blocked' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists video_comment_filter on public.video_comments;
create trigger video_comment_filter before insert on public.video_comments for each row execute function public.video_comment_filter();
