-- STUDENTS CORNER: all stock, money and permission rules live here.

create sequence shop_seq;
create sequence bill_number_seq;

create table staff (
  user_id uuid primary key,
  email text not null default '',
  name text not null default '',
  role text not null default 'staff' check (role in ('admin','staff')),
  active boolean not null default false
);

create table items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (btrim(category) <> ''),
  brand text not null check (btrim(brand) <> ''),
  name text not null check (btrim(name) <> ''),
  barcode text check (barcode is null or btrim(barcode) <> ''),
  sell_price numeric(12,2) not null default 0 check (sell_price >= 0),
  avg_cost numeric(12,4) not null default 0,
  low_stock int not null default 5 check (low_stock >= 0),
  removed_at timestamptz
);
create unique index items_identity on items (lower(btrim(category)), lower(btrim(brand)), lower(btrim(name)));
create unique index items_barcode on items (barcode);

create table stock_entries (
  id uuid primary key default gen_random_uuid(),
  seq bigint not null default nextval('shop_seq'),
  request_id uuid not null unique,
  item_id uuid not null references items(id),
  qty int not null check (qty > 0),
  cost_price numeric(12,2) not null check (cost_price >= 0),
  sell_price numeric(12,2) not null check (sell_price >= 0),
  entry_date date not null,
  made_by uuid,
  cancelled_at timestamptz
);
create index stock_entries_item on stock_entries (item_id);

create table customers (
  id uuid primary key,
  name text not null check (btrim(name) <> ''),
  phone text not null default '',
  made_by uuid
);

create table bills (
  id uuid primary key default gen_random_uuid(),
  number bigint not null default nextval('bill_number_seq'),
  request_id uuid not null unique,
  bill_date date not null,
  method text not null check (method in ('cash','upi','credit')),
  customer_id uuid references customers(id),
  received numeric(12,2) check (received >= 0),
  made_by uuid,
  made_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid,
  check (method <> 'credit' or customer_id is not null)
);
create index bills_date on bills (bill_date);

create table sales (
  id uuid primary key default gen_random_uuid(),
  seq bigint not null default nextval('shop_seq'),
  bill_id uuid not null references bills(id),
  item_id uuid not null references items(id),
  qty int not null check (qty > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  list_price numeric(12,2) not null,
  unit_cost numeric(12,4) not null default 0,
  sale_date date not null,
  cancelled_at timestamptz
);
create index sales_item on sales (item_id);
create index sales_date on sales (sale_date);
create index sales_bill on sales (bill_id);

create table payments (
  id uuid primary key,
  customer_id uuid not null references customers(id),
  amount numeric(12,2) not null check (amount > 0),
  method text not null check (method in ('cash','upi')),
  pay_date date not null,
  made_by uuid,
  cancelled_at timestamptz,
  cancelled_by uuid
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null,
  type text not null check (type in ('rent','electricity','salary','other')),
  amount numeric(12,2) not null check (amount > 0),
  note text not null default '',
  cancelled_at timestamptz
);
create index expenses_date on expenses (expense_date);

create table shop_settings (id int primary key check (id = 1), last_backup_at timestamptz);
insert into shop_settings (id) values (1);

-- ---------- who is asking ----------
create function is_staff() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from staff where user_id = auth.uid() and active) $$;
create function is_admin() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from staff where user_id = auth.uid() and active and role = 'admin') $$;
create function require_staff() returns void language plpgsql as $$
begin if not is_staff() then raise exception 'This login is not active. Ask the admin.'; end if; end $$;
create function require_admin() returns void language plpgsql as $$
begin if not is_admin() then raise exception 'Only the admin can do this'; end if; end $$;
create function staff_name(p_user uuid) returns text language sql stable security definer set search_path = public as
  $$ select coalesce((select coalesce(nullif(name, ''), email) from staff where user_id = p_user), '') $$;

-- Staff records are always dated today in the shop; only the admin may choose another day.
create function shop_date(p_date date) returns date language sql stable as
  $$ select case when is_admin() then p_date else (now() at time zone 'Asia/Kolkata')::date end $$;

