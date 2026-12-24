-- The Post page: postcards of cooks, follows, likes, saved dishes, blocks and reports.
-- Spec: docs/superpowers/specs/2026-12-23-sharing-design.md, section 3.
-- Everything here is read and written by the server alone: row-level security is on, without a single policy.

-- a private cook counts on the map like any other but never makes a postcard
alter table public.cooks add column private boolean not null default false;
-- set by an admin: the chef's map and posts are closed to everyone else
alter table public.profiles add column hidden_at timestamptz;

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  cook uuid not null unique references public.cooks (id) on delete cascade,
  player uuid not null references auth.users (id) on delete cascade,
  dish text not null references public.dishes (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- when followers see it; null while its dish waits for approval
  posted_at timestamptz,
  -- award keys this cook earned (star:korean:4) and rank:<name>, never points
  earned text[] not null default '{}',
  -- which cook of the dish this was
  nth integer not null default 1,
  -- the postcard this dish was saved from
  after_post uuid references public.posts (id) on delete set null,
  -- the photo_path the check passed or refused; any other photo is still waiting
  photo_ok text,
  photo_no text,
  photo_tries smallint not null default 0,
  hidden_at timestamptz
);
create index posts_player on public.posts (player, posted_at desc);
create index posts_dish on public.posts (dish);
create index posts_after on public.posts (after_post) where after_post is not null;

create table public.follows (
  follower uuid not null references auth.users (id) on delete cascade,
  followed uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followed),
  check (follower <> followed)
);
create index follows_followed on public.follows (followed, created_at desc);

create table public.blocks (
  player uuid not null references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (player, blocked),
  check (player <> blocked)
);
create index blocks_blocked on public.blocks (blocked);

-- a like taken back keeps its row, so liking the same card again never pays twice
create table public.likes (
  post uuid not null references public.posts (id) on delete cascade,
  player uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  undone boolean not null default false,
  primary key (post, player)
);
create index likes_player on public.likes (player, created_at);

create table public.saves (
  player uuid not null references auth.users (id) on delete cascade,
  dish text not null references public.dishes (id) on delete cascade,
  post uuid references public.posts (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (player, dish)
);
create index saves_dish on public.saves (dish);
create index saves_post on public.saves (post);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users (id) on delete cascade,
  post uuid references public.posts (id) on delete cascade,
  chef uuid references auth.users (id) on delete cascade,
  reason text not null check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (num_nonnulls(post, chef) = 1),
  unique (reporter, post),
  unique (reporter, chef)
);
create index reports_post on public.reports (post);
create index reports_chef on public.reports (chef);

create table public.post_seen (
  player uuid primary key references auth.users (id) on delete cascade,
  seen_at timestamptz not null
);

alter table public.posts enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.likes enable row level security;
alter table public.saves enable row level security;
alter table public.reports enable row level security;
alter table public.post_seen enable row level security;
revoke all on public.posts, public.follows, public.blocks, public.likes, public.saves, public.reports, public.post_seen from anon, authenticated;
grant all on public.posts, public.follows, public.blocks, public.likes, public.saves, public.reports, public.post_seen to service_role;

alter table public.ai_calls drop constraint ai_calls_kind_check;
alter table public.ai_calls add constraint ai_calls_kind_check check (kind in ('check', 'sprite', 'fix', 'alias', 'redraw', 'photo'));
