"use client";
/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { loadFonts, FONTS, type FontSet } from "@/core/design/fonts";
import { constrain, isInside, rotate } from "@/core/design/geometry";
import { validateConfig } from "@/core/orders/pricing";
import {
  areaOf,
  buildScene,
  outline,
  pathData,
  placeholders,
  resizeDesign,
  substrateOf,
} from "@/core/design/scene";
import { scoreDesign, type PixelSizes } from "@/core/design/score";
import {
  designSchema,
  FONT_IDS,
  type Config,
  type Design,
  type Element,
  type FontId,
  type Product,
  type Row,
} from "@/core/types";
import { api, ApiError, uploadAsset } from "@/lib/api-client";
import { ConfigFields, PriceBox } from "@/components/studio/configurator";

export interface StudioTemplate {
  id: string;
  name: string;
  group: string;
  config: Pick<Config, "widthMm" | "heightMm" | "shape">;
  design: Design;
  sample: Row | null;
}
export interface CsvData {
  name: string;
  text: string;
  rows: Row[];
}
export interface Draft {
  config: Config;
  design: Design;
  csv: CsvData | null;
  pixels: PixelSizes;
}
export const draftKey = (slug: string) => `pressworks-draft-${slug}`;
interface Props {
  product: Product;
  templates: StudioTemplate[];
  signedIn: boolean;
  isAdmin: boolean;
  initialConfig: Config;
  initialDesign: Design | null;
  initialSample: Row | null;
  pixels?: PixelSizes;
  saved?: { id: string; name: string };
  resume: boolean;
  startUpload: boolean;
  /** Set when revising the artwork of an existing order: size and data are fixed. */
  revise?: {
    orderId: string;
    number: string;
    back: string;
    note: string | null;
    rows: Row[] | null;
  };
}
const EMPTY: Design = { background: null, elements: [], upload: null };
const uid = () => Math.random().toString(36).slice(2, 10);
const COLOURS = [
  "#16181a",
  "#ffffff",
  "#d0321a",
  "#f3a712",
  "#ffd400",
  "#1d6b45",
  "#0b5fff",
  "#14213d",
  "#5b2a86",
];
type Drag = {
  mode: "move" | "size" | "turn";
  id: string;
  start: { x: number; y: number };
  el: Element;
};

let fontCache: Promise<FontSet> | null = null;
const browserFonts = () =>
  (fontCache ??= loadFonts(async (f) => {
    const r = await fetch(`/fonts/${f}`);
    if (!r.ok) throw new Error("font");
    return r.arrayBuffer();
  }).catch((e) => {
    fontCache = null;
    throw e;
  }));

