-- =====================================================================
-- MediEat – Supabase setup (PostgreSQL)  |  run ONCE in: SQL Editor > New query > Run
-- Based on the final report: classes (Part 3), REQ-1..REQ-28 (Part 2)
-- Requirements: Data API ON, "Enable RLS on new tables" ON
-- =====================================================================

-- ---------- 1. Types ----------
create type user_role          as enum ('CUSTOMER','CAFETERIA_STAFF','MANAGER','ADMINISTRATOR');
create type order_status       as enum ('RECEIVED','PREPARING','READY','COLLECTED');
create type meal_category      as enum ('SOUP','MAIN','DRINK','DESSERT');
create type reservation_status as enum ('HELD','CONFIRMED','RELEASED','EXPIRED');
create type payment_method     as enum ('VIRTUAL_CARD','WALLET');
create type payment_status     as enum ('APPROVED','DECLINED');

-- ---------- 2. Tables ----------
-- One profile per Supabase Auth account (the e-mail is unique in auth.users => one account per e-mail)
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  email      text not null unique,
  role       user_role not null default 'CUSTOMER',
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.food_points (
  id       serial primary key,
  name     text not null,
  location text not null default 'Campus'
);

create table public.meals (
  id             serial primary key,
  food_point_id  int not null references public.food_points(id),
  name           text not null,
  category       meal_category not null default 'MAIN',
  price          numeric(8,2) not null check (price > 0),
  calories       int not null check (calories >= 0),
  allergens      text[] not null default '{}',
  max_daily_qty  int not null default 50 check (max_daily_qty >= 0),
  is_active      boolean not null default true
);

create table public.stock_entries (          -- daily stock (REQ-7, 23, 24)
  id            serial primary key,
  meal_id       int not null references public.meals(id),
  date          date not null,
  initial_qty   int not null check (initial_qty >= 0),
  remaining_qty int not null check (remaining_qty >= 0),
  leftover_qty  int check (leftover_qty >= 0),
  unique (meal_id, date)
);

create table public.cart_items (             -- cart of each customer (REQ-8, 9)
  id       serial primary key,
  user_id  uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  meal_id  int  not null references public.meals(id),
  quantity int  not null check (quantity > 0),
  unique (user_id, meal_id)
);

create table public.time_slots (             -- pickup slots (REQ-11, 12, 28)
  id             serial primary key,
  date           date not null,
  start_time     time not null,
  duration_min   int  not null default 15 check (duration_min > 0),
  max_orders     int  not null check (max_orders > 0),
  reserved_count int  not null default 0,
  check (reserved_count >= 0 and reserved_count <= max_orders),
  unique (date, start_time)
);

create table public.slot_reservations (      -- 5-minute hold (REQ-14)
  id          serial primary key,
  slot_id     int  not null references public.time_slots(id),
  customer_id uuid not null references public.profiles(id),
  expires_at  timestamptz not null,
  status      reservation_status not null default 'HELD'
);

create table public.orders (                 -- created ONLY after an approved payment (REQ-16)
  id           serial primary key,
  order_number text not null unique,
  status       order_status not null default 'RECEIVED',
  total_price  numeric(8,2) not null,
  created_at   timestamptz not null default now(),
  collected_at timestamptz,
  customer_id  uuid not null references public.profiles(id),
  slot_id      int  not null references public.time_slots(id)
);

create table public.order_items (
  id         serial primary key,
  order_id   int not null references public.orders(id) on delete cascade,
  meal_id    int not null references public.meals(id),
  quantity   int not null check (quantity > 0),
  unit_price numeric(8,2) not null
);

create table public.payments (               -- simulated payment: NO card data stored (REQ-15)
  id       serial primary key,
  order_id int not null unique references public.orders(id) on delete cascade,
  amount   numeric(8,2) not null,
  method   payment_method not null,
  status   payment_status not null,
  paid_at  timestamptz not null default now()
);

create table public.qr_codes (               -- payload = order number only, one-time use (REQ-17)
  id       serial primary key,
  order_id int not null unique references public.orders(id) on delete cascade,
  payload  text not null,
  is_used  boolean not null default false,
  used_at  timestamptz
);

