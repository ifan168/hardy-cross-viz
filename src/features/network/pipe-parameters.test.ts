import { describe, expect, it } from "vitest";

import { doubleLoopCase } from "./double-loop-case";
import { pipeParameterLines } from "./pipe-parameters";

describe("3D pipe parameter labels", () => {
  const pipe = doubleLoopCase.pipes[6];

  it("only shows selected fields in a stable order with hydraulic units", () => {
    expect(pipeParameterLines(pipe, -0.681, ["diameter", "flow"])).toEqual([
      "q -0.681 L/s", `D ${pipe.diameter} mm`,
    ]);
    expect(pipeParameterLines(pipe, 10, [])).toEqual([]);
  });

  it("tracks the signed current flow without changing the pipe metadata", () => {
    const fields = ["flow", "length", "roughness", "resistance"] as const;
    expect(pipeParameterLines(pipe, 10, fields)).toEqual([
      "q 10.000 L/s", `L ${pipe.length} m`, `C ${pipe.hazenWilliamsC}`, `S ${pipe.resistance.toFixed(6)}`,
    ]);
    expect(pipeParameterLines(pipe, -0.681, fields)[0]).toBe("q -0.681 L/s");
  });
});
