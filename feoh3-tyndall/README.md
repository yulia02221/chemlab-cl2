# Fe(OH)₃ 胶体的制备与丁达尔效应 · 三维虚拟实验室

单文件、双击即开的交互式三维化学实验（three.js r149，无外部依赖）。

- **产物**：`FeOH3-丁达尔效应.html`（`node tools/build.mjs "FeOH3-丁达尔效应.html"`）
- **实验词条**：[spec.md](spec.md)
- **阶段 0 真实参照**：`refs/`（第三方照片，仅供本地参照，不要随产物分发）

## 实验内容

`FeCl₃ + 3H₂O —Δ→ Fe(OH)₃(胶体) + 3HCl`

向沸腾的 40 mL 蒸馏水中逐滴加入 5~6 滴饱和 FeCl₃ 溶液，继续煮沸至液体呈红褐色后立即停止加热。
制得的胶体与 NaCl 溶液、CuSO₄ 溶液、蒸馏水排成一排，在暗处用红色激光笔从侧面照射：
只有胶体出现光亮的通路（丁达尔效应）。

## 目录

```
index.html  style.css      界面骨架与样式
src/content.js   ★ 实验内容数据 AF.SPEC（参数 / 公式 / 思考 / 曲线 / 微观反应）
src/sim.js       物理 / 化学模型（升温、沸腾、水解成胶、聚沉、冷却）
src/modes.js     标准 / 探索两种模式、步骤表、错误码、核验与复盘
src/lab.js       器材几何（铁架台、石棉网、酒精灯、四只烧杯、试剂瓶、滴管、玻璃棒、激光笔）
src/vfx.js       现象：液体、胶体着色、气泡、杯口白汽、火焰、丁达尔光柱、液滴
src/main.js      场景、相机、拖拽式手动操作、动作序列、渲染循环、机械自检
src/demo.js      自动演示：旁白驱动镜头 + 三档取景
src/ui.js        数据面板与器材说明卡
src/assembly.js  器材拆装
src/kit.js params.js learn.js micro.js layout.js post.js audio.js hand.js manual.js   引擎（与参考实现一致）
tools/build.mjs  单文件构建
tools/shot.mjs   无头 Chrome 截图 / 探针（验收用）
```

## 参数面板

每一项都真实驱动仿真，改错了有看得见的后果：

| 参数 | 后果 |
|---|---|
| 酒精灯火力 0.5~1.5× | 烧开耗时 55.9 / 29.4 / 20.6 s；低于 0.6 判为火力太小 |
| 水的种类 | 自来水含电解质 → 胶体聚沉（floc = 1） |
| FeCl₃ 溶液 | 稀溶液浓度不够 → 胶体只有 0.22 |
| 激光颜色 | 绿光 / 蓝紫光下浓 CuSO₄ 也会出现弱光路（散射 0 → 0.34），对照不如红光严谨 |

## 自验

```js
AF.audit()          // 材质 / 清晰度 / 零依赖，必须 []
AF.auditLayout()    // 包围盒重叠，必须 []
AF.Micro.check()    // 微观反应原子守恒，必须 []
__af.demoRun(900)   // 演示整条时间轴同步跑完：active 归 0、idx 走满
```

验收用的 URL 参数：`?view=` `?mode=` `?init=bench` `?labels=0` `?auto=1&t=` `?click=` `?dbl=` `?refr=0` `?post=0`