create table public.ratings (                -- REQ-25: once per meal per order
  id          serial primary key,
  order_id    int  not null references public.orders(id),
  meal_id     int  not null references public.meals(id),
  customer_id uuid not null references public.profiles(id) default auth.uid(),
  stars       int  not null check (stars between 1 and 5),
  created_at  timestamptz not null default now(),
  unique (order_id, meal_id)
);

-- ---------- 3. Helper functions ----------
create function public.today_tr() returns date language sql stable
as $$ select (now() at time zone 'Europe/Istanbul')::date $$;

create function public.app_role() returns user_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() and is_active $$;

create function public.crowd_level(reserved int, maximum int) returns text language sql immutable
as $$ select case when reserved >= maximum then 'FULL'
                  when reserved::numeric / maximum < 0.5  then 'LOW'
                  when reserved::numeric / maximum <= 0.8 then 'MEDIUM'
                  else 'HIGH' end $$;

-- ---------- 4. Sign-up: profile created automatically, role is ALWAYS Customer ----------
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), 'User'), lower(new.email));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Only an Administrator can change role / active flag / e-mail (REQ-4, REQ-27)
create function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and coalesce(public.app_role()::text, '') <> 'ADMINISTRATOR'
     and (new.role <> old.role or new.is_active <> old.is_active or new.email <> old.email or new.id <> old.id) then
    raise exception 'FORBIDDEN: only an Administrator can change role, status or e-mail';
  end if;
  -- the last active Administrator cannot be deactivated or demoted (UC-15 6b)
  if old.role = 'ADMINISTRATOR' and (new.role <> 'ADMINISTRATOR' or not new.is_active)
     and not exists (select 1 from public.profiles p where p.role = 'ADMINISTRATOR' and p.is_active and p.id <> old.id) then
    raise exception 'REFUSED: cannot deactivate the last active Administrator';
  end if;
  return new;
end $$;

create trigger profiles_protect before update on public.profiles
for each row execute function public.protect_profile();

-- ---------- 5. Views (public menu and slots) ----------
create view public.menu_today with (security_invoker = true) as
select m.id, m.food_point_id, m.name, m.category, m.price, m.calories, m.allergens,
       coalesce(s.remaining_qty, 0) as remaining_qty,
       coalesce(s.remaining_qty, 0) > 0 as available            -- "Sold out" when false (REQ-7)
from public.meals m
left join public.stock_entries s on s.meal_id = m.id and s.date = public.today_tr()
where m.is_active;

create view public.slots_today with (security_invoker = true) as
select id, date, start_time, duration_min, max_orders, reserved_count,
       max_orders - reserved_count as free_places,
       public.crowd_level(reserved_count, max_orders) as crowd           -- LOW / MEDIUM / HIGH / FULL
from public.time_slots
where date = public.today_tr();

-- ---------- 6. Business functions (run inside the database, in one transaction) ----------
create function public.expire_holds() returns void
language plpgsql security definer set search_path = public
as $$
begin
  with ex as (
    update public.slot_reservations set status = 'EXPIRED'
    where status = 'HELD' and expires_at < now() returning slot_id)
  update public.time_slots t set reserved_count = greatest(0, t.reserved_count - c.n)
  from (select slot_id, count(*)::int as n from ex group by slot_id) c
  where t.id = c.slot_id;
end $$;

-- Reserve one place for 5 minutes (UC-06). Refuses a full slot.
create function public.hold_slot(p_slot_id int) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.slot_reservations;
begin
  if auth.uid() is null or public.app_role() is distinct from 'CUSTOMER' then
    return jsonb_build_object('ok', false, 'error', 'NOT_ALLOWED');
  end if;
  perform public.expire_holds();
  update public.time_slots set reserved_count = reserved_count + 1
   where id = p_slot_id and date = public.today_tr() and reserved_count < max_orders;
  if not found then return jsonb_build_object('ok', false, 'error', 'SLOT_FULL'); end if;
  insert into public.slot_reservations (slot_id, customer_id, expires_at)
  values (p_slot_id, auth.uid(), now() + interval '5 minutes') returning * into r;
  return jsonb_build_object('ok', true, 'reservation_id', r.id, 'expires_at', r.expires_at);
