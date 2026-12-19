-- Read-only audit (no changes): privileges held by anon/authenticated on public tables.
select grantee, privilege_type, count(distinct table_name) as tables
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
group by 1, 2 order by 1, 2;
