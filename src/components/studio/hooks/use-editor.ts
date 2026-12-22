"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { constrain } from "@/core/design/geometry";
import { areaOf, buildScene, placeholders, resizeDesign } from "@/core/design/scene";
import { scoreDesign, type PixelSizes } from "@/core/design/score";
import { validateConfig } from "@/core/orders/pricing";
import type { Config, Element, Row } from "@/core/types";
import { EMPTY_DESIGN } from "../constants";
import { loadDraft, saveDraft } from "../draft";
import type { CsvData, StudioProps, StudioTemplate, Tab } from "../types";
import { useDesignHistory } from "./use-design-history";
import { useFonts } from "./use-fonts";

export type Editor = ReturnType<typeof useEditor>;

/** Everything about the artwork being edited: its size, elements, data rows and how it will print. */
export function useEditor(props: StudioProps) {
  const { product: p, revise } = props,
    fonts = useFonts(),
    history = useDesignHistory(props.initialDesign ?? EMPTY_DESIGN),
    { design, setDesign, commit } = history;
  const [config, setConfig] = useState<Config>(props.initialConfig),
    lastGood = useRef(props.initialConfig);
  const [csv, setCsv] = useState<CsvData | null>(
      revise?.rows ? { name: "Order data", text: "", rows: revise.rows } : null,
    ),
    [rowIndex, setRowIndex] = useState(0);
  const [pixels, setPixels] = useState<PixelSizes>(props.pixels ?? {}),
    [preview, setPreview] = useState<{ image: string; notes: string[] } | null>(null);
  const [selectedId, select] = useState<string | null>(null),
    [proof, setProof] = useState(false),
    [tab, setTab] = useState<Tab>(props.startUpload ? "upload" : "design"),
    [ready, setReady] = useState(false);

  useEffect(() => {
    const draft = props.resume && !revise ? loadDraft(p) : null;
    if (draft) {
      setConfig(draft.config);
      lastGood.current = draft.config;
      setDesign(draft.design);
      setCsv(draft.csv);
      setPixels(draft.pixels);
    }
    setReady(true);
  }, [p, props.resume, revise, setDesign]);
  useEffect(() => {
    if (!ready || revise) return;
    const t = setTimeout(() => saveDraft(p.slug, { config, design, csv, pixels }), 300);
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
    width = shown.widthMm,
    height = shown.heightMm;
  const keys = useMemo(() => placeholders(design), [design]);
  const sample = useMemo<Row | undefined>(() => {
    if (!keys.length) return undefined;
    if (csv) return csv.rows[Math.min(rowIndex, csv.rows.length - 1)];
    const s = props.initialSample ?? {};
    return Object.fromEntries(keys.map((k) => [k, s[k] ?? (/num|no\.?$/.test(k) ? "101" : k)]));
  }, [keys, csv, rowIndex, props.initialSample]);
  const scene = useMemo(
    () => (fonts.fonts ? buildScene(fonts.fonts, design, shown, p, sample) : null),
    [fonts.fonts, design, shown, p, sample],
  );
  const score = useMemo(
    () => (scene ? scoreDesign(design, scene, p.print.dpi, pixels) : null),
    [scene, design, p, pixels],
  );
  const selected = design.elements.find((e) => e.id === selectedId) ?? null;

  const change = (id: string, f: (e: Element) => Element) =>
    commit((d) => ({
      ...d,
      elements: d.elements.map((e) => (e.id === id ? constrain(f(e), area) : e)),
    }));
  const remove = (id: string) => {
    commit((d) => ({ ...d, elements: d.elements.filter((e) => e.id !== id) }));
    select(null);
  };
  const add = (e: Element) => {
    commit((d) => ({ ...d, upload: null, elements: [...d.elements, constrain(e, area)] }));
    select(e.id);
    setProof(false);
  };
  /** Changes size or options, refitting the artwork when the sheet changes. */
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
  const applyTemplate = (t: StudioTemplate) => {
    if (
      design.elements.length &&
      !window.confirm("Replace the current artwork with this template? You can undo this.")
    )
      return;
    commit(
      resizeDesign(structuredClone(t.design), { w: t.config.widthMm, h: t.config.heightMm }, area),
    );
    select(null);
  };

  /** Moves an element forwards or backwards in the stack. */
  const reorder = (id: string, by: number) =>
    commit((d) => {
      const elements = [...d.elements],
        i = elements.findIndex((e) => e.id === id),
        [moved] = elements.splice(i, 1);
      elements.splice(Math.max(0, i + by), 0, moved);
      return { ...d, elements };
    });

  return {
    ...history,
    fonts,
    config,
    /** The last valid size and options: what is drawn and saved. */
    shown,
    configErrors,
    width,
    height,
    area,
    csv,
    setCsv,
    rowIndex,
    setRowIndex,
    /** Names of the data fields used in the design. */
    keys,
    scene,
    score,
    pixels,
    setPixels,
    preview,
    setPreview,
    selected,
    selectedId,
    select,
    proof,
    setProof,
    tab,
    setTab,
    blocked: configErrors.length > 0 || !scene || scene.issues.length > 0,
    change,
    add,
    remove,
    reorder,
    updateConfig,
    applyTemplate,
  };
}