end $$;

create function public.cancel_hold(p_reservation_id int) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.slot_reservations;
begin
  update public.slot_reservations set status = 'RELEASED'
   where id = p_reservation_id and customer_id = auth.uid() and status = 'HELD' returning * into r;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_RESERVATION'); end if;
  update public.time_slots set reserved_count = greatest(0, reserved_count - 1) where id = r.slot_id;
  return jsonb_build_object('ok', true);
end $$;

-- Place order (UC-05/07): the order exists only after an APPROVED simulated payment.
create function public.place_order(p_reservation_id int, p_method payment_method, p_card text default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_res public.slot_reservations;
  v_total numeric(8,2);
  v_digits text;
  v_number text;
  v_order_id int;
  it record;
  v_stock int;
begin
  if v_uid is null or public.app_role() is distinct from 'CUSTOMER' then
    return jsonb_build_object('ok', false, 'error', 'NOT_ALLOWED');
  end if;

  select * into v_res from public.slot_reservations
   where id = p_reservation_id and customer_id = v_uid and status = 'HELD' for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NO_RESERVATION'); end if;
  if v_res.expires_at < now() then
    perform public.expire_holds();
    return jsonb_build_object('ok', false, 'error', 'RESERVATION_EXPIRED');
  end if;

  select sum(m.price * c.quantity) into v_total
    from public.cart_items c join public.meals m on m.id = c.meal_id where c.user_id = v_uid;
  if v_total is null then return jsonb_build_object('ok', false, 'error', 'EMPTY_CART'); end if;

  -- Simulated authorisation: no bank, the card number is checked and NEVER stored (REQ-15)
  if p_method = 'VIRTUAL_CARD' then
    v_digits := regexp_replace(coalesce(p_card, ''), '\s', '', 'g');
    if v_digits !~ '^\d{16}$' then return jsonb_build_object('ok', false, 'error', 'INVALID_CARD_FORMAT'); end if;
    if right(v_digits, 4) = '0000' then   -- test rule: cards ending with 0000 are declined
      return jsonb_build_object('ok', false, 'error', 'PAYMENT_DECLINED');
    end if;
  end if;

  -- 1) lock and check the stock of every meal (no overselling), 2) then decrease it
  for it in select c.meal_id, c.quantity, m.name from public.cart_items c
            join public.meals m on m.id = c.meal_id where c.user_id = v_uid order by c.meal_id loop
    select remaining_qty into v_stock from public.stock_entries
     where meal_id = it.meal_id and date = public.today_tr() for update;
    if v_stock is null or v_stock < it.quantity then
      return jsonb_build_object('ok', false, 'error', 'OUT_OF_STOCK', 'meal', it.name);
    end if;
  end loop;
  update public.stock_entries s set remaining_qty = s.remaining_qty - c.quantity
    from public.cart_items c where c.user_id = v_uid and s.meal_id = c.meal_id and s.date = public.today_tr();

  v_number := 'ME-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  insert into public.orders (order_number, total_price, customer_id, slot_id)
  values (v_number, v_total, v_uid, v_res.slot_id) returning id into v_order_id;
  insert into public.order_items (order_id, meal_id, quantity, unit_price)
    select v_order_id, c.meal_id, c.quantity, m.price
      from public.cart_items c join public.meals m on m.id = c.meal_id where c.user_id = v_uid;
  insert into public.payments (order_id, amount, method, status) values (v_order_id, v_total, p_method, 'APPROVED');
  insert into public.qr_codes (order_id, payload) values (v_order_id, v_number);
  update public.slot_reservations set status = 'CONFIRMED' where id = v_res.id;
  delete from public.cart_items where user_id = v_uid;

  return jsonb_build_object('ok', true, 'order_id', v_order_id, 'order_number', v_number, 'total', v_total);
end $$;

