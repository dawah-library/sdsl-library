do $$
declare s text; c text;
begin
  select string_agg(p.proname || '(' || pg_get_function_arguments(p.oid) || ')', ' | ')
    into s
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('gr_member','is_staff','gr_create','gr_join');
  select string_agg(table_name || '.' || column_name || ':' || data_type, ' | ')
    into c
    from information_schema.columns
   where table_schema = 'public' and table_name in ('group_reads','group_members','group_read_members');
  raise exception 'PROBE_FUNCS % || PROBE_COLS %', coalesce(s,'none'), coalesce(c,'none');
end $$;
