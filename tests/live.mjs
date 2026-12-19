import { createClient } from "@supabase/supabase-js";
const seen = new Set();
const timeout = setTimeout(() => {
  console.error("Timed out", seen.size);
  process.exit(1);
}, 90000);
for (const n of [1, 2]) {
  const client = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.VITE_SUPABASE_KEY,
  );
  client
    .channel("test" + n)
    .on("postgres_changes", { event: "*", schema: "public" }, (e) => {
      console.log(n, e.table, e.eventType);
      if (e.table === "auctions") seen.add(n);
      if (seen.size === 2) {
        clearTimeout(timeout);
        process.exit(0);
      }
    })
    .subscribe((s, e) => console.log(n, s, e?.message));
}
