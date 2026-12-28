begin;
alter table settings add column brand text default 'Eye Creations', add column logo text default 'logo', add column contact text default '', add column whatsapp text default '', add column business text default '', add column expiry int default 60 check(expiry between 15 and 1440);
alter table artwork add column original text, add column width int,add column height int;
alter table cart add column layout jsonb;
alter table order_items add column layout jsonb;
alter table variants add column threshold int default 0,add column reduction int default 0 check(reduction between 0 and 9900),add column purchase int default 0;
alter table order_items add column purchase int default 0;
alter table jobs add column waste int default 0,add column units int default 0;
alter table quote_items drop constraint quote_items_pkey,add primary key(quote,variant);
alter table orders add column expires timestamptz, add column refund_reason text, add column refund_state text,add column seller text;
alter table payments add column failure boolean default false,add column refund_id text unique,add column refund_status text;
create table rate_limits(bucket text primary key, hits integer,until_at timestamptz);
create table events(id text primary key,created timestamptz default now());
create table media(id text primary key,created timestamptz default now());
create index orders_expiry on orders(expires) where paid=0 and production='Pending';
create index audit_actor on audit(actor,event,created);
create role eye_runtime login nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
grant usage on schema public to eye_runtime;
do $$
declare tab text;
begin
foreach tab in array array['customers','sessions','addresses','categories','products','variants','suppliers','settings','quotes','quote_items','orders','artwork','cart','order_items','movements','proofs','approvals','payments','refunds','jobs','shipments','invoices','messages','audit','outbox','wishlist','rate_limits','events','media'] loop
execute format('alter table public.%I enable row level security',tab);
execute format('revoke all on public.%I from public,anon,authenticated',tab);
execute format('create policy server_only on public.%I to eye_runtime using(true) with check(true)',tab);
execute format('grant select,insert on public.%I to eye_runtime',tab);
end loop;
end $$;
grant update on customers,addresses,products,variants,suppliers,settings,quotes,quote_items,orders,cart,order_items,proofs,payments,jobs,messages,outbox,rate_limits to eye_runtime;
grant delete on sessions,addresses,cart,artwork,wishlist,rate_limits,media to eye_runtime;
grant usage on sequence movements_id_seq,invoices_number_seq,messages_id_seq,audit_id_seq,outbox_id_seq to eye_runtime;
revoke insert on categories,settings from eye_runtime;
revoke execute on function shop_role() from public,anon,authenticated;
commit;
