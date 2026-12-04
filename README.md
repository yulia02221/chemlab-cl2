# 氯气的实验室制备与性质验证 · 交互式三维实验

高中化学（人教版必修第一册 第二章第二节）全套装置的单文件交互式三维实验。

**产物：`实验.html` —— 双击即可打开，无需服务器、无外部依赖。**

## 实验内容

`MnO₂ + 4HCl(浓) —Δ→ MnCl₂ + Cl₂↑ + 2H₂O`

生成的氯气依次经过：饱和食盐水除 HCl → 浓硫酸干燥 → 向上排空气法收集并验满
→ 性质验证瓶（干燥/湿润布条对比褪色）→ NaOH 溶液吸收尾气。

## 功能

| 项 | 说明 |
|---|---|
| 标准模式 | 分步卡片 + 四级提示 + 顺序拦截 + 完成评分 |
| 探索模式 | 只给目标不判对错，提交后三项核验 |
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
  lab.js           器材几何
  kit.js           材质：预乘玻璃、液体折射、体积雾气体、火焰、接触阴影
  vfx.js           液体、气体、气泡、粒子
  sim.js           物理/化学模型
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
