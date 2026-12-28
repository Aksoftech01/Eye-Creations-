begin;
alter table orders add column closed timestamptz;
update orders set closed=now() where shipment='Delivered' or production='Cancelled';
create table outbox(id bigint generated always as identity primary key,sale uuid references orders,event text,created timestamptz default now(),sent timestamptz);
alter table outbox enable row level security;
revoke all on outbox from public,anon,authenticated;
create function order_events() returns trigger language plpgsql set search_path='' as $$
begin
if new.production='Cancelled' or new.shipment='Delivered' then
new.closed=coalesce(new.closed,now());
end if;
if row(new.payment,new.production,new.proof,new.shipment) is distinct from row(old.payment,old.production,old.proof,old.shipment) then
insert into public.outbox(sale,event) values(new.id,concat_ws(' / ',new.payment,new.proof,new.production,new.shipment));
end if;
return new;
end $$;
create trigger order_events before update on orders for each row execute function order_events();
create index orders_owner on orders(owner);
create index cart_owner on cart(owner);
create index payments_sale on payments(sale);
create index items_sale on order_items(sale);
create index outbox_pending on outbox(created) where sent is null;
commit;
