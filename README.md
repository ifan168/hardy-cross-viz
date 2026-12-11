# 水衡 · 给水环网平差可视化教学系统

[English](README_EN.md) | 简体中文

一个面向环境工程、给排水科学与工程专业教学的 Hardy Cross 给水环网平差可视化应用。系统不仅给出最终结果，还将每一次环路校正、每条管段的流量增减和流向变化直接呈现在拓扑图上。

**在线体验：[https://ifan168.github.io/hardy-cross-viz/](https://ifan168.github.io/hardy-cross-viz/)**

![初始双环管网](docs/screenshots/initial-network.png)

## 主要功能

- 经典双环给水管网教学案例，包含节点需水量、管长、管径、海森-威廉系数和阻力系数。
- Hardy Cross 流量校正算法，完整保留每轮迭代和每个环路的计算状态。
- “开始平差”“下一步”“直接看结果”“重置”四种教学控制。
- 点选图上的管号和流量标签后，详情栏列出管长 `L`、管径 `D`、海森-威廉系数 `C`、阻力系数 `S` 和当前流量 `q`。
- 图上方显示本步 `Δq` 和实际发生的流向反转。点选参与校正的管段可查看校正前后流量。
- 管线上按路径切线绘制实际流向箭头；竖管和弯管保持正确朝向，负流量出现时箭头自动反向且管段变红。
- 本步参与计算的管段高亮，未参与管段自动弱化。
- 逐管段展示 `q`、`S`、`h = S·q·|q|^0.852`、`1.852·S·|q|^0.852`、校正量和校正后流量。
- 完整迭代历史、收敛状态和教学 Tooltip。
- 支持桌面端和移动端布局。

## 三维沙盘

在管网面板选择「3D 沙盘」，可旋转、缩放或切换斜俯视和俯视。2D 与 3D 共用计算步骤和选中的管段。管长按教学需要压缩，管径按相对比例显示；水箱和离心泵仅作外形示意，不参与平差。箭头动画不代表实际流速，可暂停。不支持 WebGL 时可继续使用 2D。

## 单步校正示例

下图展示第 1 轮右环校正。P3 流量增加，P5、P6、P7 流量减少；P7 校正后成为负流量，管线箭头随即反向并变红。

![单步校正与流向反转](docs/screenshots/step-correction-reversal.png)

## 算法说明

教学案例采用海森-威廉公式，流量指数固定为 `n = 1.852`。为同时表达水头损失大小与方向，代码使用有符号形式：

```text
h = S · q · |q|^(n-1)
  = S · q · |q|^0.852
```

案例流量单位为 L/s，管径单位为 mm，因此阻力系数按下式由管长 `L`、管径 `D` 和海森-威廉系数 `C` 直接计算：

```text
S = 10.67L / [C^1.852 · (D/1000)^4.8704 · 1000^1.852]
```

每个环路的 Hardy Cross 校正量为：

```text
Δq = -Σh / Σ(n · S · |q|^(n-1))
   = -Σh / Σ(1.852 · S · |q|^0.852)
```

系统在每轮迭代中依次校正左环和右环。共用管段会依照两个环路的遍历方向分别更新。所有环路闭合差满足阈值后，平差结束。

> 本项目用于算法教学与可视化演示。实际工程设计应结合现行规范、可靠的水力模型、边界条件和校核软件。

## 技术栈

- React 19 + TypeScript
- Vite
- Tailwind CSS 4
- React Flow (`@xyflow/react`)
- Radix UI Tooltip
- Vitest + ESLint

## 本地运行

要求 Node.js 20.19+。

```bash
npm install
npm run dev
```

浏览器访问 Vite 输出的本地地址，默认通常为 `http://localhost:5173`。

## 常用命令

```bash
# 开发服务器
npm run dev

# 算法测试
npm test

# 代码检查
npm run lint

# 生产构建
npm run build
```

## 项目结构

```text
src/
├─ components/                 # 页面、控制面板、计算表格与通用 UI
├─ features/
│  ├─ hardy-cross/             # Hardy Cross 算法与测试
│  ├─ network/                 # 双环案例、节点和管段可视化
│  └─ simulation/              # 单步执行状态与 React Context
├─ App.tsx
└─ main.tsx
docs/screenshots/              # README 功能截图
```

## 验证

当前版本通过以下检查：

- Hardy Cross 算法单元测试
- TypeScript 严格类型检查
- ESLint
- Vite 生产构建
- 桌面端及窄屏交互验证

## License

[MIT](LICENSE)
