-- STUDENTS CORNER: all stock and money rules live here.

create sequence shop_seq;

create table items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (btrim(category) <> ''),
  brand text not null check (btrim(brand) <> ''),
  name text not null check (btrim(name) <> ''),
  sell_price numeric(12,2) not null default 0 check (sell_price >= 0),
  avg_cost numeric(12,4) not null default 0,
  low_stock int not null default 5 check (low_stock >= 0)
);
create unique index items_identity on items (lower(btrim(category)), lower(btrim(brand)), lower(btrim(name)));

create table stock_entries (
  id uuid primary key default gen_random_uuid(),
  seq bigint not null default nextval('shop_seq'),
  request_id uuid not null unique,
  item_id uuid not null references items(id),
  qty int not null check (qty > 0),
  cost_price numeric(12,2) not null check (cost_price >= 0),
  sell_price numeric(12,2) not null check (sell_price >= 0),
  entry_date date not null,
  cancelled_at timestamptz
);
create index stock_entries_item on stock_entries (item_id);

create table sales (
  id uuid primary key default gen_random_uuid(),
  seq bigint not null default nextval('shop_seq'),
  request_id uuid not null unique,
  item_id uuid not null references items(id),
  qty int not null check (qty > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  unit_cost numeric(12,4) not null default 0,
  sale_date date not null,
  cancelled_at timestamptz
);
create index sales_item on sales (item_id);
create index sales_date on sales (sale_date);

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
  if v_stock < 0 then
    raise exception 'Stock cannot go below zero';
  end if;
  update items set avg_cost = v_avg where id = p_item_id;
end $$;

create function add_stock(p_request_id uuid, p_category text, p_brand text, p_name text,
  p_qty int, p_cost numeric, p_sell numeric, p_date date) returns uuid language plpgsql as $$
declare v_item uuid;
begin
  select item_id into v_item from stock_entries where request_id = p_request_id;
  if found then return v_item; end if;

  insert into items (category, brand, name) values (btrim(p_category), btrim(p_brand), btrim(p_name))
  on conflict do nothing;
  select id into v_item from items
   where lower(btrim(category)) = lower(btrim(p_category))
     and lower(btrim(brand)) = lower(btrim(p_brand))
     and lower(btrim(name)) = lower(btrim(p_name))
   for update;

  insert into stock_entries (request_id, item_id, qty, cost_price, sell_price, entry_date)
  values (p_request_id, v_item, p_qty, p_cost, p_sell, p_date);
  update items set sell_price = p_sell where id = v_item;
  perform recalc_item(v_item);
  return v_item;
end $$;

create function record_sale(p_request_id uuid, p_item_id uuid, p_qty int, p_price numeric, p_date date)
  returns uuid language plpgsql as $$
declare
  v_id uuid;
  v_stock bigint;
begin
  perform 1 from items where id = p_item_id for update;
  if not found then raise exception 'Item not found'; end if;
  select id into v_id from sales where request_id = p_request_id;
  if found then return v_id; end if;
  v_stock := stock_of(p_item_id);
  if p_qty > v_stock then raise exception 'Only % in stock', v_stock; end if;
  insert into sales (request_id, item_id, qty, unit_price, sale_date)
  values (p_request_id, p_item_id, p_qty, p_price, p_date) returning id into v_id;
  perform recalc_item(p_item_id);
  return v_id;
end $$;

create view item_summary with (security_invoker = true) as
select i.id as item_id, i.category, i.brand, i.name, i.sell_price, i.avg_cost, i.low_stock,
  coalesce(e.bought, 0) as bought,
  coalesce(s.sold, 0) as sold,
  coalesce(e.bought, 0) - coalesce(s.sold, 0) as in_stock,
  coalesce(s.income, 0) as total_income,
  coalesce(s.profit, 0) as profit
from items i
left join (select item_id, sum(qty) as bought from stock_entries where cancelled_at is null group by item_id) e
  on e.item_id = i.id
left join (select item_id, sum(qty) as sold, sum(qty * unit_price) as income,
             round(sum(qty * (unit_price - unit_cost)), 2) as profit
           from sales where cancelled_at is null group by item_id) s
  on s.item_id = i.id;

create table expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null,
  type text not null check (type in ('rent','electricity','salary','other')),
  amount numeric(12,2) not null check (amount > 0),
  note text not null default '',
  cancelled_at timestamptz
);
create index expenses_date on expenses (expense_date);

