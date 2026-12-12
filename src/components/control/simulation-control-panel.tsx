import { Eye, Play, RotateCcw, StepForward } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSimulation } from "@/features/simulation/use-simulation";

export function SimulationControlPanel() {
  const { phase, stepIndex, result, progress, start, next, showResult, reset } = useSimulation();
  const running = phase === "running";
  const completed = phase === "completed";
  const ActionIcon = running ? StepForward : Play;

  return (
    <section aria-label="平差操作" className="rounded-xl border border-slate-200 bg-white px-3 py-3 sm:px-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="primary" onClick={running ? next : start}>
            <ActionIcon aria-hidden="true" />
            {running ? "下一步" : completed ? "重新开始" : "开始平差"}
          </Button>
          {!completed ? (
            <Button type="button" size="sm" variant="ghost" onClick={showResult}>
              <Eye aria-hidden="true" />直接看结果
            </Button>
          ) : null}
          {phase !== "idle" ? (
            <Button type="button" size="sm" variant="ghost" onClick={reset}>
              <RotateCcw aria-hidden="true" />重置
            </Button>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-xs tabular-nums text-slate-600 sm:ml-auto">
          <span aria-live="polite">
            {phase === "idle" ? "尚未开始" : completed ? "演示结束" : `第 ${stepIndex + 1} / ${result.steps.length} 步`}
          </span>
          <progress className="h-1.5 w-16 accent-sky-600" aria-label="平差计算进度" max={100} value={progress} />
        </div>
      </div>
    </section>
  );
}
