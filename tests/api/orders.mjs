/** Order logic, output files and permissions, against a running site. Needs .env.local. Creates test accounts. */
import JSZip from "jszip";
import { PDFDocument, rgb } from "pdf-lib";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { check, finish, PASSWORD, person, run, service, until } from "../helpers.mjs";

const db = service();
const [alice, mallory, admin, guest] = await Promise.all([
  person(`alice-${run}@example.com`, { name: "Łukasz O'Brien" }),
  person(`mallory-${run}@example.com`),
  person(`admin-${run}@example.com`, { admin: true, name: "Sam Press" }),
  person(null),
]);
const { data: cat } = await guest.call("/catalogue"),
  product = (s) => cat.products.find((p) => p.slug === s),
  tpl = (s) => cat.templates.find((t) => t.productId === product(s).id);
const cfg = (s, o = {}) => {
  const p = product(s),
    t = tpl(s);
  return {
    ...t.config,
    material: p.spec.materials[0].id,
    finish: p.spec.finishes[0].id,
    quantity: p.spec.quantity.default,
    ...o,
  };
};
const address = { line1: "12 Tanner's Yard", line2: "", city: "Bristol", postcode: "bs1 6qa" };
const total = async (s, config) => (await guest.call("/price", { product: s, config })).data.total;
const order = async (who, s, o = {}) => {
  const config = o.config ?? cfg(s),
    rows = o.rows;
  return who.call("/orders", {
    productId: product(s).id,
    config,
    design: o.design ?? tpl(s).design,
    csv: o.csv ?? null,
    name: "Łukasz O'Brien",
    company: "",
    address,
    expectedTotal:
      o.expectedTotal ??
      (await total(s, rows ? { ...config, quantity: rows, variableData: true } : config)),
    ...o.extra,
  });
};
const pay = (who, id) => who.call(`/orders/${id}/pay?test=1`, {});
const proofs = async (id) =>
  (await db.from("proofs").select("*").eq("order_id", id).order("version")).data;
const get = async (id) => (await db.from("orders").select("*").eq("id", id).single()).data;
const files = async (id) => (await db.from("print_files").select("*").eq("order_id", id)).data;

// Accounts
check(
  "weak password rejected",
  (await guest.call("/auth/signup", { name: "x", email: `z${run}@example.com`, password: "short" }))
    .status === 400,
);
check(
  "duplicate email rejected",
  (await guest.call("/auth/signup", { name: "x", email: alice.email, password: PASSWORD }))
    .status === 409,
);
check(
  "wrong password rejected",
  (await guest.call("/auth/login", { email: alice.email, password: "nope-nope" })).status === 401,
);
// Pricing
const p99 = (
    await guest.call("/price", { product: "stickers", config: cfg("stickers", { quantity: 99 }) })
  ).data,
  p100 = (
    await guest.call("/price", { product: "stickers", config: cfg("stickers", { quantity: 100 }) })
  ).data;
check("discount starts at 100 units", p99.discountPercent === 0 && p100.discountPercent === 10);
check(
  "VAT is 20% of net",
  p100.vat === Math.round(p100.net * 0.2) && p100.total === p100.net + p100.vat,
);
// Refused orders
check("guest cannot order", (await order(guest, "stickers")).status === 401);
check(
  "tampered price refused",
  (await order(alice, "stickers", { expectedTotal: 1 })).status === 409,
);
check(
  "bad postcode refused",
  (await order(alice, "stickers", { extra: { address: { ...address, postcode: "12345" } } }))
    .status === 400,
);
check(
  "impossible size refused",
  (await order(alice, "stickers", { config: cfg("stickers", { widthMm: 900 }), expectedTotal: 1 }))
    .status === 422,
);
const moved = structuredClone(tpl("stickers").design);
moved.elements[1].cx = -20;
check(
  "artwork outside print area refused",
  (await order(alice, "stickers", { design: moved })).status === 422,
);
check("placeholders without data refused", (await order(alice, "race-bibs")).status === 422);
check(
  "script in a colour refused",
  (
    await order(alice, "stickers", {
      design: { ...tpl("stickers").design, background: '"><script>' },
    })
  ).status === 400,
);
// Full cycle
const a = (await order(alice, "stickers")).data,
  A = a.id;
