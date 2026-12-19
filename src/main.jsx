import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, useLocation, useNavigate, Link } from "react-router-dom";
import { createClient } from "@supabase/supabase-js";
import "@fontsource-variable/inter";
import "./style.css";

const db = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_KEY,
);
const money = (n) => "Rp" + Number(n).toLocaleString("id-ID");
const cats = ["Audio", "Komputer", "Smart living", "Smartphone", "Aksesori"];
const names = [
  "AirSound Pro",
  "Book Air 14",
  "Pulse Watch S2",
  "SoundPod Mini",
];

const suffix = (i) => i || "";
const icon = (name, size = 24) => (
  <img width={size} height={size} src={"/" + name + ".svg"} alt="" />
);
const info = {
  "Pusat bantuan":
    "Cek status pesanan di Akun. Untuk bantuan lain, sertakan nomor pesanan saat menghubungi kami.",
  "Pengiriman & retur":
    "Ongkir simulasi Rp20.000 dan gratis mulai Rp500.000. Untuk permintaan retur, hubungi tim dengan nomor pesanan dan foto kondisi produk.",
  "Garansi produk":
    "Simpan bukti pembelian dan nomor seri. Masa garansi mengikuti ketentuan produsen masing-masing.",
  "Pertanyaan umum":
    "Bagaimana ikut lelang? Masuk, pilih lot, lalu ajukan bid sebelum waktu habis. Pemenang bisa checkout melalui menu Akun.",
  "Hubungi kami":
    "Ada pertanyaan tentang produk atau pesanan? Kirim pesan ke tim VOLT.",
  "Tentang VOLT":
    "VOLT menghadirkan pilihan elektronik untuk bekerja, mendengarkan musik, dan menjalani hari. Ini proyek simulasi belanja untuk mata kuliah IMK.",
  "Cerita kami":
    "Kami memulai VOLT dari satu pertanyaan. Bagaimana memilih perangkat tanpa tenggelam dalam daftar spesifikasi? Koleksi kami disusun berdasarkan kegiatan sehari-hari.",
  Jurnal:
    "Memilih audio untuk meja kerja? Gunakan headphone saat perlu fokus di ruang bersama. Speaker portabel cocok untuk berbagi musik di kamar.",
  "Jadi partner":
    "Kirim profil usaha dan katalog elektronik untuk memulai percakapan dengan tim kami.",
  "Kebijakan privasi":
    "Data akun dan alamat dipakai untuk simulasi pesanan. Gunakan alamat contoh. Riwayat bid ditampilkan dengan identitas singkat. Email buletin disimpan untuk pendaftaran.",
  "Syarat & ketentuan":
    "Seluruh transaksi, pembayaran, dan pengiriman adalah simulasi. Tidak ada uang atau barang yang berpindah.",
};
const read = async (q) => {
  const { data, error } = await q;
  if (error) throw error;
  return data;
};
const rpc = (name, args) => read(db.rpc(name, args));
function Clock({ ends, offset }) {
  const [now, tick] = state(Date.now());
  useEffect(() => {
    let t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  let n = Math.ceil((Date.parse(ends) - now - offset) / 1000);
  return (
    <strong className="tabular-nums">
      {n <= 0
        ? "Berakhir"
        : [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
            .map((x) => String(x).padStart(2, "0"))
            .join(" : ")}
    </strong>
  );
}
function App() {
  const nav = useNavigate(),
    loc = useLocation();
  const [page = "", id = ""] = loc.pathname
    .slice(1)
    .split("/")
    .map((x) => {
      try {
        return decodeURIComponent(x);
      } catch {
        return "";
      }
    });
  const [data, set] = state({
    products: [],
    cart: [],
    orders: [],
    bids: [],
    lots: [],
    offset: 0,
  });
  const { products, cart, orders, bids, lots, profile, user, offset } = data;
  const [msg, say] = state(""),
    [busy, lock] = state(false),
    [q, search] = state(""),
    [sort, order] = state(""),
    [choice, pick] = state(""),
    [time, tick] = state(Date.now()),
    [error, fail] = state("");
  const latest = useRef(0),
    timer = useRef();
  function notify(m) {
    say(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 5000);
  }
  async function refresh() {
    const seq = ++latest.current;
    try {
      const u = (await db.auth.getSession()).data.session?.user;
      const rows = (t) => db.from(t).select("*");
      const [products, lots, bids, profile, cart, orders, clock] =
        await Promise.all([
          read(rows("products").order("created_at", { ascending: false })),
          read(rows("auctions").order("id", { ascending: false })),
          read(rows("bids").order("id", { ascending: false })),
          u && read(rows("profiles").eq("id", u.id).single()),
          u ? read(rows("cart")) : [],
          u ? read(rows("orders").order("id", { ascending: false })) : [],
          rpc("server_time"),
        ]);
      if (seq === latest.current) {
        set({
          ready: true,
          products,
          lots,
          bids,
          cart,
          orders,
          profile,
          user: u,
          offset: Date.parse(clock) - Date.now(),
        });
        fail("");
      }
    } catch (e) {
      fail(e.message);
    }
  }
  useEffect(() => {
    let delay;
    const schedule = () => {
      clearTimeout(delay);
      delay = setTimeout(refresh, 100);
    };
    const sub = db.auth.onAuthStateChange(schedule);
    const channel = db
      .channel("volt")
      .on("postgres_changes", { event: "*", schema: "public" }, schedule)
      .subscribe();
    const t = setInterval(refresh, 30000);
    window.addEventListener("focus", schedule);
    return () => {
      clearInterval(t);
      sub.data.subscription.unsubscribe();
      db.removeChannel(channel);
      window.removeEventListener("focus", schedule);
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    pick("");
    search("");
    order(id === "Terbaru" ? "Terbaru" : "");
  }, [loc.pathname]);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  async function act(fn) {
    if (busy) return;
    lock(true);
    try {
      await fn();
      await refresh();
    } catch (e) {
      notify(e.message);
      await refresh();
    } finally {
      lock(false);
    }
  }
  const submit = (fn) => (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    act(() => fn(Object.fromEntries(new FormData(form)), form));
  };
  const active = products.filter((p) => p.active),
    prod = (k) => products.find((p) => p.id === k);
  const live = (l) => Date.parse(l.ends) > time + offset;
  const mine = (l) => user && l.leader === user.id;
  const login = () => {
    sessionStorage.setItem("back", loc.pathname);
    nav("/akun");
  };
  const qty = (c) =>
    db.from("cart").delete().eq("product", c.product).eq("variant", c.variant);
  async function add(p, variant, n = 1, go = false) {
    if (!user) return login();
    let count =
      (cart.find((c) => c.product === p.id && c.variant === variant)?.qty ||
        0) + n;
    if (!n) return read(qty({ product: p.id, variant }));
    if (n > 0 && (count > p.stock || count > 99))
      throw Error("Jumlah melebihi stok");
    await read(
      db
        .from("cart")
        .upsert({ buyer: user.id, product: p.id, variant, qty: count }),
    );
    if (go) nav("/checkout");
    else notify("Keranjang diperbarui");
  }
  const link = (label, path, cls = "") => (
    <Link key={label} className={cls} to={"/" + path}>
      {label}
    </Link>
  );
  const category = (c) => "katalog/" + c;
  const head = (tag, title, desc) => (
    <div className="head">
      <small>{tag}</small>
      <h1>{title}</h1>
      <p>{desc}</p>
    </div>
  );
  const photo = (p) => <img className="photo" src={p.image} alt={p.name} />;
  function card(p) {
    const i = names.indexOf(p.name),
      tag = [
        "BEST SELLER",
        "BARU",
        p.original > p.price
          ? "−" + Math.round((1 - p.price / p.original) * 100) + "%"
          : "",
      ][i];
    return (
      <article key={p.id}>
        <Link to={"/produk/" + p.id}>
          <div className="relative">
            {photo(p)}
            {(tag || !p.stock) && (
              <small className={"flag " + (i === 0 ? "lime" : "")}>
                {p.stock ? tag : "HABIS"}
              </small>
            )}
          </div>
          <h3>{p.name}</h3>
          <p>{p.description}</p>
          <b>{money(p.price)}</b> <del>{p.original && money(p.original)}</del>
        </Link>
        <div className="row mt-4">
          <div className="flex gap-1">
            {p.variants.map((v, j) => (
              <span key={v} title={v}>
                {i >= 0 && j < [2, 2, 3, 3][i]
                  ? icon("AvailableFinish" + suffix([0, 2, 4, 7][i] + j), 11)
                  : "•"}
              </span>
            ))}
          </div>
          <button
            className="circle"
            aria-label={"Tambah " + p.name}
            disabled={!p.stock || busy}
            onClick={() => act(() => add(p, p.variants[0]))}
          >
            +
          </button>
        </div>
      </article>
    );
  }
  const filtered = active
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q.toLowerCase()) &&
        (!page || !cats.includes(id) || p.category === id) &&
        (id !== "Promo" || p.original > p.price),
    )
    .sort((a, b) =>
      sort === "Termurah"
        ? a.price - b.price
        : sort === "Termahal"
          ? b.price - a.price
          : sort === "Terbaru"
            ? Date.parse(b.created_at) - Date.parse(a.created_at) ||
              names.indexOf(b.name) - names.indexOf(a.name)
            : names.indexOf(a.name) - names.indexOf(b.name),
    );
  const find = (
    <input
      type="search"
      placeholder="Cari produk di koleksi VOLT..."
      value={q}
      onChange={(e) => search(e.target.value)}
    />
  );
  const pills = (arr, current, fn) => (
    <div className="flex flex-wrap gap-2">
      {arr.map((x) => (
        <button
          key={x}
          type="button"
          className={"pill " + (current === x ? "on" : "")}
          onClick={() => fn(x)}
        >
          {x}
        </button>
      ))}
    </div>
  );
  const featured = active.find((p) => p.name === names[0]) || active[0];
  function home() {
    return (
      <>
        <section className="hero">
          <div>
            <small>TECH THAT MOVES YOU</small>
            <h1>
              Upgrade kecil.
              <br />
              Bedanya besar.
            </h1>
            <p>
              Dari fokus kerja sampai waktu santai. Temukan
              <br /> elektronik pilihan untuk setiap langkah harimu.
            </p>
            <div className="flex gap-7 items-center mt-10">
              <Link className="btn gap-10" to="/katalog">
                Jelajahi produk {icon("ArrowIcon", 24)}
              </Link>
              {link(
                "Lihat yang baru",
                "katalog/Terbaru",
                "underline underline-offset-8",
              )}
            </div>
            <small className="footnote">DIPILIH UNTUK KESEHARIANMU</small>
          </div>
          {featured && (
            <Link className="cover" to={"/produk/" + featured.id}>
              {photo(featured)}
              <small className="flag lime">NEW COLLECTION</small>
              <div className="float row">
                <div>
                  VOLT {featured.name}
                  <p>Suara jernih. Dunia lebih tenang.</p>
                </div>
                {icon("ArrowIcon1")}
              </div>
            </Link>
          )}
        </section>
        <div className="wrap">
          <div className="categories">
            {[
              "Audio & suara",
              "Laptop & komputer",
              "Smartphone",
              "Wearables",
              "Aksesori",
            ].map((c, i) => (
              <Link key={c} to={"/" + category(cats[[0, 1, 3, 2, 4][i]])}>
                <small>0{i + 1}</small>
                <div className="row">
                  {c}
                  {icon("BrowseCategoryArrow" + suffix(i))}
                </div>
              </Link>
            ))}
          </div>
          <div className="row spacious">
            {head(
              "THE EVERYDAY ESSENTIALS",
              "Favorit, bukan tanpa alasan.",
              "Teknologi pilihan. Siap jadi andalan.",
            )}
            {pills(["Terlaris", "Terbaru"], sort || "Terlaris", order)}
          </div>
          <div className="cards">{filtered.slice(0, 4).map(card)}</div>
          <div className="cards benefits">
            {[
              ["Garansi resmi", "Tenang, semua produk terlindungi."],
              ["Pengiriman aman", "Dikemas rapi, sampai sepenuh hati."],
              ["Bantuan manusia", "Tim kami siap bantu pilih yang pas."],
              ["Pilihan terkurasi", "Hanya yang layak buat keseharianmu."],
            ].map(([a, b], i) => (
              <div key={a} className="flex items-start gap-4">
                {icon(
                  [
                    "GaransiResmi",
                    "PengirimanAman",
                    "BantuanManusia",
                    "PilihanTerkurasi",
                  ][i] + "Icon",
                  27,
                )}
                <div>
                  {a}
                  <p>{b}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <section className="mint row">
          {head(
            "SELANGKAH LEBIH UPDATE",
            "Kabar baru. Upgrade seru.",
            "Produk terbaru, inspirasi setup, dan penawaran pilihan. Tanpa spam.",
          )}
          <form
            onSubmit={submit(async ({ email }, f) => {
              await read(db.from("newsletter").insert({ email }));
              f.reset();
              notify("Email terdaftar");
            })}
          >
            <div className="flex">
              <input
                name="email"
                required
                type="email"
                placeholder="Alamat email kamu"
              />
              <button className="btn">Daftar sekarang　↗</button>
            </div>
            <p>Dengan mendaftar, kamu menyetujui Kebijakan Privasi kami.</p>
          </form>
        </section>
      </>
    );
  }
  function catalog() {
    return (
      <>
        {head(
          "BERANDA / KATALOG",
          cats.includes(id) || id === "Promo" ? id : "Semua produk",
          "Temukan elektronik untuk keseharianmu.",
        )}
        <div className="row">
          {find}
          <select value={sort} onChange={(e) => order(e.target.value)}>
            <option value="">Urutkan</option>
            <option>Terbaru</option>
            <option>Termurah</option>
            <option>Termahal</option>
          </select>
        </div>
        {pills(["Semua produk", ...cats, "Promo"], id || "Semua produk", (c) =>
          nav(c === "Semua produk" ? "/katalog" : "/" + category(c)),
        )}
        <div className="cards">{filtered.map(card)}</div>
        {!filtered.length && (
          <p>
            Belum ada produk yang cocok.{" "}
            {link("Lihat semua produk", "katalog", "underline")}
          </p>
        )}
      </>
    );
  }
  function detail(p) {
    if (!p) return "Produk tidak tersedia";
    const v = choice || p.variants[0];
    return (
      <>
        <div className="split">
          {photo(p)}
          <div className="stack">
            {head("VOLT / " + p.category, p.name, p.description)}
            <h2>{money(p.price)}</h2>
            <p>Warna dan varian</p>
            {pills(p.variants, v, pick)}
            <p>● {p.stock} tersedia · Kondisi baru, segel</p>
            <button
              className="btn lime"
              disabled={!p.stock}
              onClick={() => act(() => add(p, v))}
            >
              Tambah ke keranjang
            </button>
            <button
              className="btn"
              disabled={!p.stock}
              onClick={() => act(() => add(p, v, 1, true))}
            >
              Beli sekarang
            </button>
            <p>Garansi resmi · Dikemas aman untuk pengiriman</p>
          </div>
        </div>
        <div className="panel">
          {head(
            "KENALI LEBIH DEKAT",
            "Detail yang penting.",
            p.name + " / " + v,
          )}
          <p>
            {p.name === names[1]
              ? "Layar 14 inci · RAM 16 GB · SSD 512 GB"
              : p.description}
          </p>
        </div>
      </>
    );
  }

  const lotLink = (l) => "/bid/" + l.id;
  const clock = (l) => <Clock ends={l.ends} offset={offset} />;
  const history = (l) => bids.filter((b) => b.lot === l.id);
  function lotCard(l, hero = false) {
    const p = prod(l.product);
    return (
      <Link
        className={hero ? "split dark" : "stack"}
        key={l.id}
        to={lotLink(l)}
      >
        {photo(p)}
        <div className="stack">
          <small>
            LOT #{String(l.id).padStart(3, "0")} ·{" "}
            {live(l) ? "BERLANGSUNG" : "SELESAI"}
          </small>
          <h2>{p.name}</h2>
          <p>{l.variant} · Baru, segel</p>
          <div>
            <p>{l.leader ? "Penawaran tertinggi" : "Harga awal"}</p>
            <h2>{money(l.amount)}</h2>
            <p>
              {history(l).length} penawaran · Kelipatan {money(l.step)}
            </p>
          </div>
          <div className="row">
            {clock(l)}
            <span className={"btn " + (hero ? "lime" : "")}>
              Lihat lelang　↗
            </span>
          </div>
        </div>
      </Link>
    );
  }
  function auction() {
    let list = lots
      .filter((l) => {
        const p = prod(l.product);
        return (
          (!choice || choice === "Semua" || p.category === choice) &&
          p.name.toLowerCase().includes(q.toLowerCase())
        );
      })
      .sort(
        (a, b) =>
          Number(live(b)) - Number(live(a)) ||
          (sort ? Date.parse(a.ends) - Date.parse(b.ends) : 0),
      );
    const first =
      !q &&
      !choice &&
      !sort &&
      list.splice(
        Math.max(
          0,
          list.findIndex((l) => l.id === 1 && live(l)),
        ),
        1,
      )[0];
    return (
      <>
        {head(
          "VOLT AUCTIONS",
          <>
            Barang incaran.
            <br />
            Harga, kamu tentukan.
          </>,
          "Ikuti lelang elektronik pilihan, ajukan penawaran, dan pantau langsung.",
        )}
        {first && lotCard(first, true)}
        <div className="row">
          <h2>Temukan incaran berikutnya.</h2>
          {find}
        </div>
        <div className="row">
          {pills(["Semua", ...cats], choice || "Semua", pick)}
          <select value={sort} onChange={(e) => order(e.target.value)}>
            <option value="">Terbaru</option>
            <option>Segera berakhir</option>
          </select>
        </div>
        <div className="thirds">{list.map((l) => lotCard(l))}</div>
        {!list.length && !first && "Tidak ada lelang yang cocok."}
        {steps}
      </>
    );
  }
  const steps = (
    <section className="mint">
      <h2>Cara ikut lelang</h2>
      <div className="thirds mt-6">
        <div>01　Daftar atau masuk akun</div>
        <div>02　Masukkan bid berikutnya</div>
        <div>03　Menang dan checkout</div>
      </div>
    </section>
  );
  const lot = lots.find((l) => l.id === Number(id));
  function bidding(l) {
    if (!l) return "Lot tidak ditemukan";
    const p = prod(l.product),
      offer = l.amount + l.step,
      o = orders.find((x) => x.lot === l.id);
    return (
      <>
        <div className="split">
          {photo(p)}
          <div className="stack">
            {head("VOLT / " + p.category, p.name, l.variant)}
            <div>
              <h2>{money(l.amount)}</h2>
              <p>
                {l.leader ? "Penawaran tertinggi" : "Harga awal"} ·{" "}
                {history(l).length} penawaran
              </p>
            </div>
            <div>
              Berakhir dalam　{clock(l)}
              <p>
                {new Date(l.ends).toLocaleString("id-ID", {
                  timeZone: "Asia/Jakarta",
                })}{" "}
                WIB · Lot #{l.id}
              </p>
            </div>
            {live(l) ? (
              <>
                <div className="panel lime">Bid berikutnya　{money(offer)}</div>
                <button
                  disabled={!!mine(l) || busy}
                  className="btn"
                  onClick={() =>
                    user
                      ? act(async () => {
                          await rpc("bid", { a: l.id, offer });
                          notify("Penawaran diterima");
                        })
                      : login()
                  }
                >
                  {mine(l)
                    ? "Kamu memimpin"
                    : user
                      ? "Pasang penawaran"
                      : "Masuk untuk menawar"}
                </button>
              </>
            ) : mine(l) ? (
              link(
                o ? "Lihat pesanan" : "Kamu menang · Checkout",
                o ? "akun" : "checkout/" + l.id,
                "btn lime",
              )
            ) : (
              <p>Lelang berakhir {l.leader ? "" : "tanpa penawaran"}</p>
            )}
            <p>Bid aman · Pembayaran setelah menang</p>
          </div>
        </div>
        <section className="panel">
          <small>RIWAYAT PENAWARAN</small>
          <h2>Siapa yang menawar?</h2>
          {history(l).map((b) => (
            <div key={b.id} className="line row">
              <b>
                {b.bidder === user?.id
                  ? "Kamu"
                  : "Peserta " + b.bidder.slice(0, 6)}
              </b>
              {money(b.amount)}
              <p>{new Date(b.created_at).toLocaleString("id-ID")}</p>
            </div>
          ))}
          {!history(l).length && <p>Belum ada penawaran.</p>}
        </section>
        {steps}
      </>
    );
  }
  function basket(check) {
    const items =
      check && lot
        ? [
            {
              ...prod(lot.product),
              variant: lot.variant,
              price: lot.amount,
              qty: 1,
            },
          ]
        : cart.map((c) => ({ ...prod(c.product), ...c }));
    const total = items.reduce((n, p) => n + p.price * p.qty, 0),
      fee = total && total < 500000 ? 20000 : 0;
    return (
      <>
        {head(
          "VOLT / BELANJA",
          check ? "Checkout" : "Keranjang",
          "Gratis ongkir mulai Rp500.000",
        )}
        <form
          className="split"
          onSubmit={submit(async (f) => {
            if (!check) return nav("/checkout");
            const oid = await rpc("checkout", {
              destination: f.address,
              a: lot?.id || null,
            });
            nav("/bayar/" + oid);
          })}
        >
          <div>
            {!items.length && (
              <div className="panel stack">
                <h2>Keranjangmu masih kosong.</h2>
                {link("Jelajahi produk", "katalog", "btn")}
              </div>
            )}
            {items.map((p) => (
              <div className="line row" key={p.id + p.variant}>
                <img width="84" src={p.image} />
                <div className="grow">
                  {p.name}
                  <p>
                    {p.variant} · {money(p.price)}
                  </p>
                </div>
                {check ? (
                  "× " + p.qty
                ) : (
                  <div className="flex items-center gap-4">
                    {[-1, 0, 1].map((n) =>
                      n ? (
                        <button
                          key={n}
                          type="button"
                          className="circle"
                          onClick={() =>
                            act(() => add(p, p.variant, p.qty + n ? n : 0))
                          }
                        >
                          {n < 0 ? "−" : "+"}
                        </button>
                      ) : (
                        <span key={0}>{p.qty}</span>
                      ),
                    )}
                  </div>
                )}
              </div>
            ))}
            {check && (
              <label>
                Nama penerima, telepon dan alamat lengkap
                <textarea
                  required
                  minLength={10}
                  name="address"
                  defaultValue={profile.address}
                  placeholder="Gunakan data contoh untuk simulasi"
                />
              </label>
            )}
          </div>
          <div className="panel stack">
            <h2>Ringkasan pesanan</h2>
            <div className="row">
              Subtotal <span>{money(total)}</span>
            </div>
            <div className="row">
              Pengiriman <span>{fee ? money(fee) : "Gratis"}</span>
            </div>
            <div className="line row">
              Total <b>{money(total + fee)}</b>
            </div>
            <button className="btn" disabled={!items.length || busy}>
              {check ? "Buat pesanan" : "Checkout"}
            </button>
          </div>
        </form>
      </>
    );
  }
  function payment() {
    const o = orders.find((x) => x.id === Number(id) && x.buyer === user.id);
    if (!o) return "Pesanan tidak ditemukan";
    return (
      <section className="narrow stack">
        {head(
          "PESANAN #" + o.id,
          o.paid_at ? "Pembayaran berhasil" : "Pembayaran simulasi",
          "Tidak ada uang yang ditagihkan.",
        )}
        <h2>{money(o.total)}</h2>
        {o.paid_at ? (
          link("Lihat riwayat pesanan", "akun", "btn")
        ) : (
          <>
            {" "}
            {pills(
              ["QRIS", "Transfer bank", "Dompet digital"],
              choice || "QRIS",
              pick,
            )}
            <button
              className="btn lime"
              disabled={busy}
              onClick={() =>
                act(() =>
                  rpc("advance", { oid: o.id, payment: choice || "QRIS" }),
                )
              }
            >
              Simulasikan pembayaran berhasil
            </button>
          </>
        )}
      </section>
    );
  }
  function auth() {
    const reg = page === "daftar";
    return (
      <div className="split">
        <div className="mint">
          {head(
            "AKUN VOLT",
            "Semua lebih dekat.",
            "Simpan keranjang, ikuti lelang, dan pantau pesananmu di satu tempat.",
          )}
        </div>
        <form
          className="stack"
          onSubmit={submit(async ({ name, email, password }) => {
            if (reg) {
              const r = await read(
                db.auth.signUp({
                  email,
                  password,
                  options: { data: { name }, emailRedirectTo: location.origin },
                }),
              );
              if (!r.session) {
                notify("Cek email untuk verifikasi, lalu masuk.");
                nav("/akun");
                return;
              }
            } else await read(db.auth.signInWithPassword({ email, password }));
            nav(sessionStorage.getItem("back") || "/akun");
            sessionStorage.removeItem("back");
          })}
        >
          <h2>{reg ? "Buat akun" : "Masuk"}</h2>
          {reg && (
            <label>
              Nama
              <input required name="name" maxLength={50} />
            </label>
          )}
          <label>
            Email
            <input
              required
              type="email"
              name="email"
              placeholder="nama@email.com"
            />
          </label>
          <label>
            Kata sandi
            <input
              required
              name="password"
              type="password"
              minLength={8}
              placeholder="Minimal 8 karakter"
            />
          </label>
          <button disabled={busy} className="btn">
            {reg ? "Daftar" : "Masuk"}
          </button>
          {reg
            ? link("Sudah punya akun? Masuk", "akun")
            : link("Belum punya akun? Daftar", "daftar")}
        </form>
      </div>
    );
  }
  function receipt(o, admin = false) {
    return (
      <div key={o.id} className="line stack">
        <div className="row">
          <b>
            #{o.id} · {o.status}
          </b>
          {money(o.total)}
        </div>
        {o.items.map((p, i) => (
          <div key={i}>
            {p.qty} × {p.name} · {p.variant}
          </div>
        ))}
        <p>
          {o.address} · {o.method || "Belum dibayar"}
        </p>
        {!o.paid_at && !admin && link("Bayar sekarang", "bayar/" + o.id, "btn")}
        {admin && o.paid_at && o.status !== "Selesai" && (
          <button
            className="btn"
            onClick={() => act(() => rpc("advance", { oid: o.id }))}
          >
            Tandai{" "}
            {
              { Dibayar: "dikemas", Dikemas: "dikirim", Dikirim: "selesai" }[
                o.status
              ]
            }
          </button>
        )}
      </div>
    );
  }
  function account() {
    const joined = lots.filter((l) =>
      history(l).some((b) => b.bidder === user.id),
    );
    return (
      <>
        <div className="row">
          {head("AKUN VOLT", profile.nickname, user.email)}
          {profile.admin && link("Dashboard admin", "admin", "btn lime")}
          <button
            onClick={() =>
              act(async () => {
                await read(db.auth.signOut());
                nav("/");
              })
            }
          >
            Keluar
          </button>
        </div>
        <div className="split">
          <div className="stack">
            <h2>Pesanan saya</h2>
            {orders.filter((o) => o.buyer === user.id).map((o) => receipt(o))}
            {!orders.some((o) => o.buyer === user.id) && "Belum ada pesanan."}
          </div>
          <div className="panel stack">
            <h2>Lelang saya</h2>
            {!joined.length && link("Ikuti lelang", "lelang")}
            {joined.map((l) => (
              <Link key={l.id} className="line row" to={lotLink(l)}>
                {prod(l.product).name} #{l.id}
                <b>
                  {mine(l)
                    ? live(l)
                      ? "Memimpin"
                      : "Menang ↗"
                    : live(l)
                      ? "Tersalip"
                      : "Selesai"}
                </b>
              </Link>
            ))}
            <form
              className="stack"
              onSubmit={submit(async (f) => {
                await read(db.from("profiles").update(f).eq("id", user.id));
                notify("Profil tersimpan");
              })}
            >
              <label>
                Nama
                <input
                  name="nickname"
                  defaultValue={profile.nickname}
                  required
                />
              </label>
              <label>
                Alamat
                <textarea name="address" defaultValue={profile.address} />
              </label>
              <button className="btn">Simpan profil</button>
            </form>
          </div>
        </div>
      </>
    );
  }

  function admin() {
    if (!profile.admin) return "Halaman ini khusus admin.";
    const edit = prod(id),
      field = (label, key, value, type = "text", min = 1) => (
        <label>
          {label}
          <input
            required
            name={key}
            type={type}
            defaultValue={value}
            min={min}
          />
        </label>
      );
    return (
      <>
        {head(
          "VOLT / ADMIN",
          "Dashboard",
          active.length +
            " produk aktif · " +
            lots.filter(live).length +
            " lelang aktif · " +
            orders.length +
            " pesanan",
        )}
        <div className="split">
          <div className="stack">
            <h2>Produk</h2>
            {products.map((p) => (
              <div className="row line" key={p.id}>
                <img width="54" src={p.image} />
                <div className="grow">
                  {p.name}
                  <p>
                    Stok {p.stock} · {money(p.price)}
                  </p>
                </div>
                {link("Edit", "admin/" + p.id, "underline")}
                <button
                  onClick={() =>
                    act(() =>
                      read(
                        db
                          .from("products")
                          .update({ active: !p.active })
                          .eq("id", p.id),
                      ),
                    )
                  }
                >
                  {p.active ? "Arsipkan" : "Pulihkan"}
                </button>
              </div>
            ))}
            <form
              key={id}
              className="panel stack"
              onSubmit={submit(async (f, form) => {
                const entry = {
                  ...f,
                  price: +f.price,
                  stock: +f.stock,
                  variants: f.variants
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean),
                  original: +f.original || null,
                };
                if (!/^(https:\/\/|\/[\w.-]+$)/.test(f.image))
                  throw Error("Gunakan URL HTTPS atau /nama-file.png");
                await read(
                  edit
                    ? db
                        .from("products")
                        .update(entry)
                        .eq("id", id)
                        .eq("stock", edit.stock)
                        .select()
                        .single()
                    : db.from("products").insert(entry),
                );
                form.reset();
                nav("/admin");
                notify("Produk tersimpan");
              })}
            >
              <div className="row">
                <h2>{edit ? "Edit" : "Tambah"} produk</h2>
                {edit && link("Batal", "admin")}
              </div>
              {field("Nama", "name", edit?.name)}
              <label>
                Kategori
                <select name="category" defaultValue={edit?.category}>
                  {cats.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              {field("Deskripsi", "description", edit?.description)}
              {field(
                "Foto · URL HTTPS atau file di public",
                "image",
                edit?.image,
              )}
              {field("Harga", "price", edit?.price, "number")}
              <label>
                Harga sebelum promo
                <input
                  type="number"
                  name="original"
                  defaultValue={edit?.original}
                />
              </label>
              {field("Stok", "stock", edit?.stock, "number", 0)}
              {field(
                "Varian, pisahkan dengan koma",
                "variants",
                edit?.variants.join(", "),
              )}
              <button className="btn" disabled={busy}>
                Simpan produk
              </button>
            </form>
          </div>
          <div className="stack">
            <form
              className="panel stack"
              onSubmit={submit(async (f) => {
                const [p, j] = f.item.split(":");
                await rpc("open_lot", {
                  p,
                  v: prod(p).variants[j],
                  initial: +f.initial,
                  increment_by: +f.step,
                  minutes: +f.minutes,
                });
                notify("Lelang dibuka");
              })}
            >
              <h2>Buka lelang</h2>
              <label>
                Produk · 1 unit dicadangkan
                <select name="item" required>
                  {active
                    .filter((p) => p.stock)
                    .flatMap((p) =>
                      p.variants.map((v, i) => (
                        <option key={p.id + i} value={p.id + ":" + i}>
                          {p.name} · {v}
                        </option>
                      )),
                    )}
                </select>
              </label>
              {field("Harga awal", "initial", 500000, "number")}
              {field("Kelipatan", "step", 50000, "number")}
              {field("Durasi (menit)", "minutes", 60, "number")}
              <button className="btn lime" disabled={busy}>
                Mulai lelang
              </button>
            </form>
            {lots.map((l) => (
              <div key={l.id}>
                <Link className="row" to={lotLink(l)}>
                  #{l.id} {prod(l.product).name}
                  {clock(l)}
                </Link>
                {!live(l) && !l.leader && !l.released && (
                  <button
                    className="underline"
                    onClick={() => act(() => rpc("release_lot", { a: l.id }))}
                  >
                    Kembalikan stok
                  </button>
                )}
              </div>
            ))}
            <h2>Kelola pesanan</h2>
            {orders.map((o) => receipt(o, true))}
          </div>
        </div>
      </>
    );
  }
  function view() {
    if (!data.ready)
      return (
        <div className="wrap py-24">
          {error ? "Gagal memuat toko." : "Memuat VOLT…"}
        </div>
      );
    if (!page) return home();
    let content;
    if (
      !user &&
      ["daftar", "akun", "keranjang", "checkout", "bayar", "admin"].includes(
        page,
      )
    )
      content = auth();
    else
      content =
        {
          katalog: catalog,
          produk: () => detail(active.find((p) => p.id === id)),
          lelang: auction,
          bid: () => bidding(lot),
          keranjang: () => basket(false),
          checkout: () => basket(true),
          bayar: payment,
          akun: account,
          daftar: account,
          admin,
          info: () => (
            <div className="narrow stack">
              {head("VOLT.", id, info[id])}
              <a href="mailto:hello@volt.id">hello@volt.id ↗</a>
              {link("Lihat pusat bantuan", "info/Pusat bantuan", "underline")}
            </div>
          ),
        }[page]?.() || "Halaman tidak ditemukan";
    return (
      <main className="wrap stack">
        <div className="crumb">
          {link("Beranda", "")}　/　{page}　
          {page === "produk" && link("← Kembali ke toko", "katalog")}
        </div>
        {content}
      </main>
    );
  }
  const logo = link("VOLT.", "", "logo");
  return (
    <>
      <div className="announcement">
        Upgrade harimu. Gratis ongkir untuk pesanan mulai Rp500.000
      </div>
      <header className="wrap row">
        <div className="flex items-center gap-5">
          {logo}
          <span className="tagline">Elektronik, lebih dekat.</span>
        </div>
        <nav>
          {["Semua produk", ...cats.slice(0, 3), "Promo", "Lelang"].map((c) =>
            link(
              c,
              c === "Lelang"
                ? "lelang"
                : c === "Semua produk"
                  ? "katalog"
                  : category(c),
              id === c || (c === "Lelang" && ["lelang", "bid"].includes(page))
                ? "current"
                : "",
            ),
          )}
        </nav>
        <div className="flex gap-6">
          {["Search", "User", "Bag"].map((x, i) => (
            <Link
              className="relative"
              key={x}
              aria-label={["Cari", "Akun", "Keranjang"][i]}
              to={["/katalog", "/akun", "/keranjang"][i]}
            >
              {icon(x + "Icon", 24)}
              {i === 2 && cart.length > 0 && (
                <small className="counter lime">
                  {cart.reduce((n, c) => n + c.qty, 0)}
                </small>
              )}
            </Link>
          ))}
        </div>
      </header>
      {error && (
        <button className="panel w-full" onClick={refresh}>
          {error} · Coba lagi
        </button>
      )}
      {view()}
      <footer className="wrap">
        <div className="cards">
          <div>
            {logo}
            <p>
              Teknologi pilihan.
              <br />
              Untuk hidup yang terus bergerak.
            </p>
          </div>
          <div>
            Jelajahi
            {["Semua produk", ...cats.slice(0, 3), "Lelang"].map((c) =>
              link(c, c === "Lelang" ? "lelang" : category(c)),
            )}
          </div>
          {["Bantuan", "Tentang VOLT"].map((h, i) => (
            <div key={h}>
              {h}
              {Object.keys(info)
                .slice(i ? 5 : 0, i ? 9 : 5)
                .map((k) => link(k, "info/" + k))}
            </div>
          ))}
        </div>
        <div className="line row mt-12">
          © 2026 VOLT. All rights reserved.
          <div className="flex gap-6">
            {Object.keys(info)
              .slice(-2)
              .map((k) => link(k, "info/" + k))}
          </div>
        </div>
      </footer>
      {msg && (
        <button role="status" className="toast" onClick={() => say("")}>
          {msg}
        </button>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <HashRouter>
    <App />
  </HashRouter>,
);
