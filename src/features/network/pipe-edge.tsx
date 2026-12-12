import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import { useLayoutEffect, useRef, useState } from "react";

export interface PipeEdgeData extends Record<string, unknown> {
  pipeName: string;
  parameterLines: string[] | null;
  flow: number;
  reversedThisStep: boolean;
  flowUnit: string;
  color: string;
  selected: boolean;
  hasCurrentStep: boolean;
  isInCurrentStep: boolean;
  labelOffsetX: number;
  labelOffsetY: number;
  onSelect: (pipeId: string) => void;
}

export type PipeEdgeType = Edge<PipeEdgeData, "pipeEdge">;

interface DirectionArrow {
  x: number;
  y: number;
  angle: number;
}

const DIRECTION_ARROW_POSITIONS = [0.2, 0.4, 0.6, 0.8];
/**
 * 根据 SVG 路径在多个位置计算切线方向，再绘制真正旋转的三角箭头。
 * 不能使用文字字符充当箭头，否则浏览器在竖直管段上可能仍按横向字形显示。
 */
function FlowDirectionArrows({
  path,
  color,
  reversed,
  opacity,
}: {
  path: string;
  color: string;
  reversed: boolean;
  opacity: number;
}) {
  const pathRef = useRef<SVGPathElement>(null);
  const [arrows, setArrows] = useState<DirectionArrow[]>([]);

  useLayoutEffect(() => {
    const pathElement = pathRef.current;
    if (!pathElement) return;

    const totalLength = pathElement.getTotalLength();
    const tangentSample = Math.min(2, totalLength * 0.01);

    setArrows(
      DIRECTION_ARROW_POSITIONS.map((position) => {
        const distance = totalLength * position;
        const point = pathElement.getPointAtLength(distance);
        const before = pathElement.getPointAtLength(
          Math.max(0, distance - tangentSample),
        );
        const after = pathElement.getPointAtLength(
          Math.min(totalLength, distance + tangentSample),
        );
        const tangentAngle = Math.atan2(
          after.y - before.y,
          after.x - before.x,
        ) * 180 / Math.PI;

        return {
          x: point.x,
          y: point.y,
          angle: tangentAngle + (reversed ? 180 : 0),
        };
      }),
    );
  }, [path, reversed]);

  return (
    <>
      <path ref={pathRef} d={path} fill="none" stroke="none" aria-hidden="true" />
      <g
        aria-hidden="true"
        fill={color}
        stroke="white"
        strokeWidth={2.5}
        strokeLinejoin="round"
        style={{
          opacity,
          pointerEvents: "none",
          transition: "fill 280ms ease, opacity 180ms ease",
        }}
      >
        {arrows.map((arrow, index) => (
          <path
            key={`${index}-${arrow.x}-${arrow.y}`}
            d="M -6 -5 L 7 0 L -6 5 Z"
            transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.angle})`}
          />
        ))}
      </g>
    </>
  );
}

function formatFlow(value: number): string {
  const sign = value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(3)}`;
}

export function PipeEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerStart,
  markerEnd,
  data,
}: EdgeProps<PipeEdgeType>) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 18,
  });

  if (!data) return null;

  const isReverseFlow = data.flow < 0;
  const isDimmed = data.hasCurrentStep && !data.isInCurrentStep && !data.selected;
  const directionLabel = data.reversedThisStep
    ? "，本步流向反转"
    : isReverseFlow ? "，当前流向与假定方向相反" : "";

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerStart={markerStart}
        markerEnd={markerEnd}
        interactionWidth={24}
        style={{
          stroke: data.color,
          strokeWidth: data.selected ? 5 : data.isInCurrentStep ? 4 : 2.6,
          opacity: isDimmed ? 0.28 : 1,
          transition: "stroke 280ms ease, stroke-width 180ms ease, opacity 180ms ease",
        }}
      />
      <FlowDirectionArrows
        path={edgePath}
        color={data.color}
        reversed={isReverseFlow}
        opacity={isDimmed ? 0.22 : 1}
      />
      <EdgeLabelRenderer>
        <button
          type="button"
          onClick={() => data.onSelect(id)}
          className={`nodrag nopan absolute inline-flex whitespace-nowrap rounded-lg border px-3 py-1.5 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${data.parameterLines === null ? "min-h-10 items-center gap-2" : "flex-col items-center gap-0.5"} ${
            data.reversedThisStep
              ? "border-rose-400 bg-rose-50 text-rose-900 ring-2 ring-rose-100"
              : data.selected
                ? "border-sky-400 bg-sky-50 text-sky-950 ring-2 ring-sky-100"
                : data.isInCurrentStep
                  ? "border-sky-300 bg-white text-slate-900"
                  : "border-slate-200 bg-white text-slate-700 hover:border-sky-300"
          } ${isDimmed ? "opacity-75" : ""}`}
          style={{
            transform: `translate(-50%, -50%) translate(${labelX + data.labelOffsetX}px, ${labelY + data.labelOffsetY}px)`,
          }}
          aria-pressed={data.selected}
          aria-label={data.parameterLines === null
            ? `选择${data.pipeName}，当前流量 ${formatFlow(data.flow)} ${data.flowUnit}${directionLabel}`
            : [`选择${data.pipeName}`, ...data.parameterLines].join("，") + directionLabel}
        >
          <span className="text-[15px] font-semibold">{id}</span>
          {data.parameterLines === null ? (
            <span className="font-mono text-[15px] tabular-nums">{formatFlow(data.flow)}</span>
          ) : data.parameterLines.length > 0 && (
            <span className={`grid gap-x-2 text-left font-mono text-[12px] leading-tight tabular-nums ${data.parameterLines.length > 1 ? "grid-cols-2" : ""}`}>
              {data.parameterLines.map((line) => <span key={line}>{line}</span>)}
            </span>
          )}
        </button>
      </EdgeLabelRenderer>
    </>
  );
}
