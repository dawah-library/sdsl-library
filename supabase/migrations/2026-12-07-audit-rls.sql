-- read-only: risky spots only (compact). n_rls_off: tables without RLS; open_w: write policies open to anon/public with qual true or null
select (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity) as rls_off_n,
 (select string_agg(c.relname,',') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity) as rls_off,
 (select string_agg(tablename||'.'||cmd||'.'||array_to_string(roles,'/'),',') from pg_policies where schemaname='public' and cmd in ('INSERT','UPDATE','DELETE','ALL') and (roles && array['anon','public']::name[]) ) as anon_write_pol,
 (select string_agg(tablename||'.'||cmd,',') from pg_policies where schemaname='public' and cmd in ('INSERT','UPDATE','DELETE','ALL') and coalesce(qual,'true') in ('true','(true)') and coalesce(with_check,'true') in ('true','(true)')) as open_write_pol,
 (select string_agg(tablename||'.'||policyname,',') from pg_policies where schemaname='public' and cmd in ('SELECT','ALL') and qual in ('true','(true)') and (roles && array['anon','public']::name[])) as anon_read_all;
