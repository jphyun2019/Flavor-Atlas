-- Sign-up choices: a home spot on the map and a favorite cuisine, plus when sign-up was finished.
-- Home is stored in map units (the Patterson world, 10200 x 4541), the same space the map draws in.
alter table public.profiles
  add column home_x real check (home_x >= 0 and home_x <= 10200),
  add column home_y real check (home_y >= 0 and home_y <= 4541),
  add column favorite_cuisine text references public.cuisines(id),
  add column onboarded_at timestamptz,
  add constraint home_both check ((home_x is null) = (home_y is null));
