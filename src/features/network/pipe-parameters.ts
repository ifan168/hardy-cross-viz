import type { NetworkPipe } from "./network-types";

export const pipeParameters = [
  { id: "flow", label: "流量 q", symbol: "q", unit: "L/s", value: (_pipe: NetworkPipe, flow: number) => flow.toFixed(3) },
  { id: "length", label: "管长 L", symbol: "L", unit: "m", value: (pipe: NetworkPipe) => String(pipe.length) },
  { id: "diameter", label: "管径 D", symbol: "D", unit: "mm", value: (pipe: NetworkPipe) => String(pipe.diameter) },
  { id: "roughness", label: "海森–威廉系数 C", symbol: "C", unit: "", value: (pipe: NetworkPipe) => String(pipe.hazenWilliamsC) },
  { id: "resistance", label: "阻力系数 S", symbol: "S", unit: "", value: (pipe: NetworkPipe) => pipe.resistance.toFixed(6) },
] as const;

export type PipeParameterId = (typeof pipeParameters)[number]["id"];

export function pipeParameterLines(pipe: NetworkPipe, flow: number, fields: readonly PipeParameterId[]) {
  return pipeParameters.filter(({ id }) => fields.includes(id)).map(({ symbol, unit, value }) =>
    `${symbol} ${value(pipe, flow)}${unit ? ` ${unit}` : ""}`);
}
