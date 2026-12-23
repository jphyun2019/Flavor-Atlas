-- Who may open a chef's map at /@username. Spec: docs/superpowers/specs/2026-12-23-sharing-design.md
-- Null means the chef has not been asked yet; only 'public' is public. Read by the server alone for other chefs:
-- the "own profile" policy still lets a client read no profile but its own.
alter table public.profiles
  add column visibility text check (visibility in ('public', 'private')),
  add column show_home boolean not null default false;
