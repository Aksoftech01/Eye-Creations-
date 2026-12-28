begin;
create table customers(id uuid primary key,email text unique not null,password text,role text default 'customer' check(role in ('customer','manager','operator')));
create table sessions(token text primary key,customer uuid references customers,expires timestamptz);
create table addresses(id uuid primary key default gen_random_uuid(),owner uuid references customers,address text,pin text);
create table categories(id text primary key,name text);
insert into categories values ('shirts','T-Shirts'),('mugs','Mugs'),('frames','Photo Frames'),('gifts','Customized Gifts');
create table products(id text primary key,category text references categories,name text,image text,description text,occasions text,active boolean default true);
create table variants(id text primary key,product text references products,label text,price int check(price>0),stock int check(stock>=0),unique(product,label));
create table suppliers(id uuid primary key default gen_random_uuid(),name text,contact text);
create table settings(id int primary key check(id=1),pins text default '',tax int default 0,shipping int default 0,discount int default 0,deposit int default 50,policy text default '',cancel boolean default false);
insert into settings(id) values(1);
create table quotes(id uuid primary key default gen_random_uuid(),owner uuid references customers,brief text,status text default 'Requested',deposit int);
create table quote_items(quote uuid primary key references quotes,variant text references variants,qty int,price int);
create table orders(id uuid primary key,owner uuid references customers,quote uuid unique references quotes,address text,subtotal int,tax int,shipping int,discount int,total int check(total>0),due int,paid int default 0,payment text default 'Unpaid',proof text default 'Waiting',production text default 'Pending',shipment text default 'Pending',created timestamptz default now(),check(paid between 0 and total));
create table artwork(id uuid primary key,owner uuid references customers,path text,created timestamptz default now());
create table cart(id uuid primary key default gen_random_uuid(),owner uuid references customers,variant text references variants,qty int,design text,file uuid references artwork);
create table order_items(id uuid primary key default gen_random_uuid(),sale uuid references orders,variant text references variants,name text,qty int,price int,design text,file uuid references artwork);
create table movements(id bigserial primary key,variant text references variants,delta int,sale uuid references orders,created timestamptz default now());
create table proofs(id uuid primary key default gen_random_uuid(),sale uuid references orders,file uuid references artwork,version int,unique(sale,version));
create table approvals(proof uuid primary key references proofs,owner uuid references customers,decision text,note text,created timestamptz default now());
create table payments(id text primary key,sale uuid references orders,amount int,gateway text unique,receipt text unique,status text default 'Created');
create table refunds(payment text primary key references payments,amount int,reference text unique,created timestamptz default now());
create table jobs(sale uuid primary key references orders,supplier uuid references suppliers,cost int);
create table shipments(sale uuid primary key references orders,carrier text,tracking text);
create table invoices(number bigserial primary key,sale uuid unique references orders,issued timestamptz default now());
create table messages(id bigserial primary key,owner uuid references customers,body text,reply text);
create table audit(id bigserial primary key,actor uuid,event text,target text,created timestamptz default now());
create function shop_role() returns text language sql stable security definer set search_path='' as $$select role from public.customers where id=auth.uid()$$;
do $$
declare t text;
begin
foreach t in array array['customers','sessions','addresses','categories','products','variants','suppliers','settings','quotes','quote_items','orders','artwork','cart','order_items','movements','proofs','approvals','payments','refunds','jobs','shipments','invoices','messages','audit'] loop
execute format('alter table %I enable row level security',t);
execute format('revoke all on %I from public,anon,authenticated',t);
if t not in ('sessions','customers') then
execute format('create policy manager_read on %I for select to authenticated using (shop_role()=''manager'')',t);
end if;
end loop;
end $$;
commit;
