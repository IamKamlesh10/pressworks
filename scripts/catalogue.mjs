/**
 * Source of the starting catalogue. Prints SQL for supabase/migrations/20261222000002_catalogue.sql:
 *   node scripts/catalogue.mjs > supabase/migrations/20261222000002_catalogue.sql
 */
const INK = "#16181a",
  WHITE = "#ffffff";
let n = 0;
const t = (text, cx, cy, w, h, maxPt, minPt, font = "jost-bold", color = INK, o = {}) => ({
  id: `t${++n}`,
  type: "text",
  text,
  cx,
  cy,
  w,
  h,
  maxPt,
  minPt,
  font,
  color,
  align: "center",
  rotation: 0,
  tracking: 0,
  minTracking: -0.04,
  ...o,
});
const s = (shape, cx, cy, w, h, color, rotation = 0) => ({
  id: `s${++n}`,
  type: "shape",
  shape,
  cx,
  cy,
  w,
  h,
  color,
  rotation,
});
const d = (background, ...elements) => ({ background, elements, upload: null });
const SWATCH = {
  clear: "#eaf1f3",
  holo: "#dcd3ee",
  kraft: "#c9a77c",
  correx: "#f4f4f0",
  oak: "#cfa671",
  brass: "#d8b65c",
  steel: "#c4c8ca",
  alu: "#dadcdc",
  birch: "#e6cda2",
  walnut: "#96684a",
  leather: "#c58f5c",
};
const opt = (id, label, multiplier = 1, addPence = 0) => ({
  id,
  label,
  multiplier,
  addPence,
  ...(SWATCH[id] ? { swatch: SWATCH[id] } : {}),
});
const tiers = [
  { min: 100, percent: 10 },
  { min: 250, percent: 18 },
  { min: 500, percent: 26 },
  { min: 1000, percent: 35 },
];
const small = [
  { min: 10, percent: 8 },
  { min: 25, percent: 14 },
  { min: 100, percent: 22 },
];
const range = (a, b) => ({ min: a, max: b });
const print = (o) => ({ cornerMm: 0, holes: null, palette: null, background: true, ...o });

const divisions = [
  [
    "labels-stickers",
    "Labels & stickers",
    "Die-cut stickers and product labels in any size, on vinyl, paper or clear film.",
  ],
  [
    "race-event-numbers",
    "Race & event numbers",
    "Tear-proof bibs, one file per runner, straight from your entry list.",
  ],
  ["mtb-boards", "MTB boards", "Drilled handlebar boards that survive mud, rain and cable ties."],
  ["stamps", "Stamps", "Self-inking and wooden stamps with crisp, laser-cut rubber."],
  [
    "trophies",
    "Trophies",
    "Full-colour acrylic awards and engraved plates, personalised per winner.",
  ],
  [
    "laser-cut",
    "Laser-cut work",
    "Signs, tags and panels cut and engraved from ply, acrylic and leather.",
  ],
];