-- Staff: Received -> Preparing -> Ready (REQ-20)
create function public.advance_status(p_order_id int, p_to order_status) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare v_status order_status;
begin
  if public.app_role() is distinct from 'CAFETERIA_STAFF' then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  select status into v_status from public.orders where id = p_order_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'NOT_FOUND'); end if;
  if not ((v_status = 'RECEIVED' and p_to = 'PREPARING') or (v_status = 'PREPARING' and p_to = 'READY')) then
    return jsonb_build_object('ok', false, 'error', 'INVALID_TRANSITION', 'current', v_status);
  end if;
  update public.orders set status = p_to where id = p_order_id;
  return jsonb_build_object('ok', true, 'status', p_to);
end $$;

-- Staff: verify a QR code / order number and hand over the meal (REQ-21, 22)
create function public.verify_pickup(p_code text) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare o public.orders; q public.qr_codes; v_paid boolean;
begin
  if public.app_role() is distinct from 'CAFETERIA_STAFF' then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  select * into o from public.orders where order_number = upper(trim(p_code)) for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'Invalid code'); end if;
  select * into q from public.qr_codes where order_id = o.id;
  if o.status = 'COLLECTED' or q.is_used then
    return jsonb_build_object('ok', false, 'reason', 'Already used', 'collected_at', o.collected_at);
  end if;
  select exists (select 1 from public.payments where order_id = o.id and status = 'APPROVED') into v_paid;
  if not v_paid then return jsonb_build_object('ok', false, 'reason', 'Order not paid'); end if;
  if o.status <> 'READY' then return jsonb_build_object('ok', false, 'reason', 'Order is ' || o.status); end if;
  update public.orders set status = 'COLLECTED', collected_at = now() where id = o.id;
  update public.qr_codes set is_used = true, used_at = now() where order_id = o.id;
  return jsonb_build_object('ok', true, 'order_number', o.order_number,
    'meals', (select jsonb_agg(jsonb_build_object('name', m.name, 'quantity', i.quantity))
                from public.order_items i join public.meals m on m.id = i.meal_id where i.order_id = o.id));
end $$;

-- Staff: set today's remaining quantity (0 = Sold out) and enter leftovers at closing time (REQ-23)
create function public.set_stock(p_meal_id int, p_qty int) returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  if public.app_role() is distinct from 'CAFETERIA_STAFF' and public.app_role() is distinct from 'ADMINISTRATOR' then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  if p_qty is null or p_qty < 0 then return jsonb_build_object('ok', false, 'error', 'INVALID_QUANTITY'); end if;
  insert into public.stock_entries (meal_id, date, initial_qty, remaining_qty)
  values (p_meal_id, public.today_tr(), p_qty, p_qty)
  on conflict (meal_id, date) do update set remaining_qty = excluded.remaining_qty;
  return jsonb_build_object('ok', true);
end $$;

create function public.record_leftover(p_meal_id int, p_leftover int) returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  if public.app_role() is distinct from 'CAFETERIA_STAFF' and public.app_role() is distinct from 'ADMINISTRATOR' then
    return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  if p_leftover is null or p_leftover < 0 then return jsonb_build_object('ok', false, 'error', 'INVALID_QUANTITY'); end if;
  update public.stock_entries set leftover_qty = p_leftover where meal_id = p_meal_id and date = public.today_tr();
  return jsonb_build_object('ok', true);
end $$;

-- Opens the day: creates today's stock for every active meal and the default slots (run every morning)
create function public.open_day(p_slot_capacity int default 20) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and public.app_role() not in ('CAFETERIA_STAFF', 'ADMINISTRATOR') then
    raise exception 'FORBIDDEN'; end if;
  insert into public.stock_entries (meal_id, date, initial_qty, remaining_qty)
    select id, public.today_tr(), max_daily_qty, max_daily_qty from public.meals where is_active
  on conflict (meal_id, date) do nothing;
  insert into public.time_slots (date, start_time, duration_min, max_orders)
    select public.today_tr(), t::time, 15, p_slot_capacity
    from unnest(array['12:00','12:15','12:30','12:45','13:00','13:15','13:30']) as t
  on conflict (date, start_time) do nothing;
end $$;

