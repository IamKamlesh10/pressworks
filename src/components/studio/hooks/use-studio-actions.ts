"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Config, Design, Row } from "@/core/types";
import { api, ApiError, uploadAsset } from "@/lib/api-client";
import { newId } from "../constants";
import { saveDraft } from "../draft";
import type { StudioProps } from "../types";
import type { Editor } from "./use-editor";

export type StudioActions = ReturnType<typeof useStudioActions>;

/** Everything that talks to the server: uploads, data files, saving and submitting. */
export function useStudioActions(props: StudioProps, editor: Editor) {
  const { product: p, revise } = props,
    router = useRouter();
  const { config, shown, design, csv, pixels, keys, width, height } = editor,
    { setCsv, setPixels, setPreview, setRowIndex, setTab, select, add, commit } = editor;
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null),
    [busy, setBusy] = useState<string | null>(null),
    [saved, setSaved] = useState(props.saved ?? null),
    [csvErrors, setCsvErrors] = useState<string[]>([]);

  /** Runs one task at a time, showing its progress and any failure. */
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
      const k = Math.min((width * 0.4) / a.width!, (height * 0.4) / a.height!);
      add({
        id: newId(),
        type: "image",
        assetId: a.id,
        cx: width / 2,
        cy: height / 2,
        w: a.width! * k,
        h: a.height! * k,
        rotation: 0,
      });
    });
  const fetchPreview = async (d: Design, c: Config) =>
    setPreview(await api("/preview", { product: p.slug, config: c, design: d }));
  const showPreview = () => run("preview", () => fetchPreview(design, shown));
  const uploadWhole = (f?: File) =>
    f &&
    !needAccount() &&
    run("upload", async () => {
      const a = await uploadAsset(f, revise?.orderId),
        d: Design = { background: null, elements: [], upload: { assetId: a.id, name: a.name } };
      if (a.width) setPixels((x) => ({ ...x, [a.id]: { width: a.width!, height: a.height! } }));
      setCsv(revise?.rows ? csv : null);
      commit(d);
      select(null);
      if (!revise || props.isAdmin === false) await fetchPreview(d, shown);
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
    if (!saveDraft(p.slug, { config, design, csv, pixels })) {
      setMsg({
        kind: "error",
        text: "This browser is blocking storage, so we cannot carry your design to checkout.",
      });
      return;
    }
    router.push(`/checkout/${p.slug}`);
  };
  return {
    msg,
    busy,
    csvErrors,
    addLogo,
    uploadWhole,
    showPreview,
    loadCsv,
    save,
    saveTemplate,
    submit,
  };
}
