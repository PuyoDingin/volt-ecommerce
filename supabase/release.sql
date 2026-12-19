alter table public.auctions add column released boolean not null default false;
create function public.release_lot(a bigint) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare p uuid;
begin
 if not public.is_admin() then raise exception 'Akses ditolak'; end if;
 update auctions set released=true where id=a and ends<=clock_timestamp() and leader is null and not released returning product into p;
 if not found then raise exception 'Stok sudah dilepas atau lelang memiliki pemenang'; end if;
 update products set stock=stock+1 where id=p;
end $$;
revoke execute on function public.release_lot(bigint) from public,anon;
grant execute on function public.release_lot(bigint) to authenticated;