check("order created as an unpaid quote", (await get(A)).stage === "quote", a);
check(
  "another customer cannot pay, read or reorder it",
  (
    await Promise.all([
      pay(mallory, A),
      mallory.call(`/orders/${A}/invoice`),
      mallory.call(`/orders/${A}/reorder`, {}),
    ])
  ).every((r) => r.status === 404),
);
await Promise.all([pay(alice, A), pay(alice, A), pay(alice, A)]);
let ps = await proofs(A),
  o = await get(A);
check(
  "paying three times at once settles once",
  o.payment_status === "paid" && ps.length === 1 && o.stage === "proof",
  { stage: o.stage, n: ps.length },
);
check(
  "no print files before approval",
  (await files(A)).length === 0 && o.files_status === "locked",
);
check(
  "staff cannot push it into production",
  (await admin.call(`/admin/orders/${A}`, { action: "move", to: "production" }, "PATCH")).status ===
    409,
);
check(
  "staff cannot force file generation",
  (await admin.call(`/admin/orders/${A}`, { action: "regenerate" }, "PATCH")).status === 409,
);
check(
  "database itself blocks production without approval",
  !!(await db.from("orders").update({ stage: "production" }).eq("id", A)).error,
);
check(
  "staff cannot approve for the customer",
  (await admin.call(`/proofs/${ps[0].id}/decision`, { approve: true })).status === 403,
);
check(
  "another customer cannot see or approve the proof",
  (await mallory.call(`/proofs/${ps[0].id}/decision`, { approve: true })).status === 404 &&
    (await mallory.call(`/proofs/${ps[0].id}/preview`)).status === 404,
);
check(
  "change request needs a note",
  (await alice.call(`/proofs/${ps[0].id}/decision`, { approve: false })).status === 400,
);
await alice.call(`/proofs/${ps[0].id}/decision`, { approve: false, note: "Bigger logo please" });
check("change request moves to artwork", (await get(A)).stage === "artwork");
const v2 = structuredClone(tpl("stickers").design);
v2.elements[1].text = "SOUTH\nFOLD";
check(
  "staff can submit v2",
  (await admin.call(`/orders/${A}/proofs`, { design: v2, note: "Enlarged" })).status === 200,
);
ps = await proofs(A);
check("v1 kept, v2 pending", ps.map((p) => p.status).join() === "changes_requested,pending");
check(
  "old version cannot be approved",
  (await alice.call(`/proofs/${ps[0].id}/decision`, { approve: true })).status === 409,
);
const both = await Promise.all([
  alice.call(`/proofs/${ps[1].id}/decision`, { approve: true }),
  alice.call(`/proofs/${ps[1].id}/decision`, { approve: true }),
]);
check(
  "double approval counts once",
  both
    .map((r) => r.status)
    .sort()
    .join() === "200,409",
  both,
);
await until(async () => (await get(A)).files_status === "ready");
const fa = await files(A),
  day = new Date().toISOString().slice(0, 10);
check(
  "print files follow OrderID_ProductType_Date_Output",
  fa
    .map((f) => f.name)
    .sort()
    .join() ===
    ["bundle.zip", "print.pdf", "print.png"]
      .map((x) => `${o.number}_stickers_${day}_${x}`)
      .join() && fa.every((f) => f.path.startsWith(`${o.number}/v2/`)),
  fa.map((f) => f.path),
);
const log = (await db.from("proof_events").select("*").eq("order_id", A).order("id")).data;
check(
  "approval log records who, which version and when",
  log.map((e) => `${e.action}:${e.version}`).join() ===
    "submitted:1,changes_requested:1,submitted:2,approved:2" &&
    log[3].actor_name === "Łukasz O'Brien" &&
    !!log[3].created_at,
);
check(
  "customer cannot download production files",
  (await alice.call(`/admin/files/${fa[0].id}`)).status === 403 &&
    (await guest.call(`/admin/files/${fa[0].id}`)).status === 401,
);
const dl = await admin.call(
    `/admin/files/${fa.find((f) => f.kind === "zip").id}`,
    undefined,
    "GET",
    true,
  ),
  zip = await JSZip.loadAsync(await (await fetch(dl.headers.get("location"))).arrayBuffer());
