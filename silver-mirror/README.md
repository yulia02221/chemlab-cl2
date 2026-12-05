# 乙醛的银镜反应 · 三维虚拟实验室

单文件、双击即开的交互式三维化学实验（three.js r149，无外部依赖）。

- **产物**：`乙醛的银镜反应.html`（`node tools/build.mjs "乙醛的银镜反应.html"`）
- **实验词条**：[spec.md](spec.md)
- **阶段 0 真实参照**：`refs/`（第三方照片，仅供本地参照，不要随产物分发）

## 目录

```
index.html  style.css      界面骨架与样式
src/content.js   ★ 实验内容数据 AF.SPEC（参数 / 公式 / 思考 / 曲线 / 微观反应）
src/sim.js       物理 / 化学模型（银的形态分配、银镜反应动力学、银镜质量）
src/modes.js     标准 / 探索两种模式、步骤表、错误码、核验与复盘
src/lab.js       器材几何（试管、试管架、胶头滴管、废液缸为自建，其余复用参考工厂）
src/vfx.js       现象：液体、沉淀、银镜 / 银粉、液滴、水汽、气泡、火焰
src/main.js      场景、相机、拖拽式手动操作、动作序列、渲染循环、机械自检
src/demo.js      自动演示：旁白驱动镜头 + 三档取景
src/ui.js        数据面板与器材说明卡
src/assembly.js  器材拆装
src/kit.js params.js learn.js micro.js layout.js post.js audio.js hand.js manual.js   引擎（与参考实现一致）
tools/build.mjs  单文件构建
tools/shot.mjs   无头 Chrome 截图 / 探针（验收用）
```

## 自验

```js
AF.audit()          // 材质 / 清晰度 / 零依赖，必须 []
AF.auditLayout()    // 包围盒重叠，必须 []
AF.Micro.check()    // 微观反应原子守恒，必须 []
__af.demoRun(900)   // 演示整条时间轴同步跑完：active 归 0、idx 走满
```

验收用的 URL 参数：`?view=` `?mode=` `?init=bench` `?labels=0` `?auto=1&t=` `?click=` `?dbl=` `?refr=0` `?post=0` `?hand=0`
