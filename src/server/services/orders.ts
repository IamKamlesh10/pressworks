import "server-only";
import { z } from "zod";
import { parseCsv } from "@/core/orders/csv";
import { orderDir, outputName, rowOutput } from "@/core/orders/naming";
import { priceFor, validateConfig, VAT_RATE, money } from "@/core/orders/pricing";
import { placeholders, substrateOf } from "@/core/design/scene";
import {
  configSchema,
  designSchema,
  type Config,
  type Design,
  type ProductPrint,
  type Row,
  type Stage,
} from "@/core/types";
import JSZip from "jszip";
import { actorName, type Address, type Profile } from "@/server/platform/auth";
import { writeObject } from "@/server/services/assets";
import { toProduct } from "@/server/services/catalogue";
import { notify } from "@/server/services/email";
import { HttpError, ok } from "@/server/platform/http";
import {
  loadArtwork,
  printableScenes,
  printPdf,
  printPng,
  proofPng,
} from "@/server/documents/render";
import { serviceClient } from "@/server/platform/supabase";

export interface Order {
  id: string;
  number: string;
  user_id: string;
  customer_name: string;
  customer_email: string;
  company: string;
  address: Address;
  stage: Stage;
  payment_status: "unpaid" | "paid" | "refunded";
  payment_method: string | null;
  payment_reference: string | null;
  checkout_session_id: string | null;
  currency: string;
  vat_rate: number;
  net_pence: number;
  vat_pence: number;
  total_pence: number;
  files_status: "locked" | "generating" | "ready" | "failed";
  files_error: string | null;
  reordered_from: string | null;
  created_at: string;
  paid_at: string | null;
  completed_at: string | null;
  archived_at: string | null;
}
export interface Item {
  id: string;
  order_id: string;
  product_id: string;
  division_id: string;
  product_slug: string;
  description: string;
  config: Config;
  print: ProductPrint;
  quantity: number;
  unit_net_pence: number;
  discount_percent: number;
  setup_pence: number;
  net_pence: number;
  design: Design;
  data_rows: Row[] | null;
}
export interface Proof {
  id: string;
  order_id: string;
  item_id: string;
  version: number;
  status: "pending" | "changes_requested" | "approved" | "superseded";
  design: Design;
  preview_path: string;
  notes: string[];
  created_at: string;
}
export type FullOrder = Order & { order_items: Item[]; proofs: Proof[] };

const FULL = "*, order_items(*), proofs(*)";
export async function getOrder(id: string): Promise<FullOrder> {
  const o = ok(
    await serviceClient().from("orders").select(FULL).eq("id", id).single(),
  ) as unknown as FullOrder;
  o.proofs.sort((a, b) => b.version - a.version);
  return o;
}
/** Another customer's order is reported as missing, not forbidden, so ids cannot be probed. */
export async function getOrderFor(user: Profile, id: string) {
  const o = await getOrder(id);
  if (o.user_id !== user.id && user.role !== "admin") throw new HttpError(404, "Order not found.");
  return o;
}

export const addressSchema = z.object({
  line1: z.string().trim().min(1, "Enter the first line of your address.").max(120),
  line2: z.string().trim().max(120).default(""),
  city: z.string().trim().min(1, "Enter a town or city.").max(80),
  postcode: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/,
      "Enter a full UK postcode, such as BS1 6QA.",
    )
    .transform((s) => s.toUpperCase()),
  country: z.literal("GB").default("GB"),
});
export const checkoutSchema = z.object({
  productId: z.uuid(),
  config: configSchema,
  design: designSchema,
  csv: z.string().max(1_000_000, "The data file is too large.").nullable().default(null),
  name: z.string().trim().min(1, "Enter your name.").max(120),
  company: z.string().trim().max(120).default(""),
  address: addressSchema,
  /** Total the customer was shown. If prices moved since, they are asked to look again. */
  expectedTotal: z.number().int(),
});