check(
  "staff can download the bundle, grouped by order",
  Object.keys(zip.files).filter((n) => !zip.files[n].dir).length === 2 &&
    !!zip.files[`${o.number}/v2/${o.number}_stickers_${day}_print.pdf`],
  Object.keys(zip.files),
);
const png = await sharp(await zip.file(/\.png$/)[0].async("nodebuffer")).metadata();
check(
  "print PNG is 300 dpi including bleed",
  png.density === 300 && png.width === Math.round((64 / 25.4) * 300),
  png,
);
check(
  "complete",
  (await admin.call(`/admin/orders/${A}`, { action: "move", to: "completed" }, "PATCH")).status ===
    200 && (await get(A)).stage === "completed",
);
check(
  "archive",
  (await admin.call(`/admin/orders/${A}`, { action: "archive", archived: true }, "PATCH"))
    .status === 200,
);
// Reorder
const re = (await alice.call(`/orders/${A}/reorder`, {})).data;
await pay(alice, re.id);
const ro = await get(re.id),
  rp = await proofs(re.id);
check(
  "reorder carries the approved v2 artwork straight to production with files",
  ro.stage === "production" &&
    ro.files_status === "ready" &&
    rp[0].design.elements[1].text === "SOUTH\nFOLD" &&
    (await files(re.id)).length === 3,
  ro,
);
check(
  "saved design stored once, on approval",
  (await db.from("designs").select("id").eq("approved", true).eq("user_id", ro.user_id)).data
    .length === 1,
);
check(
  "reopening withdraws approval and locks files",
  (
    await admin.call(
      `/admin/orders/${re.id}`,
      { action: "move", to: "artwork", note: "Colour" },
      "PATCH",
    )
  ).status === 200 &&
    (await files(re.id)).length === 0 &&
    (await get(re.id)).files_status === "locked",
);
// CSV merge
const csv =
  "number,name\n" +
  Array.from(
    { length: 120 },
    (_, i) =>
      `${i + 1},${i === 3 ? "Anne-Marie Featherstonehaugh-Smythe" : i === 4 ? "Łukasz Żółć" : `Runner ${i + 1}`}`,
  ).join("\n");
const cs = (
  await guest.call("/csv", {
    product: "race-bibs",
    config: cfg("race-bibs"),
    design: tpl("race-bibs").design,
    csv,
  })
).data;
check("CSV checked on the server", cs.rows.length === 120 && !cs.errors.length, cs.errors);
check(
  "CSV with a wrong column explained",
  /Missing column: number/.test(
    (
      await guest.call("/csv", {
        product: "race-bibs",
        config: cfg("race-bibs"),
        design: tpl("race-bibs").design,
        csv: "bib,name\n1,A",
      })
    ).data.errors[0],
  ),
);
check(
  "unprintable characters name the line",
  /Line 2.*cannot print/.test(
    (
      await guest.call("/csv", {
        product: "race-bibs",
        config: cfg("race-bibs"),
        design: tpl("race-bibs").design,
        csv: "number,name\n1,अमित",
      })
    ).data.errors[0],
  ),
);
const bib = await order(alice, "race-bibs", { csv, rows: 120 });
await pay(alice, bib.data.id);
const t0 = Date.now();
await alice.call(`/proofs/${(await proofs(bib.data.id))[0].id}/decision`, { approve: true });
await until(async () => ["ready", "failed"].includes((await get(bib.data.id)).files_status), 60000);
const bf = await files(bib.data.id),
  rowsF = bf.filter((f) => f.kind === "row_pdf").sort((x, y) => x.row_index - y.row_index);