-- The first login is the admin. Later logins wait until the admin allows them.
create function add_staff_login() returns trigger language plpgsql security definer set search_path = public as $$
declare v_first boolean;
begin
  -- Also true again if the admin's login was deleted and made anew.
  v_first := not exists (select 1 from staff where role = 'admin' and active);
  insert into staff (user_id, email, role, active)
  values (new.id, coalesce(new.email, ''), case when v_first then 'admin' else 'staff' end, v_first)
  on conflict do nothing;
  return new;
end $$;
create trigger add_staff_login after insert on auth.users for each row execute function add_staff_login();
-- A deleted login stays in the history but can no longer count as the admin.
create function stop_staff_login() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update staff set active = false where user_id = old.id;
  return old;
end $$;
create trigger stop_staff_login after delete on auth.users for each row execute function stop_staff_login();
insert into staff (user_id, email) select id, coalesce(email, '') from auth.users;
update staff set role = 'admin', active = true where user_id = (select id from auth.users order by created_at, id limit 1);

create function my_profile() returns table (user_id uuid, name text, role text, active boolean)
  language sql stable security definer set search_path = public as
  $$ select s.user_id, coalesce(nullif(s.name, ''), s.email), s.role, s.active from staff s where s.user_id = auth.uid() $$;

create function set_staff(p_user uuid, p_name text, p_role text, p_active boolean) returns void
  language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  perform 1 from staff where role = 'admin' for update;
  update staff set name = btrim(p_name), role = p_role, active = p_active where user_id = p_user;
  if not found then raise exception 'Login not found'; end if;
  if not exists (select 1 from staff where role = 'admin' and active) then
    raise exception 'There must be at least one active admin';
  end if;
end $$;

-- ---------- stock ----------
create function stock_of(p_item_id uuid) returns bigint language sql stable as $$
  select coalesce((select sum(qty) from stock_entries where item_id = p_item_id and cancelled_at is null), 0)
       - coalesce((select sum(qty) from sales where item_id = p_item_id and cancelled_at is null), 0)
$$;

-- Replays an item's history in the order it was typed in: each sale gets the average cost
-- of the stock at that point, so correcting a wrong entry also corrects the profit.
create function recalc_item(p_item_id uuid) returns void language plpgsql as $$
declare
  r record;
  v_stock bigint := 0;
  v_avg numeric;
begin
  select cost_price into v_avg from stock_entries
   where item_id = p_item_id and cancelled_at is null order by seq limit 1;
  v_avg := coalesce(v_avg, 0);
  for r in
    select seq, qty, cost_price, null::uuid as sale_id from stock_entries where item_id = p_item_id and cancelled_at is null
    union all
    select seq, qty, null, id from sales where item_id = p_item_id and cancelled_at is null
    order by seq
  loop
    if r.sale_id is null then
      v_avg := (greatest(v_stock, 0) * v_avg + r.qty * r.cost_price) / (greatest(v_stock, 0) + r.qty);
      v_stock := v_stock + r.qty;
    else
      update sales set unit_cost = v_avg where id = r.sale_id and unit_cost is distinct from round(v_avg, 4);
      v_stock := v_stock - r.qty;
    end if;
  end loop;
  if v_stock < 0 then raise exception 'Stock cannot go below zero'; end if;
  update items set avg_cost = v_avg where id = p_item_id;
end $$;

create function add_stock(p_request_id uuid, p_category text, p_brand text, p_name text,
  p_qty int, p_cost numeric, p_sell numeric, p_date date, p_barcode text default null) returns uuid
  language plpgsql security definer set search_path = public as $$