async function quote(
  user: Profile,
  input: {
    productId: string;
    config: Config;
    design: Design;
    rows: Row[] | null;
    name: string;
    company: string;
    address: Address;
    reorderedFrom?: string;
  },
) {
  const db = serviceClient();
  const row = ok(
    await db.from("products").select("*, divisions(active)").eq("id", input.productId).single(),
  );
  if (!row.active || !row.divisions?.active)
    throw new HttpError(409, "This product is no longer available.");
  const p = toProduct(row);
  const config = {
    ...input.config,
    variableData: !!input.rows,
    quantity: input.rows ? input.rows.length : input.config.quantity,
  };
  const errors = validateConfig(p.spec, config);
  if (errors.length) throw new HttpError(422, errors[0], errors);
  const price = priceFor(p.spec, p.pricing, config);
  const material = p.spec.materials.find((m) => m.id === config.material)!.label;
  return {
    price,
    create: async () =>
      ok(
        await db.rpc("create_order", {
          p_order: {
            user_id: user.id,
            organisation_id: user.organisation_id,
            customer_name: input.name,
            customer_email: user.email,
            company: input.company,
            address: input.address,
            vat_rate: VAT_RATE,
            net_pence: price.net,
            vat_pence: price.vat,
            total_pence: price.total,
            reordered_from: input.reorderedFrom ?? null,
          },
          p_item: {
            product_id: p.id,
            division_id: p.divisionId,
            product_slug: p.slug,
            description: `${p.name}, ${config.widthMm} × ${config.heightMm} mm, ${material}`,
            config,
            print: p.print,
            quantity: config.quantity,
            unit_net_pence: price.unitNet,
            discount_percent: price.discountPercent,
            setup_pence: price.setupNet,
            net_pence: price.net,
            design: input.design,
            data_rows: input.rows,
          },
        }),
      ) as unknown as string,
    print: p.print,
    config,
  };
}

/** Reads the CSV against the design. A design with placeholders cannot be ordered without data. */
export function readRows(design: Design, csv: string | null): Row[] | null {
  const keys = design.upload ? [] : placeholders(design);
  if (!csv) {
    if (keys.length)
      throw new HttpError(
        422,
        `This design has data fields (${keys.join(", ")}). Upload a CSV or replace them with fixed text.`,
      );
    return null;
  }
  if (!keys.length)
    throw new HttpError(
      422,
      "Add at least one data field, such as {{number}}, before using a CSV.",
    );
  const r = parseCsv(csv, keys);
  if (r.errors.length) throw new HttpError(422, r.errors[0], r.errors);
  return r.rows;
}

export async function createOrder(user: Profile, input: z.infer<typeof checkoutSchema>) {
  const rows = readRows(input.design, input.csv);
  const q = await quote(user, { ...input, rows });
  // Everything unprintable is refused here, before any money changes hands.
  await printableScenes(input.design, q.config, q.print, rows);
  await loadArtwork(input.design, q.config, q.print, user.id, 72);
  if (q.price.total !== input.expectedTotal)
    throw new HttpError(
      409,
      `The price has changed to ${money(q.price.total)}. Please check it and continue.`,
      { total: q.price.total },
    );
  const id = await q.create();
  // Remember the first address used, so the next checkout is already filled in.
  if (!user.address.line1)
    await serviceClient()
      .from("profiles")
      .update({ address: input.address, company: user.company || input.company })
      .eq("id", user.id);
  return getOrder(id);
}

/** One click: same approved artwork and options, at today's price. */
export async function reorder(user: Profile, id: string) {
  const old = await getOrderFor(user, id),
    item = old.order_items[0],
    approved = old.proofs.find((p) => p.status === "approved");
  if (old.user_id !== user.id) throw new HttpError(403, "Only the customer can reorder this job.");
  if (!approved) throw new HttpError(409, "This order has no approved artwork to reuse yet.");
  const q = await quote(user, {
    productId: item.product_id,
    config: item.config,
    design: approved.design,
    rows: item.data_rows,
    name: old.customer_name,
    company: old.company,
    address: old.address,
    reorderedFrom: old.id,
  });
  await printableScenes(approved.design, q.config, q.print, item.data_rows);
  return getOrder(await q.create());
}

