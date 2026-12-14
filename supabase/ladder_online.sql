-- Ladderbound online matches on Supabase.
--
-- How to install: Supabase dashboard -> SQL Editor -> New query -> paste this whole file -> Run.
-- Running it again is safe: it keeps existing matches and replaces the functions.
--
-- What it creates
--   * schema "ladder" with four tables (rooms, players, chat, inbox). The schema is not exposed by the
--     REST API and the tables have row level security on with no policies, so the public anon key
--     cannot read or write them directly.
--   * public.ladder_online(body jsonb): the only door in. The game calls it at /rest/v1/rpc/ladder_online.
--     It does the same work as api/online.ts (create, view, join, sync, ack, chat, gift, refer, leave)
--     and checks every request: seat tokens, team rules, gift limits and the chat rate limit.
--
-- Players only send a display name and in-game numbers. No accounts, emails or real money.
-- Matches are deleted 45 days after their last activity.

create schema if not exists ladder;

create table if not exists ladder.rooms (
  code text primary key,
  name text not null,
  seed bigint not null,
  mode text not null check (mode in ('ffa', 'teams')),
  end_day int not null,
  difficulty text not null,
  teams text[] not null default '{}',
  host_id text not null,
  created bigint not null,
  -- shared counter for chat messages and inbox items
  seq bigint not null default 0,
  active_at timestamptz not null default now()
);
create index if not exists rooms_active_at on ladder.rooms (active_at);

create table if not exists ladder.players (
  code text not null references ladder.rooms (code) on delete cascade,
  id text not null,
  n bigserial,
  token text not null,
  name text not null,
  team text,
  joined bigint not null,
  last_seen bigint not null,
  day int not null default 1,
  score numeric not null default 0,
  net_worth numeric not null default 0,
  stage int not null default 1,
  title text not null default 'Looking for work',
  company_id text,
  company text,
  -- hist[d] = earned score at the end of day d
  hist numeric[] not null default '{}',
  last_chat bigint not null default 0,
  primary key (code, id)
);
create unique index if not exists players_name on ladder.players (code, lower(name));

create table if not exists ladder.chat (
  code text not null references ladder.rooms (code) on delete cascade,
  seq bigint not null,
  at bigint not null,
  from_id text not null default '',
  name text not null,
  team text,
  text text not null,
  link text,
  kind text not null,
  primary key (code, seq)
);

create table if not exists ladder.inbox (
  code text not null,
  player_id text not null,
  id bigint not null,
  item jsonb not null,
  primary key (code, player_id, id),
  foreign key (code, player_id) references ladder.players (code, id) on delete cascade
);

alter table ladder.rooms enable row level security;
alter table ladder.players enable row level security;
alter table ladder.chat enable row level security;
alter table ladder.inbox enable row level security;

-- ------------------------------------------------------------------ helpers

-- An error the player should see. Caught by ladder.online_at and returned as {error, status}.
create or replace function ladder.bad(msg text, status int default 400) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using message = msg, errcode = 'LBERR', detail = status::text;
end $$;

-- String(value ?? ''), control characters removed, whitespace collapsed, trimmed, cut to max_len.
create or replace function ladder.clean(v jsonb, max_len int) returns text
language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(regexp_replace(
    case jsonb_typeof(v) when 'string' then v #>> '{}' when 'number' then v #>> '{}' when 'boolean' then v #>> '{}' else '' end,
    '[\x01-\x1f\x7f]', ' ', 'g'), '\s+', ' ', 'g')), max_len)
$$;

-- A number clamped to [lo, hi], or dflt when the value is missing or not a number.
create or replace function ladder.num(v jsonb, lo numeric, hi numeric, dflt numeric) returns numeric
language plpgsql immutable set search_path = '' as $$
declare
  t text;
  x numeric;
