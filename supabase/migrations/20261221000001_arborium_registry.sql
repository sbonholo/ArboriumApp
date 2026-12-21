-- Arborium shared registry.
-- Lives in its own schema inside the shared project. Clients never touch the tables:
-- everything goes through public.arb_* SECURITY DEFINER functions, keyed by a guest key
-- the device generates (only its SHA-256 is stored).

create schema if not exists arborium;
revoke all on schema arborium from public, anon, authenticated;

-- ── tables ─────────────────────────────────────────────────────────────
create table if not exists arborium.species (
  id          text primary key,
  common      text not null,
  sci         text not null,
  kind        text not null check (kind in ('bd','be','co','pa')),
  density     numeric not null check (density > 0),
  growth      numeric not null check (growth >= 0),
  max_dbh     numeric not null check (max_dbh > 0),
  max_height  numeric not null check (max_height > 0),
  notable     smallint not null default 0
);

create table if not exists arborium.stewards (
  id            uuid primary key default gen_random_uuid(),
  key_hash      text not null unique,
  name          text not null,
  leaves        numeric(16,4) not null default 0 check (leaves >= 0),
  earned        numeric(16,4) not null default 0,
  xp            integer not null default 0,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);

create table if not exists arborium.trees (
  id           uuid primary key default gen_random_uuid(),
  token        text not null unique check (token ~ '^ARB-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$'),
  steward_id   uuid not null references arborium.stewards(id) on delete cascade,
  finder_id    uuid references arborium.stewards(id) on delete set null,
  species_id   text not null references arborium.species(id),
  common       text not null,
  sci          text not null,
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  accuracy_m   real not null,
  place        text not null default '',
  dbh          real not null,
  height       real not null,
  health       text not null default '',
  id_source    text not null default 'steward',
  confidence   real,
  co2_stored   double precision not null,
  co2_year     double precision not null,
  age          integer not null,
  rarity       smallint not null,
  photo_hash   text unique check (photo_hash ~ '^[0-9a-f]{64}$'),
  thumb        text check (length(thumb) <= 90000),
  osm_id       text,
  minted_at    timestamptz not null default now(),
  gathered_at  timestamptz not null default now()
);
create index if not exists trees_lat_lng_idx on arborium.trees (lat, lng);
create index if not exists trees_steward_idx on arborium.trees (steward_id);

create table if not exists arborium.ledger (
  id          bigint generated always as identity primary key,
  steward_id  uuid not null references arborium.stewards(id) on delete cascade,
  at          timestamptz not null default now(),
  kind        text not null,
  amount      numeric(16,4) not null,
  tree_token  text,
  note        text not null default ''
);
create index if not exists ledger_steward_idx on arborium.ledger (steward_id, at desc);

create table if not exists arborium.listings (
  id          uuid primary key default gen_random_uuid(),
  tree_id     uuid not null references arborium.trees(id) on delete cascade,
  seller_id   uuid not null references arborium.stewards(id) on delete cascade,
  buyer_id    uuid references arborium.stewards(id) on delete set null,
  price       numeric(16,4) not null check (price > 0 and price <= 10000000),
  status      text not null default 'open' check (status in ('open','sold','cancelled')),
  created_at  timestamptz not null default now(),
  closed_at   timestamptz
);
create unique index if not exists listings_one_open_idx on arborium.listings (tree_id) where status = 'open';
create index if not exists listings_open_idx on arborium.listings (created_at desc) where status = 'open';
create index if not exists listings_seller_idx on arborium.listings (seller_id);
create index if not exists listings_buyer_idx on arborium.listings (buyer_id);
create index if not exists trees_finder_idx on arborium.trees (finder_id);
create index if not exists trees_species_idx on arborium.trees (species_id);

alter table arborium.species  enable row level security;
alter table arborium.stewards enable row level security;
alter table arborium.trees    enable row level security;
alter table arborium.ledger   enable row level security;
alter table arborium.listings enable row level security;
revoke all on all tables in schema arborium from public, anon, authenticated;