export function Studio(props: Props) {
  const { product: p, templates, revise } = props,
    router = useRouter();
  const [fonts, setFonts] = useState<FontSet | null>(null),
    [fontError, setFontError] = useState(false);
  const [config, setConfig] = useState<Config>(props.initialConfig),
    [design, setDesign] = useState<Design>(props.initialDesign ?? EMPTY);
  const [csv, setCsv] = useState<CsvData | null>(
      revise?.rows ? { name: "Order data", text: "", rows: revise.rows } : null,
    ),
    [rowIndex, setRowIndex] = useState(0),
    [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [sel, setSel] = useState<string | null>(null),
    [proof, setProof] = useState(false),
    [pixels, setPixels] = useState<PixelSizes>(props.pixels ?? {});
  const [tab, setTab] = useState<"design" | "size" | "data" | "upload">(
    props.startUpload ? "upload" : "design",
  );
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null),
    [busy, setBusy] = useState<string | null>(null);
  const [saved, setSaved] = useState(props.saved ?? null),
    [preview, setPreview] = useState<{ image: string; notes: string[] } | null>(null),
    [ready, setReady] = useState(false);
  const past = useRef<Design[]>([]),
    future = useRef<Design[]>([]),
    svg = useRef<SVGSVGElement>(null),
    drag = useRef<Drag | null>(null),
    lastGood = useRef(props.initialConfig);
  const [, bump] = useState(0);

  useEffect(() => {
    browserFonts().then(setFonts, () => setFontError(true));
  }, []);
  // A draft survives signing in, closing the tab, or going back from checkout.
  useEffect(() => {
    if (props.resume && !revise)
      try {
        const raw = localStorage.getItem(draftKey(p.slug));
        if (raw) {
          const d = JSON.parse(raw) as Draft,
            ok = designSchema.safeParse(d.design);
          if (
            ok.success &&
            !validateConfig(p.spec, {
              ...d.config,
              quantity: d.csv?.rows.length ?? d.config.quantity,
            }).length
          ) {
            setConfig(d.config);
            lastGood.current = d.config;
            setDesign(ok.data);
            setCsv(d.csv);
            setPixels(d.pixels ?? {});
          }
        }
      } catch {}
    setReady(true);
  }, [p, props.resume, revise]);
  useEffect(() => {
    if (!ready || revise) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(
          draftKey(p.slug),
          JSON.stringify({ config, design, csv, pixels } satisfies Draft),
        );
      } catch {}
    }, 300);
    return () => clearTimeout(t);
  }, [ready, config, design, csv, pixels, p.slug, revise]);

  const configErrors = validateConfig(
    p.spec,
    csv
      ? { ...config, variableData: false, quantity: revise ? config.quantity : csv.rows.length }
      : config,
  );
  const shown = configErrors.length ? lastGood.current : config; // keep drawing the last valid sheet while a number is half typed
  const area = useMemo(() => areaOf(shown, p.print), [shown, p.print]),
    W = shown.widthMm,
    H = shown.heightMm,
    bleed = p.print.bleedMm,
    unit = Math.max(W, H) / 100;
  const keys = useMemo(() => placeholders(design), [design]);
  const sample = useMemo<Row | undefined>(() => {
    if (!keys.length) return undefined;
    if (csv) return csv.rows[Math.min(rowIndex, csv.rows.length - 1)];
    const s = props.initialSample ?? {};
    return Object.fromEntries(keys.map((k) => [k, s[k] ?? (/num|no\.?$/.test(k) ? "101" : k)]));
  }, [keys, csv, rowIndex, props.initialSample]);
  const scene = useMemo(
    () => (fonts ? buildScene(fonts, design, shown, p, sample) : null),
    [fonts, design, shown, p, sample],
  );
  const score = useMemo(
    () => (scene ? scoreDesign(design, scene, p.print.dpi, pixels) : null),
    [scene, design, p, pixels],
  );
  const selected = design.elements.find((e) => e.id === sel) ?? null,
    palette = p.print.palette ?? COLOURS;

  const commit = useCallback(
    (next: Design | ((d: Design) => Design)) =>
      setDesign((d) => {
        past.current = [...past.current.slice(-60), d];
        future.current = [];
        return typeof next === "function" ? next(d) : next;
      }),
    [],
  );
  const change = (id: string, f: (e: Element) => Element) =>
    commit((d) => ({
      ...d,
      elements: d.elements.map((e) => (e.id === id ? constrain(f(e), area) : e)),
    }));
  const undo = () => {
    const d = past.current.pop();
    if (d) {
      future.current.push(design);
      setDesign(d);
      bump((n) => n + 1);
    }
  };
  const redo = () => {
    const d = future.current.pop();
    if (d) {
      past.current.push(design);
      setDesign(d);
      bump((n) => n + 1);
    }
  };
  const remove = (id: string) => {
    commit((d) => ({ ...d, elements: d.elements.filter((e) => e.id !== id) }));
    setSel(null);
  };
  const add = (e: Element) => {
    commit((d) => ({ ...d, upload: null, elements: [...d.elements, constrain(e, area)] }));
    setSel(e.id);
    setProof(false);
  };
  const updateConfig = (c: Config) => {
    const errs = validateConfig(p.spec, csv ? { ...c, quantity: csv.rows.length } : c);
    if (!errs.length) {
      const from = lastGood.current;
      if (
        (from.widthMm !== c.widthMm || from.heightMm !== c.heightMm || from.shape !== c.shape) &&
        design.elements.length
      )
        commit((d) => resizeDesign(d, { w: from.widthMm, h: from.heightMm }, areaOf(c, p.print)));
      lastGood.current = c;
    }
    setConfig(c);
    setPreview(null);
  };
  const useTemplate = (t: StudioTemplate) => {
    if (
      design.elements.length &&
      !window.confirm("Replace the current artwork with this template? You can undo this.")
    )
      return;
    commit(
      resizeDesign(structuredClone(t.design), { w: t.config.widthMm, h: t.config.heightMm }, area),
    );
    setSel(null);
  };

  const point = (e: React.PointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse(),
      q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: q.x, y: q.y };
  };
  const begin = (e: React.PointerEvent, mode: Drag["mode"], el: Element) => {
    e.stopPropagation();
    e.preventDefault();
    svg.current!.setPointerCapture(e.pointerId);
    drag.current = { mode, id: el.id, start: point(e), el };
    past.current = [...past.current.slice(-60), design];
    future.current = [];
    setSel(el.id);
  };
  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const q = point(e),
      o = g.el;
    setDesign((d) => ({
      ...d,
      elements: d.elements.map((x) => {
        if (x.id !== g.id) return x;
        if (g.mode === "move")
          return constrain({ ...o, cx: o.cx + q.x - g.start.x, cy: o.cy + q.y - g.start.y }, area);
        if (g.mode === "turn") {
          const a = (Math.atan2(q.y - o.cy, q.x - o.cx) * 180) / Math.PI + 90,
            near = Math.round(a / 45) * 45;
          return constrain(
            { ...o, rotation: ((Math.round(Math.abs(a - near) < 4 ? near : a) % 360) + 360) % 360 },
            area,
          );
        }
        // Resize from the bottom-right handle with the opposite corner fixed. A step that would leave the print area is ignored.
        const c = { x: o.cx, y: o.cy },
          fixed = rotate({ x: o.cx - o.w / 2, y: o.cy - o.h / 2 }, c, o.rotation),
          local = rotate(q, fixed, -o.rotation);
        let w = Math.max(unit * 2, local.x - fixed.x),
          h = Math.max(unit * 1.5, local.y - fixed.y);
        if (o.type === "image") {
          const k = Math.max(w / o.w, h / o.h);
          w = o.w * k;
          h = o.h * k;
        }
        const mid = rotate({ x: fixed.x + w / 2, y: fixed.y + h / 2 }, fixed, o.rotation),
          next = { ...o, w, h, cx: mid.x, cy: mid.y };
        if (next.type === "text" && o.type === "text")
          next.maxPt = Math.min(2000, Math.max(o.minPt, o.maxPt * (h / o.h)));
        return isInside(next, area) ? next : x;
      }),
    }));
  };
  const end = () => {
    drag.current = null;
  };
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      return e.shiftKey ? redo() : undo();
    }
    if (!selected) return;
    const s = e.shiftKey ? 5 : 1,
      by = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (by) {
      e.preventDefault();
      change(selected.id, (x) => ({ ...x, cx: x.cx + by[0], cy: x.cy + by[1] }));
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove(selected.id);
    } else if (e.key === "Escape") setSel(null);
  };

  const run = async (label: string, f: () => Promise<void>) => {
    setBusy(label);
    setMsg(null);
    try {
      await f();
    } catch (e) {
      const d =
        e instanceof ApiError && Array.isArray(e.details)
          ? (e.details as string[]).slice(0, 4)
          : [];
      setMsg({ kind: "error", text: d.length > 1 ? d.join(" ") : (e as Error).message });
    } finally {
      setBusy(null);
    }
  };
  const needAccount = () => {
    if (props.signedIn) return false;
    setMsg({
      kind: "error",
      text: "Sign in or create an account to upload files. Your design is kept.",
    });
    return true;
  };
  const addLogo = (f?: File) =>
    f &&
    !needAccount() &&
    run("logo", async () => {
      if (/\.(pdf|ai)$/i.test(f.name))
        throw new Error(
          "Logos can be PNG, JPG or SVG. To use a PDF or AI file as the whole artwork, open Upload artwork.",
        );
      const a = await uploadAsset(f, revise?.orderId);
      setPixels((x) => ({ ...x, [a.id]: { width: a.width!, height: a.height! } }));
      const k = Math.min((W * 0.4) / a.width!, (H * 0.4) / a.height!);
      add({
        id: uid(),
        type: "image",
        assetId: a.id,
        cx: W / 2,
        cy: H / 2,
        w: a.width! * k,
        h: a.height! * k,
        rotation: 0,
      });
    });
  const showPreview = useCallback(
    async (d: Design, c: Config) => {
      setPreview(await api("/preview", { product: p.slug, config: c, design: d }));
    },
    [p.slug],
  );
  const uploadWhole = (f?: File) =>
    f &&
    !needAccount() &&
    run("upload", async () => {
      const a = await uploadAsset(f, revise?.orderId),
        d: Design = { background: null, elements: [], upload: { assetId: a.id, name: a.name } };
      if (a.width) setPixels((x) => ({ ...x, [a.id]: { width: a.width!, height: a.height! } }));
      setCsv(revise?.rows ? csv : null);
      commit(d);
      setSel(null);
      if (!revise || props.isAdmin === false) await showPreview(d, shown);
    });
  const loadCsv = (f?: File) =>
    f &&
    run("csv", async () => {
      if (f.size > 1_000_000)
        throw new Error("The data file is too large. Files can be up to 1 MB.");
      const text = await f.text(),
        r = await api<{ rows: Row[]; errors: string[] }>("/csv", {
          product: p.slug,
          config: shown,
          design,
          csv: text,
        });
      setCsvErrors(r.errors);
      setRowIndex(0);
      if (r.errors.length) {
        setCsv(null);
        return;
      }
      if (r.rows.length < p.spec.quantity.min) {
        setCsv(null);
        setCsvErrors([
          `The file has ${r.rows.length} rows. The minimum order is ${p.spec.quantity.min}.`,
        ]);
        return;
      }
      setCsv({ name: f.name, text, rows: r.rows });
      setMsg({ kind: "ok", text: `${r.rows.length} rows checked. All of them fit.` });
    });
  const save = () => {
    if (!props.signedIn) {
      setMsg({
        kind: "error",
        text: "Sign in to save designs to your account. This one is kept in this browser meanwhile.",
      });
      return;
    }
    const name = window.prompt("Name this design", saved?.name ?? p.name);
    if (!name) return;
    void run("save", async () => {
      const r = await api<{ id: string; score: number }>("/designs", {
        id: saved?.id,
        productId: p.id,
        name,
        config: csv ? { ...shown, quantity: csv.rows.length } : shown,
        design,
      });
      setSaved({ id: r.id, name });
      setMsg({ kind: "ok", text: "Design saved to your account." });
    });
  };
  const saveTemplate = () => {
    const name = window.prompt("Template name");
    if (name)
      void run("template", async () => {
        await api("/admin/templates", { productId: p.id, name, config: shown, design });
        setMsg({ kind: "ok", text: "Template published. Customers can use it now." });
      });
  };
  const submit = () => {
    if (revise) {
      const note = window.prompt("Add a note about this version (optional)", "") ?? "";
      return void run("submit", async () => {
        await api(`/orders/${revise.orderId}/proofs`, { design, note: note || null });
        router.push(revise.back);
        router.refresh();
      });
    }
    if (keys.length && !csv) {
      setTab("data");
      setMsg({
        kind: "error",
        text: "This design has data fields. Upload a CSV, or replace them with fixed text.",
      });
      return;
    }
    try {
      localStorage.setItem(
        draftKey(p.slug),
        JSON.stringify({ config, design, csv, pixels } satisfies Draft),
      );
    } catch {
      setMsg({
        kind: "error",
        text: "This browser is blocking storage, so we cannot carry your design to checkout.",
      });
      return;
    }
    router.push(`/checkout/${p.slug}`);
  };
  const blocked = configErrors.length > 0 || !scene || scene.issues.length > 0;
  const price = csv ? { ...config, quantity: csv.rows.length, variableData: true } : config;
  const trim = pathData(outline(shown.shape, W / 2, H / 2, W, H, 0, p.print.cornerMm)),
    s = p.print.safeMm,
    safe = pathData(
      outline(shown.shape === "ellipse" ? "ellipse" : "rect", W / 2, H / 2, W - 2 * s, H - 2 * s),
    );
  const pad = Math.max(bleed, 0) + unit * 8,
    tabs = [
      ["design", "Design"],
      ...(revise ? [] : [["size", "Size and options"]]),
      ...(p.spec.variableData && !revise ? [["data", "Data file"]] : []),
      ["upload", "Upload artwork"],
    ] as [typeof tab, string][];

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_400px]">
      <section
        aria-label="Artwork"
        className="flex min-w-0 flex-col bg-tint lg:sticky lg:top-0 lg:h-dvh"
      >
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-sheet px-4 py-2">
          <h1 className="mr-auto text-xl">{revise ? `Artwork for ${revise.number}` : p.name}</h1>
          <button
            type="button"
            className="btn btn-sm"
            onClick={undo}
            disabled={!past.current.length}
          >
            Undo
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={redo}
            disabled={!future.current.length}
          >
            Redo
          </button>
          <button
            type="button"
            className={`btn btn-sm ${proof ? "bg-ink text-white" : ""}`}
            aria-pressed={proof}
            onClick={() => {
              setProof(!proof);
              setSel(null);
            }}
          >
            {proof ? "Back to editing" : "Proof view"}
          </button>
        </div>
        <div className="relative grid min-h-[46dvh] flex-1 place-items-center overflow-hidden p-2 sm:p-6">
          {design.upload ? (
            preview ? (
              <img
                src={preview.image}
                alt="Proof of your uploaded artwork"
                className="art max-h-[70dvh] max-w-full"
              />
            ) : (
              <div className="max-w-sm text-center">
                <p className="font-semibold">{design.upload.name}</p>
                <p className="mb-4 text-muted">
                  {busy === "upload" ? "Checking and rendering your file…" : "Uploaded artwork"}
                </p>
                {busy !== "upload" && !(revise && props.isAdmin) && (
                  <button
                    type="button"
                    className="btn"
                    disabled={!!busy || configErrors.length > 0}
                    onClick={() => run("preview", () => showPreview(design, shown))}
                  >
                    {busy === "preview" ? "Rendering…" : "Show preview"}
                  </button>
                )}
              </div>
            )
          ) : fontError ? (
            <div className="text-center">
              <p className="mb-3">The typefaces did not load.</p>
              <button
                className="btn"
                onClick={() => {
                  setFontError(false);
                  browserFonts().then(setFonts, () => setFontError(true));
                }}
              >
                Try again
              </button>
            </div>
          ) : !scene ? (
            <p className="text-muted">Loading typefaces…</p>
          ) : (
            <svg
              ref={svg}
              data-testid="canvas"
              viewBox={`${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}`}
              className="h-full max-h-[76dvh] w-full select-none outline-offset-0"
              style={{ touchAction: sel ? "none" : "pan-y" }}
              tabIndex={0}
              role="application"
              aria-label="Artwork canvas. Select an item, then use the arrow keys to move it."
              onPointerMove={onMove}
              onPointerUp={end}
              onPointerCancel={end}
              onPointerDown={() => setSel(null)}
              onKeyDown={onKey}
            >
              <defs>
                <clipPath id="trimclip">
                  <path d={trim} />
                </clipPath>
              </defs>
              {!proof && bleed > 0 && (
                <rect
                  x={-bleed}
                  y={-bleed}
                  width={W + 2 * bleed}
                  height={H + 2 * bleed}
                  fill={design.background ?? "#fff"}
                  opacity={0.45}
                />
              )}
              <path d={trim} fill={substrateOf(p, shown.material)} />
              <g clipPath="url(#trimclip)">
                {scene.nodes.map((n, i) =>
                  n.kind === "path" ? (
                    <path key={i} d={pathData(n.cmds)} fill={n.fill} />
                  ) : (
                    <image
                      key={i}
                      href={`/api/v1/assets/${n.assetId}`}
                      x={n.cx - n.w / 2}
                      y={n.cy - n.h / 2}
                      width={n.w}
                      height={n.h}
                      transform={`rotate(${n.rotation} ${n.cx} ${n.cy})`}
                    />
                  ),
                )}
              </g>
              {p.print.holes &&
                [0, 1, 2, 3].map((i) => (
                  <circle
                    key={i}
                    cx={i % 2 ? W - p.print.holes!.insetMm : p.print.holes!.insetMm}
                    cy={i > 1 ? H - p.print.holes!.insetMm : p.print.holes!.insetMm}
                    r={p.print.holes!.radiusMm}
                    fill="#dfe4e2"
                    stroke="#565b5c"
                    strokeWidth={unit * 0.15}
                  />
                ))}
              <path d={trim} fill="none" stroke="#16181a" strokeWidth={unit * 0.15} />
              {!proof && (
                <path
                  d={safe}
                  fill="none"
                  stroke="#d0321a"
                  strokeWidth={unit * 0.2}
                  strokeDasharray={`${unit} ${unit}`}
                  pointerEvents="none"
                />
              )}
              {!proof &&
                design.elements.map((e) => {
                  const on = e.id === sel,
                    bad = scene.issues.some((x) => x.elementId === e.id);
                  return (
                    <g key={e.id} transform={`rotate(${e.rotation} ${e.cx} ${e.cy})`}>
                      <rect
                        data-element={e.id}
                        x={e.cx - e.w / 2}
                        y={e.cy - e.h / 2}
                        width={e.w}
                        height={e.h}
                        fill="transparent"
                        stroke={on ? "#0b5fff" : bad ? "#d0321a" : "none"}
                        strokeWidth={unit * (on ? 0.35 : 0.3)}
                        style={{ cursor: "move", touchAction: "none" }}
                        onPointerDown={(ev) => begin(ev, "move", e)}
                      />
                      {on && (
                        <>
                          <line
                            x1={e.cx}
                            y1={e.cy - e.h / 2}
                            x2={e.cx}
                            y2={e.cy - e.h / 2 - unit * 4}
                            stroke="#0b5fff"
                            strokeWidth={unit * 0.3}
                          />
                          <circle
                            data-handle="turn"
                            cx={e.cx}
                            cy={e.cy - e.h / 2 - unit * 4}
                            r={unit * 1.7}
                            fill="#fff"
                            stroke="#0b5fff"
                            strokeWidth={unit * 0.35}
                            style={{ cursor: "grab", touchAction: "none" }}
                            onPointerDown={(ev) => begin(ev, "turn", e)}
                          />
                          <rect
                            data-handle="size"
                            x={e.cx + e.w / 2 - unit * 1.6}
                            y={e.cy + e.h / 2 - unit * 1.6}
                            width={unit * 3.2}
                            height={unit * 3.2}
                            fill="#fff"
                            stroke="#0b5fff"
                            strokeWidth={unit * 0.35}
                            style={{ cursor: "nwse-resize", touchAction: "none" }}
                            onPointerDown={(ev) => begin(ev, "size", e)}
                          />
                        </>
                      )}
                    </g>
                  );
                })}
            </svg>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line bg-sheet px-4 py-2 text-sm">
          <span className="tabular-nums">
            {W} × {H} mm
          </span>
          {!proof && !design.upload && (
            <span className="flex items-center gap-2">
              <span aria-hidden className="w-6 border-t-2 border-dashed border-accent" /> Print
              area. Items stay inside it.
            </span>
          )}
          {csv && keys.length > 0 && (
            <span className="ml-auto flex items-center gap-2">
              <button
                type="button"
                className="btn btn-sm"
                aria-label="Previous row"
                onClick={() => setRowIndex((i) => (i - 1 + csv.rows.length) % csv.rows.length)}
              >
                ‹
              </button>
              <span className="tabular-nums">
                Row {rowIndex + 1} of {csv.rows.length}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                aria-label="Next row"
                onClick={() => setRowIndex((i) => (i + 1) % csv.rows.length)}
              >
                ›
              </button>
            </span>
          )}
        </div>
      </section>

      <aside className="flex min-w-0 flex-col border-line bg-sheet lg:border-l">
        {revise?.note && (
          <div className="border-b border-line bg-white p-4">
            <p className="text-sm font-semibold">Changes requested</p>
            <p>{revise.note}</p>
          </div>
        )}
        <div
          role="tablist"
          aria-label="Tools"
          className="flex overflow-x-auto border-b border-line"
        >
          {tabs.map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              className={`min-h-12 flex-1 whitespace-nowrap border-b-2 px-3 text-sm font-semibold ${tab === k ? "border-accent" : "border-transparent text-muted hover:text-ink"}`}
              onClick={() => setTab(k)}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="grid flex-1 content-start gap-6 p-5" role="tabpanel">
          {tab === "design" &&
            (design.upload ? (
              <div>
                <p className="mb-3">
                  You are using an uploaded file, <strong>{design.upload.name}</strong>.
                </p>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    commit(EMPTY);
                    setPreview(null);
                  }}
                >
                  Design from scratch instead
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      add({
                        id: uid(),
                        type: "text",
                        text: "Your text",
                        cx: W / 2,
                        cy: H / 2,
                        w: W * 0.6,
                        h: H * 0.2,
                        rotation: 0,
                        font: "jost-bold",
                        color: palette[0],
                        align: "center",
                        maxPt: Math.max(8, H * 0.45),
                        minPt: 5,
                        tracking: 0,
                        minTracking: -0.04,
                      })
                    }
                  >
                    Add text
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      add({
                        id: uid(),
                        type: "shape",
                        shape: "rect",
                        cx: W / 2,
                        cy: H / 2,
                        w: W * 0.3,
                        h: H * 0.15,
                        rotation: 0,
                        color: p.print.palette ? palette[0] : "#d0321a",
                      })
                    }
                  >
                    Add shape
                  </button>
                  <label className={`btn btn-sm ${busy === "logo" ? "opacity-50" : ""}`}>
                    {busy === "logo" ? "Uploading…" : "Add logo"}
                    <input
                      type="file"
                      className="sr-only"
                      accept=".png,.jpg,.jpeg,.svg"
                      disabled={!!busy}
                      onChange={(e) => {
                        addLogo(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                {selected ? (
                  <Inspector
                    key={selected.id}
                    e={selected}
                    palette={p.print.palette}
                    variable={p.spec.variableData}
                    change={(f) => change(selected.id, f)}
                    remove={() => remove(selected.id)}
                    order={(d) =>
                      commit((x) => {
                        const l = [...x.elements],
                          i = l.findIndex((y) => y.id === selected.id),
                          [m] = l.splice(i, 1);
                        l.splice(Math.max(0, i + d), 0, m);
                        return { ...x, elements: l };
                      })
                    }
                    close={() => setSel(null)}
                  />
                ) : (
                  <>
                    {p.print.background && (
                      <Colour
                        label="Background"
                        value={design.background}
                        palette={COLOURS}
                        none="No background"
                        onChange={(c) => commit((d) => ({ ...d, background: c }))}
                      />
                    )}
                    {design.elements.length > 0 && (
                      <div>
                        <p className="label">Items, front first</p>
                        <ul className="border-t border-line">
                          {[...design.elements].reverse().map((e) => (
                            <li key={e.id} className="border-b border-line">
                              <button
                                type="button"
                                className="min-h-11 w-full truncate text-left hover:text-accent"
                                onClick={() => {
                                  setSel(e.id);
                                  setProof(false);
                                }}
                              >
                                {e.type === "text"
                                  ? e.text.replace(/\n/g, " ") || "Empty text"
                                  : e.type === "image"
                                    ? "Logo"
                                    : e.shape === "rect"
                                      ? "Rectangle"
                                      : "Ellipse"}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {templates.length > 0 && (
                      <div>
                        <p className="label">Templates</p>
                        <ul className="grid grid-cols-2 gap-3">
                          {templates.map((t) => (
                            <li key={t.id}>
                              <button
                                type="button"
                                className="tile w-full border border-line bg-tint p-3 text-sm hover:border-ink"
                                onClick={() => useTemplate(t)}
                              >
                                <img
                                  src={`/api/v1/templates/${t.id}/image`}
                                  alt=""
                                  className="art mx-auto mb-2 h-20 w-auto max-w-full"
                                />
                                {t.name}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </>
            ))}
          {tab === "size" && (
            <ConfigFields
              compact
              product={p}
              value={csv ? { ...config, quantity: csv.rows.length } : config}
              onChange={(c) => updateConfig(csv ? { ...c, quantity: config.quantity } : c)}
              lockQuantity={!!csv}
            />
          )}
          {tab === "data" && (
            <div className="grid gap-4">
              <p>Add one row per item. Each row becomes its own print file.</p>
              {keys.length ? (
                <p>
                  Your CSV needs {keys.length === 1 ? "a column" : "columns"} named{" "}
                  <strong>{keys.join(", ")}</strong>.{" "}
                  <a
                    className="link"
                    download="example.csv"
                    href={`data:text/csv;charset=utf-8,${encodeURIComponent(keys.join(",") + "\n" + Array.from({ length: Math.max(3, p.spec.quantity.min) }, (_, i) => keys.map((k) => (/num|no\.?$/.test(k) ? 101 + i : `${k} ${i + 1}`)).join(",")).join("\n"))}`}
                  >
                    Download an example
                  </a>
                </p>
              ) : (
                <p>
                  First add a data field to your design: select some text and choose{" "}
                  <strong>Insert data field</strong>, or start from a template.
                </p>
              )}
              <label
                className={`btn ${!keys.length || busy ? "pointer-events-none opacity-50" : "btn-primary"}`}
              >
                {busy === "csv" ? "Checking every row…" : csv ? "Replace CSV" : "Upload CSV"}
                <input
                  type="file"
                  className="sr-only"
                  accept=".csv,text/csv"
                  disabled={!keys.length || !!busy}
                  onChange={(e) => {
                    loadCsv(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {csv && (
                <div className="flex items-center justify-between gap-3 border-y border-line py-2">
                  <span className="truncate">
                    <strong>{csv.name}</strong>, {csv.rows.length} rows
                  </span>
                  <button type="button" className="link text-sm" onClick={() => setCsv(null)}>
                    Remove
                  </button>
                </div>
              )}
              {csvErrors.length > 0 && (
                <div role="alert" className="border-l-4 border-accent bg-white p-3">
                  <p className="font-semibold">Fix these and upload again</p>
                  <ul className="text-sm">
                    {csvErrors.slice(0, 10).map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                    {csvErrors.length > 10 && <li>and {csvErrors.length - 10} more</li>}
                  </ul>
                </div>
              )}
            </div>
          )}
          {tab === "upload" && (
            <div className="grid gap-4">
              <p>Already have finished artwork? Upload a PDF, AI, SVG, PNG or JPG up to 25 MB.</p>
              <ul className="border-t border-line text-sm">
                {[
                  [
                    "Document size",
                    `${W + 2 * bleed} × ${H + 2 * bleed} mm${bleed ? ` including ${bleed} mm bleed` : ""}`,
                  ],
                  ["Keep clear of the edge", `${s} mm`],
                  ["Images", `${p.print.dpi} dpi`],
                ].map(([a, b]) => (
                  <li key={a} className="flex justify-between gap-3 border-b border-line py-2">
                    <span className="text-muted">{a}</span>
                    <strong className="text-right">{b}</strong>
                  </li>
                ))}
              </ul>
              <label className={`btn btn-primary ${busy ? "pointer-events-none opacity-50" : ""}`}>
                {busy === "upload"
                  ? "Checking your file…"
                  : design.upload
                    ? "Replace file"
                    : "Choose file"}
                <input
                  data-testid="upload"
                  type="file"
                  className="sr-only"
                  accept=".pdf,.ai,.svg,.png,.jpg,.jpeg"
                  disabled={!!busy}
                  onChange={(e) => {
                    uploadWhole(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {preview?.notes.map((n) => (
                <p key={n} className="border-l-4 border-[#f3a712] bg-white p-3 text-sm">
                  {n}
                </p>
              ))}
            </div>
          )}
          {score && !design.upload && (tab === "design" || tab === "upload") && !selected && (
            <details className="border-t border-line pt-4">
              <summary className="flex items-center justify-between font-semibold">
                <span>Print readiness</span>
                <span className={`tabular-nums ${score.value === 100 ? "text-good" : "text-warn"}`}>
                  {score.value} / 100
                </span>
              </summary>
              <ul className="mt-2 grid gap-1 text-sm">
                {score.checks.map((c) => (
                  <li key={c.label}>
                    <span className={c.ok ? "text-good" : "text-accent-dark"}>
                      {c.ok ? "✓" : "✕"}
                    </span>{" "}
                    <strong>{c.label}.</strong> {c.detail}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
        <div className="z-10 grid gap-3 border-t border-ink bg-sheet p-5 lg:sticky lg:bottom-0">
          {scene && scene.issues.length > 0 && !(design.elements.length === 0) && (
            <p role="alert" className="text-sm font-semibold text-accent-dark">
              {scene.issues[0].message}
            </p>
          )}
          {msg && (
            <p
              role={msg.kind === "error" ? "alert" : "status"}
              className={`text-sm font-semibold ${msg.kind === "error" ? "text-accent-dark" : "text-good"}`}
            >
              {msg.text}{" "}
              {!props.signedIn && msg.text.startsWith("Sign in") && (
                <a
                  className="link"
                  href={`/login?next=${encodeURIComponent(`/studio/${p.slug}?resume=1`)}`}
                >
                  Sign in
                </a>
              )}
            </p>
          )}
          {!revise && <PriceBox product={p} config={price} />}
          <div className="flex gap-2">
            {!revise && (
              <button
                type="button"
                className="btn"
                disabled={!!busy || configErrors.length > 0}
                onClick={save}
              >
                {busy === "save" ? "Saving…" : "Save"}
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary flex-1"
              disabled={blocked || !!busy}
              onClick={submit}
            >
              {revise
                ? busy === "submit"
                  ? "Making the proof…"
                  : "Submit new proof"
                : "Continue to checkout"}
            </button>
          </div>
          {props.isAdmin && !revise && (
            <button
              type="button"
              className="link justify-self-start text-sm"
              disabled={blocked || !!busy}
              onClick={saveTemplate}
            >
              Publish as template
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

function Colour({
  label,
  value,
  palette,
  onChange,
  none,
  fixed,
}: {
  label: string;
  value: string | null;
  palette: string[];
  onChange: (c: string | null) => void;
  none?: string;
  fixed?: boolean;
}) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {none && (
          <button
            type="button"
            aria-pressed={!value}
            className={`btn btn-sm ${!value ? "bg-ink text-white" : ""}`}
            onClick={() => onChange(null)}
          >
            {none}
          </button>
        )}
        {palette.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Colour ${c}`}
            aria-pressed={value?.toLowerCase() === c}
            className={`size-9 rounded-sm border border-[#8b918f] ${value?.toLowerCase() === c ? "outline-2 outline-offset-2 outline-ink" : ""}`}
            style={{ background: c }}
            onClick={() => onChange(c)}
          />
        ))}
        {!fixed && (
          <input
            type="color"
            aria-label={`${label}: any colour`}
            className="h-9 w-12 rounded-sm border border-[#8b918f] bg-white p-0.5"
            value={value ?? "#ffffff"}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
      </div>
      {fixed && <p className="mt-1.5 text-sm text-muted">This process prints in one colour.</p>}
    </fieldset>
  );
}
function Inspector({
  e,
  palette,
  variable,
  change,
  remove,
  order,
  close,
}: {
  e: Element;
  palette: string[] | null;
  variable: boolean;
  change: (f: (e: Element) => Element) => void;
  remove: () => void;
  order: (d: number) => void;
  close: () => void;
}) {
  const id = useId(),
    Num = ({
      label,
      value,
      on,
      min,
      max,
      step = 1,
    }: {
      label: string;
      value: number;
      on: (n: number) => void;
      min?: number;
      max?: number;
      step?: number;
    }) => NumberField({ id: `${id}${label}`, label, value, on, min, max, step });
  return (
    <div className="grid gap-4 border-t border-line pt-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg">
          {e.type === "text" ? "Text" : e.type === "image" ? "Logo" : "Shape"}
        </h2>
        <button type="button" className="link text-sm" onClick={close}>
          Done
        </button>
      </div>
      {e.type === "text" && (
        <>
          <div>
            <label className="label" htmlFor={`${id}t`}>
              Text
            </label>
            <textarea
              id={`${id}t`}
              className="field"
              rows={2}
              maxLength={400}
              value={e.text}
              onChange={(ev) => change((x) => ({ ...x, text: ev.target.value }) as Element)}
            />
            {variable && (
              <button
                type="button"
                className="link mt-1 text-sm"
                onClick={() => {
                  const k = window.prompt("Column name in your CSV", "name")?.trim().toLowerCase();
                  if (k && /^[\w -]+$/.test(k))
                    change((x) => ({ ...x, text: `{{${k}}}` }) as Element);
                }}
              >
                Insert data field
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor={`${id}f`}>
                Font
              </label>
              <select
                id={`${id}f`}
                className="field"
                value={e.font}
                onChange={(ev) =>
                  change((x) => ({ ...x, font: ev.target.value as FontId }) as Element)
                }
              >
                {FONT_IDS.map((f) => (
                  <option key={f} value={f}>
                    {FONTS[f].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor={`${id}a`}>
                Align
              </label>
              <select
                id={`${id}a`}
                className="field"
                value={e.align}
                onChange={(ev) => change((x) => ({ ...x, align: ev.target.value }) as Element)}
              >
                <option value="left">Left</option>
                <option value="center">Centre</option>
                <option value="right">Right</option>
              </select>
            </div>
            {Num({
              label: "Largest size (pt)",
              value: Math.round(e.maxPt),
              min: 3,
              max: 2000,
              on: (n) =>
                change(
                  (x) => ({ ...x, maxPt: n, minPt: Math.min((x as typeof e).minPt, n) }) as Element,
                ),
            })}
            {Num({
              label: "Smallest size (pt)",
              value: Math.round(e.minPt * 10) / 10,
              min: 3,
              max: 2000,
              on: (n) =>
                change(
                  (x) => ({ ...x, minPt: n, maxPt: Math.max((x as typeof e).maxPt, n) }) as Element,
                ),
            })}
            {Num({
              label: "Letter spacing",
              value: Math.round(e.tracking * 100),
              min: -20,
              max: 100,
              on: (n) =>
                change(
                  (x) =>
                    ({
                      ...x,
                      tracking: n / 100,
                      minTracking: Math.min((x as typeof e).minTracking, n / 100),
                    }) as Element,
                ),
            })}
            {Num({
              label: "Tightest spacing",
              value: Math.round(e.minTracking * 100),
              min: -20,
              max: 100,
              on: (n) =>
                change(
                  (x) =>
                    ({
                      ...x,
                      minTracking: n / 100,
                      tracking: Math.max((x as typeof e).tracking, n / 100),
                    }) as Element,
                ),
            })}
          </div>
          <p className="text-sm text-muted">
            Long text closes up, then shrinks to stay in its box, and never goes below the smallest
            size.
          </p>
        </>
      )}
      {e.type === "shape" && (
        <div>
          <label className="label" htmlFor={`${id}s`}>
            Shape
          </label>
          <select
            id={`${id}s`}
            className="field"
            value={e.shape}
            onChange={(ev) => change((x) => ({ ...x, shape: ev.target.value }) as Element)}
          >
            <option value="rect">Rectangle</option>
            <option value="ellipse">Ellipse</option>
          </select>
        </div>
      )}
      {e.type !== "image" && (
        <Colour
          label="Colour"
          value={e.color}
          palette={palette ?? COLOURS}
          fixed={!!palette}
          onChange={(c) => c && change((x) => ({ ...x, color: c }) as Element)}
        />
      )}
      <div className="grid grid-cols-3 gap-3">
        {Num({
          label: "Width (mm)",
          value: Math.round(e.w * 10) / 10,
          min: 0.5,
          step: 0.5,
          on: (n) =>
            change((x) =>
              x.type === "image" ? { ...x, h: (x.h * n) / x.w, w: n } : { ...x, w: n },
            ),
        })}
        {Num({
          label: "Height (mm)",
          value: Math.round(e.h * 10) / 10,
          min: 0.5,
          step: 0.5,
          on: (n) =>
            change((x) =>
              x.type === "image" ? { ...x, w: (x.w * n) / x.h, h: n } : { ...x, h: n },
            ),
        })}
        {Num({
          label: "Rotation (°)",
          value: Math.round(e.rotation),
          min: -360,
          max: 360,
          on: (n) => change((x) => ({ ...x, rotation: ((n % 360) + 360) % 360 })),
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm" onClick={() => order(1)}>
          Bring forward
        </button>
        <button type="button" className="btn btn-sm" onClick={() => order(-1)}>
          Send back
        </button>
        <button
          type="button"
          className="btn btn-sm ml-auto border-accent text-accent-dark"
          onClick={remove}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
/** Lets a number be half typed; applies it once it is valid. */
function NumberField({
  id,
  label,
  value,
  on,
  min,
  max,
  step,
}: {
  id: string;
  label: string;
  value: number;
  on: (n: number) => void;
  min?: number;
  max?: number;
  step: number;
}) {
  return (
    <div className="flex flex-col justify-end">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        key={value}
        type="number"
        className="field tabular-nums"
        defaultValue={value}
        min={min}
        max={max}
        step={step}
        onBlur={(e) => {
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(n) && n !== value)
            on(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </div>
  );
}