create table shop_settings (
  id int primary key check (id = 1),
  last_backup_at timestamptz
);
insert into shop_settings (id) values (1);

create function update_sale(p_id uuid, p_qty int, p_price numeric, p_date date) returns void language plpgsql as $$
declare
  v_old sales;
  v_available bigint;
begin
  select * into v_old from sales where id = p_id;
  if not found then raise exception 'Sale not found'; end if;
  perform 1 from items where id = v_old.item_id for update;
  select * into v_old from sales where id = p_id and cancelled_at is null;
  if not found then raise exception 'Sale was already cancelled'; end if;
  v_available := stock_of(v_old.item_id) + v_old.qty;
  if p_qty > v_available then raise exception 'Only % in stock', v_available; end if;
  update sales set qty = p_qty, unit_price = p_price, sale_date = p_date where id = p_id;
  perform recalc_item(v_old.item_id);
end $$;

create function cancel_sale(p_id uuid) returns void language plpgsql as $$
declare v_item uuid;
begin
  select item_id into v_item from sales where id = p_id;
  if not found then raise exception 'Sale not found'; end if;
  perform 1 from items where id = v_item for update;
  update sales set cancelled_at = now() where id = p_id and cancelled_at is null;
  perform recalc_item(v_item);
end $$;

-- After a correction the selling price follows the latest remaining entry.
create function update_stock_entry(p_id uuid, p_qty int, p_cost numeric, p_sell numeric, p_date date)
  returns void language plpgsql as $$
declare
  v_item uuid;
  v_old_sell numeric;
begin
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

create function cancel_stock_entry(p_id uuid) returns void language plpgsql as $$
declare
  v_item uuid;
  v_latest uuid;
begin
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

create function month_report(p_month date)
  returns table (total_income numeric, profit_on_sales numeric, expenses numeric, final_profit numeric)
  language sql stable as $$
  with s as (
    select coalesce(sum(qty * unit_price), 0) as income,
           coalesce(round(sum(qty * (unit_price - unit_cost)), 2), 0) as profit
      from sales
     where cancelled_at is null and sale_date >= date_trunc('month', p_month)::date
       and sale_date < (date_trunc('month', p_month) + interval '1 month')::date
  ), e as (
    select coalesce(sum(amount), 0) as spent from expenses x
     where x.cancelled_at is null and x.expense_date >= date_trunc('month', p_month)::date
       and x.expense_date < (date_trunc('month', p_month) + interval '1 month')::date
  )
  select s.income, s.profit, e.spent, s.profit - e.spent from s, e
$$;

create function best_sellers(p_month date)
  returns table (item_id uuid, category text, brand text, name text, qty bigint, income numeric)
  language sql stable as $$
  select i.id, i.category, i.brand, i.name, sum(s.qty)::bigint, sum(s.qty * s.unit_price)
    from sales s join items i on i.id = s.item_id
   where s.cancelled_at is null and s.sale_date >= date_trunc('month', p_month)::date
     and s.sale_date < (date_trunc('month', p_month) + interval '1 month')::date
   group by i.id order by sum(s.qty) desc, sum(s.qty * s.unit_price) desc limit 10
$$;

-- Access rules: nothing without sign-in; stock and sales change only through the functions.
do $$
declare t text;
begin
  foreach t in array array['items','stock_entries','sales','expenses','shop_settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy signed_in on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on items, stock_entries, sales, expenses, shop_settings, item_summary to authenticated;
grant insert, update on expenses to authenticated;
grant update (category, brand, name, sell_price, low_stock) on items to authenticated;
grant update (last_backup_at) on shop_settings to authenticated;

alter function add_stock(uuid,text,text,text,int,numeric,numeric,date) security definer set search_path = public;
alter function record_sale(uuid,uuid,int,numeric,date) security definer set search_path = public;
alter function update_sale(uuid,int,numeric,date) security definer set search_path = public;
alter function cancel_sale(uuid) security definer set search_path = public;
alter function update_stock_entry(uuid,int,numeric,numeric,date) security definer set search_path = public;
alter function cancel_stock_entry(uuid) security definer set search_path = public;

grant execute on function
  add_stock(uuid,text,text,text,int,numeric,numeric,date),
  record_sale(uuid,uuid,int,numeric,date),
  update_sale(uuid,int,numeric,date),
  cancel_sale(uuid),
  update_stock_entry(uuid,int,numeric,numeric,date),
  cancel_stock_entry(uuid),
  month_report(date),
  best_sellers(date)
to authenticated;
