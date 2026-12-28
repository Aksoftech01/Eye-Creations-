begin;
create table wishlist(owner uuid references customers,product text references products,primary key(owner,product));
alter table wishlist enable row level security;
revoke all on wishlist from public,anon,authenticated;
create policy own_wishlist on wishlist for select to authenticated using(owner=auth.uid());
commit;