/** Renders and stores a new proof version, then tells the customer. */
export async function submitProof(
  orderId: string,
  design: Design,
  actor: Profile | null,
  note: string | null,
  quiet = false,
) {
  const o = await getOrder(orderId),
    item = o.order_items[0];
  if (!["order", "artwork", "proof"].includes(o.stage))
    throw new HttpError(409, "This order is not open for artwork changes.");
  const keys = design.upload ? [] : placeholders(design),
    missing = item.data_rows ? keys.filter((k) => !(k in item.data_rows![0])) : keys;
  if (missing.length)
    throw new HttpError(422, `The order's data has no column for: ${missing.join(", ")}.`);
  const [scene] = await printableScenes(design, item.config, item.print, item.data_rows);
  const art = await loadArtwork(design, item.config, item.print, o.user_id, 200);
  const product = ok(
    await serviceClient().from("products").select("*").eq("id", item.product_id).single(),
  );
  const preview = `${o.number}/${crypto.randomUUID()}.png`;
  await writeObject(
    "proofs",
    preview,
    proofPng(
      scene,
      art,
      item.config,
      item.print,
      substrateOf(toProduct(product), item.config.material),
    ),
    "image/png",
  );
  const id = ok(
    await serviceClient().rpc("submit_proof", {
      p_order: o.id,
      p_design: design,
      p_preview: preview,
      p_notes: art.notes,
      p_actor: actor?.id ?? null,
      p_actor_name: actor ? actorName(actor) : "Pressworks",
      p_note: note,
    }),
  ) as unknown as string;
  if (!quiet)
    await notify({
      orderId: o.id,
      to: o.customer_email,
      subject: `Proof ready to approve for ${o.number}`,
      lines: [
        `Hello ${o.customer_name},`,
        `A new proof for ${item.description} is ready. We start printing once you approve it.`,
      ],
      link: { label: "Check your proof", path: `/account/orders/${o.id}` },
    });
  return id;
}

/** Records payment once, however many times it is reported, then starts the job. */
export async function settlePayment(orderId: string, method: string, reference: string) {
  const first = ok(
    await serviceClient().rpc("mark_order_paid", {
      p_order: orderId,
      p_method: method,
      p_reference: reference,
    }),
  ) as unknown as boolean;
  if (!first) return false;
  const o = await getOrder(orderId),
    item = o.order_items[0];
  await notify({
    orderId,
    to: o.customer_email,
    subject: `Order ${o.number} received`,
    lines: [
      `Thank you, ${o.customer_name}.`,
      `We have your payment of ${money(o.total_pence)} for ${o.order_items[0].quantity} × ${item.description}.`,
    ],
    link: { label: "Track your order", path: `/account/orders/${o.id}` },
  });
  try {
    const proof = await submitProof(
      orderId,
      item.design,
      null,
      o.reordered_from ? "Artwork carried over from an earlier approved order" : null,
      !!o.reordered_from,
    );
    if (o.reordered_from) {
      const source = await getOrder(o.reordered_from);
      const approved = source.proofs.find((p) => p.status === "approved");
      await approveProof(
        proof,
        null,
        `Approved automatically: identical to ${source.number} v${approved?.version ?? "?"}, approved by the customer`,
        o.customer_name,
      );
    }
  } catch (e) {
    console.error(`Order ${o.number} is paid but its first proof failed`, e);
  } // stays at "order"; staff can create the proof from the job page
  return true;
}

/** Approves a proof. Files are made afterwards by generateFiles(), which callers run once they have responded. */
export async function approveProof(
  proofId: string,
  actor: Profile | null,
  note: string | null,
  name?: string,
) {
  const orderId = ok(
    await serviceClient().rpc("decide_proof", {
      p_proof: proofId,
      p_approve: true,
      p_actor: actor?.id ?? null,
      p_actor_name: name ?? actorName(actor!),
      p_note: note,
    }),
  ) as unknown as string;
  if (!actor) await generateFiles(orderId);
  return orderId;
}
export async function requestChanges(proofId: string, actor: Profile, note: string) {
  return ok(
    await serviceClient().rpc("decide_proof", {
      p_proof: proofId,
      p_approve: false,
      p_actor: actor.id,
      p_actor_name: actorName(actor),
      p_note: note,
    }),
  ) as unknown as string;
}

async function pool<T>(items: T[], size: number, fn: (t: T, i: number) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        await fn(items[i], i);
      }
    }),
  );
}

