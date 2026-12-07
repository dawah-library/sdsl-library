-- فحص للقراءة فقط: حالة RLS وسياسات الجداول العامة
select c.relname as tbl, c.relrowsecurity as rls,
 coalesce((select string_agg(p.cmd||':'||array_to_string(p.roles,'/')||':'||coalesce(left(p.qual,70),'-')||'|'||coalesce(left(p.with_check,50),'-'), ' ## ' order by p.cmd) from pg_policies p where p.schemaname='public' and p.tablename=c.relname),'(بلا سياسة)') as pol,
 (select string_agg(distinct g.grantee||'.'||g.privilege_type, ',') from information_schema.role_table_grants g where g.table_schema='public' and g.table_name=c.relname and g.grantee in ('anon','authenticated') and g.privilege_type in ('INSERT','UPDATE','DELETE')) as w
from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' order by c.relrowsecurity, c.relname;
