import { describe, expect, it } from "vitest";

import { runHardyCross } from "@/features/hardy-cross/hardy-cross";
import { doubleLoopCase } from "./double-loop-case";
import { flowDirection, layoutScene } from "./network-scene-layout";

describe("3D teaching scene", () => {
  it("preserves the seven hydraulic IDs and connects every pipe to its original nodes", () => {
    const scene = layoutScene(doubleLoopCase);
    expect(scene.pipes.map(({ pipe }) => pipe.id)).toEqual(doubleLoopCase.pipes.map(({ id }) => id));
    expect(scene.nodes).toHaveLength(6);
    for (const { pipe, points, radius } of scene.pipes) {
      expect(points[0]).toEqual(scene.nodes.find((node) => node.id === pipe.source)?.point);
      expect(points.at(-1)).toEqual(scene.nodes.find((node) => node.id === pipe.target)?.point);
      expect(radius / scene.pipes[0].radius).toBeCloseTo(pipe.diameter / doubleLoopCase.pipes[0].diameter);
    }
    expect(scene.pipes[0].points.length).toBeGreaterThan(2);
  });

  it("changes the P7 marker direction at the same step as the solver", () => {
    const result = runHardyCross(doubleLoopCase);
    const before = result.steps[0];
    const reversal = result.steps[1];
    const after = result.steps[2];

    expect(before.flowsAfter.P7).toBe(10);
    expect(flowDirection(before.flowsAfter.P7)).toBe(1);
    expect(reversal.loopId).toBe("L2");
    expect(reversal.flowsAfter.P7).toBeCloseTo(-0.681, 3);
    expect(reversal.reversedPipeIds).toContain("P7");
    expect(flowDirection(reversal.flowsAfter.P7)).toBe(-1);
    expect(flowDirection(after.flowsAfter.P7)).toBe(-1);
    expect(after.reversedPipeIds).not.toContain("P7");
    expect(flowDirection(0)).toBe(0);
  });
});
