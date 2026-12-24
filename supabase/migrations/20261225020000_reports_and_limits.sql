-- A chef may report the same postcard or chef again once an admin has settled their earlier report.
alter table public.reports drop constraint reports_reporter_post_key, drop constraint reports_reporter_chef_key;
create unique index reports_open_post on public.reports (reporter, post) where resolved_at is null;
create unique index reports_open_chef on public.reports (reporter, chef) where resolved_at is null;

-- Follows and saves of the last day, for the daily limits: taking one back deletes its own row but not this one.
-- Read and written by the server alone.
create table public.acts (
  id bigint generated always as identity primary key,
  player uuid not null references auth.users (id) on delete cascade,
  act text not null check (act in ('follows', 'saves')),
  created_at timestamptz not null default now()
);
create index acts_player on public.acts (player, act, created_at);
alter table public.acts enable row level security;
revoke all on public.acts from anon, authenticated;
grant all on public.acts to service_role;
