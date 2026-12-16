-- The project's ensure_rls event trigger function should not be callable through the API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
