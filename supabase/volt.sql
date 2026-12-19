create table public.profiles(
 id uuid primary key references auth.users on delete cascade,
 nickname text not null, address text not null default '', admin boolean not null default false
);
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid() and admin)
$$;
create function public.sync_account() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,nickname,admin) values(new.id,coalesce(nullif(left(new.raw_user_meta_data->>'name',50),''),'Pembeli'),false)
 on conflict(id) do nothing;
 return new;
end $$;
create trigger volt_signup after insert on auth.users for each row execute function public.sync_account();
create table public.products(
 id uuid primary key default gen_random_uuid(), name text not null check(trim(name)<>''),
 category text not null, description text not null, image text not null, price bigint not null check(price between 1 and 99999999999),
 original bigint, variants text[] not null check(cardinality(variants)>0),stock int not null check(stock>=0),
 active boolean default true not null, created_at timestamptz default now() not null
);
create table public.cart(
 buyer uuid default auth.uid() references public.profiles on delete cascade,
 product uuid references public.products, variant text, qty int not null check(qty between 1 and 99),primary key(buyer,product,variant)
);
create table public.auctions(
 id bigint generated always as identity primary key,product uuid not null references public.products,variant text not null,
 amount bigint not null check(amount between 1 and 999999999999),step bigint not null check(step>0),
 ends timestamptz not null,leader uuid references public.profiles,created_at timestamptz default now() not null
);
create table public.bids(id bigint generated always as identity primary key,lot bigint not null references public.auctions,
 bidder uuid not null references public.profiles,amount bigint not null,created_at timestamptz default clock_timestamp(),unique(lot,amount));
create table public.orders(
 id bigint generated always as identity primary key,buyer uuid not null references public.profiles,
 lot bigint unique references public.auctions, items jsonb not null, address text not null, total bigint not null,
 shipping int not null, status text not null default 'Menunggu pembayaran',method text,paid_at timestamptz,created_at timestamptz default now() not null
);
create index orders_buyer on public.orders(buyer);
create index bids_bidder on public.bids(bidder);
create index auctions_product on public.auctions(product);
create table public.newsletter(email text primary key check(email like '%_@_%._%' and length(email)<255));
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.cart enable row level security;
alter table public.auctions enable row level security;
alter table public.bids enable row level security;
alter table public.orders enable row level security;
alter table public.newsletter enable row level security;
revoke all on public.profiles,public.products,public.cart,public.auctions,public.bids,public.orders,public.newsletter from anon,authenticated;
grant select on public.products,public.auctions,public.bids to anon,authenticated;
grant select on public.profiles,public.orders to authenticated;
grant update(nickname,address) on public.profiles to authenticated;
grant insert,update on public.products to authenticated;
grant select,insert,update,delete on public.cart to authenticated;
grant insert on public.newsletter to anon,authenticated;
create policy subscribe on public.newsletter for insert with check(true);
create policy self on public.profiles using(id=(select auth.uid()));
create policy own_cart on public.cart using(buyer=(select auth.uid()));
create policy own_orders on public.orders for select using(buyer=(select auth.uid()) or (select public.is_admin()));
create policy catalog on public.products for select using(true);
create policy manage on public.products for all using((select public.is_admin())) with check((select public.is_admin()));
create policy lots on public.auctions for select using(true);
create policy history on public.bids for select using(true);
create function public.server_time() returns timestamptz language sql as $$ select clock_timestamp() $$;
create function public.open_lot(p uuid,v text,initial bigint,increment_by bigint,minutes int) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not public.is_admin() or minutes not between 1 and 525600 then raise exception 'Tidak diizinkan atau durasi tidak valid'; end if;
 update products set stock=stock-1 where id=p and active and stock>0 and v=any(variants);
 if not found then raise exception 'Stok atau varian tidak tersedia'; end if;
 insert into auctions(product,variant,amount,step,ends) values(p,v,initial,increment_by,clock_timestamp()+make_interval(mins=>minutes));
end $$;
create function public.bid(a bigint,offer bigint) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare l auctions; begin
 select * into strict l from auctions where id=a for update;
 if clock_timestamp()>=l.ends then raise exception 'Lelang sudah berakhir'; end if;
 if l.leader=auth.uid() then raise exception 'Kamu sudah memimpin'; end if;
 if offer<>l.amount+l.step then raise exception 'Penawaran berubah. Cek nominal terbaru.'; end if;
 insert into bids(lot,bidder,amount) values(a,auth.uid(),offer);
 update auctions set amount=offer,leader=auth.uid() where id=a;
