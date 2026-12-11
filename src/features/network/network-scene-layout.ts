import type { NetworkCase } from "./network-types";

export type ScenePoint = [number, number, number];

const pipeHeight = 0.62;
const horizontalScale = 0.013;

/** Compress the diagram into a tabletop. Hydraulic lengths never come from this layout. */
export function layoutScene(network: NetworkCase) {
  const nodes = network.nodes.map((node) => ({
    ...node,
    point: [(node.position.x - 275) * horizontalScale, pipeHeight,
      (node.position.y - 240) * horizontalScale] as ScenePoint,
  }));
  const positions = new Map(nodes.map((node) => [node.id, node.point]));
  const pipes = network.pipes.map((pipe) => {
    const from = positions.get(pipe.source);
    const to = positions.get(pipe.target);
    if (!from || !to) throw new Error(`Missing scene endpoint for ${pipe.id}`);
    const intermediate: ScenePoint[] = [];
    if (network.id === "classic-double-loop" && pipe.id === "P1") {
      // The cosmetic pump takes axial suction and discharges sideways, clear of the motor.
      intermediate.push([from[0] + 1.27, pipeHeight, from[2]],
        [from[0] + 1.27, pipeHeight, from[2] - 0.92],
        [from[0] + 2.50, pipeHeight, from[2] - 0.92],
        [from[0] + 2.50, pipeHeight, to[2]]);
    } else if (from[0] !== to[0] && from[2] !== to[2]) {
      // The two branches on the left share a junction, not a length of pipe.
      intermediate.push([from[0], pipeHeight, to[2]]);
    }
    return { pipe, points: [from, ...intermediate, to], radius: pipe.diameter / 1600 };
  });
  return { nodes, pipes };
}

export function flowDirection(flow: number): -1 | 0 | 1 {
  return Math.abs(flow) < 1e-8 ? 0 : flow < 0 ? -1 : 1;
}
