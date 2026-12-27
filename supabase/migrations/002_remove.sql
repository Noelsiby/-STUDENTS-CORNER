-- Removing customers and staff. Run once in the Supabase SQL Editor, after 001_shop.sql.
-- Nothing is erased: old bills and activity keep their names.
alter table customers add column removed_at timestamptz;
alter table staff add column removed_at timestamptz;

create function remove_customer(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  perform 1 from customers where id = p_id for update;
  if not found then raise exception 'Customer not found'; end if;
  if owed_by(p_id) <> 0 then raise exception 'Settle the balance before removing this customer'; end if;
  update customers set removed_at = now() where id = p_id;
end $$;

-- A removed customer shows again if a later cancellation leaves a balance.
create or replace function customer_balances() returns table (id uuid, name text, phone text, owed numeric)
  language plpgsql stable security definer set search_path = public as $$
begin
  perform require_staff();
  return query select c.id, c.name, c.phone, owed_by(c.id) from customers c
    where c.removed_at is null or owed_by(c.id) <> 0 order by lower(c.name), c.id;
end $$;

create function remove_staff(p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  update staff set active = false, removed_at = now() where user_id = p_user and role = 'staff';
  if not found then raise exception 'Only staff can be removed here'; end if;
end $$;

revoke all on function remove_customer(uuid), remove_staff(uuid) from public, anon, authenticated;
grant execute on function remove_customer(uuid), remove_staff(uuid) to authenticated;