-- ── carbon model (mirror of www/js/carbon.js) ──────────────────────────
create or replace function arborium.co2_stored(p_dbh double precision, p_h double precision, p_density double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 0.0673 * power(p_density * p_dbh * p_dbh * p_h, 0.976) * 0.8 * 1.26 * 0.47 * (44.0 / 12.0)
$$;

create or replace function arborium.co2_year(p_dbh double precision, p_h double precision, sp arborium.species)
returns double precision language plpgsql immutable set search_path = '' as $$
declare d2 double precision := p_dbh; h2 double precision := p_h; dd double precision;
begin
  if sp.kind = 'pa' then
    h2 := p_h + 0.35 * greatest(0.1, 1 - p_h / (sp.max_height * 1.1));
  else
    dd := sp.growth * power(greatest(0.12, 1 - p_dbh / sp.max_dbh), 0.7);
    d2 := p_dbh + dd;
    h2 := least(greatest(p_h, sp.max_height * 1.1), p_h * power(d2 / p_dbh, 0.6));
  end if;
  return greatest(0.05, arborium.co2_stored(d2, h2, sp.density) - arborium.co2_stored(p_dbh, p_h, sp.density));
end $$;

create or replace function arborium.age_years(p_dbh double precision, p_h double precision, sp arborium.species)
returns integer language sql immutable set search_path = '' as $$
  select greatest(1, round(case when sp.kind = 'pa' then p_h / 0.4 + 3
                                else p_dbh / greatest(0.15, sp.growth * 0.8) + 2 end))::int
$$;

create or replace function arborium.rarity(p_dbh double precision, p_h double precision, sp arborium.species)
returns smallint language sql immutable set search_path = '' as $$
  with s as (
    select sp.notable + case when sp.kind = 'pa'
      then case when p_h < 6 then 0 when p_h < 12 then 1 when p_h < 18 then 2 when p_h < 25 then 3 else 4 end
      else case when p_dbh < 20 then 0 when p_dbh < 40 then 1 when p_dbh < 70 then 2 when p_dbh < 110 then 3 else 4 end
    end as score)
  select (case when score <= 1 then 0 when score = 2 then 1 when score = 3 then 2 when score <= 5 then 3 else 4 end)::smallint from s
$$;

create or replace function arborium.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 2 * 6371008.8 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- ── helpers ────────────────────────────────────────────────────────────
create or replace function arborium.key_hash(p_key text)
returns text language plpgsql immutable set search_path = '' as $$
begin
  if p_key is null or length(p_key) < 32 or length(p_key) > 128 then
    raise exception 'Invalid steward key' using errcode = '22023';
  end if;
  return encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
end $$;

create or replace function arborium.steward(p_key text, p_lock boolean default false)
returns arborium.stewards language plpgsql set search_path = '' as $$
declare s arborium.stewards;
begin
  if p_lock then
    select * into s from arborium.stewards where key_hash = arborium.key_hash(p_key) for update;
  else
    select * into s from arborium.stewards where key_hash = arborium.key_hash(p_key);
  end if;
  if s.id is null then raise exception 'Unknown steward' using errcode = 'P0002'; end if;
  return s;
end $$;

create or replace function arborium.steward_json(s arborium.stewards)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'name', s.name, 'balance', s.leaves, 'earned', s.earned,
    'xp', s.xp, 'createdAt', (extract(epoch from s.created_at) * 1000)::bigint)
$$;

create or replace function arborium.tree_json(t arborium.trees, p_full boolean default true)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', t.id, 'token', t.token, 'owner', t.steward_id,
    'ownerName', (select name from arborium.stewards where id = t.steward_id),
    'lat', t.lat, 'lng', t.lng, 'accuracy', t.accuracy_m, 'place', t.place,
    'speciesId', t.species_id, 'common', t.common, 'sci', t.sci,
    'idSource', t.id_source, 'confidence', t.confidence,
    'dbh', t.dbh, 'height', t.height, 'health', t.health,
    'co2Stored', t.co2_stored, 'co2Year', t.co2_year, 'age', t.age, 'rarity', t.rarity,
    'osmId', t.osm_id, 'photoHash', t.photo_hash,
    'mintedAt', (extract(epoch from t.minted_at) * 1000)::bigint,
    'lastCollected', (extract(epoch from t.gathered_at) * 1000)::bigint,
    'price', (select price from arborium.listings l where l.tree_id = t.id and l.status = 'open'),
    'listingId', (select id from arborium.listings l where l.tree_id = t.id and l.status = 'open'))
  || case when p_full then jsonb_build_object('thumb', t.thumb) else '{}'::jsonb end
$$;

create or replace function arborium.clean_text(p text, p_max int)
returns text language sql immutable set search_path = '' as $$
  select left(btrim(regexp_replace(coalesce(p, ''), '[[:cntrl:]]', ' ', 'g')), p_max)
$$;

-- Trees registered within p_radius metres (fast bbox prefilter, then haversine).
create or replace function arborium.near(p_lat double precision, p_lng double precision, p_radius double precision)
returns table (tree arborium.trees, dist double precision) language sql stable set search_path = '' as $$
  select t, arborium.distance_m(p_lat, p_lng, t.lat, t.lng) as dist
  from arborium.trees t
  where t.lat between p_lat - p_radius / 111000.0 and p_lat + p_radius / 111000.0
    and t.lng between p_lng - p_radius / (111000.0 * greatest(cos(radians(p_lat)), 0.02))
                  and p_lng + p_radius / (111000.0 * greatest(cos(radians(p_lat)), 0.02))
    and arborium.distance_m(p_lat, p_lng, t.lat, t.lng) <= p_radius
  order by 2