-- Manager: statistics for a period (REQ-26)
create function public.get_statistics(p_from date, p_to date) returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  if public.app_role() is distinct from 'MANAGER' then return jsonb_build_object('ok', false, 'error', 'FORBIDDEN'); end if;
  if p_to < p_from then return jsonb_build_object('ok', false, 'error', 'INVALID_PERIOD'); end if;
  return jsonb_build_object('ok', true,
    'orders_per_day', (select coalesce(jsonb_agg(x order by x.day), '[]') from (
        select (o.created_at at time zone 'Europe/Istanbul')::date as day, count(*) as orders
          from public.orders o where (o.created_at at time zone 'Europe/Istanbul')::date between p_from and p_to group by 1) x),
    'orders_per_slot', (select coalesce(jsonb_agg(x order by x.slot), '[]') from (
        select t.start_time::text as slot, count(*) as orders
          from public.orders o join public.time_slots t on t.id = o.slot_id
         where (o.created_at at time zone 'Europe/Istanbul')::date between p_from and p_to group by 1) x),
    'popular_meals', (select coalesce(jsonb_agg(x order by x.quantity desc), '[]') from (
        select m.name, sum(i.quantity) as quantity
          from public.order_items i join public.orders o on o.id = i.order_id join public.meals m on m.id = i.meal_id
         where (o.created_at at time zone 'Europe/Istanbul')::date between p_from and p_to group by m.name limit 10) x),
    'average_rating', (select coalesce(jsonb_agg(x order by x.name), '[]') from (
        select m.name, round(avg(r.stars), 2) as average, count(*) as ratings
          from public.ratings r join public.meals m on m.id = r.meal_id
         where (r.created_at at time zone 'Europe/Istanbul')::date between p_from and p_to group by m.name) x),
    'leftover', (select coalesce(jsonb_agg(x order by x.name), '[]') from (
        select m.name, sum(s.leftover_qty) as leftover
          from public.stock_entries s join public.meals m on m.id = s.meal_id
         where s.date between p_from and p_to and s.leftover_qty is not null group by m.name) x));
end $$;

-- Who can call what: nothing is callable by anonymous visitors except the public views
revoke all on function public.expire_holds(), public.hold_slot(int), public.cancel_hold(int),
  public.place_order(int, payment_method, text), public.advance_status(int, order_status), public.verify_pickup(text),
  public.set_stock(int, int), public.record_leftover(int, int), public.open_day(int), public.get_statistics(date, date)
  from public, anon;
grant execute on function public.hold_slot(int), public.cancel_hold(int), public.place_order(int, payment_method, text),
  public.advance_status(int, order_status), public.verify_pickup(text), public.set_stock(int, int),
  public.record_leftover(int, int), public.open_day(int), public.get_statistics(date, date) to authenticated;

-- ---------- 7. Row Level Security (REQ-4) ----------
alter table public.profiles         enable row level security;
alter table public.food_points      enable row level security;
alter table public.meals            enable row level security;
alter table public.stock_entries    enable row level security;
alter table public.cart_items       enable row level security;
alter table public.time_slots       enable row level security;
alter table public.slot_reservations enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.payments         enable row level security;
alter table public.qr_codes         enable row level security;
alter table public.ratings          enable row level security;

-- profiles: see/edit yourself (name only, see trigger); the Administrator sees and manages everybody
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.app_role() = 'ADMINISTRATOR');
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.app_role() = 'ADMINISTRATOR')
  with check (id = auth.uid() or public.app_role() = 'ADMINISTRATOR');

-- public menu data (also for Guests, REQ-5): everybody can read
create policy food_points_read on public.food_points for select to anon, authenticated using (true);
create policy meals_read       on public.meals        for select to anon, authenticated using (is_active or public.app_role() = 'ADMINISTRATOR');
create policy stock_read       on public.stock_entries for select to anon, authenticated using (true);
create policy slots_read       on public.time_slots   for select to anon, authenticated using (true);