begin
  if v is null then return dflt; end if;
  case jsonb_typeof(v)
    when 'number' then x := (v #>> '{}')::numeric;
    when 'null' then x := 0;
    when 'boolean' then x := case when v = 'true'::jsonb then 1 else 0 end;
    when 'string' then
      t := btrim(v #>> '{}');
      if t = '' then x := 0;
      elsif t ~ '^[-+]?([0-9]+\.?[0-9]*|\.[0-9]+)([eE][-+]?[0-9]{1,3})?$' then x := t::numeric;
      else return dflt;
      end if;
    else return dflt;
  end case;
  return least(hi, greatest(lo, x));
end $$;

-- len random characters from chars.
create or replace function ladder.rand_text(len int, chars text) returns text
language plpgsql volatile set search_path = '' as $$
declare
  b bytea := sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()));
  out text := '';
begin
  for i in 0 .. len - 1 loop
    out := out || substr(chars, get_byte(b, i) % length(chars) + 1, 1);
  end loop;
  return out;
end $$;

-- $1,234.5 style amounts, like toLocaleString('en-US').
create or replace function ladder.money(a numeric) returns text
language sql immutable set search_path = '' as $$
  select case when a = trunc(a) then to_char(a, 'FM999,999,999,990')
              else rtrim(to_char(a, 'FM999,999,999,990.00'), '0') end
$$;

create or replace function ladder.next_seq(c text) returns bigint
language plpgsql set search_path = '' as $$
declare
  s bigint;
begin
  update ladder.rooms set seq = seq + 1 where code = c returning seq into s;
  return s;
end $$;

create or replace function ladder.trim_chat(c text) returns void
language sql set search_path = '' as $$
  delete from ladder.chat
  where code = c
    and seq < (select seq from ladder.chat where code = c order by seq desc offset 199 limit 1)
$$;

create or replace function ladder.system(c text, msg text, now_ms bigint) returns void
language plpgsql set search_path = '' as $$
begin
  insert into ladder.chat (code, seq, at, from_id, name, team, text, kind)
  values (c, ladder.next_seq(c), now_ms, '', 'Match', null, msg, 'system');
  perform ladder.trim_chat(c);
end $$;

create or replace function ladder.score_at(p ladder.players, day int) returns numeric
language sql immutable set search_path = '' as $$
  select case when day < 1 or coalesce(array_length(p.hist, 1), 0) = 0 then 0
              else coalesce(p.hist[least(day, array_length(p.hist, 1))], 0) end
$$;

create or replace function ladder.public_player(p ladder.players, r ladder.rooms, common int) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  upto int := least(coalesce(array_length(p.hist, 1), 0), r.end_day);
  step int := greatest(1, ceil(r.end_day / 60.0)::int);
  chart jsonb := '[]';
  d int := 1;
  fin boolean := p.day > r.end_day;
begin
  while d <= upto loop
    chart := chart || jsonb_build_array(jsonb_build_array(d, p.hist[d]));
    d := d + step;
  end loop;
  if upto > 0 and (chart -> -1 ->> 0)::int <> upto then
    chart := chart || jsonb_build_array(jsonb_build_array(upto, p.hist[upto]));
  end if;
  return jsonb_build_object(
    'id', p.id, 'name', p.name, 'team', p.team, 'day', p.day, 'score', p.score, 'netWorth', p.net_worth,
    'stage', p.stage, 'title', p.title, 'company', p.company, 'companyId', p.company_id, 'lastSeen', p.last_seen,
    'finished', fin, 'final', case when fin then ladder.score_at(p, r.end_day) end,
    'atCommon', ladder.score_at(p, common), 'chart', chart);
end $$;

-- Everything a player or spectator sees: room, standings on the common day, team totals and new chat.
create or replace function ladder.view(c text, since numeric) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  r ladder.rooms;
  common int;
  players jsonb;
  chat jsonb := '[]';
  teams jsonb := '[]';
  fin boolean;