/** Produces every production file for an approved order. Safe to run again: it replaces the previous set. */
export async function generateFiles(orderId: string) {
  const db = serviceClient(),
    o = await getOrder(orderId),
    item = o.order_items[0],
    proof = o.proofs.find((p) => p.status === "approved");
  if (!proof) throw new HttpError(409, "Print files stay locked until the proof is approved.");
  await db.from("orders").update({ files_status: "generating", files_error: null }).eq("id", o.id);
  try {
    const { config, print, data_rows: rows } = item,
      now = new Date(),
      dir = orderDir(o.number, proof.version);
    const scenes = await printableScenes(proof.design, config, print, rows);
    const art = await loadArtwork(proof.design, config, print, o.user_id, print.dpi);
    const name = (out: string, ext: string) =>
      outputName(o.number, item.product_slug, now, out, ext);
    const files: {
      kind: string;
      name: string;
      bytes: Uint8Array;
      type: string;
      row: number | null;
    }[] = [
      {
        kind: "pdf",
        name: name("print", "pdf"),
        bytes: await printPdf(scenes, art, config, print, `${o.number} v${proof.version}`),
        type: "application/pdf",
        row: null,
      },
      {
        kind: "png",
        name: name(rows ? "print-row-0001" : "print", "png"),
        bytes: printPng(scenes[0], art, print.dpi),
        type: "image/png",
        row: null,
      },
    ];
    const key = placeholders(proof.design)[0];
    if (rows)
      for (const [i, s] of scenes.entries()) {
        const n = name(rowOutput(i, rows[i][key] ?? ""), "pdf");
        files.push({
          kind: "row_pdf",
          name: n,
          bytes: await printPdf([s], art, config, print, n),
          type: "application/pdf",
          row: i,
        });
      }
    const zip = new JSZip(),
      folder = zip.folder(dir)!;
    for (const f of files) folder.file(f.name, f.bytes);
    files.push({
      kind: "zip",
      name: name("bundle", "zip"),
      bytes: await zip.generateAsync({ type: "uint8array", compression: "STORE" }),
      type: "application/zip",
      row: null,
    });
    await pool(files, 12, (f) => writeObject("production", `${dir}/${f.name}`, f.bytes, f.type));
    // Swap the records only after every file is stored, so a failed run never leaves half a set.
    ok(await db.from("print_files").delete().eq("order_id", o.id).select("id"));
    ok(
      await db
        .from("print_files")
        .insert(
          files.map((f) => ({
            order_id: o.id,
            proof_id: proof.id,
            kind: f.kind,
            name: f.name,
            path: `${dir}/${f.name}`,
            row_index: f.row,
            size_bytes: f.bytes.byteLength,
          })),
        )
        .select("id"),
    );
    ok(
      await db
        .from("orders")
        .update({ files_status: "ready" })
        .eq("id", o.id)
        .eq("stage", o.stage)
        .select("id"),
    );
  } catch (e) {
    console.error(`File generation failed for ${o.number}`, e);
    await db
      .from("orders")
      .update({ files_status: "failed", files_error: (e as Error).message.slice(0, 300) })
      .eq("id", o.id);
    throw e;
  }
}

/** Manual pipeline moves. Payment and proof decisions drive the rest, so staff cannot skip a stage. */
export async function moveStage(orderId: string, to: Stage, actor: Profile, note: string) {
  const db = serviceClient(),
    o = await getOrder(orderId);
  if (o.stage === "quote" && to === "order")
    return void (await settlePayment(o.id, "offline", note || `Recorded by ${actorName(actor)}`));
  if (o.stage === "production" && to === "completed") {
    if (o.files_status !== "ready") throw new HttpError(409, "The print files are not ready yet.");
    const done = ok(
      await db
        .from("orders")
        .update({ stage: "completed", completed_at: new Date().toISOString() })
        .eq("id", o.id)
        .eq("stage", "production")
        .select("id"),
    );
    if (done.length)
      await notify({
        orderId: o.id,
        to: o.customer_email,
        subject: `Order ${o.number} is finished`,
        lines: [
          `Good news, ${o.customer_name}.`,
          `${o.order_items[0].description} is printed, checked and on its way.`,
        ],
        link: { label: "View your order", path: `/account/orders/${o.id}` },
      });
    return;
  }
  if (o.stage === "completed" && to === "production")
    return void ok(
      await db
        .from("orders")
        .update({ stage: "production", completed_at: null, archived_at: null })
        .eq("id", o.id)
        .select("id"),
    );
  if (o.stage === "production" && to === "artwork") {
    ok(
      await db.rpc("reopen_artwork", {
        p_order: o.id,
        p_actor: actor.id,
        p_actor_name: actorName(actor),
        p_note: note || null,
      }),
    );
    await notify({
      orderId: o.id,
      to: o.customer_email,
      subject: `We need another look at ${o.number}`,
      lines: [
        `Hello ${o.customer_name},`,
        note || "We found something to correct in the artwork before printing.",
        "A new proof will follow for you to approve.",
      ],
      link: { label: "View your order", path: `/account/orders/${o.id}` },
    });
    return;
  }
  throw new HttpError(409, `A job cannot be moved from ${o.stage} to ${to} by hand.`);
}
