-- UrJobHub: give every country its own jobs table.
--
-- After this, "jobs" is one name in front of 96 tables: jobs_india, jobs_united_states, jobs_germany...
-- Each table holds that country's job listings with their skills. Jobs with no single country ("Worldwide",
-- "Europe", unknown) are in jobs_other. The website and the crawl keep using "jobs", and Postgres goes straight
-- to the right country's table:
--     select * from jobs where country = 'India';     -- reads only jobs_india
--     select * from jobs_india;                       -- the same table, directly (crawler's login)
--
-- BEFORE: merge and deploy PR 81 (the crawl can't save into the split table without it), and take an RDS snapshot.
-- RUN:    with the crawler's login (jobhub_crawler), not while a crawl is running:
--             psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/split-by-country.sql
--         or from GitHub: Actions > Split jobs by country (check first, then split)
-- SAFE:   it is one transaction. If anything fails, nothing has changed. The website can read jobs while it runs.
--         The old table is kept as jobs_before_split. To go back: db/split-by-country-undo.sql
--
-- If the website's log ever says "out of shared memory", raise max_locks_per_transaction to 256 in the RDS parameter
-- group and restart the database: worldwide searches open every country's table.

begin;
set local statement_timeout = 0;
set local lock_timeout = '30s';

-- The new tables must belong to the same login as the old one, or the crawl can't write to them.
do $$ begin
  execute format('set local role %I', (select tableowner from pg_tables where schemaname = 'public' and tablename = 'jobs'));
end $$;

-- Nobody can change jobs while they are copied. Reading still works.
lock table jobs in share mode;

-- 1. One table per country
create table jobs_new (like jobs including defaults including generated including storage) partition by list (country);

create table jobs_algeria            partition of jobs_new for values in ('Algeria');
create table jobs_argentina          partition of jobs_new for values in ('Argentina');
create table jobs_armenia            partition of jobs_new for values in ('Armenia');
create table jobs_australia          partition of jobs_new for values in ('Australia');
create table jobs_austria            partition of jobs_new for values in ('Austria');
create table jobs_bahrain            partition of jobs_new for values in ('Bahrain');
create table jobs_bangladesh         partition of jobs_new for values in ('Bangladesh');
create table jobs_belgium            partition of jobs_new for values in ('Belgium');
create table jobs_bolivia            partition of jobs_new for values in ('Bolivia');
create table jobs_brazil             partition of jobs_new for values in ('Brazil');
create table jobs_bulgaria           partition of jobs_new for values in ('Bulgaria');
create table jobs_cambodia           partition of jobs_new for values in ('Cambodia');
create table jobs_canada             partition of jobs_new for values in ('Canada');
create table jobs_chile              partition of jobs_new for values in ('Chile');
create table jobs_china              partition of jobs_new for values in ('China');
create table jobs_colombia           partition of jobs_new for values in ('Colombia');
create table jobs_costa_rica         partition of jobs_new for values in ('Costa Rica');
create table jobs_croatia            partition of jobs_new for values in ('Croatia');
create table jobs_cyprus             partition of jobs_new for values in ('Cyprus');
create table jobs_czechia            partition of jobs_new for values in ('Czechia');
create table jobs_denmark            partition of jobs_new for values in ('Denmark');
create table jobs_dominican_republic partition of jobs_new for values in ('Dominican Republic');
create table jobs_ecuador            partition of jobs_new for values in ('Ecuador');
create table jobs_egypt              partition of jobs_new for values in ('Egypt');
create table jobs_estonia            partition of jobs_new for values in ('Estonia');
create table jobs_ethiopia           partition of jobs_new for values in ('Ethiopia');
create table jobs_finland            partition of jobs_new for values in ('Finland');
create table jobs_france             partition of jobs_new for values in ('France');
create table jobs_germany            partition of jobs_new for values in ('Germany');
create table jobs_ghana              partition of jobs_new for values in ('Ghana');
create table jobs_greece             partition of jobs_new for values in ('Greece');
create table jobs_guatemala          partition of jobs_new for values in ('Guatemala');
create table jobs_hong_kong          partition of jobs_new for values in ('Hong Kong');
create table jobs_hungary            partition of jobs_new for values in ('Hungary');
create table jobs_iceland            partition of jobs_new for values in ('Iceland');
create table jobs_india              partition of jobs_new for values in ('India');
create table jobs_indonesia          partition of jobs_new for values in ('Indonesia');
create table jobs_ireland            partition of jobs_new for values in ('Ireland');
create table jobs_israel             partition of jobs_new for values in ('Israel');
create table jobs_italy              partition of jobs_new for values in ('Italy');
create table jobs_japan              partition of jobs_new for values in ('Japan');
create table jobs_jordan             partition of jobs_new for values in ('Jordan');
create table jobs_kazakhstan         partition of jobs_new for values in ('Kazakhstan');
create table jobs_kenya              partition of jobs_new for values in ('Kenya');
create table jobs_kuwait             partition of jobs_new for values in ('Kuwait');
create table jobs_latvia             partition of jobs_new for values in ('Latvia');
create table jobs_lebanon            partition of jobs_new for values in ('Lebanon');
create table jobs_lithuania          partition of jobs_new for values in ('Lithuania');
create table jobs_luxembourg         partition of jobs_new for values in ('Luxembourg');
create table jobs_malaysia           partition of jobs_new for values in ('Malaysia');
create table jobs_malta              partition of jobs_new for values in ('Malta');
create table jobs_mauritius          partition of jobs_new for values in ('Mauritius');
create table jobs_mexico             partition of jobs_new for values in ('Mexico');
create table jobs_morocco            partition of jobs_new for values in ('Morocco');
create table jobs_nepal              partition of jobs_new for values in ('Nepal');
create table jobs_netherlands        partition of jobs_new for values in ('Netherlands');
create table jobs_new_zealand        partition of jobs_new for values in ('New Zealand');
create table jobs_nigeria            partition of jobs_new for values in ('Nigeria');
create table jobs_norway             partition of jobs_new for values in ('Norway');
create table jobs_oman               partition of jobs_new for values in ('Oman');
create table jobs_pakistan           partition of jobs_new for values in ('Pakistan');
create table jobs_panama             partition of jobs_new for values in ('Panama');
create table jobs_paraguay           partition of jobs_new for values in ('Paraguay');
create table jobs_peru               partition of jobs_new for values in ('Peru');
create table jobs_philippines        partition of jobs_new for values in ('Philippines');
create table jobs_poland             partition of jobs_new for values in ('Poland');
create table jobs_portugal           partition of jobs_new for values in ('Portugal');
create table jobs_puerto_rico        partition of jobs_new for values in ('Puerto Rico');
create table jobs_qatar              partition of jobs_new for values in ('Qatar');
create table jobs_romania            partition of jobs_new for values in ('Romania');
create table jobs_rwanda             partition of jobs_new for values in ('Rwanda');
create table jobs_saudi_arabia       partition of jobs_new for values in ('Saudi Arabia');
create table jobs_serbia             partition of jobs_new for values in ('Serbia');
create table jobs_singapore          partition of jobs_new for values in ('Singapore');
create table jobs_slovakia           partition of jobs_new for values in ('Slovakia');
create table jobs_slovenia           partition of jobs_new for values in ('Slovenia');
create table jobs_south_africa       partition of jobs_new for values in ('South Africa');
create table jobs_south_korea        partition of jobs_new for values in ('South Korea');
create table jobs_spain              partition of jobs_new for values in ('Spain');
create table jobs_sri_lanka          partition of jobs_new for values in ('Sri Lanka');
create table jobs_sweden             partition of jobs_new for values in ('Sweden');
create table jobs_switzerland        partition of jobs_new for values in ('Switzerland');
create table jobs_taiwan             partition of jobs_new for values in ('Taiwan');
create table jobs_tanzania           partition of jobs_new for values in ('Tanzania');
create table jobs_thailand           partition of jobs_new for values in ('Thailand');
create table jobs_tunisia            partition of jobs_new for values in ('Tunisia');
create table jobs_turkey             partition of jobs_new for values in ('Turkey');
create table jobs_uae                partition of jobs_new for values in ('UAE');
create table jobs_uganda             partition of jobs_new for values in ('Uganda');
create table jobs_ukraine            partition of jobs_new for values in ('Ukraine');
create table jobs_united_kingdom     partition of jobs_new for values in ('United Kingdom');
create table jobs_united_states      partition of jobs_new for values in ('United States');
create table jobs_uruguay            partition of jobs_new for values in ('Uruguay');
create table jobs_venezuela          partition of jobs_new for values in ('Venezuela');
create table jobs_vietnam            partition of jobs_new for values in ('Vietnam');
create table jobs_other              partition of jobs_new default;

-- 2. Copy every job into its country's table (the search column "fts" fills itself in)
do $$
declare cols text;
begin
  select string_agg(quote_ident(attname), ', ' order by attnum) into cols
  from pg_attribute where attrelid = 'jobs'::regclass and attnum > 0 and not attisdropped and attgenerated = '';
  execute format('insert into jobs_new (%s) select %s from jobs', cols, cols);
end $$;

-- 3. The same indexes as before, on every country's table
alter table jobs_new add constraint jobs_new_pkey primary key (id, country);
do $$
declare ix record;
begin
  for ix in
    select c.relname as name, pg_get_indexdef(i.indexrelid) as def
    from pg_index i join pg_class c on c.oid = i.indexrelid
    where i.indrelid = 'jobs'::regclass and not i.indisprimary and i.indisvalid order by 1
  loop
    execute regexp_replace(ix.def, '^CREATE INDEX \S+ ON \S+', format('create index %I on jobs_new', ix.name || '_new'));
  end loop;
end $$;

-- 4. The same access as before, so the website's login can read the new tables
do $$
declare g record;
begin
  for g in
    select case when a.grantee = 0 then 'public' else quote_ident(r.rolname) end as who, a.privilege_type as what
    from pg_class c cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee
    where c.oid = 'jobs'::regclass and a.grantee <> c.relowner
  loop
    execute format('grant %s on jobs_new to %s', g.what, g.who);
  end loop;
end $$;
analyze jobs_new;

-- 5. Stop if any job is missing
do $$
declare a bigint; b bigint;
begin
  select count(*) into a from jobs;
  select count(*) into b from jobs_new;
  if a <> b then raise exception 'Copied % of % jobs. Nothing was changed.', b, a; end if;
  raise notice '% jobs copied', b;
end $$;

-- 6. Switch over (takes a moment)
do $$
declare ix record;
begin
  for ix in select c.relname as name from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = 'jobs'::regclass loop
    execute format('alter index %I rename to %I', ix.name, ix.name || '_old');
  end loop;
  alter table jobs rename to jobs_before_split;
  for ix in select c.relname as name from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid = 'jobs_new'::regclass loop
    execute format('alter index %I rename to %I', ix.name, case ix.name when 'jobs_new_pkey' then 'jobs_pkey' else regexp_replace(ix.name, '_new$', '') end);
  end loop;
  alter table jobs_new rename to jobs;
end $$;
commit;

-- Jobs in each country's table (approximate)
select c.relname as country_table, greatest(c.reltuples, 0)::bigint as jobs
from pg_inherits i join pg_class c on c.oid = i.inhrelid where i.inhparent = 'jobs'::regclass order by 2 desc;

-- LATER, after a good Friday crawl, delete the old table to free its space (can't be undone):
--     drop table jobs_before_split;