begin
  select * into r from ladder.rooms where code = c;
  select case when count(*) = 0 then 1 else least(r.end_day, min(p.day)) end into common
  from ladder.players p where p.code = c;
  select coalesce(jsonb_agg(ladder.public_player(p, r, common) order by p.joined, p.n), '[]') into players
  from ladder.players p where p.code = c;
  if r.seq > since then
    select coalesce(jsonb_agg(
      jsonb_build_object('seq', m.seq, 'at', m.at, 'from', m.from_id, 'name', m.name, 'team', m.team, 'text', m.text, 'kind', m.kind)
      || case when m.link is not null then jsonb_build_object('link', m.link) else '{}'::jsonb end
      order by m.seq), '[]') into chat
    from (select * from ladder.chat x where x.code = c order by x.seq desc limit 80) m
    where m.seq > since;
  end if;
  if r.mode = 'teams' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', t.name,
      'score', (select coalesce(round(sum((e ->> 'atCommon')::numeric), 2), 0) from jsonb_array_elements(players) e where e ->> 'team' = t.name),
      'members', (select count(*) from jsonb_array_elements(players) e where e ->> 'team' = t.name)
    ) order by t.o), '[]') into teams
    from unnest(r.teams) with ordinality t(name, o);
  end if;
  select count(*) > 0 and coalesce(bool_and((e ->> 'finished')::boolean), false) into fin
  from jsonb_array_elements(players) e;
  return jsonb_build_object(
    'room', jsonb_build_object('code', r.code, 'name', r.name, 'seed', r.seed, 'mode', r.mode, 'endDay', r.end_day,
      'difficulty', r.difficulty, 'teams', to_jsonb(r.teams), 'hostId', r.host_id, 'created', r.created),
    'players', players, 'commonDay', common, 'teams', teams, 'chat', chat, 'seq', r.seq, 'finished', fin);
end $$;

create or replace function ladder.new_player(c text, nm text, tm text, now_ms bigint) returns ladder.players
language plpgsql set search_path = '' as $$
declare
  p ladder.players;
begin
  insert into ladder.players (code, id, token, name, team, joined, last_seen)
  values (c, ladder.rand_text(10, 'abcdefghijklmnopqrstuvwxyz0123456789'), ladder.rand_text(24, 'abcdefghijklmnopqrstuvwxyz0123456789'), nm, tm, now_ms, now_ms)
  returning * into p;
  return p;
end $$;

-- ------------------------------------------------------------------ actions

create or replace function ladder.handle(body jsonb, now_ms bigint) returns jsonb
language plpgsql set search_path = '' as $$
declare
  action text := coalesce(body ->> 'action', '');
  c text := upper(ladder.clean(body -> 'code', 8));
  code_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  max_players constant int := 12;
  r ladder.rooms;
  me ladder.players;
  other ladder.players;
  nm text;
  md text;
  tms text[];
  tm text;
  want text;
  x text;
  ed numeric;
  s jsonb;
  d int;
  sc numeric;
  h numeric[];
  hn int;
  last_v numeric;
  rec record;
  txt text;
  lnk text;
  sq bigint;
  amount numeric;
  note text;
  item jsonb;
  msg jsonb;
