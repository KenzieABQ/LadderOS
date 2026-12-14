-- Test-only hook for tests/online.test.ts: the same entry point as public.ladder_online, but the test
-- picks the clock (for the chat rate limit). Load it into a local test database only, never into Supabase.
create or replace function public.ladder_online_test(body jsonb, now_ms bigint default null) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select ladder.online_at(body, coalesce(now_ms, floor(extract(epoch from clock_timestamp()) * 1000)::bigint))
$$;
revoke all on function public.ladder_online_test(jsonb, bigint) from public;
grant execute on function public.ladder_online_test(jsonb, bigint) to anon;
notify pgrst, 'reload schema';
