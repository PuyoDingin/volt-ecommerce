import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;create publication supabase_realtime;`);
await db.exec(readFileSync("supabase/volt.sql", "utf8"));
const uid = (i) => "00000000-0000-4000-8000-00000000000" + i;
const run = async (q) => (await db.query(q)).rows;
const login = (i) => run("set test.uid='" + uid(i) + "'");
await run(
  "insert into auth.users(id) values ('" + uid(1) + "'),('" + uid(2) + "')",
);
await run("set role authenticated");
await login(1);
await assert.rejects(run("update profiles set admin=true"));
await run("select bid(1,2350000)");
await login(2);
await assert.rejects(run("select bid(1,2350000)"));
await run("select bid(1,2450000)");
await assert.rejects(run("select checkout('Alamat sangat lengkap',1)"));
await run("reset role");
await run("update auctions set ends=now() where id=1");
await run("set role authenticated");
await run("select checkout('Alamat sangat lengkap',1)");
await assert.rejects(run("select checkout('Alamat sangat lengkap',1)"));
await run("select advance(1,'QRIS')");
await login(1);
assert.equal((await run("select * from orders")).length, 0);
await run(
  "insert into cart(product,variant,qty) select id,variants[1],1 from products limit 1",
);
await run("select checkout('Alamat sangat lengkap')");
await assert.rejects(run("select checkout('Alamat sangat lengkap')"));
console.log("OK: bids, winner, payments, order isolation, checkout");
await run("reset role");
await db.exec(readFileSync("supabase/release.sql", "utf8"));
await run("insert into volt_private.admins values ('admin@example.com')");
await run(
  "update auth.users set email='admin@example.com' where id='" + uid(1) + "'",
);
assert.equal((await run("select is_admin() ok"))[0].ok, false);
await run(
  "update auth.users set email_confirmed_at=now() where id='" + uid(1) + "'",
);
await run("set role authenticated");
assert.equal((await run("select is_admin() ok"))[0].ok, true);
await run("select advance(1)");
await run(
  "select open_lot(id,variants[1],100000,5000,1) from products limit 1",
);
await run("reset role");
await run("update auctions set ends=now() where id=5");
await run("set role authenticated");
await run("select release_lot(5)");
await assert.rejects(run("select release_lot(5)"));
console.log(
  "OK: admin verification, fulfillment, opening lots, releasing unsold stock",
);
await db.close();
