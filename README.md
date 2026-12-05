# 氯气的实验室制备与性质验证 · 交互式三维实验

高中化学（人教版必修第一册 第二章第二节）全套装置的单文件交互式三维实验。

**产物：`实验.html` —— 双击即可打开，无需服务器、无外部依赖。**

## 实验内容

`MnO₂ + 4HCl(浓) —Δ→ MnCl₂ + Cl₂↑ + 2H₂O`

生成的氯气依次经过：饱和食盐水除 HCl → 浓硫酸干燥 → 向上排空气法收集并验满
→ 性质验证瓶（干燥/湿润布条对比褪色）→ NaOH 溶液吸收尾气。

第二排是性质验证区：钠 / 铜 / 铁在氯气中燃烧、H₂ + Cl₂ 点燃、氯离子检验（AgNO₃）。

## 功能

| 项 | 说明 |
|---|---|
| 三栏沉浸布局 | 左栏步骤轨、右栏五页面板，两栏都能收起成全屏 |
| 标准模式 | 分步卡片（每步拆成 操作/现象/原理/方程式）+ 四级提示 + 顺序拦截 + 完成评分 |
| 探索模式 | 只给目标不判对错，提交后三项核验 |
| 参数面板 | 盐酸浓度、MnO₂ 用量、滴速、火力、NaOH 浓度、尾气装置，全部真实驱动仿真 |
| 数据页 | 实时读数 + 产气曲线（与仿真同一帧采样） |
| 公式页 | 7 组方程式，点击后镜头飞到对应装置并弹出微观粒子视窗 |
| 微观视窗 | 球棍模型演示 10 个反应的原子重新组合 |
| 思考题 | 11 道，可展开/收起解答 |
| 速度控制 | 0.5× / 1× / 2× / 4× |
| 自动演示 | 旁白驱动镜头、暂停/继续、进度条 |
| 器材说明 | 双击器材弹出三点式说明卡 |
| 交互 | 悬停报名称、拖拽搬动、按住挤压类动作 |
| 音频 | 玻璃/金属/橡胶/水声，程序化合成，M 键静音 |

## 目录

```
实验.html          最终产物（单文件，约 2.6 MB）
index.html         开发入口
style.css          界面样式
spec.md            实验词条：原理/器材/步骤/现象/评分题/常见错误
src/               源码（three.js r149 UMD + window.AF 命名空间）
  content.js       ★ 实验内容数据 AF.SPEC：参数/公式/思考/曲线/微观反应
  params.js        参数面板引擎        learn.js   公式/思考/曲线引擎
  micro.js         微观视窗引擎        layout.js  三栏可收起布局
  lab.js / lab2.js 器材几何（主装置 / 性质验证区）
  kit.js           材质：预乘玻璃、液体折射、体积雾气体、火焰、接触阴影
  vfx.js / vfx2.js 液体、气体、气泡、粒子（主装置 / 性质验证区）
  sim.js           物理/化学模型
  modes.js         标准/探索模式、步骤表、核验与评分
  demo.js          演示时间轴与镜头
  hand.js          半透明示意手（接触求解）
  post.js          后处理：bloom + 暗角 + SSAO
  main.js          渲染、相机、拾取、拖拽、动画循环
vendor/            three.js r149 UMD、GLTFLoader、器材包
assets/            手部模型（base64 内联）
tools/             构建与无头截图/探针脚本
refs/              21 张真实器皿照片（建模与验收依据）
```

## 构建

```bash
node tools/build.mjs          # index.html + src + vendor → 实验.html
```

`tools/nb.mjs` 是给 node-repl 用的运行器（构建 + 无头 Chrome 截图/探针），
路径通过 `configure({ root, chrome })` 传入。

## 调试参数

`?view=` `?mode=` `?init=bench` `?labels=0` `?auto=1&t=` `?click=` `?post=0` `?refr=0`

## 制作方式

由 [chemlab-experiment](https://github.com/yulia02221/chemlab-experiment) skill 构建。

## 其他实验

| 实验 | 位置 | 产物（双击即开） |
|---|---|---|
| 氯气的实验室制备与性质验证 | 仓库根目录 | `实验.html` |
| 乙醛的银镜反应 | [`silver-mirror/`](silver-mirror/) | [`silver-mirror/乙醛的银镜反应.html`](silver-mirror/%E4%B9%99%E9%86%9B%E7%9A%84%E9%93%B6%E9%95%9C%E5%8F%8D%E5%BA%94.html) |
| Fe(OH)₃ 胶体的制备与丁达尔效应 | [`feoh3-tyndall/`](feoh3-tyndall/) | [`feoh3-tyndall/FeOH3-丁达尔效应.html`](feoh3-tyndall/FeOH3-%E4%B8%81%E8%BE%BE%E5%B0%94%E6%95%88%E5%BA%94.html) |

乙醛的银镜反应同样由 [chemlab-experiment](https://github.com/yulia02221/chemlab-experiment) skill 构建，
单文件、零外部依赖；实验词条见 [`silver-mirror/spec.md`](silver-mirror/spec.md)，
自验三件套（`AF.audit()` / `AF.auditLayout()` / `AF.Micro.check()`）均为空。

Fe(OH)₃ 胶体的制备与丁达尔效应同样由该 skill 构建，单文件、零外部依赖；
实验词条见 [`feoh3-tyndall/spec.md`](feoh3-tyndall/spec.md)，自验三件套同样均为空。