const products = [
  {
    div: 0,
    slug: "stickers",
    name: "Die-cut stickers",
    summary: "Outdoor stickers cut to a circle, rounded or square edge.",
    spec: {
      longMm: range(25, 300),
      shortMm: range(20, 300),
      stepMm: 1,
      presets: [
        { label: "Round 60", w: 60, h: 60 },
        { label: "Badge 90 × 60", w: 90, h: 60 },
        { label: "Bumper 200 × 70", w: 200, h: 70 },
      ],
      shapes: ["ellipse", "rounded", "rect"],
      materials: [
        opt("vinyl", "White vinyl"),
        opt("clear", "Clear film", 1.25),
        opt("paper", "Matt paper", 0.75),
        opt("holo", "Holographic", 1.7),
      ],
      finishes: [
        opt("gloss", "Gloss laminate"),
        opt("matt", "Matt laminate", 1.05),
        opt("none", "No laminate", 0.88),
      ],
      quantity: { min: 25, max: 10000, default: 100 },
      variableData: false,
    },
    pricing: { setupPence: 600, basePence: 6, areaPencePerCm2: 0.55, variableDataPence: 0, tiers },
    print: print({ bleedMm: 2, safeMm: 2.5, dpi: 300, cornerMm: 5 }),
    templates: [
      [
        "Roastery seal",
        "Food & drink",
        { widthMm: 60, heightMm: 60, shape: "ellipse" },
        d(
          "#1f3a5f",
          s("ellipse", 30, 30, 36, 36, "#f3c14b"),
          t("NORTH\nFOLD", 30, 28, 24, 17, 30, 8, "archivo", "#1f3a5f"),
          t("coffee roasters", 30, 40.5, 20, 4, 9, 4, "jost-bold", "#1f3a5f"),
        ),
        "Round vinyl for a coffee roastery",
      ],
      [
        "Trail sticker",
        "Outdoors",
        { widthMm: 90, heightMm: 60, shape: "rounded" },
        d(
          "#e4572e",
          s("ellipse", 45, 24, 30, 30, "#ffd9a0"),
          s("rect", 45, 38, 78, 14, "#26352c"),
          t("RIDGE LINE", 45, 38, 72, 9, 34, 8, "bebas", "#ffd9a0", { tracking: 0.06 }),
          t("TRAIL CLUB", 45, 51, 60, 5, 12, 5, "jost-bold", WHITE, {
            tracking: 0.2,
            minTracking: 0,
          }),
        ),
        "Laminated bumper badge for a trail club",
      ],
    ],
  },
  {
    div: 0,
    slug: "product-labels",
    name: "Product labels",
    summary: "Jar, bottle and box labels supplied on sheets.",
    spec: {
      longMm: range(30, 250),
      shortMm: range(15, 200),
      stepMm: 1,
      presets: [
        { label: "Jar 90 × 50", w: 90, h: 50 },
        { label: "Bottle 80 × 110", w: 80, h: 110 },
        { label: "Lid 50 × 50", w: 50, h: 50 },
      ],
      shapes: ["rect", "rounded", "ellipse"],
      materials: [
        opt("coated", "Coated paper"),
        opt("kraft", "Brown kraft", 1.1),
        opt("waterproof", "Waterproof poly", 1.35),
      ],
      finishes: [opt("none", "Uncoated"), opt("matt", "Matt varnish", 1.08)],
      quantity: { min: 50, max: 20000, default: 250 },
      variableData: false,
    },
    pricing: { setupPence: 500, basePence: 4, areaPencePerCm2: 0.32, variableDataPence: 0, tiers },
    print: print({ bleedMm: 2, safeMm: 3, dpi: 300, cornerMm: 4 }),
    templates: [
      [
        "Honey jar",
        "Food & drink",
        { widthMm: 90, heightMm: 50, shape: "rect" },
        d(
          "#fbe9b7",
          s("rect", 45, 9, 84, 1, "#8a4b08"),
          t("Orchard Honey", 45, 22, 80, 14, 40, 10, "serif", "#8a4b08"),
          t("RAW & UNFILTERED · 340 g", 45, 36, 76, 5, 11, 5, "jost-bold", "#8a4b08", {
            tracking: 0.08,
            minTracking: 0,
          }),
          s("rect", 45, 42, 84, 1, "#8a4b08"),
        ),
        "Coated jar label for a beekeeper",
      ],
      [
        "Bottle",
        "Food & drink",
        { widthMm: 80, heightMm: 110, shape: "rect" },
        d(
          "#173f35",
          s("rect", 40, 55, 66, 96, "#f2efe6"),
          t("No.\n7", 40, 38, 50, 36, 90, 14, "serif", "#173f35"),
          t("SMALL BATCH", 40, 74, 56, 8, 24, 8, "jost-bold", "#173f35", {
            tracking: 0.1,
            minTracking: 0,
          }),
          t("DRY GIN 70 cl", 40, 86, 50, 6, 14, 6, "jost", "#173f35"),
        ),
        "Waterproof bottle label",
      ],
    ],
  },
  {
    div: 1,
    slug: "race-bibs",
    name: "Race bibs",
    summary: "Tear-proof numbers. Upload the entry list and every runner gets their own file.",
    spec: {
      longMm: range(148, 297),
      shortMm: range(105, 210),
      stepMm: 1,
      presets: [
        { label: "Standard 210 × 180", w: 210, h: 180 },
        { label: "Compact 200 × 150", w: 200, h: 150 },
        { label: "A5 landscape", w: 210, h: 148 },
      ],
      shapes: ["rect"],
      materials: [opt("tyvek", "Tyvek"), opt("polyart", "Polyart 95 µ", 0.92)],
      finishes: [opt("holes", "4 pin holes"), opt("pins", "Holes + safety pins", 1, 12)],
      quantity: { min: 10, max: 5000, default: 100 },
      variableData: true,
    },
    pricing: {
      setupPence: 900,
      basePence: 28,
      areaPencePerCm2: 0.075,
      variableDataPence: 6,
      tiers,
    },
    print: print({ bleedMm: 3, safeMm: 12, dpi: 300, holes: { insetMm: 7, radiusMm: 2.5 } }),
    templates: [
      [
        "Road race",
        "Running",
        { widthMm: 210, heightMm: 180, shape: "rect" },
        d(
          WHITE,
          s("rect", 105, 28, 186, 30, "#0b5fff"),
          t("HARBOUR 10K", 105, 28, 174, 20, 60, 14, "bebas", WHITE, { tracking: 0.06 }),
          t("{{number}}", 105, 92, 184, 78, 330, 60, "archivo", INK),
          t("{{name}}", 105, 152, 184, 20, 54, 14, "jost-bold", "#0b5fff"),
        ),
        "Personalised road-race bib",
        { number: "1042", name: "Priya Raman" },
      ],
      [
        "Night trail",
        "Running",
        { widthMm: 210, heightMm: 180, shape: "rect" },
        d(
          "#14213d",
          t("{{number}}", 105, 74, 184, 92, 360, 60, "bebas", "#fca311"),
          s("rect", 105, 130, 186, 2, "#fca311"),
          t("{{name}}", 105, 144, 184, 20, 48, 14, "jost-bold", WHITE),
          t("NIGHT TRAIL ULTRA", 105, 161, 184, 9, 22, 10, "jost-bold", "#fca311", {
            tracking: 0.14,
            minTracking: 0,
          }),
        ),
        "Reversed-out ultra bib",
        { number: "77", name: "Tom Ashworth" },
      ],
    ],
  },
  {
    div: 2,
    slug: "mtb-boards",
    name: "MTB number boards",
    summary: "Rigid, drilled boards for handlebars, with one file per rider.",
    spec: {
      longMm: range(150, 250),
      shortMm: range(120, 200),
      stepMm: 1,
      presets: [
        { label: "Enduro 180 × 160", w: 180, h: 160 },
        { label: "DH 200 × 180", w: 200, h: 180 },
        { label: "XC 160 × 140", w: 160, h: 140 },
      ],
      shapes: ["rounded"],
      materials: [
        opt("pp", "0.8 mm polyprop"),
        opt("correx", "2 mm Correx", 0.85),
        opt("pc", "1 mm polycarbonate", 1.45),
      ],
      finishes: [opt("drilled", "Drilled"), opt("ties", "Drilled + cable ties", 1, 18)],
      quantity: { min: 10, max: 2000, default: 50 },
      variableData: true,
    },
    pricing: {
      setupPence: 1200,
      basePence: 85,
      areaPencePerCm2: 0.32,
      variableDataPence: 8,
      tiers: [{ min: 50, percent: 8 }, ...tiers.map((x) => ({ ...x, percent: x.percent + 4 }))],
    },
    print: print({
      bleedMm: 3,
      safeMm: 14,
      dpi: 300,
      cornerMm: 14,
      holes: { insetMm: 9, radiusMm: 3 },
    }),
    templates: [
      [
        "Enduro",
        "Mountain bike",
        { widthMm: 180, heightMm: 160, shape: "rounded" },
        d(
          "#ffd400",
          s("rect", 90, 27, 116, 20, INK),
          t("BLACK FELL ENDURO", 90, 27, 108, 13, 40, 12, "bebas", "#ffd400", { tracking: 0.05 }),
          t("{{number}}", 90, 83, 150, 78, 330, 60, "archivo", INK),
          t("{{name}}", 90, 136, 112, 14, 34, 11, "jost-bold", INK),
        ),
        "Polyprop enduro board",
        { number: "218", name: "Jess Holloway" },
      ],
      [
        "Downhill",
        "Mountain bike",
        { widthMm: 200, heightMm: 180, shape: "rounded" },
        d(
          "#d62839",
          t("{{number}}", 100, 82, 170, 100, 380, 60, "bebas", WHITE),
          s("rect", 100, 152, 130, 20, WHITE),
          t("{{name}}", 100, 152, 122, 13, 34, 11, "jost-bold", "#d62839"),
        ),
        "Downhill board, elite category",
        { number: "7", name: "Owen Pryce" },
      ],
    ],
  },
  {
    div: 3,
    slug: "stamps",
    name: "Custom stamps",
    summary: "Return addresses, logos and loyalty stamps in one crisp ink.",
    spec: {
      longMm: range(15, 100),
      shortMm: range(10, 60),
      stepMm: 1,
      presets: [
        { label: "Address 58 × 22", w: 58, h: 22 },
        { label: "Round 40", w: 40, h: 40 },
        { label: "Logo 60 × 40", w: 60, h: 40 },
      ],
      shapes: ["rect", "ellipse"],
      materials: [
        opt("self-inking", "Self-inking body"),
        opt("wood", "Wooden handle", 0.9),
        opt("pre-inked", "Pre-inked flash", 1.3, 300),
      ],
      finishes: [opt("black", "Black pad"), opt("spare", "Black pad + spare", 1, 450)],
      quantity: { min: 1, max: 200, default: 1 },
      variableData: false,
    },
    pricing: {
      setupPence: 350,
      basePence: 1150,
      areaPencePerCm2: 22,
      variableDataPence: 0,
      tiers: small,
    },
    print: print({ bleedMm: 0, safeMm: 1, dpi: 600, palette: ["#000000"], background: false }),
    templates: [
      [
        "Return address",
        "Office",
        { widthMm: 58, heightMm: 22, shape: "rect" },
        d(
          null,
          t("Marlow & Finch", 29, 6, 54, 6, 16, 6, "serif", "#000000"),
          t("12 Tanner's Yard\nBristol BS1 6QA", 29, 14.8, 54, 9, 11, 5, "jost", "#000000"),
        ),
        "Self-inking address stamp",
      ],
      [
        "Handmade mark",
        "Makers",
        { widthMm: 40, heightMm: 40, shape: "ellipse" },
        d(
          null,
          t("MADE\nBY HAND", 20, 18, 27, 14, 24, 6, "archivo", "#000000"),
          s("rect", 20, 27.5, 18, 0.7, "#000000"),
          t("in Leeds", 20, 31, 16, 4, 11, 5, "serif", "#000000"),
        ),
        "Round maker's mark",
      ],
    ],
  },
  {
    div: 4,
    slug: "acrylic-awards",
    name: "Acrylic awards",
    summary: "Free-standing awards printed in full colour, personalised per winner.",
    spec: {
      longMm: range(100, 300),
      shortMm: range(70, 200),
      stepMm: 1,
      presets: [
        { label: "Classic 100 × 150", w: 100, h: 150 },
        { label: "Large 130 × 200", w: 130, h: 200 },
        { label: "Wide 180 × 120", w: 180, h: 120 },
      ],
      shapes: ["rounded", "rect"],
      materials: [
        opt("a10", "10 mm acrylic"),
        opt("a15", "15 mm acrylic", 1.35),
        opt("oak", "Oak veneer", 1.2),
      ],
      finishes: [opt("base", "Slot-in base"), opt("box", "Base + gift box", 1, 350)],
      quantity: { min: 1, max: 500, default: 3 },
      variableData: true,
    },
    pricing: {
      setupPence: 800,
      basePence: 750,
      areaPencePerCm2: 5.2,
      variableDataPence: 60,
      tiers: small,
    },
    print: print({ bleedMm: 2, safeMm: 6, dpi: 300, cornerMm: 8 }),
    templates: [
      [
        "Winner",
        "Awards",
        { widthMm: 100, heightMm: 150, shape: "rounded" },
        d(
          "#5b2a86",
          s("ellipse", 50, 46, 60, 60, "#ffc857"),
          t("{{place}}", 50, 46, 44, 32, 130, 24, "archivo", "#5b2a86"),
          t("{{name}}", 50, 98, 86, 14, 34, 10, "jost-bold", WHITE),
          t("{{event}}", 50, 118, 86, 10, 20, 8, "jost", "#ffc857"),
        ),
        "Full-colour acrylic award",
        { place: "1st", name: "Amara Osei", event: "Regional Finals 2026" },
      ],
    ],
  },
  {
    div: 4,
    slug: "engraved-plates",
    name: "Engraved plates",
    summary: "Brass and steel plates for cups, shields and plinths.",
    spec: {
      longMm: range(30, 150),
      shortMm: range(10, 100),
      stepMm: 1,
      presets: [
        { label: "Cup 60 × 20", w: 60, h: 20 },
        { label: "Shield 80 × 40", w: 80, h: 40 },
      ],
      shapes: ["rect", "rounded"],
      materials: [
        opt("brass", "Brass"),
        opt("steel", "Brushed steel", 1.1),
        opt("alu", "Anodised aluminium", 0.85),
      ],
      finishes: [opt("adhesive", "Self-adhesive"), opt("screws", "Drilled + screws", 1, 60)],
      quantity: { min: 1, max: 1000, default: 5 },
      variableData: true,
    },
    pricing: {
      setupPence: 500,
      basePence: 380,
      areaPencePerCm2: 9,
      variableDataPence: 40,
      tiers: small,
    },
    print: print({
      bleedMm: 0,
      safeMm: 2,
      dpi: 600,
      cornerMm: 3,
      palette: ["#000000"],
      background: false,
    }),
    templates: [
      [
        "Cup plate",
        "Awards",
        { widthMm: 60, heightMm: 20, shape: "rect" },
        d(
          null,
          t("{{name}}", 30, 7, 54, 7, 20, 6, "serif", "#000000"),
          t("{{title}}", 30, 14.5, 54, 4, 9, 5, "jost", "#000000"),
        ),
        "Brass cup plate",
        { name: "Beatrice Lang", title: "Captain's Cup 2026" },
      ],
    ],
  },
  {
    div: 5,
    slug: "laser-signs",
    name: "Laser-cut signs & tags",
    summary: "Cut to shape and engraved, from key tags to door signs.",
    spec: {
      longMm: range(30, 600),
      shortMm: range(20, 400),
      stepMm: 1,
      presets: [
        { label: "Door sign 200 × 100", w: 200, h: 100 },
        { label: "Tag 80 × 40", w: 80, h: 40 },
        { label: "Round 150", w: 150, h: 150 },
      ],
      shapes: ["rounded", "rect", "ellipse"],
      materials: [
        opt("birch", "3 mm birch ply"),
        opt("walnut", "4 mm walnut", 1.6),
        opt("acrylic", "3 mm white acrylic", 1.25),
        opt("leather", "Veg-tan leather", 1.9),
      ],
      finishes: [opt("raw", "Sanded"), opt("oiled", "Oiled", 1.12)],
      quantity: { min: 1, max: 1000, default: 5 },
      variableData: true,
    },
    pricing: {
      setupPence: 700,
      basePence: 220,
      areaPencePerCm2: 3.1,
      variableDataPence: 30,
      tiers: small,
    },
    print: print({
      bleedMm: 0,
      safeMm: 4,
      dpi: 300,
      cornerMm: 10,
      palette: ["#000000"],
      background: false,
    }),
    templates: [
      [
        "Workshop door",
        "Signs",
        { widthMm: 200, heightMm: 100, shape: "rounded" },
        d(
          null,
          t("WORKSHOP", 100, 42, 180, 34, 130, 24, "bebas", "#000000", { tracking: 0.04 }),
          s("rect", 100, 64, 120, 1.2, "#000000"),
          t("please knock, tools running", 100, 76, 150, 11, 26, 10, "serif", "#000000"),
        ),
        "Engraved birch door sign",
      ],
      [
        "Luggage tag",
        "Tags",
        { widthMm: 80, heightMm: 40, shape: "rounded" },
        d(
          null,
          t("{{name}}", 40, 16, 68, 13, 34, 9, "jost-bold", "#000000"),
          t("{{phone}}", 40, 29, 68, 6, 14, 7, "mono", "#000000"),
        ),
        "Personalised leather tag",
        { name: "S. Iyer", phone: "01632 960 118" },
      ],
    ],
  },
];

const q = (v) =>
  typeof v === "string"
    ? `'${v.replace(/'/g, "''")}'`
    : v == null
      ? "null"
      : `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
console.log("-- Generated by scripts/catalogue.mjs. Starting divisions, products and templates.\n");
divisions.forEach(([slug, name, summary], i) =>
  console.log(
    `insert into public.divisions (slug, name, summary, position) values (${q(slug)}, ${q(name)}, ${q(summary)}, ${i});`,
  ),
);
products.forEach((p, i) => {
  console.log(
    `\ninsert into public.products (division_id, slug, name, summary, spec, pricing, print, position) select id, ${q(p.slug)}, ${q(p.name)}, ${q(p.summary)}, ${q(p.spec)}, ${q(p.pricing)}, ${q(p.print)}, ${i} from public.divisions where slug = ${q(divisions[p.div][0])};`,
  );
  p.templates.forEach(([name, group, config, design, caption, sample], j) =>
    console.log(
      `insert into public.templates (product_id, name, group_name, config, design, sample, in_gallery, caption, position) select id, ${q(name)}, ${q(group)}, ${q(config)}, ${q(design)}, ${q(sample)}, true, ${q(caption)}, ${j} from public.products where slug = ${q(p.slug)};`,
    ),
  );
});
