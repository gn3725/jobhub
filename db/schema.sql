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
create index if not exists jobs_search on jobs using gin (search gin_trgm_ops);
create index if not exists jobs_summary_search on jobs using gin (lower(summary) gin_trgm_ops);

