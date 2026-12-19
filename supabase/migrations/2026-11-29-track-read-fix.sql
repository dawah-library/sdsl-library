-- إصلاح track_read (صيانة ٢٩ نوفمبر ٢٠٢٦): كان كل استدعاء من عضو مسجّل يفشل بخطأ 42702 (العمود total ملتبس بالوسيط)، فلا يُحفظ تقدم القراءة في book_reads. طُبّق على Supabase. آمن للتكرار.
create or replace function public.track_read(bid text, pg int, total int, is_open boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if bid is null or length(bid) > 80 or pg is null or pg < 1 or pg > 100000 then return; end if;
  insert into public.content_daily(day, book_id, opens, pages) values (current_date, bid, case when is_open then 1 else 0 end, 1)
  on conflict (day, book_id) do update set opens = public.content_daily.opens + excluded.opens, pages = public.content_daily.pages + 1;
  if uid is not null then
    insert into public.book_reads(user_id, book_id, total, pages, last_page) values (uid, bid, greatest(coalesce(track_read.total,0),0), array[pg], pg)
    on conflict (user_id, book_id) do update set
      total = greatest(excluded.total, public.book_reads.total),
      pages = case when pg = any(public.book_reads.pages) or cardinality(public.book_reads.pages) >= 20000 then public.book_reads.pages else public.book_reads.pages || pg end,
      last_at = now(), last_page = pg;
    -- الأعمدة مؤهلة باسم الجدول: total اسم وسيط أيضًا، وبدونه خطأ 42702 (عمود ملتبس) لكل عضو مسجّل
    update public.book_reads br set done_at = now()
      where br.user_id = uid and br.book_id = bid and br.done_at is null and br.total > 0 and cardinality(br.pages) >= ceil(br.total * 0.9);
  end if;
end $$;