begin
  if action = 'create' then
    nm := ladder.clean(body -> 'name', 24);
    if char_length(nm) < 2 then perform ladder.bad('Choose a display name of at least 2 characters.'); end if;
    md := case when body -> 'mode' = '"teams"'::jsonb then 'teams' else 'ffa' end;
    ed := ladder.num(body -> 'endDay', -1e12, 1e12, -1);
    if ed not in (60, 90, 180, 365) then ed := 90; end if;
    tms := '{}';
    if md = 'teams' then
      if jsonb_typeof(body -> 'teams') = 'array' then
        select coalesce(array_agg(t order by o), '{}') into tms
        from (select ladder.clean(e, 18) t, o from jsonb_array_elements(body -> 'teams') with ordinality z(e, o)) y
        where t <> '';
        tms := tms[1:4];
      end if;
      if coalesce(array_length(tms, 1), 0) < 2 then tms := array['Harbour', 'Ridge']; end if;
      want := ladder.clean(body -> 'team', 18);
      tm := case when want = any (tms) then want else tms[1] end;
    end if;
    -- forget matches nobody has touched for 45 days
    delete from ladder.rooms where active_at < now() - interval '45 days';
    c := '';
    for i in 1 .. 8 loop
      x := ladder.rand_text(6, code_chars);
      if not exists (select 1 from ladder.rooms where code = x) then c := x; exit; end if;
    end loop;
    if c = '' then perform ladder.bad('Could not find a free match code. Try again.', 503); end if;
    insert into ladder.rooms (code, name, seed, mode, end_day, difficulty, teams, host_id, created)
    values (c, coalesce(nullif(ladder.clean(body -> 'roomName', 40), ''), nm || '''s match'),
            ('x' || encode(substr(sha256(uuid_send(gen_random_uuid())), 1, 4), 'hex'))::bit(32)::bigint >> 1,
            md, ed::int,
            case when body ->> 'difficulty' in ('relaxed', 'realistic', 'hardcore') and jsonb_typeof(body -> 'difficulty') = 'string' then body ->> 'difficulty' else 'realistic' end,
            tms, '', now_ms);
    me := ladder.new_player(c, nm, tm, now_ms);
    update ladder.rooms set host_id = me.id where code = c;
    perform ladder.system(c, nm || ' opened the match. Race to day ' || ed::int || '.', now_ms);
    return ladder.view(c, 0) || jsonb_build_object('me', jsonb_build_object('id', me.id, 'token', me.token));
  end if;

  if c !~ '^[A-Z0-9]{6}$' then perform ladder.bad('A match code has 6 letters and numbers.'); end if;
  select * into r from ladder.rooms where code = c;
  if not found then perform ladder.bad('No match with that code. Check it with the person who invited you.', 404); end if;

  if action = 'view' then
    return ladder.view(c, ladder.num(body -> 'since', 0, 1e12, 0));
  end if;

  if action = 'join' then
    nm := ladder.clean(body -> 'name', 24);
    if char_length(nm) < 2 then perform ladder.bad('Choose a display name of at least 2 characters.'); end if;
    -- one join at a time per room, so the player cap and unique names hold
    perform 1 from ladder.rooms where code = c for update;
    if (select count(*) from ladder.players where code = c) >= max_players then
      perform ladder.bad('This match is full (' || max_players || ' players).', 409);
    end if;
    if exists (select 1 from ladder.players where code = c and lower(name) = lower(nm)) then
      perform ladder.bad('Someone in this match already uses that name.', 409);
    end if;
    if r.mode = 'teams' then
      want := ladder.clean(body -> 'team', 18);
      if want = any (r.teams) then tm := want;
      else
        select u.t into tm from unnest(r.teams) with ordinality u(t, o)
        order by (select count(*) from ladder.players p where p.code = c and p.team = u.t), u.o limit 1;
      end if;
    end if;
    me := ladder.new_player(c, nm, tm, now_ms);
    perform ladder.system(c, nm || ' joined' || coalesce(' team ' || tm, '') || '.', now_ms);
    update ladder.rooms set active_at = now() where code = c;
    return ladder.view(c, 0) || jsonb_build_object('me', jsonb_build_object('id', me.id, 'token', me.token));
  end if;

  select * into me from ladder.players where code = c and id = ladder.clean(body -> 'id', 40);
  if not found then perform ladder.bad('You are not in this match any more.', 403); end if;
  if jsonb_typeof(body -> 'token') is distinct from 'string' or body ->> 'token' <> me.token then
    perform ladder.bad('This match belongs to another browser.', 403);
  end if;

  if action = 'sync' then
    s := case when jsonb_typeof(body -> 'stats') = 'object' then body -> 'stats' else '{}'::jsonb end;
    d := floor(ladder.num(s -> 'day', 1, 100000, me.day));
    sc := round(ladder.num(s -> 'score', -1e9, 1e12, 0), 2);
    h := me.hist;
    if d >= me.day then
      -- the save sends [day, score] for every day the server has not seen yet; days already stored never change.
      -- The only stored day that may still change is the one the player was in the middle of (me.day).
      for rec in
        select dd, vv from (
          select floor(ladder.num(e -> 0, -1e6, 1e6, null))::int dd, round(ladder.num(e -> 1, -1e9, 1e12, 0), 2) vv, o
          from jsonb_array_elements(case when jsonb_typeof(s -> 'days') = 'array' then s -> 'days' else '[]'::jsonb end) with ordinality z(e, o)
          where jsonb_typeof(e) = 'array'
            and o > jsonb_array_length(s -> 'days') - 800
            and ladder.num(e -> 0, -1e6, 1e6, null) is not null
            and ladder.num(e -> 1, -1e9, 1e12, null) is not null
          union all
          select d, sc, 1e9
        ) q
        order by dd, o
      loop
        hn := coalesce(array_length(h, 1), 0);
        if rec.dd < 1 or rec.dd > r.end_day or rec.dd < hn or (rec.dd = hn and rec.dd < me.day) then continue; end if;
        last_v := case when hn > 0 then h[hn] else 0 end;
        while hn < rec.dd - 1 loop
          h := h || last_v;
          hn := hn + 1;
        end loop;
        h[rec.dd] := rec.vv;
      end loop;
      update ladder.players set
        hist = h, day = d, score = sc,
        net_worth = round(ladder.num(s -> 'netWorth', -1e9, 1e12, 0), 2),
        stage = floor(ladder.num(s -> 'stage', 1, 7, 1)),
        title = coalesce(nullif(ladder.clean(s -> 'title', 60), ''), 'Looking for work'),
        company = nullif(ladder.clean(s -> 'company', 60), ''),
        company_id = nullif(ladder.clean(s -> 'companyId', 40), ''),
        last_seen = now_ms
      where code = c and id = me.id;
    else
      update ladder.players set last_seen = now_ms where code = c and id = me.id;
    end if;
    update ladder.rooms set active_at = now() where code = c and active_at < now() - interval '1 hour';
    return ladder.view(c, ladder.num(body -> 'since', 0, 1e12, 0)) || jsonb_build_object(
      'inbox', coalesce((select jsonb_agg(i.item order by i.id) from ladder.inbox i where i.code = c and i.player_id = me.id), '[]'::jsonb),
      'stored', coalesce(array_length(h, 1), 0));
  end if;

  if action = 'ack' then
    delete from ladder.inbox i
    where i.code = c and i.player_id = me.id
      and i.id in (select j.id from ladder.inbox j where j.code = c and j.player_id = me.id order by j.id limit floor(ladder.num(body -> 'n', 0, 1000, 0))::int);
    return jsonb_build_object('ok', true);
  end if;

  if action = 'chat' then
    txt := ladder.clean(body -> 'text', 300);
    if txt = '' then perform ladder.bad('Write a message first.'); end if;
    if now_ms - me.last_chat < 1000 then perform ladder.bad('Slow down a little.', 429); end if;
    lnk := ladder.clean(body -> 'link', 120);
    if lnk = '' or lnk !~* '^[a-z0-9.-]+\.[a-z]{2,}(/[^[:space:]]*)?$' then lnk := null; end if;
    update ladder.players set last_chat = now_ms where code = c and id = me.id;
    sq := ladder.next_seq(c);
    insert into ladder.chat (code, seq, at, from_id, name, team, text, link, kind)
    values (c, sq, now_ms, me.id, me.name, me.team, txt, lnk, 'chat');
    perform ladder.trim_chat(c);
    msg := jsonb_build_object('seq', sq, 'at', now_ms, 'from', me.id, 'name', me.name, 'team', me.team, 'text', txt, 'kind', 'chat')
      || case when lnk is not null then jsonb_build_object('link', lnk) else '{}'::jsonb end;
    return jsonb_build_object('ok', true, 'msg', msg);
  end if;

  if action = 'gift' or action = 'refer' then
    x := ladder.clean(body -> 'to', 40);
    select * into other from ladder.players where code = c and id = x;
    if not found or x = me.id then perform ladder.bad('Choose another player in this match.'); end if;
    note := nullif(ladder.clean(body -> 'note', 120), '');
    if action = 'gift' then
      if r.mode <> 'teams' or me.team is null or other.team is distinct from me.team then
        perform ladder.bad('You can only send money to your own teammates.', 403);
      end if;
      amount := round(ladder.num(body -> 'amount', 0, 10000, 0), 2);
      if amount < 1 then perform ladder.bad('Send between $1 and $10,000.'); end if;
      item := jsonb_build_object('id', ladder.next_seq(c), 'kind', 'gift', 'at', now_ms, 'from', me.id, 'name', me.name, 'amount', amount);
      perform ladder.system(c, me.name || ' sent ' || other.name || ' $' || ladder.money(amount) || '.', now_ms);
    else
      if me.company_id is null or me.company is null then
        perform ladder.bad('You can refer people to your employer once you have a job.');
      end if;
      item := jsonb_build_object('id', ladder.next_seq(c), 'kind', 'referral', 'at', now_ms, 'from', me.id, 'name', me.name,
        'companyId', me.company_id, 'company', me.company);
      perform ladder.system(c, me.name || ' referred ' || other.name || ' to ' || me.company || '.', now_ms);
    end if;
    if note is not null then item := item || jsonb_build_object('note', note); end if;
    insert into ladder.inbox (code, player_id, id, item) values (c, other.id, (item ->> 'id')::bigint, item);
    return jsonb_build_object('ok', true);
  end if;

  if action = 'leave' then
    delete from ladder.players where code = c and id = me.id;
    perform ladder.system(c, me.name || ' left the match.', now_ms);
    return jsonb_build_object('ok', true);
  end if;

  perform ladder.bad('Unknown action.');
  return null;
end $$;

-- Runs one request. Player-facing errors come back as {error, status}, and anything the request
-- changed before the error is rolled back.
create or replace function ladder.online_at(body jsonb, now_ms bigint) returns jsonb
language plpgsql set search_path = '' as $$
declare
  m text;
  st text;
begin
  return ladder.handle(coalesce(body, '{}'::jsonb), now_ms);
exception
  when sqlstate 'LBERR' then
    get stacked diagnostics m = message_text, st = pg_exception_detail;
    return jsonb_build_object('error', m, 'status', st::int);
  when unique_violation then
    return jsonb_build_object('error', 'Someone in this match already uses that name.', 'status', 409);
end $$;

-- The game's entry point: POST /rest/v1/rpc/ladder_online with {"body": {...}}.
create or replace function public.ladder_online(body jsonb) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select ladder.online_at(body, floor(extract(epoch from clock_timestamp()) * 1000)::bigint)
$$;

-- ------------------------------------------------------------------ access
-- Nobody but the database owner touches the schema directly. Browsers get exactly one function.
revoke all on schema ladder from public;
revoke all on all tables in schema ladder from public;
revoke all on all sequences in schema ladder from public;
revoke all on all functions in schema ladder from public;
do $$
declare
  role_name text;
begin
  foreach role_name in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = role_name) then
      execute format('revoke all on schema ladder from %I', role_name);
      execute format('revoke all on all tables in schema ladder from %I', role_name);
      execute format('revoke all on all sequences in schema ladder from %I', role_name);
      execute format('revoke all on all functions in schema ladder from %I', role_name);
      execute format('grant execute on function public.ladder_online(jsonb) to %I', role_name);
    end if;
  end loop;
end $$;
revoke all on function public.ladder_online(jsonb) from public;

-- ask the REST API to pick up the new function straight away
notify pgrst, 'reload schema';