-- Administrator manages the catalogue and the slots (UC-14)
create policy food_points_admin on public.food_points for all to authenticated using (public.app_role() = 'ADMINISTRATOR') with check (public.app_role() = 'ADMINISTRATOR');
create policy meals_admin       on public.meals        for all to authenticated using (public.app_role() = 'ADMINISTRATOR') with check (public.app_role() = 'ADMINISTRATOR');
create policy slots_admin       on public.time_slots   for all to authenticated using (public.app_role() = 'ADMINISTRATOR') with check (public.app_role() = 'ADMINISTRATOR');
create policy stock_admin       on public.stock_entries for all to authenticated using (public.app_role() = 'ADMINISTRATOR') with check (public.app_role() = 'ADMINISTRATOR');

-- cart: only the owner (Customers)
create policy cart_own on public.cart_items for all to authenticated
  using (user_id = auth.uid() and public.app_role() = 'CUSTOMER')
  with check (user_id = auth.uid() and public.app_role() = 'CUSTOMER');

-- reservations, orders and their details: owner, or staff / manager / administrator
create policy reservations_read on public.slot_reservations for select to authenticated using (customer_id = auth.uid());
create policy orders_read on public.orders for select to authenticated
  using (customer_id = auth.uid() or public.app_role() in ('CAFETERIA_STAFF', 'MANAGER', 'ADMINISTRATOR'));
create policy order_items_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_items.order_id
         and (o.customer_id = auth.uid() or public.app_role() in ('CAFETERIA_STAFF', 'MANAGER', 'ADMINISTRATOR'))));
create policy payments_read on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = payments.order_id
         and (o.customer_id = auth.uid() or public.app_role() in ('MANAGER', 'ADMINISTRATOR'))));
create policy qr_read on public.qr_codes for select to authenticated
  using (exists (select 1 from public.orders o where o.id = qr_codes.order_id
         and (o.customer_id = auth.uid() or public.app_role() in ('CAFETERIA_STAFF', 'ADMINISTRATOR'))));
-- (no insert / update policy on orders, payments, qr_codes: they change ONLY through the functions above)

-- ratings: a Customer rates a meal of his/her own Collected order, once (REQ-25)
create policy ratings_read on public.ratings for select to authenticated
  using (customer_id = auth.uid() or public.app_role() in ('MANAGER', 'ADMINISTRATOR'));
create policy ratings_insert on public.ratings for insert to authenticated
  with check (
    customer_id = auth.uid()
    and exists (select 1 from public.orders o where o.id = ratings.order_id and o.customer_id = auth.uid() and o.status = 'COLLECTED')
    and exists (select 1 from public.order_items i where i.order_id = ratings.order_id and i.meal_id = ratings.meal_id));

-- Views are readable by everybody
grant select on public.menu_today, public.slots_today to anon, authenticated;

-- ---------- 8. Menu: ~20 Turkish dishes, soups, drinks, desserts (sample prices in TL) ----------
insert into public.food_points (name, location) values ('Main Cafeteria', 'Campus');

