-- Jobhub database (Postgres). Applied automatically by `npm run ingest` and `npm run db:setup`.
create extension if not exists pg_trgm;

create table if not exists jobs (
  id          text primary key,          -- "<source>-<source id>"
  title       text not null,
  company     text not null,
  city        text not null,
  country     text not null,
  mode        text not null,              -- Remote | Hybrid | Onsite
  role        text not null,
  type        text not null,
  pay         text,
  posted_at   timestamptz not null,
  source      text not null,              -- shown on every listing
  feed        text,                       -- which fetch produced it, e.g. "greenhouse:stripe"
  url         text not null,              -- the original posting; Apply goes here
  skills      text[] not null default '{}',
  summary     text not null default '',
  first_seen  timestamptz,
  last_seen   timestamptz,
  expired_at  timestamptz,                -- set when the job was removed at the source
  search      text not null default ''    -- lower-case title, company, place, role and skills
);

alter table jobs add column if not exists region text;  -- state, province or emirate
alter table jobs add column if not exists details jsonb;  -- key points: what you'll do, requirements, benefits

-- Same opening listed on several sources: one key per title, company and city (see lib/dedupe.ts).
alter table jobs add column if not exists dkey text;
create index if not exists jobs_dkey on jobs (dkey);
-- Sitemap files page through jobs by date; the extra columns let Postgres answer from the index alone.
create index if not exists jobs_posted_id on jobs (posted_at desc, id) include (expired_at, last_seen);

-- Ids seen in the current crawl. The crawl saves jobs as each source finishes instead of holding them all in
-- memory, then marks jobs missing from this list as expired. Unlogged: it is rebuilt every run.
create unlogged table if not exists ingest_seen (id text primary key);
-- Small notes the crawl keeps between runs (e.g. which version of the place and skill rules last tidied the table).
create table if not exists ingest_meta (key text primary key, value text not null);

create index if not exists jobs_open_posted on jobs (posted_at desc) where expired_at is null;
create index if not exists jobs_expired on jobs (expired_at) where expired_at is not null;
create index if not exists jobs_country_region on jobs (country, region);
create index if not exists jobs_role on jobs (role);

-- Word search. Weights: A title, B field + skills, C company + place, D summary. English stemming ("doctors" = "doctor")
-- plus the title as written, so short words like "it" or "go" still count. Wrapped in a function because a generated
-- column needs an immutable expression.
create or replace function jobs_fts(title text, role text, skills text[], company text, city text, region text, country text, summary text)
returns tsvector language sql immutable parallel safe as $fts$
  select setweight(to_tsvector('english'::regconfig, coalesce(title, '')) || to_tsvector('simple'::regconfig, coalesce(title, '')), 'A') ||
         setweight(to_tsvector('english'::regconfig, coalesce(role, '') || ' ' || coalesce(array_to_string(skills, ' '), '')), 'B') ||
         setweight(to_tsvector('simple'::regconfig, coalesce(company, '') || ' ' || coalesce(city, '') || ' ' || coalesce(region, '') || ' ' || coalesce(country, '')), 'C') ||
         setweight(to_tsvector('english'::regconfig, coalesce(summary, '')), 'D')
$fts$;
alter table jobs add column if not exists fts tsvector generated always as (jobs_fts(title, role, skills, company, city, region, country, summary)) stored;
create index if not exists jobs_fts on jobs using gin (fts);
-- The older substring indexes are no longer used by search.
drop index if exists jobs_search;
drop index if exists jobs_summary_search;
-- Jobs tagged with a skill (a search for "ppc" finds jobs tagged "SEM / Google Ads").
create index if not exists jobs_skills on jobs using gin (skills);
-- Fast word search (lib/store.ts searchJobs): open jobs by title, and by title, skills and company. No summary, so a
-- search is answered from the index and only the jobs shown are read from disk.
-- jobs_find spells out the title part instead of calling jobs_find_title: Postgres builds an index with a locked-down
-- search_path, where a call to our own function isn't found ("function jobs_find_title(text) does not exist").
create or replace function jobs_find_title(title text)
returns tsvector language sql immutable parallel safe as $find$
  select to_tsvector('english'::regconfig, coalesce(title, '')) || to_tsvector('simple'::regconfig, coalesce(title, ''))
$find$;
create or replace function jobs_find(title text, skills text[], company text)
returns tsvector language sql immutable parallel safe as $find$
  select to_tsvector('english'::regconfig, coalesce(title, '')) || to_tsvector('simple'::regconfig, coalesce(title, '')) ||
         to_tsvector('english'::regconfig, coalesce(array_to_string(skills, ' '), '')) || to_tsvector('simple'::regconfig, coalesce(company, ''))
$find$;
create index if not exists jobs_find_title on jobs using gin (jobs_find_title(title)) where expired_at is null;
create index if not exists jobs_find on jobs using gin (jobs_find(title, skills, company)) where expired_at is null;

-- Weekly job alerts by email. Only the address and the chosen search are kept; unsubscribing deletes the row.
create table if not exists alerts (
  token        text primary key,            -- random; the confirm and unsubscribe links carry it
  email        text not null,
  filters      jsonb not null,              -- the search: q, mode, role, skill, country, place (see lib/rss.ts)
  created_at   timestamptz not null default now(),
  confirmed_at timestamptz,                 -- set when the person clicks the link in the confirm email
  last_sent_at timestamptz
);
create unique index if not exists alerts_email_filters on alerts (lower(email), filters);
create index if not exists alerts_due on alerts (last_sent_at nulls first) where confirmed_at is not null;