$$;

-- Leaves ripe on a tree right now (1 Leaf = 1 kg estimated CO₂, accrued per second).
create or replace function arborium.ripe(t arborium.trees)
returns numeric language sql stable set search_path = '' as $$
  select round((t.co2_year / (365.25 * 86400) * greatest(0, extract(epoch from now() - t.gathered_at)))::numeric, 4)
$$;

-- ── public API ─────────────────────────────────────────────────────────
create or replace function public.arb_join(p_key text, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s arborium.stewards; v_name text := arborium.clean_text(p_name, 24);
begin
  if v_name = '' then v_name := 'Steward'; end if;
  insert into arborium.stewards (key_hash, name) values (arborium.key_hash(p_key), v_name)
  on conflict (key_hash) do update set name = excluded.name, last_seen_at = now()
  returning * into s;
  return arborium.steward_json(s);
end $$;

create or replace function public.arb_me(p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s arborium.stewards := arborium.steward(p_key);
begin
  update arborium.stewards set last_seen_at = now() where id = s.id;
  return jsonb_build_object('steward', arborium.steward_json(s),
    'trees', coalesce((select jsonb_agg(arborium.tree_json(t, false) order by t.minted_at desc)
                       from arborium.trees t where t.steward_id = s.id), '[]'::jsonb));
end $$;

create or replace function public.arb_check_spot(p_lat double precision, p_lng double precision)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'token', (n.tree).token, 'common', (n.tree).common, 'rarity', (n.tree).rarity,
      'ownerName', (select name from arborium.stewards where id = (n.tree).steward_id),
      'owner', (n.tree).steward_id, 'thumb', (n.tree).thumb, 'dist', round(n.dist::numeric, 1)) order by n.dist), '[]'::jsonb)
  from arborium.near(p_lat, p_lng, 14) n
$$;