declare v_item uuid;
begin
  perform require_admin();
  select item_id into v_item from stock_entries where request_id = p_request_id;
  if found then return v_item; end if;

  insert into items (category, brand, name) values (btrim(p_category), btrim(p_brand), btrim(p_name))
  on conflict (lower(btrim(category)), lower(btrim(brand)), lower(btrim(name))) do nothing;
  select id into v_item from items
   where lower(btrim(category)) = lower(btrim(p_category))
     and lower(btrim(brand)) = lower(btrim(p_brand))
     and lower(btrim(name)) = lower(btrim(p_name))
   for update;

  insert into stock_entries (request_id, item_id, qty, cost_price, sell_price, entry_date, made_by)
  values (p_request_id, v_item, p_qty, p_cost, p_sell, p_date, auth.uid());
  update items set sell_price = p_sell, removed_at = null,
    barcode = coalesce(nullif(btrim(p_barcode), ''), barcode) where id = v_item;
  perform recalc_item(v_item);
  return v_item;
end $$;

-- After a correction the selling price follows the entry only if the entry's own price changed.
create function update_stock_entry(p_id uuid, p_qty int, p_cost numeric, p_sell numeric, p_date date)
  returns void language plpgsql security definer set search_path = public as $$
declare
  v_item uuid;
  v_old_sell numeric;
begin
  perform require_admin();
  select item_id into v_item from stock_entries where id = p_id;
  if not found then raise exception 'Stock entry not found'; end if;
  perform 1 from items where id = v_item for update;
  select sell_price into v_old_sell from stock_entries where id = p_id;
  update stock_entries set qty = p_qty, cost_price = p_cost, sell_price = p_sell, entry_date = p_date
   where id = p_id and cancelled_at is null;
  if not found then raise exception 'Stock entry was already cancelled'; end if;
  if p_sell is distinct from v_old_sell
     and p_id = (select id from stock_entries where item_id = v_item and cancelled_at is null order by seq desc limit 1) then
    update items set sell_price = p_sell where id = v_item;
  end if;
  perform recalc_item(v_item);
end $$;

