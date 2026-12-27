-- مسبار مؤقت (يُحذف بعد الاستعمال): يكشف توقيعات دوال المجموعات القائمة وأعمدة جداولها.
select p.proname as name,
       pg_get_function_arguments(p.oid) as args,
       pg_get_function_result(p.oid) as ret
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('gr_member','is_staff','gr_create','gr_join')
order by p.proname;
select table_name, column_name, data_type
from information_schema.columns
where table_schema='public' and table_name in ('group_reads','group_members','group_read_members','profiles')
order by table_name, ordinal_position;
