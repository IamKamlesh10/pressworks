"use client";
import { outline, pathData, substrateOf, type Scene } from "@/core/design/scene";
import { useCanvasInput } from "../hooks/use-canvas-input";
import type { PanelProps } from "../panel-props";
import { Handles } from "./handles";

/** The artwork, drawn in millimetres from the same scene that makes the print files. */
export function Canvas({
  props,
  editor,
  scene,
}: Pick<PanelProps, "props" | "editor"> & { scene: Scene }) {
  const { product: p } = props,
    { width, height, shown, design, proof, selectedId, select } = editor;
  const bleed = p.print.bleedMm,
    safeMm = p.print.safeMm,
    unit = Math.max(width, height) / 100, // one percent of the sheet: keeps lines and handles the same size on screen
    pad = Math.max(bleed, 0) + unit * 8;
  const { svg, begin, onPointerMove, end, onKeyDown } = useCanvasInput(editor, unit);
  const trim = pathData(
      outline(shown.shape, width / 2, height / 2, width, height, 0, p.print.cornerMm),
    ),
    safe = pathData(
      outline(
        shown.shape === "ellipse" ? "ellipse" : "rect",
        width / 2,
        height / 2,
        width - 2 * safeMm,
        height - 2 * safeMm,
      ),
    );
  return (
    <svg
      ref={svg}
      data-testid="canvas"
      viewBox={`${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}`}
      className="h-full max-h-[76dvh] w-full select-none outline-offset-0"
      style={{ touchAction: selectedId ? "none" : "pan-y" }}
      tabIndex={0}
      role="application"
      aria-label="Artwork canvas. Select an item, then use the arrow keys to move it."
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onPointerDown={() => select(null)}
      onKeyDown={onKeyDown}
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
          width={width + 2 * bleed}
          height={height + 2 * bleed}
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
            cx={i % 2 ? width - p.print.holes!.insetMm : p.print.holes!.insetMm}
            cy={i > 1 ? height - p.print.holes!.insetMm : p.print.holes!.insetMm}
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
          stroke="var(--color-danger)"
          strokeWidth={unit * 0.2}
          strokeDasharray={`${unit} ${unit}`}
          pointerEvents="none"
        />
      )}
      {!proof &&
        design.elements.map((e) => {
          const on = e.id === selectedId,
            bad = scene.issues.some((x) => x.elementId === e.id);
          return <Handles key={e.id} e={e} on={on} bad={bad} unit={unit} begin={begin} />;
        })}
    </svg>
  );
}