create function cancel_stock_entry(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare
  v_item uuid;
  v_latest uuid;
begin
  perform require_admin();
  select item_id into v_item from stock_entries where id = p_id;
  if not found then raise exception 'Stock entry not found'; end if;
  perform 1 from items where id = v_item for update;
  select id into v_latest from stock_entries where item_id = v_item and cancelled_at is null order by seq desc limit 1;
  update stock_entries set cancelled_at = now() where id = p_id and cancelled_at is null;
  if found and p_id = v_latest then
    update items set sell_price = coalesce((select sell_price from stock_entries
      where item_id = v_item and cancelled_at is null order by seq desc limit 1), sell_price)
     where id = v_item and sell_price = (select sell_price from stock_entries where id = p_id);
  end if;
  perform recalc_item(v_item);
end $$;

create function remove_item(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  perform 1 from items where id = p_id for update;
  if not found then raise exception 'Item not found'; end if;
  if stock_of(p_id) <> 0 then raise exception 'This item still has stock. Sell it or cancel the stock entry first.'; end if;
  update items set removed_at = now(), barcode = null where id = p_id;
end $$;

-- What everyone may see about items: never the cost.
create function catalog() returns table (item_id uuid, category text, brand text, name text, barcode text,
  sell_price numeric, low_stock int, in_stock bigint) language plpgsql stable security definer set search_path = public as $$
begin
  perform require_staff();
  return query select i.id, i.category, i.brand, i.name, i.barcode, i.sell_price, i.low_stock, stock_of(i.id)
    from items i where i.removed_at is null order by i.category, i.brand, i.name, i.id;
end $$;

-- ---------- bills ----------
create function create_bill(p_request_id uuid, p_lines jsonb, p_method text, p_customer uuid,
  p_received numeric, p_date date) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_bill uuid;
  r record;
  v_stock bigint;
begin
  perform require_staff();
  p_date := shop_date(p_date);
  if coalesce(jsonb_array_length(p_lines), 0) = 0 then raise exception 'Add at least one item'; end if;
  -- Lock the items in a fixed order so two bills cannot block each other.
  perform 1 from items where id in (select (l->>'item_id')::uuid from jsonb_array_elements(p_lines) l)
    order by id for update;
  select id into v_bill from bills where request_id = p_request_id;
  if found then return v_bill; end if;

  for r in select (l->>'item_id')::uuid as item_id, sum((l->>'qty')::int) as qty
             from jsonb_array_elements(p_lines) l group by 1 loop
    if not exists (select 1 from items where id = r.item_id and removed_at is null) then
      raise exception 'Item not found';
    end if;
    v_stock := stock_of(r.item_id);
    if r.qty > v_stock then
      raise exception 'Only % in stock of %', v_stock, (select brand || ' ' || name from items where id = r.item_id);
    end if;
  end loop;

  insert into bills (request_id, bill_date, method, customer_id, received, made_by)
  values (p_request_id, p_date, p_method, case when p_method = 'credit' then p_customer end,
          case when p_method = 'cash' then p_received end, auth.uid())
  returning id into v_bill;
  insert into sales (bill_id, item_id, qty, unit_price, list_price, sale_date)
  select v_bill, i.id, (l.v->>'qty')::int, (l.v->>'price')::numeric, i.sell_price, p_date
    from jsonb_array_elements(p_lines) with ordinality l(v, n) join items i on i.id = (l.v->>'item_id')::uuid
   order by l.n;
  for r in select distinct item_id from sales where bill_id = v_bill loop
    perform recalc_item(r.item_id);
  end loop;
  return v_bill;
end $$;

create function cancel_bill(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  perform require_admin();
  perform 1 from items where id in (select item_id from sales where bill_id = p_id) order by id for update;
  update bills set cancelled_at = now(), cancelled_by = auth.uid() where id = p_id and cancelled_at is null;
  if not found then return; end if;
  update sales set cancelled_at = now() where bill_id = p_id and cancelled_at is null;
  update items set removed_at = null where id in (select item_id from sales where bill_id = p_id);
  for r in select distinct item_id from sales where bill_id = p_id loop
    perform recalc_item(r.item_id);
  end loop;
end $$;

create function update_sale(p_id uuid, p_qty int, p_price numeric) returns void
  language plpgsql security definer set search_path = public as $$
declare
  v_old sales;
  v_available bigint;
begin
  perform require_admin();
  select * into v_old from sales where id = p_id;
  if not found then raise exception 'Sale not found'; end if;
  perform 1 from items where id = v_old.item_id for update;
  select * into v_old from sales where id = p_id and cancelled_at is null;
  if not found then raise exception 'Sale was already cancelled'; end if;
  v_available := stock_of(v_old.item_id) + v_old.qty;
  if p_qty > v_available then raise exception 'Only % in stock', v_available; end if;
  update sales set qty = p_qty, unit_price = p_price where id = p_id;
  if p_qty < v_old.qty then update items set removed_at = null where id = v_old.item_id; end if;
  perform recalc_item(v_old.item_id);
end $$;

create function bill_json(b bills) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', b.id, 'number', b.number, 'date', b.bill_date, 'time', b.made_at,
    'method', b.method, 'received', b.received, 'cancelled', b.cancelled_at is not null,
    'by', staff_name(b.made_by), 'cancelledBy', staff_name(b.cancelled_by),
    'customer', (select name from customers c where c.id = b.customer_id),
    'phone', (select phone from customers c where c.id = b.customer_id),
    'lines', (select coalesce(jsonb_agg(jsonb_build_object('name', i.category || ', ' || i.brand || ', ' || i.name,
                'qty', s.qty, 'price', s.unit_price, 'listPrice', s.list_price) order by s.seq), '[]')
                from sales s join items i on i.id = s.item_id where s.bill_id = b.id))
$$;

create function bills_on(p_date date) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform require_staff();
  return (select coalesce(jsonb_agg(bill_json(b) order by b.number desc), '[]') from bills b where b.bill_date = p_date);
end $$;

create function get_bill(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform require_staff();
  return (select bill_json(b) from bills b where b.id = p_id);
end $$;

-- ---------- credit ----------
create function add_customer(p_id uuid, p_name text, p_phone text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  perform require_staff();
  insert into customers (id, name, phone, made_by) values (p_id, btrim(p_name), btrim(p_phone), auth.uid())
  on conflict (id) do nothing;
end $$;

create function update_customer(p_id uuid, p_name text, p_phone text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  update customers set name = btrim(p_name), phone = btrim(p_phone) where id = p_id;
  if not found then raise exception 'Customer not found'; end if;
end $$;

create function add_payment(p_id uuid, p_customer uuid, p_amount numeric, p_method text, p_date date) returns void
  language plpgsql security definer set search_path = public as $$
begin
  perform require_staff();
  p_date := shop_date(p_date);
  insert into payments (id, customer_id, amount, method, pay_date, made_by)
  values (p_id, p_customer, p_amount, p_method, p_date, auth.uid()) on conflict (id) do nothing;
end $$;

create function cancel_payment(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  update payments set cancelled_at = now(), cancelled_by = auth.uid() where id = p_id and cancelled_at is null;
end $$;

create function owed_by(p_customer uuid) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select sum(s.qty * s.unit_price) from sales s join bills b on b.id = s.bill_id
                    where b.customer_id = p_customer and s.cancelled_at is null), 0)
       - coalesce((select sum(amount) from payments where customer_id = p_customer and cancelled_at is null), 0)
$$;

create function customer_balances() returns table (id uuid, name text, phone text, owed numeric)
  language plpgsql stable security definer set search_path = public as $$
begin
  perform require_staff();
  return query select c.id, c.name, c.phone, owed_by(c.id) from customers c order by lower(c.name), c.id;
end $$;

create function customer_history(p_customer uuid) returns jsonb
  language plpgsql stable security definer set search_path = public as $$
begin
  perform require_staff();
  return jsonb_build_object(
    'bills', (select coalesce(jsonb_agg(bill_json(b) order by b.number desc), '[]') from bills b where b.customer_id = p_customer),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'date', p.pay_date, 'amount', p.amount,
        'method', p.method, 'by', staff_name(p.made_by), 'cancelled', p.cancelled_at is not null) order by p.pay_date desc, p.id), '[]')
        from payments p where p.customer_id = p_customer));