check(
  `CSV merge made one file per row (${((Date.now() - t0) / 1000).toFixed(1)}s for 120)`,
  rowsF.length === 120 &&
    rowsF[3].name.endsWith("row-0004-4.pdf") &&
    (await db.from("order_items").select("quantity").eq("order_id", bib.data.id).single()).data
      .quantity === 120,
  (await get(bib.data.id)).files_error,
);
const { data: rowBlob } = await db.storage
  .from("production")
  .download(bf.find((f) => f.kind === "pdf").path);
check(
  "combined PDF has one page per row",
  (await PDFDocument.load(await rowBlob.arrayBuffer())).getPageCount() === 120,
);
// Uploads
const upload = async (who, name, bytes, orderId) => {
  const s = await who.call("/assets", { name, size: bytes.length, orderId });
  if (s.status !== 200) return s;
  await fetch(s.data.url, { method: "PUT", body: bytes });
  return who.call(`/assets/${s.data.id}`, {});
};
const pdf = await PDFDocument.create(),
  pg = pdf.addPage([(64 * 72) / 25.4, (64 * 72) / 25.4]);
pg.drawRectangle({ x: 0, y: 0, width: 200, height: 200, color: rgb(0, 0.4, 0.8) });
const up = await upload(alice, "finished.ai", Buffer.from(await pdf.save()));
check("PDF-compatible AI file accepted", up.status === 200, up);
check(
  "disguised file refused",
  (await upload(alice, "logo.png", Buffer.from("<script>alert(1)</script>"))).status === 400,
);
check(
  "unsupported type refused",
  (await alice.call("/assets", { name: "a.exe", size: 10 })).status === 400,
);
check(
  "oversized file refused",
  (await alice.call("/assets", { name: "a.png", size: 99e6 })).status === 400,
);
const whole = {
  background: null,
  elements: [],
  upload: { assetId: up.data.id, name: "finished.ai" },
};
check(
  "cannot use another customer's file",
  (await order(mallory, "stickers", { design: whole })).status === 400 &&
    (await mallory.call(`/assets/${up.data.id}`)).status === 404,
);
const uo = await order(alice, "stickers", { design: whole });
await pay(alice, uo.data.id);
const [upProof] = await proofs(uo.data.id);
check(
  "uploaded artwork gets a proof with no warnings at the right size",
  upProof?.status === "pending" && upProof.notes.length === 0,
  upProof?.notes,
);
await alice.call(`/proofs/${upProof.id}/decision`, { approve: true });
await until(async () => ["ready", "failed"].includes((await get(uo.data.id)).files_status));
check(
  "uploaded artwork makes print files",
  (await files(uo.data.id)).length === 3,
  (await get(uo.data.id)).files_error,
);
const svg = await upload(
  alice,
  "logo.svg",
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><script>alert(1)</script><rect width="100" height="50" fill="#0b5fff"/></svg>',
  ),
);
const withLogo = structuredClone(tpl("product-labels").design);
withLogo.elements.push({
  id: "logo",
  type: "image",
  assetId: svg.data.id,
  cx: 45,
  cy: 30,
  w: 20,
  h: 10,
  rotation: 15,
});
const lo = await order(alice, "product-labels", { design: withLogo });
await pay(alice, lo.data.id);
check(
  "SVG logo prints; scripts cannot run when it is opened",
  (await proofs(lo.data.id)).length === 1 &&
    /sandbox/.test(
      (await alice.call(`/assets/${svg.data.id}`, undefined, "GET", true)).headers.get(
        "content-security-policy",
      ),
    ),
);
// Direct database access with the public key, bypassing the site
const raw = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false } },
);
check(
  "signed-out database access sees only the catalogue",
  (await raw.from("orders").select("id")).error &&
    (await raw.from("profiles").select("id")).error &&
    (await raw.from("products").select("id")).data.length === 8,
);
const { data: sess } = await raw.auth.signInWithPassword({
    email: mallory.email,
    password: PASSWORD,
  }),
  me = sess.user.id;
