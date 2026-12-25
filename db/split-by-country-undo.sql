-- Goes back to the single jobs table from before db/split-by-country.sql, and deletes the country tables.
-- Only before the next crawl: it stops by itself if the country tables have newer jobs than the old table.
--     psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/split-by-country-undo.sql
begin;
set local statement_timeout = 0;
set local lock_timeout = '30s';
do $$
declare ix record;
begin
  if to_regclass('jobs_before_split') is null then raise exception 'jobs_before_split is not there, so there is nothing to go back to.'; end if;
  lock table jobs, jobs_before_split in access exclusive mode;
  if exists (select 1 from jobs) and (select max(last_seen) from jobs) is distinct from (select max(last_seen) from jobs_before_split) then
    raise exception 'A crawl has saved jobs since the split, so the old table is out of date. Nothing was changed.';
  end if;
  drop table jobs;
  alter table jobs_before_split rename to jobs;
  for ix in select c.relname as name from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = 'jobs'::regclass loop
    execute format('alter index %I rename to %I', ix.name, regexp_replace(ix.name, '_old$', ''));
  end loop;
end $$;
commit;