end $$;

-- ---------- totals and reports ----------
create function day_summary(p_date date) returns table (cash numeric, upi numeric, credit numeric,
  paid_cash numeric, paid_upi numeric) language plpgsql stable security definer set search_path = public as $$
begin
  perform require_staff();
  return query
  with s as (
    select b.method, sum(x.qty * x.unit_price) as total from sales x join bills b on b.id = x.bill_id
     where x.sale_date = p_date and x.cancelled_at is null group by b.method
  ), p as (
    select y.method, sum(y.amount) as total from payments y where y.pay_date = p_date and y.cancelled_at is null group by y.method
  )
  select coalesce((select total from s where method = 'cash'), 0), coalesce((select total from s where method = 'upi'), 0),
         coalesce((select total from s where method = 'credit'), 0), coalesce((select total from p where method = 'cash'), 0),
         coalesce((select total from p where method = 'upi'), 0);
end $$;

create function staff_activity(p_date date) returns table (name text, bills bigint, cash numeric, upi numeric,
  credit numeric, collected numeric, discounts bigint, cancelled bigint)
  language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin();
  return query
  with line as (
    select b.made_by as who, b.id as bill, b.method, x.qty * x.unit_price as total, x.unit_price < x.list_price as cheaper
      from bills b join sales x on x.bill_id = b.id
     where b.bill_date = p_date and x.cancelled_at is null
  )
  select staff_name(s.user_id),
    (select count(distinct l.bill) from line l where l.who = s.user_id),
    coalesce((select sum(total) from line l where l.who = s.user_id and l.method = 'cash'), 0),
    coalesce((select sum(total) from line l where l.who = s.user_id and l.method = 'upi'), 0),
    coalesce((select sum(total) from line l where l.who = s.user_id and l.method = 'credit'), 0),
    coalesce((select sum(amount) from payments y where y.made_by = s.user_id and y.pay_date = p_date and y.cancelled_at is null), 0),
    (select count(*) from line l where l.who = s.user_id and l.cheaper),
    (select count(*) from bills b where b.cancelled_by = s.user_id and b.bill_date = p_date)
  from staff s order by 1;
end $$;

create function month_report(p_month date)
  returns table (total_income numeric, profit_on_sales numeric, expenses numeric, final_profit numeric, unpaid_credit numeric)
  language plpgsql stable security definer set search_path = public as $$