insert into public.meals (food_point_id, name, category, price, calories, allergens, max_daily_qty) values
-- Soups
(1, 'Mercimek Çorbası (lentil soup)', 'SOUP', 45, 180, '{}', 60),
(1, 'Ezogelin Çorbası',               'SOUP', 45, 190, '{Gluten}', 60),
(1, 'Tarhana Çorbası',                'SOUP', 45, 170, '{Gluten,Dairy}', 60),
-- Main dishes
(1, 'İskender Kebap',                 'MAIN', 260, 850, '{Gluten,Dairy}', 40),
(1, 'Adana Kebap',                    'MAIN', 230, 720, '{Gluten}', 40),
(1, 'Tavuk Şiş (chicken skewer)',     'MAIN', 190, 560, '{}', 40),
(1, 'İnegöl Köfte',                   'MAIN', 200, 640, '{Gluten,Egg}', 40),
(1, 'Et Döner Porsiyon',              'MAIN', 240, 700, '{Gluten}', 40),
(1, 'Tavuk Döner Dürüm',              'MAIN', 150, 590, '{Gluten}', 60),
(1, 'Lahmacun',                       'MAIN',  90, 330, '{Gluten}', 60),
(1, 'Kıymalı Pide',                   'MAIN', 170, 780, '{Gluten,Egg}', 40),
(1, 'Karışık Pide',                   'MAIN', 190, 850, '{Gluten,Egg,Dairy}', 40),
(1, 'Kayseri Mantısı',                'MAIN', 160, 620, '{Gluten,Dairy}', 40),
(1, 'Karnıyarık',                     'MAIN', 170, 520, '{}', 40),
(1, 'İmam Bayıldı',                   'MAIN', 150, 380, '{}', 40),
(1, 'Kuru Fasulye & Pilav',           'MAIN', 140, 640, '{}', 50),
(1, 'Pilav Üstü Tavuk',               'MAIN', 130, 610, '{}', 50),
(1, 'Menemen',                        'MAIN', 120, 340, '{Egg}', 40),
(1, 'Su Böreği',                      'MAIN', 110, 450, '{Gluten,Egg,Dairy}', 40),
(1, 'Gözleme (cheese & spinach)',     'MAIN', 100, 430, '{Gluten,Dairy}', 40),
-- Drinks
(1, 'Çay (Turkish tea)',              'DRINK',  15,   2, '{}', 300),
(1, 'Türk Kahvesi (Turkish coffee)',  'DRINK',  55,  10, '{}', 150),
(1, 'Filtre Kahve (filter coffee)',   'DRINK',  50,   5, '{}', 150),
(1, 'Latte',                          'DRINK',  80, 150, '{Dairy}', 100),
(1, 'Çikolatalı Milkshake',           'DRINK',  95, 420, '{Dairy}', 60),
(1, 'Çilekli Milkshake',              'DRINK',  95, 390, '{Dairy}', 60),
(1, 'Vanilyalı Milkshake',            'DRINK',  95, 400, '{Dairy}', 60),
(1, 'Coca-Cola (330 ml)',             'DRINK',  40, 139, '{}', 200),
(1, 'Fanta (330 ml)',                 'DRINK',  40, 140, '{}', 200),
(1, 'Sprite (330 ml)',                'DRINK',  40, 135, '{}', 200),
(1, 'Ayran',                          'DRINK',  30,  70, '{Dairy}', 150),
(1, 'Taze Limonata (lemonade)',       'DRINK',  60, 110, '{}', 100),
(1, 'Portakal Suyu (orange juice)',   'DRINK',  70, 110, '{}', 100),
(1, 'Ice Tea (peach)',                'DRINK',  40,  90, '{}', 150),
(1, 'Su (water, 500 ml)',             'DRINK',  10,   0, '{}', 300),
-- Desserts
(1, 'Fıstıklı Baklava (4 pcs)',       'DESSERT', 140, 480, '{Gluten,Nuts}', 50),
(1, 'Künefe',                         'DESSERT', 150, 560, '{Gluten,Dairy,Nuts}', 40),
(1, 'Fırın Sütlaç',                   'DESSERT',  80, 290, '{Dairy}', 50),
(1, 'Kazandibi',                      'DESSERT',  80, 310, '{Dairy}', 50),
(1, 'Revani',                         'DESSERT',  70, 340, '{Gluten,Egg}', 50),
(1, 'Tulumba',                        'DESSERT',  65, 380, '{Gluten,Egg}', 50),
(1, 'Trileçe',                        'DESSERT',  90, 360, '{Gluten,Dairy,Egg}', 50),
(1, 'Profiterol',                     'DESSERT',  95, 400, '{Gluten,Dairy,Egg}', 50);

-- Today's stock and slots
select public.open_day(20);

-- =====================================================================
-- AFTER you sign up on the website with your accounts, give the roles (run these lines
-- separately, with your real e-mails). Every new sign-up is a Customer by default.
--
-- update public.profiles set role = 'ADMINISTRATOR'    where email = 'admin@yourmail.com';
-- update public.profiles set role = 'CAFETERIA_STAFF'  where email = 'staff@yourmail.com';
-- update public.profiles set role = 'MANAGER'          where email = 'manager@yourmail.com';
--
-- Every morning (or with pg_cron): select public.open_day();
-- =====================================================================