const seen = await Promise.all(
  [
    "orders",
    "order_items",
    "proofs",
    "proof_events",
    "designs",
    "assets",
    "print_files",
    "email_log",
  ].map(async (t) => (await raw.from(t).select("id")).data?.length),
);
check(
  "a customer reads none of another customer's rows",
  seen.every((n) => n === 0),
  seen,
);
check(
  "a customer cannot make themselves an administrator",
  !!(await raw.from("profiles").update({ role: "admin" }).eq("id", me)).error,
);
const { data: aRow } = await db.from("profiles").select("id").eq("email", alice.email).single();
check(
  "a customer cannot edit someone else's profile",
  !(await raw.from("profiles").update({ full_name: "x" }).eq("id", aRow.id).select()).data?.length,
);
check(
  "server functions are closed to customers",
  !!(await raw.rpc("mark_order_paid", { p_order: lo.data.id, p_method: "x", p_reference: "x" }))
    .error && !!(await raw.rpc("report", { p_from: "2020-01-01", p_to: "2030-01-01" })).error,
);
check(
  "a customer cannot insert orders or proofs",
  !!(
    await raw.from("orders").insert({
      user_id: me,
      customer_name: "x",
      customer_email: "x",
      net_pence: 0,
      vat_pence: 0,
      total_pence: 0,
    })
  ).error && !!(await raw.from("proof_events").insert({})).error,
);
check(
  "private storage is closed",
  !(await raw.storage.from("production").list()).data?.length &&
    !!(await raw.storage.from("production").download(fa[0].path)).error,
);
await raw.auth.signOut();
const own = await raw.auth.signInWithPassword({ email: alice.email, password: PASSWORD });
check(
  "even the owner cannot read production file records",
  !own.error &&
    (await raw.from("print_files").select("id")).data.length === 0 &&
    (await raw.from("orders").select("id")).data.length === 5,
);
// Mobile-style access
const bearer = await fetch(`${process.env.BASE_URL ?? "http://localhost:3000"}/api/v1/orders`, {
  headers: { authorization: `Bearer ${own.data.session.access_token}` },
});
check(
  "the API accepts a bearer token for a future app",
  bearer.status === 200 && (await bearer.json()).length === 5,
);
// Administration
const adminCalls = await Promise.all([
  alice.call(`/admin/orders/${A}`, { action: "archive", archived: false }, "PATCH"),
  alice.call(`/admin/users/${me}`, { role: "admin" }, "PATCH"),
  alice.call(`/admin/products/${product("stamps").id}`, { active: false }, "PATCH"),
  alice.call("/admin/export/xero"),
  alice.call("/admin/templates", {}),
]);
check(
  "customers are refused every admin action",
  adminCalls.every((r) => r.status === 403),
  adminCalls.map((r) => r.status),
);
const x = await (await admin.call("/admin/export/xero", undefined, "GET", true)).text();
check(
  "Xero export has the invoice fields",
  x.includes("*InvoiceNumber") && x.includes(o.number) && x.includes("20% (VAT on Income)"),
);
const inv = await alice.call(`/orders/${A}/invoice`, undefined, "GET", true);
check(
  "invoice downloads for a name with accents",
  inv.status === 200 &&
    Buffer.from(await inv.arrayBuffer())
      .subarray(0, 5)
      .toString() === "%PDF-",
);
check(
  "suspending a user ends their access",
  (await admin.call(`/admin/users/${me}`, { suspended: true }, "PATCH")).status === 200 &&
    (await mallory.call("/orders")).status === 401 &&
    [401, 403].includes(
      (await guest.call("/auth/login", { email: mallory.email, password: PASSWORD })).status,
    ),
);
const { data: self } = await db.from("profiles").select("id").eq("email", admin.email).single();
check(
  "an administrator cannot lock themselves out",
  (await admin.call(`/admin/users/${self.id}`, { suspended: true }, "PATCH")).status === 409,
);
const mail = (await db.from("email_log").select("subject, status").eq("order_id", A)).data;
check(
  "emails sent for payment, proof, changes, approval and completion",
  mail.length === 6 && mail.every((m) => m.status === "sent"),
  mail,
);
check(
  "bad ids are a clean 404",
  (await alice.call("/orders/not-an-id/invoice")).status === 404 &&
    (await alice.call(`/orders/${crypto.randomUUID()}/invoice`)).status === 404,
);
finish();