end $$;
create function public.checkout(destination text,a bigint default null) returns bigint language plpgsql security definer set search_path=public,pg_temp as $$
declare l auctions; p products; c record; lines jsonb='[]'; subtotal bigint=0; fee int; oid bigint;
begin
 if length(trim(destination))<10 then raise exception 'Lengkapi alamat pengiriman'; end if;
 if a is not null then
 select * into strict l from auctions where id=a for update;
 if l.ends>clock_timestamp() or l.leader is distinct from auth.uid() or exists(select from orders where lot=a) then raise exception 'Checkout lelang tidak tersedia'; end if;
 select * into strict p from products where id=l.product;
 subtotal=l.amount;
 lines=jsonb_build_array(jsonb_build_object('name',p.name,'variant',l.variant,'qty',1,'price',subtotal,'image',p.image));
 else
 for c in select * from cart where buyer=auth.uid() order by product,variant for update loop
 update products set stock=stock-c.qty where id=c.product and stock>=c.qty and active and c.variant=any(variants) returning * into p;
 if not found then raise exception 'Stok atau varian berubah. Cek keranjang.';end if;
 subtotal=subtotal+p.price*c.qty;
 lines=lines||jsonb_build_object('name',p.name,'variant',c.variant,'qty',c.qty,'price',p.price,'image',p.image);
 delete from cart where buyer=auth.uid() and product=c.product and variant=c.variant;
 end loop;
 end if;
 if subtotal=0 then raise exception 'Keranjang kosong';end if;
 fee=case when subtotal>=500000 then 0 else 20000 end;
 insert into orders(buyer,lot,address,items,total,shipping) values(auth.uid(),a,destination,lines,subtotal+fee,fee) returning id into oid;
 update profiles set address=destination where id=auth.uid();
 return oid;
end $$;
create function public.advance(oid bigint,payment text default null) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if payment in ('QRIS','Transfer bank','Dompet digital') then
 update orders set status='Dibayar',method=payment,paid_at=now() where id=oid and buyer=auth.uid() and status='Menunggu pembayaran';
 elsif public.is_admin() then
 update orders set status=case status when 'Dibayar' then 'Dikemas' when 'Dikemas' then 'Dikirim' else 'Selesai' end where id=oid and status in ('Dibayar','Dikemas','Dikirim');
 else raise exception 'Akses ditolak';end if;
 if not found then raise exception 'Status sudah berubah';end if;
end $$;
revoke execute on function public.sync_account(), public.open_lot(uuid,text,bigint,bigint,int), public.bid(bigint,bigint),public.checkout(text,bigint),public.advance(bigint,text) from public,anon;
grant execute on function public.open_lot(uuid,text,bigint,bigint,int), public.bid(bigint,bigint),public.checkout(text,bigint),public.advance(bigint,text) to authenticated;
alter publication supabase_realtime add table public.auctions,public.bids,public.products,public.orders;
create schema volt_private;
create table volt_private.admins(email text primary key);
create function volt_private.verify_admin() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.profiles set admin=(new.email_confirmed_at is not null and exists(select from volt_private.admins where email=lower(new.email))) where id=new.id;
 return new;
end $$;
create trigger zz_verify_volt after insert or update of email,email_confirmed_at on auth.users for each row execute function volt_private.verify_admin();
insert into products(name,category,description,image,price,original,variants,stock) values
('AirSound Pro','Audio','Wireless noise-cancelling headphones','/StudioHeadphones.png',1499000,1899000,array['Ivory','Black'],16),
('Book Air 14','Komputer','Ringan dibawa. Kencang bekerja.','/BookAir14Photo.png',9499000,null,array['Silver · 16 GB / 512 GB','Graphite · 16 GB / 512 GB'],10),
('Pulse Watch S2','Smart living','Smartwatch untuk ritme aktifmu.','/PulseWatchS2Photo.png',899000,1199000,array['Sage green','Black','Sand'],20),
('SoundPod Mini','Audio','Portable speaker, powerful sound.','/SoundPodMiniPhoto.png',649000,null,array['Olive','Black','Sand'],12);
insert into auctions(product,variant,amount,step,ends)
select id,variants[1],initial,inc,now()+duration::interval from products join (values
('Book Air 14',2250000,100000,'2 days 2 hours'),('AirSound Pro',1050000,50000,'1 day'),('Pulse Watch S2',625000,25000,'3 days'),('SoundPod Mini',425000,25000,'4 days')) s(title,initial,inc,duration) on name=title order by initial desc;
update products set stock=stock-1;