create or replace function public.arb_mint(p_key text, p_tree jsonb, p_confirm boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s arborium.stewards := arborium.steward(p_key, true);
  sp arborium.species;
  t arborium.trees;
  v_lat double precision := (p_tree->>'lat')::double precision;
  v_lng double precision := (p_tree->>'lng')::double precision;
  v_acc real := coalesce((p_tree->>'accuracy')::real, 9999);
  v_dbh double precision := round(((p_tree->>'dbh')::numeric), 1);
  v_h double precision := round(((p_tree->>'height')::numeric), 1);
  v_token text := upper(p_tree->>'token');
  v_hash text := nullif(lower(p_tree->>'photoHash'), '');
  v_near jsonb; v_min double precision;
  v_bonus int; v_xp int; v_first boolean;
  ci int; cj int;
begin
  if v_lat is null or v_lng is null or v_lat not between -85 and 85 or v_lng not between -180 and 180
     or (abs(v_lat) < 0.0001 and abs(v_lng) < 0.0001) then
    raise exception 'Invalid position' using errcode = '22023';
  end if;
  if v_acc > 100 then return jsonb_build_object('ok', false, 'reason', 'weak_fix'); end if;
  if v_dbh is null or v_dbh not between 1 and 1500 or v_h is null or v_h not between 0.5 and 130 then
    raise exception 'Invalid size' using errcode = '22023';
  end if;
  if (select count(*) from arborium.trees where finder_id = s.id and minted_at > now() - interval '1 day') >= 100 then
    return jsonb_build_object('ok', false, 'reason', 'daily_limit');
  end if;

  select * into sp from arborium.species where id = p_tree->>'speciesId';
  if sp.id is null then select * into sp from arborium.species where id = 'unknown-broadleaf'; end if;

  -- Serialise mints in this neighbourhood (cells ≈ 55 m) so two phones can't claim one tree at once.
  ci := floor(v_lat / 0.0005)::int; cj := floor(v_lng / 0.0005)::int;
  for di in -1..1 loop for dj in -1..1 loop
    perform pg_advisory_xact_lock(ci + di + 400000, cj + dj + 800000);
  end loop; end loop;

  select coalesce(jsonb_agg(jsonb_build_object('token', (n.tree).token, 'common', (n.tree).common,
           'ownerName', (select name from arborium.stewards where id = (n.tree).steward_id),
           'owner', (n.tree).steward_id, 'rarity', (n.tree).rarity, 'dist', round(n.dist::numeric, 1)) order by n.dist), '[]'::jsonb),
         min(n.dist)
    into v_near, v_min from arborium.near(v_lat, v_lng, 14) n;
  if v_min is not null and v_min < 4 then
    return jsonb_build_object('ok', false, 'reason', 'too_close', 'nearby', v_near);
  end if;
  if v_min is not null and not coalesce(p_confirm, false) then
    return jsonb_build_object('ok', false, 'reason', 'confirm', 'nearby', v_near);
  end if;
  if v_hash is not null and exists (select 1 from arborium.trees where photo_hash = v_hash) then
    return jsonb_build_object('ok', false, 'reason', 'same_photo');
  end if;
  if exists (select 1 from arborium.trees where token = v_token) then
    return jsonb_build_object('ok', false, 'reason', 'token_taken');
  end if;

  v_first := not exists (select 1 from arborium.trees where steward_id = s.id and species_id = sp.id);
  insert into arborium.trees (token, steward_id, finder_id, species_id, common, sci, lat, lng, accuracy_m, place,
      dbh, height, health, id_source, confidence, co2_stored, co2_year, age, rarity, photo_hash, thumb, osm_id)
  values (v_token, s.id, s.id, sp.id,
      coalesce(nullif(arborium.clean_text(p_tree->>'common', 60), ''), sp.common),
      coalesce(nullif(arborium.clean_text(p_tree->>'sci', 80), ''), sp.sci),
      v_lat, v_lng, v_acc, arborium.clean_text(p_tree->>'place', 120),
      v_dbh, v_h, arborium.clean_text(p_tree->>'health', 20),
      case when p_tree->>'idSource' in ('ai','map','steward') then p_tree->>'idSource' else 'steward' end,
      case when jsonb_typeof(p_tree->'confidence') = 'number' then least(1, greatest(0, (p_tree->>'confidence')::real)) end,
      arborium.co2_stored(v_dbh, v_h, sp.density), arborium.co2_year(v_dbh, v_h, sp),
      arborium.age_years(v_dbh, v_h, sp), arborium.rarity(v_dbh, v_h, sp),
      v_hash,
      case when p_tree->>'thumb' like 'data:image/jpeg;base64,%' and length(p_tree->>'thumb') <= 90000 then p_tree->>'thumb' end,
      arborium.clean_text(p_tree->>'osmId', 40))
  returning * into t;

  v_bonus := (array[5, 10, 25, 60, 150])[t.rarity + 1];
  v_xp := (array[10, 20, 40, 80, 160])[t.rarity + 1] + case when v_first then 15 else 0 end;
  update arborium.stewards set leaves = leaves + v_bonus, earned = earned + v_bonus, xp = xp + v_xp, last_seen_at = now()
    where id = s.id returning * into s;
  insert into arborium.ledger (steward_id, kind, amount, tree_token, note)
    values (s.id, 'discovery', v_bonus, t.token, 'Discovered ' || t.common || ' · ' ||
            (array['Common','Uncommon','Rare','Elder','Ancient'])[t.rarity + 1]);

  return jsonb_build_object('ok', true, 'tree', arborium.tree_json(t, false), 'bonus', v_bonus, 'xp', v_xp,
    'firstOfSpecies', v_first, 'steward', arborium.steward_json(s));
end $$;

create or replace function public.arb_gather(p_key text, p_tokens text[] default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s arborium.stewards := arborium.steward(p_key, true); v_total numeric := 0; v_n int := 0; v_name text;
        r record; v_trees jsonb := '[]'::jsonb;
begin
  for r in select t.*, arborium.ripe(t) as amt from arborium.trees t
           where t.steward_id = s.id and (p_tokens is null or t.token = any(p_tokens)) for update loop
    if r.amt >= 0.001 then
      update arborium.trees set gathered_at = now() where id = r.id;
      v_total := v_total + r.amt; v_n := v_n + 1; v_name := r.common;
      v_trees := v_trees || jsonb_build_object('token', r.token, 'lastCollected', (extract(epoch from now()) * 1000)::bigint);
    end if;
  end loop;
  if v_total > 0 then
    update arborium.stewards set leaves = leaves + v_total, earned = earned + v_total where id = s.id returning * into s;
    insert into arborium.ledger (steward_id, kind, amount, note)
      values (s.id, 'gather', v_total, case when v_n = 1 then 'Gathered from ' || v_name else 'Gathered from ' || v_n || ' trees' end);
  end if;
  return jsonb_build_object('amount', v_total, 'trees', v_trees, 'steward', arborium.steward_json(s));
end $$;

create or replace function public.arb_release(p_key text, p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s arborium.stewards; t arborium.trees;
begin
  perform public.arb_gather(p_key, array[p_token]);
  s := arborium.steward(p_key, true);
  delete from arborium.trees where token = p_token and steward_id = s.id returning * into t;
  if t.id is null then raise exception 'Not your tree' using errcode = 'P0001'; end if;
  insert into arborium.ledger (steward_id, kind, amount, tree_token, note)
    values (s.id, 'release', 0, t.token, 'Released ' || t.common || ' (' || t.token || ')');
  return jsonb_build_object('steward', arborium.steward_json(s));
end $$;

-- Trees in a map window, for the shared world map. Wide windows return the newest p_limit.
create or replace function public.arb_world(p_south double precision, p_west double precision,
  p_north double precision, p_east double precision, p_limit int default 600)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j), '[]'::jsonb) from (
    select jsonb_build_object('token', t.token, 'lat', t.lat, 'lng', t.lng, 'rarity', t.rarity,
      'speciesId', t.species_id, 'common', t.common, 'owner', t.steward_id,
      'ownerName', (select name from arborium.stewards where id = t.steward_id),
      'co2Year', t.co2_year, 'mintedAt', (extract(epoch from t.minted_at) * 1000)::bigint) as j
    from arborium.trees t
    where t.lat between p_south and p_north
      and case when p_west <= p_east then t.lng between p_west and p_east else (t.lng >= p_west or t.lng <= p_east) end
    order by t.minted_at desc
    limit least(greatest(coalesce(p_limit, 600), 1), 2000)) x
$$;

create or replace function public.arb_tree(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select arborium.tree_json(t, true) - 'photoHash' from arborium.trees t where t.token = upper(p_token)
$$;

create or replace function public.arb_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('trees', count(*), 'stewards', (select count(*) from arborium.stewards),
    'species', count(distinct species_id), 'co2Year', coalesce(sum(co2_year), 0), 'co2Stored', coalesce(sum(co2_stored), 0))
  from arborium.trees
$$;

create or replace function public.arb_ledger(p_key text, p_limit int default 60)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s arborium.stewards := arborium.steward(p_key);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('at', (extract(epoch from l.at) * 1000)::bigint,
      'kind', l.kind, 'amount', l.amount, 'note', l.note, 'token', l.tree_token) order by l.at desc, l.id desc)
    from (select * from arborium.ledger where steward_id = s.id order by at desc, id desc
          limit least(greatest(coalesce(p_limit, 60), 1), 500)) l), '[]'::jsonb);
