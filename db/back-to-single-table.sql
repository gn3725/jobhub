-- Puts the single jobs table from before the country split back in use, also after a crawl has filled some of the
-- country tables. Only renames, so it takes a moment, and deletes nothing: the country tables stay as jobs_by_country.
--     psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/back-to-single-table.sql
begin;
set local statement_timeout = 0;
set local lock_timeout = '10s';
do $$
declare ix record;
begin
  if to_regclass('jobs_before_split') is null then raise exception 'jobs_before_split is not there, so there is nothing to go back to.'; end if;
  if to_regclass('jobs_by_country') is not null then raise exception 'jobs_by_country already exists. Look at it first.'; end if;
  lock table jobs, jobs_before_split in access exclusive mode;
  for ix in select c.relname as name from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = 'jobs'::regclass loop
    execute format('alter index %I rename to %I', ix.name, ix.name || '_by_country');
  end loop;
  alter table jobs rename to jobs_by_country;
  alter table jobs_before_split rename to jobs;
  for ix in select c.relname as name from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = 'jobs'::regclass loop
    execute format('alter index %I rename to %I', ix.name, regexp_replace(ix.name, '_old$', ''));
  end loop;
end $$;
commit;
