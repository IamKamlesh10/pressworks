"use client";
import { ConfigFields } from "@/components/studio/configurator";
import { ArtworkView } from "./canvas/artwork-view";
import { useEditor } from "./hooks/use-editor";
import { useStudioActions } from "./hooks/use-studio-actions";
import { ActionBar } from "./panels/action-bar";
import { DataPanel } from "./panels/data-panel";
import { DesignPanel } from "./panels/design-panel";
import { Readiness } from "./panels/readiness";
import { UploadPanel } from "./panels/upload-panel";
import type { StudioProps, Tab } from "./types";

/** The design studio. State lives in the hooks; each tab is a panel. */
export function Studio(props: StudioProps) {
  const editor = useEditor(props),
    actions = useStudioActions(props, editor),
    panel = { props, editor, actions };
  const { product: p, revise } = props,
    { tab, setTab, config, csv, updateConfig, score, design, selected } = editor;
  const tabs = [
    ["design", "Design"],
    ...(revise ? [] : [["size", "Size and options"]]),
    ...(p.spec.variableData && !revise ? [["data", "Data file"]] : []),
    ["upload", "Upload artwork"],
  ] as [Tab, string][];

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_400px]">
      <ArtworkView {...panel} />
      <aside className="flex min-w-0 flex-col border-line bg-sheet lg:border-l">
        {revise?.note && (
          <div className="border-b border-line bg-raised p-4">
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
          {tab === "design" && <DesignPanel {...panel} />}
          {tab === "size" && (
            <ConfigFields
              compact
              product={p}
              value={csv ? { ...config, quantity: csv.rows.length } : config}
              onChange={(c) => updateConfig(csv ? { ...c, quantity: config.quantity } : c)}
              lockQuantity={!!csv}
            />
          )}
          {tab === "data" && <DataPanel {...panel} />}
          {tab === "upload" && <UploadPanel {...panel} />}
          {score && !design.upload && (tab === "design" || tab === "upload") && !selected && (
            <Readiness score={score} />
          )}
        </div>
        <ActionBar {...panel} />
      </aside>
    </div>
  );
}