end $$;

-- ── Canopy Exchange ───────────────────────────────────────────────────
create or replace function public.arb_market(p_limit int default 60)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.created_at desc), '[]'::jsonb) from (
    select l.created_at, jsonb_build_object('listingId', l.id, 'price', l.price, 'listedAt', (extract(epoch from l.created_at) * 1000)::bigint,
      'sellerName', s.name, 'seller', s.id, 'tree', arborium.tree_json(t, true) - 'photoHash') as j
    from arborium.listings l join arborium.trees t on t.id = l.tree_id join arborium.stewards s on s.id = l.seller_id
    where l.status = 'open' order by l.created_at desc
    limit least(greatest(coalesce(p_limit, 60), 1), 200)) x
$$;

create or replace function public.arb_list(p_key text, p_token text, p_price numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s arborium.stewards := arborium.steward(p_key); t arborium.trees; l arborium.listings;
begin
  select * into t from arborium.trees where token = upper(p_token) and steward_id = s.id for update;
  if t.id is null then raise exception 'Not your tree' using errcode = 'P0001'; end if;
  if p_price is null or p_price <= 0 or p_price > 10000000 then raise exception 'Invalid price' using errcode = '22023'; end if;
  update arborium.listings set status = 'cancelled', closed_at = now() where tree_id = t.id and status = 'open';
  insert into arborium.listings (tree_id, seller_id, price) values (t.id, s.id, round(p_price, 2)) returning * into l;
  return jsonb_build_object('listingId', l.id, 'price', l.price);
end $$;

create or replace function public.arb_unlist(p_key text, p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s arborium.stewards := arborium.steward(p_key);
begin
  update arborium.listings l set status = 'cancelled', closed_at = now()
    from arborium.trees t where t.id = l.tree_id and t.token = upper(p_token) and l.seller_id = s.id and l.status = 'open';
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.arb_buy(p_key text, p_listing uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare b arborium.stewards; sel arborium.stewards; l arborium.listings; t arborium.trees; v_ripe numeric;
begin
  b := arborium.steward(p_key);
  select * into l from arborium.listings where id = p_listing for update;
  if l.id is null or l.status <> 'open' then return jsonb_build_object('ok', false, 'reason', 'gone'); end if;
  if l.seller_id = b.id then return jsonb_build_object('ok', false, 'reason', 'own'); end if;
  -- lock both wallets in a fixed order
  perform 1 from arborium.stewards where id in (b.id, l.seller_id) order by id for update;
  select * into b from arborium.stewards where id = b.id;
  if b.leaves < l.price then return jsonb_build_object('ok', false, 'reason', 'funds', 'price', l.price, 'balance', b.leaves); end if;
  select * into t from arborium.trees where id = l.tree_id for update;
  v_ripe := arborium.ripe(t); -- what grew while the seller held it goes to the seller
  update arborium.stewards set leaves = leaves - l.price where id = b.id returning * into b;
  update arborium.stewards set leaves = leaves + l.price + v_ripe, earned = earned + v_ripe where id = l.seller_id returning * into sel;
  update arborium.trees set steward_id = b.id, gathered_at = now() where id = t.id returning * into t;
  update arborium.listings set status = 'sold', buyer_id = b.id, closed_at = now() where id = l.id;
  insert into arborium.ledger (steward_id, kind, amount, tree_token, note) values
    (b.id, 'buy', -l.price, t.token, 'Bought ' || t.common || ' from ' || sel.name),
    (sel.id, 'sale', l.price, t.token, 'Sold ' || t.common || ' to ' || b.name);
  if v_ripe > 0 then
    insert into arborium.ledger (steward_id, kind, amount, tree_token, note) values (sel.id, 'gather', v_ripe, t.token, 'Gathered from ' || t.common);
  end if;
  return jsonb_build_object('ok', true, 'tree', arborium.tree_json(t, true), 'steward', arborium.steward_json(b));
end $$;

-- ── grants ─────────────────────────────────────────────────────────────
revoke all on all functions in schema arborium from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'arb_join(text,text)', 'arb_me(text)', 'arb_check_spot(double precision,double precision)',
    'arb_mint(text,jsonb,boolean)', 'arb_gather(text,text[])', 'arb_release(text,text)',
    'arb_world(double precision,double precision,double precision,double precision,integer)',
    'arb_tree(text)', 'arb_stats()', 'arb_ledger(text,integer)', 'arb_market(integer)',
    'arb_list(text,text,numeric)', 'arb_unlist(text,text)', 'arb_buy(text,uuid)']
  loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated, service_role', f);
  end loop;
end $$;
insert into arborium.species (id, common, sci, kind, density, growth, max_dbh, max_height, notable) values
  ('oak', 'Oak', 'Quercus', 'bd', 0.6, 0.6, 200, 35, 1),
  ('live-oak', 'Live oak', 'Quercus virginiana', 'be', 0.8, 0.7, 220, 22, 2),
  ('maple', 'Maple', 'Acer', 'bd', 0.52, 0.75, 120, 28, 0),
  ('japanese-maple', 'Japanese maple', 'Acer palmatum', 'bd', 0.55, 0.35, 40, 9, 1),
  ('plane', 'London plane', 'Platanus × acerifolia', 'bd', 0.5, 1, 200, 35, 0),
  ('linden', 'Linden', 'Tilia', 'bd', 0.42, 0.7, 150, 30, 0),
  ('birch', 'Birch', 'Betula', 'bd', 0.53, 0.7, 60, 24, 0),
  ('beech', 'Beech', 'Fagus', 'bd', 0.59, 0.55, 180, 38, 1),
  ('ash', 'Ash', 'Fraxinus', 'bd', 0.56, 0.8, 130, 32, 0),
  ('elm', 'Elm', 'Ulmus', 'bd', 0.52, 0.85, 150, 32, 1),
  ('zelkova', 'Zelkova', 'Zelkova serrata', 'bd', 0.62, 0.8, 120, 25, 1),
  ('horse-chestnut', 'Horse chestnut', 'Aesculus hippocastanum', 'bd', 0.45, 0.75, 150, 28, 0),
  ('chestnut', 'Sweet chestnut', 'Castanea sativa', 'bd', 0.44, 0.7, 250, 30, 2),
  ('poplar', 'Poplar', 'Populus', 'bd', 0.37, 1.3, 150, 35, 0),
  ('willow', 'Willow', 'Salix', 'bd', 0.36, 1.2, 120, 20, 0),
  ('cherry', 'Cherry', 'Prunus', 'bd', 0.5, 0.65, 70, 14, 0),
  ('apple', 'Apple / crabapple', 'Malus', 'bd', 0.61, 0.45, 60, 10, 0),
  ('pear', 'Pear', 'Pyrus', 'bd', 0.6, 0.7, 70, 15, 0),
  ('hawthorn', 'Hawthorn', 'Crataegus', 'bd', 0.68, 0.35, 50, 9, 0),
  ('rowan', 'Rowan', 'Sorbus', 'bd', 0.6, 0.45, 45, 14, 0),
  ('hornbeam', 'Hornbeam', 'Carpinus', 'bd', 0.7, 0.5, 100, 25, 0),
  ('alder', 'Alder', 'Alnus', 'bd', 0.45, 0.85, 80, 25, 0),
  ('walnut', 'Walnut', 'Juglans', 'bd', 0.56, 0.7, 150, 30, 1),
  ('hickory', 'Hickory / pecan', 'Carya', 'bd', 0.64, 0.55, 130, 35, 1),
  ('ginkgo', 'Ginkgo', 'Ginkgo biloba', 'bd', 0.45, 0.5, 150, 30, 2),
  ('honey-locust', 'Honey locust', 'Gleditsia triacanthos', 'bd', 0.6, 0.9, 100, 25, 0),
  ('black-locust', 'Black locust', 'Robinia pseudoacacia', 'bd', 0.66, 0.9, 100, 25, 0),
  ('sweetgum', 'Sweetgum', 'Liquidambar styraciflua', 'bd', 0.46, 0.85, 120, 30, 0),
  ('tulip-tree', 'Tulip tree', 'Liriodendron tulipifera', 'bd', 0.42, 1, 180, 40, 1),
  ('magnolia', 'Magnolia', 'Magnolia', 'be', 0.46, 0.6, 100, 22, 1),
  ('catalpa', 'Catalpa', 'Catalpa', 'bd', 0.38, 0.9, 100, 18, 1),
  ('dogwood', 'Dogwood', 'Cornus', 'bd', 0.64, 0.3, 35, 9, 0),
  ('redbud', 'Redbud / Judas tree', 'Cercis', 'bd', 0.58, 0.4, 35, 9, 0),
  ('crape-myrtle', 'Crape myrtle', 'Lagerstroemia indica', 'bd', 0.6, 0.45, 40, 8, 0),
  ('pagoda', 'Pagoda tree', 'Styphnolobium japonicum', 'bd', 0.62, 0.8, 100, 22, 1),
  ('golden-rain', 'Golden rain tree', 'Koelreuteria paniculata', 'bd', 0.55, 0.6, 60, 12, 1),
  ('holly', 'Holly', 'Ilex', 'be', 0.55, 0.3, 50, 12, 0),
  ('olive', 'Olive', 'Olea europaea', 'be', 0.85, 0.3, 200, 12, 2),
  ('citrus', 'Citrus', 'Citrus', 'be', 0.7, 0.35, 40, 8, 0),
  ('camphor', 'Camphor tree', 'Cinnamomum camphora', 'be', 0.5, 0.9, 200, 28, 1),
  ('eucalyptus', 'Eucalyptus', 'Eucalyptus', 'be', 0.65, 1.4, 200, 50, 0),
  ('acacia', 'Acacia / wattle', 'Acacia', 'be', 0.7, 0.8, 80, 18, 0),
  ('fig', 'Fig / banyan', 'Ficus', 'be', 0.45, 1, 300, 28, 2),
  ('ipe', 'Ipê', 'Handroanthus', 'bd', 0.92, 0.55, 120, 28, 2),
  ('jacaranda', 'Jacaranda', 'Jacaranda mimosifolia', 'bd', 0.49, 0.9, 100, 18, 1),
  ('flamboyant', 'Flamboyant', 'Delonix regia', 'bd', 0.48, 1, 120, 15, 1),
  ('sibipiruna', 'Sibipiruna', 'Cenostigma pluviosum', 'bd', 0.75, 0.8, 80, 18, 1),
  ('pau-brasil', 'Pau-brasil', 'Paubrasilia echinata', 'be', 0.95, 0.35, 80, 15, 3),
  ('oiti', 'Oiti', 'Moquilea tomentosa', 'be', 0.8, 0.6, 80, 15, 1),
  ('tipu', 'Tipu tree', 'Tipuana tipu', 'bd', 0.6, 1.1, 150, 25, 1),
  ('mango', 'Mango', 'Mangifera indica', 'be', 0.55, 0.9, 150, 30, 1),
  ('avocado', 'Avocado', 'Persea americana', 'be', 0.5, 0.7, 80, 18, 0),
  ('rain-tree', 'Rain tree', 'Samanea saman', 'be', 0.52, 1.2, 250, 25, 2),
  ('neem', 'Neem', 'Azadirachta indica', 'be', 0.65, 0.9, 100, 20, 1),
  ('kapok', 'Kapok / Ceiba', 'Ceiba', 'bd', 0.3, 1.5, 300, 55, 3),
  ('baobab', 'Baobab', 'Adansonia', 'bd', 0.3, 0.5, 700, 22, 3),
  ('jequitiba', 'Jequitibá', 'Cariniana', 'bd', 0.58, 0.6, 300, 45, 3),
  ('brazil-nut', 'Brazil nut', 'Bertholletia excelsa', 'bd', 0.62, 0.6, 250, 45, 3),
  ('mahogany', 'Mahogany', 'Swietenia', 'bd', 0.52, 0.8, 180, 35, 2),
  ('teak', 'Teak', 'Tectona grandis', 'bd', 0.6, 0.9, 150, 35, 2),
  ('frangipani', 'Frangipani', 'Plumeria', 'bd', 0.5, 0.35, 35, 7, 0),
  ('tamarind', 'Tamarind', 'Tamarindus indica', 'be', 0.75, 0.5, 200, 25, 2),
  ('almond-tropical', 'Tropical almond', 'Terminalia catappa', 'bd', 0.52, 1, 120, 25, 0),
  ('casuarina', 'Casuarina', 'Casuarina', 'be', 0.8, 1, 80, 30, 0),
  ('pohutukawa', 'Pōhutukawa', 'Metrosideros excelsa', 'be', 0.85, 0.5, 200, 20, 2),
  ('pine', 'Pine', 'Pinus', 'co', 0.45, 0.8, 120, 35, 0),
  ('spruce', 'Spruce', 'Picea', 'co', 0.38, 0.65, 120, 40, 0),
  ('fir', 'Fir', 'Abies', 'co', 0.37, 0.65, 150, 45, 1),
  ('douglas-fir', 'Douglas fir', 'Pseudotsuga menziesii', 'co', 0.45, 0.9, 250, 60, 2),
  ('cedar', 'Cedar', 'Cedrus', 'co', 0.45, 0.8, 250, 35, 2),
  ('cypress', 'Cypress', 'Cupressus', 'co', 0.44, 0.75, 150, 30, 0),
  ('bald-cypress', 'Bald cypress', 'Taxodium distichum', 'co', 0.42, 0.8, 300, 35, 2),
  ('redwood', 'Coast redwood', 'Sequoia sempervirens', 'co', 0.36, 1.3, 600, 100, 3),
  ('giant-sequoia', 'Giant sequoia', 'Sequoiadendron giganteum', 'co', 0.34, 1.5, 800, 85, 3),
  ('dawn-redwood', 'Dawn redwood', 'Metasequoia glyptostroboides', 'co', 0.3, 1.2, 200, 40, 2),
  ('larch', 'Larch', 'Larix', 'co', 0.47, 0.7, 120, 40, 1),
  ('yew', 'Yew', 'Taxus', 'co', 0.6, 0.25, 300, 18, 2),
  ('juniper', 'Juniper', 'Juniperus', 'co', 0.48, 0.3, 80, 15, 0),
  ('araucaria', 'Araucaria', 'Araucaria', 'co', 0.48, 0.7, 200, 45, 2),
  ('kauri', 'Kauri', 'Agathis', 'co', 0.5, 0.4, 400, 45, 3),
  ('coconut', 'Coconut palm', 'Cocos nucifera', 'pa', 0.5, 0, 35, 25, 0),
  ('date-palm', 'Date palm', 'Phoenix', 'pa', 0.45, 0, 70, 22, 1),
  ('royal-palm', 'Royal palm', 'Roystonea', 'pa', 0.4, 0, 55, 28, 1),
  ('queen-palm', 'Queen palm', 'Syagrus romanzoffiana', 'pa', 0.45, 0, 40, 16, 0),
  ('fan-palm', 'Fan palm', 'Washingtonia', 'pa', 0.4, 0, 60, 25, 0),
  ('acai', 'Açaí palm', 'Euterpe', 'pa', 0.4, 0, 18, 20, 1),
  ('unknown-broadleaf', 'Broadleaf tree', 'Unidentified broadleaf', 'bd', 0.55, 0.7, 120, 25, 0),
  ('unknown-conifer', 'Conifer', 'Unidentified conifer', 'co', 0.42, 0.7, 120, 30, 0),
  ('unknown-palm', 'Palm', 'Unidentified palm', 'pa', 0.45, 0, 40, 18, 0)
on conflict (id) do update set common = excluded.common, sci = excluded.sci, kind = excluded.kind, density = excluded.density, growth = excluded.growth, max_dbh = excluded.max_dbh, max_height = excluded.max_height, notable = excluded.notable;
