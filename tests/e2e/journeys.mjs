/** The brief's testing checklist, clicked through in a real browser. Needs a running site and .env.local. */
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { BASE, check, finish, PASSWORD, person, run, service, until } from "../helpers.mjs";
const { chromium, devices } = createRequire(import.meta.url)("playwright"),
  SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch(),
  errors = [];
const open = async (o = {}) => {
  const c = await browser.newContext({ viewport: { width: 1360, height: 900 }, ...o }),
    p = await c.newPage();
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errors.push(`${p.url()} ${e.message}`));
  p.on(
    "console",
    (m) =>
      m.type() === "error" &&
      !/status of 4\d\d/.test(m.text()) &&
      errors.push(`${p.url()} ${m.text()}`),
  );
  return p;
};
const shot = (p, n, full = false) =>
  SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: full });
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

const looks = async () => {
  const p = await open(),
    row = p.getByRole("region", { name: "Sample jobs" }),
    at = () => row.evaluate((e) => e.scrollLeft),
    moved = async (ms = 1000) => {
      const from = await at();
      await p.waitForTimeout(ms);
      return (await at()) - from;
    };
  await p.goto(BASE);
  await row.scrollIntoViewIfNeeded();
  await p.waitForTimeout(500);
  const drift = await moved();
  check("sample jobs drift slowly", drift > 10 && drift < 50, String(drift));
  await row.hover();
  await p.waitForTimeout(100);
  check("the row waits while pointed at", (await moved()) === 0);
  await p.mouse.move(5, 5);
  check("and carries on afterwards", (await moved()) > 5);
  await p.getByRole("button", { name: "Pause" }).click();
  await p.mouse.move(5, 5);
  check("the pause button stops it", (await moved()) === 0);
  await row.evaluate((e) => (e.scrollLeft = e.firstElementChild.offsetWidth - 8));
  await p.getByRole("button", { name: "Play" }).click();
  await p.mouse.move(5, 5);
  await p.waitForTimeout(900);
  check("the row loops round without an end", (await at()) < 200, String(await at()));

  const page = () => p.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const light = await page();
  await p.getByRole("button", { name: "Dark theme" }).click();
  const dark = await page();
  await shot(p, "home-dark", true);
  const html = await (await p.context().request.get(BASE)).text();
  await p.goto(`${BASE}/gallery`);
  check(
    "dark theme applies, and the server remembers it",
    dark !== light && (await page()) === dark && /<html[^>]*class="[^"]*\bdark\b/.test(html),
  );
  await p.getByRole("button", { name: "Dark theme" }).click();
  await p.reload();
  check("and switches back to light", (await page()) === light);

  const still = await open({ reducedMotion: "reduce" });
  await still.goto(BASE);
  const quiet = still.getByRole("region", { name: "Sample jobs" });
  await still.waitForTimeout(1200);
  check(
    "no movement for people who ask for less",
    (await quiet.evaluate((e) => e.scrollLeft)) === 0,
  );
};
const desktop = async () => {
  const p = await open(),
    email = `browser-${run}@example.com`;
  p.on("dialog", (d) => d.accept(d.type() === "prompt" ? "Test note" : undefined));
  await p.goto(BASE);
  await p.waitForLoadState("networkidle");
  await shot(p, "home", true);
  const price = () => p.locator("[aria-live=polite] .font-head").first().innerText();
  await p.getByLabel("What are you printing?").selectOption("stickers");
  const before = await price();
  await p.getByRole("button", { name: "500+ saves" }).click();
  check(
    "price updates instantly with the volume discount",
    (await price()) !== before && (await p.getByText("26% volume discount applied").isVisible()),
  );
  await p.getByLabel("Width (mm)").fill("9999");
  check(
    "impossible size explained, design blocked",
    await p.getByText("This cannot be priced yet").isVisible(),
  );
  await p.getByLabel("Width (mm)").fill("80");
  await p.getByRole("link", { name: "Design it now" }).click();
  await p.waitForURL(/studio\/stickers/);
  const canvas = p.getByTestId("canvas");
  await canvas.waitFor();
  await shot(p, "studio");
  // Drag an item far outside the print area and check it is held inside.
  const items = p.locator("[data-element]"),
    el = items.nth(1),
    b = await el.boundingBox(),
    cb = await canvas.boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down();
  await p.mouse.move(cb.x + cb.width + 300, cb.y - 200, { steps: 8 });
  await p.mouse.up();
  const b2 = await el.boundingBox();
  check(
    "an item dragged off the sheet stops inside the print area",
    b2.x > b.x &&
      b2.x + b2.width < cb.x + cb.width &&
      !(await p.getByText("outside the print area").count()),
  );
  const size = p.locator("[data-handle=size]"),
    h = await size.boundingBox();
  await p.mouse.move(h.x + 4, h.y + 4);
  await p.mouse.down();
  await p.mouse.move(h.x + 900, h.y + 900, { steps: 8 });
  await p.mouse.up();
  check(
    "resizing cannot leave the print area",
    !(await p.getByText("outside the print area").count()),
  );
  await p.getByLabel("Text", { exact: true }).fill("HELLO\nWORLD");
  await p.getByLabel("Rotation").fill("90");
  await p.keyboard.press("Enter");
  await shot(p, "studio-selected");
  await p.getByRole("button", { name: "Undo" }).click();
  await p.getByRole("button", { name: "Redo" }).click();
  await p.getByRole("button", { name: "Done" }).click();
  await p.getByRole("button", { name: "Proof view" }).click();
  await shot(p, "studio-proof");
  await p.getByRole("button", { name: "Back to editing" }).click();
  await p.getByRole("button", { name: "Continue to checkout" }).click();
  await p.waitForURL(/checkout\/stickers/);
  await p.getByRole("main").getByRole("link", { name: "Create account" }).click();
  await p.getByLabel("Your name").fill("Nadia Clarke");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Password").fill(PASSWORD);
  await p.locator("form button").click();
  await p.waitForURL(/checkout\/stickers/);
  await p.getByText("80 × 60 mm").waitFor();
  check("the design survives signing up", await p.getByText("80 × 60 mm").isVisible());
  await p.getByLabel("Address", { exact: true }).fill("4 Wharf Lane");
  await p.getByLabel("Town or city").fill("Leeds");
  await p.getByLabel("Postcode").fill("LS1 4AP");
  await shot(p, "checkout");
  await p.getByRole("button", { name: /^Pay/ }).click();
  await p.waitForURL(/checkout\/test/);
  await shot(p, "pay");
  await p.getByRole("button", { name: /^Pay £/ }).click();
  await p.waitForURL(/account\/orders/, { timeout: 20000 });
  await p.getByRole("heading", { name: "Proof v1" }).waitFor();
  const orderUrl = p.url();
  await p.waitForLoadState("networkidle");
  await shot(p, "order", true);
  check(
    "approval needs the check box",
    await p.getByRole("button", { name: "Approve v1" }).isDisabled(),
  );
  await p.getByRole("button", { name: "Request changes" }).click();
  await p.getByLabel("What should we change?").fill("Please use yellow");
  await p.getByRole("button", { name: "Send changes" }).click();
  await p.getByRole("link", { name: "Edit the artwork" }).click();
  await p.getByText("Please use yellow").waitFor();
  await p.getByTestId("canvas").waitFor();
  await p.getByRole("button", { name: "Submit new proof" }).click();
  await p.waitForURL(orderUrl, { timeout: 20000 });
  await p.getByRole("heading", { name: "Proof v2" }).waitFor();
  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Approve v2" }).click();
  await p.getByRole("heading", { name: "Proof v2, approved" }).waitFor();
  check("proof versions and approval work", true);
  const [dl] = await Promise.all([
    p.waitForEvent("download"),
    p.getByRole("link", { name: "Download invoice" }).click(),
  ]);
  check("invoice downloads", /PW-\d+_invoice\.pdf/.test(dl.suggestedFilename()));
  await p.goto(`${BASE}/account`);
  await p.waitForLoadState("networkidle");
  await shot(p, "account", true);
  await p.getByRole("button", { name: "Reorder" }).first().click();
  await p.waitForURL(/checkout\/test/);
  check("one-click reorder", true);
  await p.goto(`${BASE}/admin`);
  check(
    "customers cannot open the production console",
    await p.getByText("We could not find that page").isVisible(),
  );
};
const bibs = async () => {
  const p = await open();
  await p.goto(`${BASE}/p/race-bibs`);
  await p.waitForLoadState("networkidle");
  await shot(p, "product", true);
  await p.getByRole("link", { name: "Design it now" }).click();
  await p.getByTestId("canvas").waitFor();
  await p.getByRole("tab", { name: "Data file" }).click();
  const csv =
    "number,name\n" +
    Array.from(
      { length: 12 },
      (_, i) => `${i + 1},${["Priya Raman", "Anne-Marie Featherstonehaugh-Smythe"][i % 2]}`,
    ).join("\n");
  await p
    .locator("input[accept*=csv]")
    .setInputFiles({ name: "bad.csv", mimeType: "text/csv", buffer: Buffer.from("bib,name\n1,A") });
  await p.getByText("Missing column: number").waitFor();
  await p
    .locator("input[accept*=csv]")
    .setInputFiles({ name: "runners.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await p.getByText("12 rows checked").waitFor();
  await p.getByRole("button", { name: "Next row" }).click();
  check("CSV rows preview in the studio", await p.getByText("Row 2 of 12").isVisible());
  await shot(p, "studio-csv");
};
const mobile = async () => {
  const p = await open(devices["iPhone 13"]),
    bad = [];
  for (const [n, u] of [
    ["home", "/"],
    ["division", "/products/labels-stickers"],
    ["product", "/p/stamps"],
    ["gallery", "/gallery"],
    ["studio", "/studio/mtb-boards"],
    ["login", "/login"],
  ]) {
    await p.goto(BASE + u);
    await p.waitForLoadState("networkidle");
    if (!(await fits(p))) bad.push(u);
    await shot(p, `m-${n}`, n !== "studio");
  }
  check("no sideways scrolling on a phone", !bad.length, bad);
};
const console_ = async () => {
  const email = `boss-${run}@example.com`;
  await person(email, { admin: true, name: "Sam Press" });
  const p = await open();
  p.on("dialog", (d) => d.accept("Test"));
  await p.goto(`${BASE}/login`);
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Password").fill(PASSWORD);
  await p.locator("form button").click();
  await p.waitForURL(/\/admin/);
  await p.waitForLoadState("networkidle");
  await shot(p, "admin", true);
  // Only this run's own customer, so another suite running at the same time cannot change the job.
  const o = await until(async () => {
    const { data } = await service()
      .from("orders")
      .select("id, number")
      .eq("customer_email", `browser-${run}@example.com`)
      .eq("files_status", "ready")
      .eq("stage", "production")
      .limit(1);
    return data[0];
  }, 45000);
  await p.getByLabel("Order or customer").fill(o.number);
  await p.getByRole("button", { name: "Filter" }).click();
  await p.getByText("1 job").waitFor();
  await p.getByRole("link", { name: o.number }).click();
  await p.getByRole("link", { name: /Download everything/ }).waitFor();
  await p.waitForLoadState("networkidle");
  await shot(p, "job", true);
  const [d] = await Promise.all([
    p.waitForEvent("download"),
    p.getByRole("link", { name: /Download everything/ }).click(),
  ]);
  check("staff download the bundle", d.suggestedFilename().startsWith(`${o.number}_`));
  await p.getByRole("button", { name: "Mark as completed" }).click();
  await p.getByRole("button", { name: "Archive" }).waitFor();
  check("staff complete a job", true);
  for (const [n, u] of [
    ["reports", "/admin/reports"],
    ["users", "/admin/users"],
    ["products", "/admin/products"],
    ["emails", "/admin/emails"],
  ]) {
    await p.goto(BASE + u);
    await p.waitForLoadState("networkidle");
    await shot(p, `admin-${n}`);
  }
  await p.goto(`${BASE}/admin/products`);
  await p.getByRole("link", { name: "Custom stamps" }).click();
  await p.getByLabel("Job setup").waitFor();
  await shot(p, "admin-product", true);
  await p.getByRole("button", { name: "Save changes" }).click();
  await p.getByText("Saved.").waitFor();
  check("staff edit a product", true);
};
const results = await Promise.allSettled([desktop(), bibs(), mobile(), console_(), looks()]);
results.forEach(
  (r, i) =>
    r.status === "rejected" &&
    check(
      ["customer journey", "CSV journey", "mobile", "production console", "theme and moving row"][
        i
      ],
      false,
      r.reason.message.split("\n").slice(0, 6).join(" | "),
    ),
);
check("no script errors in the browser", !errors.length, [...new Set(errors)].slice(0, 6));
await browser.close();
finish();
