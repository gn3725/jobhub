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
create index if not exists jobs_search on jobs using gin (search gin_trgm_ops);
create index if not exists jobs_summary_search on jobs using gin (lower(summary) gin_trgm_ops);