declare
  v_from date := date_trunc('month', p_month)::date;
  v_to date := (date_trunc('month', p_month) + interval '1 month')::date;
begin
  perform require_admin();
  return query
  with s as (
    select coalesce(sum(qty * unit_price), 0) as income, coalesce(round(sum(qty * (unit_price - unit_cost)), 2), 0) as profit
      from sales where cancelled_at is null and sale_date >= v_from and sale_date < v_to
  ), e as (
    select coalesce(sum(x.amount), 0) as spent from expenses x
     where x.cancelled_at is null and x.expense_date >= v_from and x.expense_date < v_to
  )
  select s.income, s.profit, e.spent, s.profit - e.spent,
         (select coalesce(sum(greatest(owed_by(c.id), 0)), 0) from customers c)
    from s, e;
end $$;

create function best_sellers(p_month date)
  returns table (item_id uuid, category text, brand text, name text, qty bigint, income numeric)
  language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin();
  return query select i.id, i.category, i.brand, i.name, sum(s.qty)::bigint, sum(s.qty * s.unit_price)
    from sales s join items i on i.id = s.item_id
   where s.cancelled_at is null and s.sale_date >= date_trunc('month', p_month)::date
     and s.sale_date < (date_trunc('month', p_month) + interval '1 month')::date
   group by i.id order by sum(s.qty) desc, sum(s.qty * s.unit_price) desc limit 10;
end $$;

create function daily_sales(p_from date, p_to date) returns table (day date, total numeric)
  language plpgsql stable security definer set search_path = public as $$
begin
  perform require_admin();
  return query select d::date, coalesce(sum(s.qty * s.unit_price), 0)
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
    left join sales s on s.sale_date = d::date and s.cancelled_at is null
   group by d order by d;
end $$;

create view item_summary with (security_invoker = true) as
select i.id as item_id, i.category, i.brand, i.name, i.barcode, i.sell_price, i.avg_cost, i.low_stock,
  coalesce(e.bought, 0) as bought, coalesce(s.sold, 0) as sold,
  coalesce(e.bought, 0) - coalesce(s.sold, 0) as in_stock,
  coalesce(s.income, 0) as total_income, coalesce(s.profit, 0) as profit,
  i.removed_at
from items i
left join (select item_id, sum(qty) as bought from stock_entries where cancelled_at is null group by item_id) e
  on e.item_id = i.id
left join (select item_id, sum(qty) as sold, sum(qty * unit_price) as income,
             round(sum(qty * (unit_price - unit_cost)), 2) as profit
           from sales where cancelled_at is null group by item_id) s
  on s.item_id = i.id;

-- ---------- access rules ----------
-- Only the admin reads tables. Staff get exactly what the functions above return.
do $$
declare t text;
begin
  foreach t in array array['staff','items','stock_entries','customers','bills','sales','payments','expenses','shop_settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy admin_only on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on staff, items, stock_entries, customers, bills, sales, payments, expenses, shop_settings, item_summary to authenticated;
grant insert, update on expenses to authenticated;
grant update (category, brand, name, barcode, sell_price, low_stock) on items to authenticated;
grant update (last_backup_at) on shop_settings to authenticated;

grant execute on function
  is_admin(), my_profile(), set_staff(uuid,text,text,boolean),
  add_stock(uuid,text,text,text,int,numeric,numeric,date,text), update_stock_entry(uuid,int,numeric,numeric,date),
  cancel_stock_entry(uuid), remove_item(uuid), catalog(),
  create_bill(uuid,jsonb,text,uuid,numeric,date), cancel_bill(uuid), update_sale(uuid,int,numeric),
  bills_on(date), get_bill(uuid),
  add_customer(uuid,text,text), update_customer(uuid,text,text), add_payment(uuid,uuid,numeric,text,date), cancel_payment(uuid),
  customer_balances(), customer_history(uuid),
  day_summary(date), staff_activity(date), month_report(date), best_sellers(date), daily_sales(date,date)
to authenticated;
