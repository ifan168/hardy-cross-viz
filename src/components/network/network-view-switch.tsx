import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { pipeParameters, type PipeParameterId } from "@/features/network/pipe-parameters";
import { useSimulation } from "@/features/simulation/use-simulation";

const Scene3D = lazy(() => import("./network-scene-3d"));

class GraphicsBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function NetworkViewSwitch({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<"2d" | "3d">("3d");
  const [showAll, setShowAll] = useState(false);
  const [fields, setFields] = useState<PipeParameterId[]>(() => pipeParameters.map(({ id }) => id));
  const [view, setView] = useState<"angle" | "top">("angle");
  const [revision, setRevision] = useState(0);
  const [lost, setLost] = useState(false);
  const [animate, setAnimate] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const { network, currentFlows, currentStep, selectedPipeId, selectPipe } = useSimulation();
  const reportLost = useCallback(() => setLost(true), []);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = (event: MediaQueryListEvent) => setAnimate(!event.matches);
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);
  const switchMode = (value: "2d" | "3d") => { setLost(false); setMode(value); };
  const setCamera = (value: "angle" | "top") => {
    setView(value);
    setRevision((previous) => previous + 1);
  };

  const visibleFields = pipeParameters.filter(({ id }) => fields.includes(id));

  const unavailable = (
    <div className="flex flex-wrap items-center gap-3 p-5 text-sm text-slate-700" role="status">
      暂时无法显示三维。切回 2D 可继续当前这一步。
      <Button size="sm" onClick={() => switchMode("2d")}>返回 2D</Button>
    </div>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex gap-1.5" role="group" aria-label="管网视图">
          <Button size="sm" variant={mode === "2d" ? "primary" : "ghost"} aria-pressed={mode === "2d"} onClick={() => switchMode("2d")}>2D 平面</Button>
          <Button size="sm" variant={mode === "3d" ? "primary" : "ghost"} aria-pressed={mode === "3d"} onClick={() => switchMode("3d")}>3D 沙盘</Button>
        </div>
        {mode === "3d" && !lost && (
          <div className="flex flex-wrap gap-1" role="group" aria-label="三维视角">
            <Button size="sm" variant="ghost" aria-pressed={view === "angle"} onClick={() => setCamera("angle")}>斜俯视</Button>
            <Button size="sm" variant="ghost" aria-pressed={view === "top"} onClick={() => setCamera("top")}>俯视</Button>
            <Button size="sm" variant="ghost" aria-pressed={animate} onClick={() => setAnimate(!animate)}>{animate ? "暂停水流动画" : "播放水流动画"}</Button>
          </div>
        )}
      </div>
      {mode === "2d" ? children : (
        <>
          {!lost && (
            <div className="space-y-2 border-b border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                <input type="checkbox" className="size-4 accent-sky-700" checked={showAll}
                  onChange={(event) => setShowAll(event.target.checked)} />
                显示所有管段参数
              </label>
              {showAll && (
                <fieldset>
                  <legend className="sr-only">选择要显示的管段参数</legend>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {pipeParameters.map(({ id, label }) => (
                      <label key={id} className="inline-flex min-h-8 cursor-pointer items-center gap-2">
                        <input type="checkbox" className="size-4 accent-sky-700" checked={fields.includes(id)}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setFields((previous) => checked ? [...previous, id] : previous.filter((field) => field !== id));
                          }} />
                        {label}
                      </label>
                    ))}
                  </div>
                  {fields.length === 0 && <p className="text-xs text-slate-600">当前仅显示管段编号。</p>}
                </fieldset>
              )}
            </div>
          )}
          {lost ? unavailable : (
            <GraphicsBoundary fallback={unavailable}>
              <div className="relative h-[clamp(250px,48vh,490px)] bg-slate-50">
                <Suspense fallback={<p role="status" className="p-5 text-sm text-slate-600">正在准备三维场景…</p>}>
                  <Scene3D network={network} flows={currentFlows} activeIds={currentStep?.rows.map((row) => row.pipeId) ?? []}
                    reversedIds={currentStep?.reversedPipeIds ?? []} selectedId={selectedPipeId} selectPipe={selectPipe}
                    labelFields={showAll ? fields : null} cameraView={view} cameraRevision={revision} animate={animate} onGraphicsLost={reportLost} />
                </Suspense>
              </div>
            </GraphicsBoundary>
          )}
          <div className="space-y-2 px-4 py-2.5 text-xs text-slate-600">
            <p>非等比例 · 水泵仅示意，不参与计算 · 箭头速度不是实际流速</p>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="选择三维管段">
              <span className="pr-1.5 font-medium">管段</span>
              {network.pipes.map((pipe) => (
                <button type="button" key={pipe.id} aria-pressed={selectedPipeId === pipe.id}
                  aria-label={`选择${pipe.name}，当前流量 ${(currentFlows[pipe.id] ?? pipe.initialFlow).toFixed(3)} ${network.flowUnit}`}
                  className={`rounded-md border px-2 py-2 font-mono focus-visible:outline-2 focus-visible:outline-sky-500 ${selectedPipeId === pipe.id ? "border-sky-500 bg-sky-50 text-sky-900" : "border-slate-200 bg-white hover:bg-slate-50"}`}
                  onClick={() => selectPipe(pipe.id)}>{pipe.id}</button>
              ))}
            </div>
          </div>
          {showAll && (
            <div className="overflow-x-auto px-4 pb-4">
              <table className="w-full whitespace-nowrap text-left text-xs tabular-nums text-slate-800">
                <caption className="pb-2 text-left font-semibold">全部管段参数 · 随平差步骤更新</caption>
                <thead className="bg-slate-100">
                  <tr>
                    <th scope="col" className="px-3 py-2">管段</th>
                    {visibleFields.map(({ id, label, unit }) => (
                      <th key={id} scope="col" className="px-3 py-2">{label}{unit ? `（${unit}）` : ""}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {network.pipes.map((pipe) => (
                    <tr key={pipe.id} className="border-b border-slate-100">
                      <th scope="row" className="px-3 py-2">{pipe.id}</th>
                      {visibleFields.map(({ id, value }) => (
                        <td key={id} className="px-3 py-2">{value(pipe, currentFlows[pipe.id] ?? pipe.initialFlow)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
