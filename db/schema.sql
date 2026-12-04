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
