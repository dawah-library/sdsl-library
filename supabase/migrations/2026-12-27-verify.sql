-- فحص الحسابين على مستوى القاعدة — داخل معاملة تُلغى في النهاية (لا يبقى أثر).
do $$
declare
  g bigint; u1 uuid; u2 uuid; u3 uuid; r1 int; r2 int; r3 text; q jsonb; b int; sub text;
begin
  select r.id, r.owner into g, u1
    from public.group_reads r
   where exists (select 1 from public.group_members m where m.group_id = r.id and m.status <> 'left')
   limit 1;
  if g is null then raise exception 'VERIFY فشل: لا توجد قراءة جماعية بعضو غير المالك'; end if;
  select m.user_id into u2 from public.group_members m
   where m.group_id = g and m.status <> 'left' and m.user_id <> u1 limit 1;
  select p.id into u3 from public.profiles p where p.id <> u1 and p.id <> coalesce(u2, u1) limit 1;

  -- المستخدم الأول (المالك)
  perform set_config('request.jwt.claims', json_build_object('sub', u1)::text, true);
  perform set_config('role', 'authenticated', true);
  perform public.gs_pos_set(g, 'fiqhmanhaji-v06', 6, 63, 'مسألة المالك');
  select count(*) into r1 from public.gs_pos_list(g);

  -- المستخدم الثاني (عضو)
  perform set_config('request.jwt.claims', json_build_object('sub', u2)::text, true);
  perform public.gs_pos_set(g, 'fiqhmanhaji-v06', 6, 70, 'مسألة العضو');
  select count(*) into r2 from public.gs_pos_list(g);

  -- الأسئلة: المالك يكتبها مرة واحدة، والعضو يقرأها ويجيب
  perform set_config('request.jwt.claims', json_build_object('sub', u1)::text, true);
  q := public.gs_quiz_put(g, 'raba-verify', '[{"q":"سؤال تجربة"}]'::jsonb);
  perform set_config('request.jwt.claims', json_build_object('sub', u2)::text, true);
  q := public.gs_quiz_get(g, 'raba-verify');
  perform public.gs_quiz_submit(g, 'raba-verify', '[0]'::jsonb, 1, 1, '[]'::jsonb);
  perform set_config('request.jwt.claims', json_build_object('sub', u1)::text, true);
  select count(*) into b from public.gs_quiz_board(g, 'raba-verify');

  -- مستخدم ثالث غير عضو: يجب ألا يرى المواضع
  r3 := 'n/a';
  if u3 is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', u3)::text, true);
    begin
      select count(*) into r1 from public.gs_pos_list(g);
      r3 := 'رأى ' || r1 || ' موضعًا (خطأ)';
    exception when others then
      r3 := 'مُنع: ' || sqlerrm;
    end;
  end if;

  raise exception 'VERIFY_OK group=% owner=% member=% pos_owner=% pos_member=% quiz_items=% board_rows=% nonmember=%',
    g, u1, u2, r1, r2, coalesce(jsonb_array_length(q), -1), b, r3;
end $$;
