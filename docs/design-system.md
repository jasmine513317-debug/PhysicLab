# PhysicLab 仪器设计系统

> 一套「精密仪器 · 现代编辑设计 · 天文台控制台」的深色界面语言。
> 本次改造只落在视觉层：token、字体、表面、图标、插画与样式结构。物理计算、存储、导入导出、路由和交互逻辑均未改动。

![首页](./design/home.jpg)

---

## 1. 设计原则

1. **单色为主，领域色点睛。** 界面 80% 以上使用石墨蓝中性色；琥珀、薄荷、淡蓝只用于数据、状态、领域标识与可交互反馈。
2. **仪器 plate。** 面板由「略亮的填充 + 1px 边框 + 顶部 1px 高光 + 深阴影」构成；层次靠明度差和线，不靠大圆角、渐变光斑和霓虹发光。
3. **三种字体，各司其职。** Inter 负责界面，JetBrains Mono 负责读数与标签，Iowan Old Style / Palatino / Songti 负责展示级文字。
4. **编辑式留白与对齐。** 使用 4px 基线，左边界统一；标题与图注形成「馆藏展签」的节奏。
5. **动效克制且有物理感。** 只动 transform / opacity；默认 150ms 微交互，220–260ms 面板与布局；所有动画可被「减少动态效果」关闭。
6. **数据必须带单位，数字必须等宽。** 所有读数和参数输入使用 `font-variant-numeric: tabular-nums`，避免数值跳动造成视觉抖动。

---

## 2. 色板

### 2.1 石墨蓝表面与文本

| Token | Hex | 用途 |
| --- | --- | --- |
| `--pl-background` → `--background` | `#0A0E14` | 页面底色、顶栏、Hero 背景 |
| `--pl-lifted` → `--sidebar` | `#0E141D` | 侧边栏、抬升页面层 |
| `--pl-canvas` → `--canvas` | `#0B1017` | 画布、仪器屏底 |
| `--pl-panel` → `--panel` | `#141D28` | 主面板、卡片、仪器屏 |
| `--pl-panel-2` | `#1A2532` | 次级面板、输入框、仪器顶栏 |
| `--pl-raised` → `--raised` | `#223040` | 按钮、凸起控件 |
| `--pl-hover` → `--hover` | `#2A3B4F` | hover 底色 |
| `--pl-line` → `--line` | `#253342` | 1px 细线 |
| `--pl-line-strong` → `--line-strong` | `#3B4F63` | 强边框、激活边界 |
| `--pl-text` → `--text` | `#EDF2F7` | 正文、标题 |
| `--pl-soft` → `--soft` | `#C8D4E0` | 次级正文、按钮文字 |
| `--pl-dim` → `--dim` | `#A3B1C2` | 说明、标签 |
| `--pl-subtle` → `--subtle` | `#8798AB` | 最弱一级文本；正文不会低于这一级 |

**对比度（WCAG 2.1，实测）：**

| 文本 token | 对 `--background` | 对 `--panel` | 对 `--pl-panel-2` | 对 `--raised` |
| --- | --- | --- | --- | --- |
| `--text` #EDF2F7 | 17.17:1 | 15.08:1 | 13.76:1 | 11.91:1 |
| `--soft` #C8D4E0 | 12.85:1 | 11.28:1 | 10.30:1 | 8.91:1 |
| `--dim` #A3B1C2 | 8.86:1 | 7.79:1 | 7.11:1 | 6.15:1 |
| `--subtle` #8798AB | 6.55:1 | 5.75:1 | 5.25:1 | 4.54:1 |

所有正文层级均达到 AA（≥ 4.5:1）。`--line`、`--tick` 只用于非文本装饰，不承担阅读内容。

### 2.2 语义色

| Token | Hex | 用途 |
| --- | --- | --- |
| `--energy` | `#E9BB70` | 仪器琥珀：主按钮、激活态、关键读数、力学领域 |
| `--energy-strong` | `#F2CE93` | 琥珀 hover |
| `--energy-ink` | `#1A1207` | 琥珀底上的文字（对比度 10.42:1） |
| `--accent` | `#9BD9E8` | 仪器青：数据高亮、坐标、刻度、信息标识 |
| `--accent-ink` | `#08171E` | 青色底上的文字（对比度 11.71:1） |
| `--field` | `#72CFA5` | 电磁领域、电场相关状态 |
| `--trajectory` | `#A8BFFF` | 天体领域、轨迹数据 |
| `--comparison` | `#D5B8F5` | 对比量（既有语义保留） |
| `--warning` | `#F08080` | 警告、删除确认、错误（对 `--panel` 6.56:1） |
| `--selected-bg` | `#2A3A4B` | 选中工具/导航底色 |
| `--selected-ink` | `#F4F8FB` | 选中态文字 |
| `--selected-border` | `#E9BB70` | 选中态 1px 边界 |
| `--focus-ring` | `#E9BB70` | 全局 2px 焦点环 |
| `--selection` | `#244352` | 文本选区底色（对 `--text` 9.32:1） |

**领域色映射（全站固定）：**

| 领域 | Token | Hex |
| --- | --- | --- |
| 力学 | `--domain-mechanics` | `#E9BB70` |
| 电磁 | `--domain-electromagnetism` | `#72CFA5` |
| 天体 | `--domain-astrophysics` | `#A8BFFF` |

主按钮使用琥珀、数据高亮使用青色，是为了把「操作」与「信息」分开：用户先看到暖色的动作，再看到冷色的数据。这也是 `--energy` 与 `--accent` 并存的原因。

### 2.3 纪律

- 不新增彩色渐变背景、紫色光斑、霓虹 glow。
- 阴影只使用中性黑与白色高光，不使用蓝/紫/彩色的光晕。
- 领域色只出现在领域标识、数据、状态灯与图标上；不用于大面积背景。
- `--background` 不使用纯黑 `#000`。

---

## 3. 字体与层级

### 3.1 三种字体

| 角色 | 字体栈 | 用途 |
| --- | --- | --- |
| UI / 正文 | `--font-sans`：Inter Variable → 微软雅黑 UI / PingFang SC / Noto Sans CJK SC | 导航、按钮、说明、表单 |
| 读数 / 标签 | `--font-mono`：JetBrains Mono Variable → 中文回退 | 数字、单位、坐标、参数、代码、标签、状态 |
| 展示 / figure | `--font-figure`：Iowan Old Style → Palatino Linotype → Palatino → Georgia → Songti SC → STSong → Noto Serif CJK SC → Source Han Serif SC → SimSun → serif | Hero、页面标题、板块标题、实验名称 |

### 3.2 层级表

| 角色 | 字号 | 字重 | 行高 / 字距 | 字体 | 示例 |
| --- | --- | --- | --- | --- | --- |
| Hero 大标语 | `clamp(44px, 5.4vw, 76px)` | 400 | 1.03 / -0.02em | figure | 让想法，成为实验。 |
| 页面标题 | `clamp(40px, 4.8vw, 60px)` | 400 | 0.98 / -0.02em | figure | 实验库、选择实验方向 |
| 工具桌面板标题 | 26–34px | 400 | 0.98 / -0.02em | figure | 电磁学、几何工作室 |
| 板块标题 | `clamp(26px, 2.8vw, 34px)` | 400 | 1.16 / -0.01em | figure | 从一个物理模型开始 |
| 卡片 / 实验名称 | 22–31px | 400 | 1.06–1.15 / -0.01em | figure | 经典力学、斜抛运动 |
| 正文 | 14px | 400 | 1.65 | sans | 段落与说明 |
| 面板正文 | 11.5–12.5px | 400–550 | 1.5–1.6 | sans | 参数标签、过滤器 |
| 小标签 | 9.5–10px | 500 | 0.12–0.18em，英文大写 | mono | PHYSICLAB、实验方向、APEX |
| 读数数字 | 9.5–16px | 500 | `tabular-nums` | mono | 2.55 m、1.44 s、10.19 m |
| 单位 | 10px | 500 | 0.02em | mono | m、s、m/s²、N/C |

**排版规则：**

- 中文大标题不用超粗黑体；展示级中文走衬线或 400 字重。
- 英文小标签统一大写并增加字距；中文小标签使用小字号、中等字重，保留原中文文案。
- 所有数字使用等宽数字与 `tabular-nums`；右侧对齐的参数输入不会因为数字变化而抖动。
- 标题左对齐，Hero、实验库、选择页的标题和正文共享同一条左边界。

---

## 4. 尺寸、圆角、阴影与材质

### 4.1 间距与基线

| Token | 值 |
| --- | --- |
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 24px |
| `--space-6` | 32px |
| `--space-7` | 48px |
| `--space-8` | 64px |

页面主要布局、面板内边距和控件间距都落在 4px 网格上。

### 4.2 圆角

| Token | 值 | 用途 |
| --- | --- | --- |
| `--radius-xs` | 4px | 小标签、状态 chip |
| `--radius-sm` | 5px | 小输入、图标按钮 |
| `--radius-md` | 8px | 按钮、普通输入、小面板 |
| `--radius-lg` | 10px | 主面板、卡片、仪器屏 |

不使用 20px+ 的大圆角或全站胶囊化控件。

### 4.3 控件尺度

| Token | 值 |
| --- | --- |
| `--control-height` | 38px |
| `--control-height-sm` | 32px |
| `--control-height-lg` | 46px |
| `--control-height-touch` | 44px |
| `--icon-size` | 38px |
| `--icon-size-sm` | 30px |
| `--icon-size-touch` | 44px |

### 4.4 阴影与高光

| Token | 值 | 用途 |
| --- | --- | --- |
| `--plate-shadow` | `0 22px 48px -30px #000000d9, inset 0 1px 0 #ffffff0a` | 仪器 plate 的默认投影与顶部高光 |
| `--lift` | `0 12px 28px -18px #000000cc, inset 0 1px 0 #ffffff08` | 小卡片/缩略图的轻微抬升 |
| `--shadow-menu` | `0 18px 44px -18px #000000e0` | 下拉菜单、设置浮层 |
| `--shadow-overlay` | `0 26px 64px -24px #000000eb` | 模态/数据面板 |
| `--plate-highlight` | `#ffffff0a` | 顶部 1px 高光 |
| `--plate-highlight-strong` | `#ffffff38` | 主按钮上的高光 |

### 4.5 材质与纹理

- **面板：** 1px `--line` 边框 + 顶部高光 + 深阴影；浮层才使用轻毛玻璃（`backdrop-filter: blur(14px) saturate(115%)`），正文区域保持实体深色。
- **噪点：** 全局固定层，SVG `feTurbulence` 生成，`opacity: .028`，静态存在；减少动态效果模式下仍然保留，不影响可读性。无外部图片。
- **坐标纸：** Hero 与仪器屏用 24–48px 的极淡网格，颜色取 `--pl-grid-line` / `--pl-grid-line-strong`；实验台、几何画布保留原有的坐标网格与读数值。
- **启动 / 首页背景：** 石墨底 + 极淡网格；移除原有星空、行星、星云图和满屏粒子。

---

## 5. 动效规范

| Token | 值 | 用途 |
| --- | --- | --- |
| `--motion-fast` | 150ms | 按钮、链接、图标、卡片 hover |
| `--motion-base` | 220ms | 面板、菜单 |
| `--motion-panel` | 220ms | 面板展开 |
| `--motion-layout` | 260ms | 布局切换 |
| `--motion-ease` | `cubic-bezier(.2, .8, .2, 1)` | 统一缓动，接近弹簧的起止感 |

- **微交互：** 按钮 hover 只做 1px 抬升 + 明度/边框变化；active 回落 1px；焦点环统一 2px 琥珀色。
- **入场：** Hero 文案与仪器屏使用 420–560ms 的 `opacity + translateY` 入场；无无限循环动画。
- **启动序列：** 品牌标记 → 三阶段自检（应用资源 / 物理核心 / 实验环境）→ 进度条与刻度 → 进入；复用原有加载进度状态，不制造额外最短等待。
- **数据动效：** 首页仪器屏的轨迹用琥珀色描边逐段绘制，质点随时间移动，速度矢量随运动方向变化；减少动态效果时固定在一个静止姿态。
- **减少动态效果：** 同时响应 `prefers-reduced-motion` 与 `data-quiet`。关闭非必要动画、入场和 hover 位移，只保留状态反馈。HeroSimulation 在媒体查询或 `data-quiet` 变化时立即重绘；噪声纹理和静态网格仍保留。
- **已移除的持续装饰：** 首页星空、星云、行星和 `launch-canvas` 动画；选择页旋转轨道与星尘粒子；选择卡片里的旋转/呼吸/描边循环；运行状态灯的呼吸动画。

---

## 6. 五个关键界面

### 6.1 首页（编辑式分栏 Hero）

![首页桌面端](./design/home.jpg)

- 左栏：`PHYSICLAB — 交互式物理实验室` 展签、衬线大标语「让想法，成为实验。」、一句说明、琥珀主按钮「开始实验」、次级链接「浏览实验方向」。
- 右栏：一块真正的仪器屏——标题栏、24px 网格、坐标轴/刻度、APEX 与速度矢量、等宽读数。数值与单位：`2.55 m`、`1.44 s`、`10.19 m`；参数行 `v₀ 10.00 m/s`、`θ 45.0°`、`g 9.81 m/s²`。
- 仪器屏四角加入细 L 形基准标记，顶部有 `实时模拟` 状态点与 `EXP · 001 / 60 Hz` 编号。
- 下方「从一个物理模型开始」「从现成实验进入工作区」「继续最近的项目」三段使用同一套板块标题、左侧领域竖线、扁平卡片与编号。

![首页移动端](./design/home-mobile.jpg)

### 6.2 实验库

![实验库](./design/library.jpg)

- 页面抬头改为衬线大标题 + 展签式 kicker + 三领域色细线；右侧 `记录 / 存储` 改为仪器读数条。
- 筛选区是统一 plate：搜索、领域、排序标签使用等宽小字，输入框使用 `--panel-2`。
- 已保存实验采用横向「记录卡」：左侧 3px 领域竖条、衬线实验名、编号、预览缩略图、等宽元信息与右侧操作；hover 只改变背景和边框。
- 空状态使用新的 `EmptyInstrument` 线性插画（坐标纸 + 未完成抛体轨迹）和引导按钮。

### 6.3 实验台 / Studio

![实验台与参数面板](./design/lab.jpg)

- 顶部标题使用衬线实验名输入；`运行` 按钮改为琥珀，停止/单步等图标统一 1.5px 描边。
- 工具栏、状态栏、速度、画布与底部工具条分别使用 `--panel` / `--background` / `--canvas`，用 1px 线分区；移除了蓝色发光和渐变条。
- 运行状态灯使用领域色（力学为琥珀）；状态栏仍保留 `0.000 s`、`固定步长 · 60 Hz` 等等宽读数。
- 空画布保留原有提示文案，增加 `EmptyInstrument` 模板插画和淡坐标纸背景；画布坐标、网格、HUD 与坐标显示选项全部保留。
- 侧边栏激活项使用统一选中色与 2px 琥珀标记；顶部保存状态增加小圆点（本地工作区为灰，已保存为薄荷绿）。

### 6.4 参数面板

![参数面板（环境）](./design/inspector.jpg)

- 参数面板是一块独立 plate：`--panel` 底、`--line-strong` 边框、10px 圆角与深阴影；不再使用高亮蓝色边框。
- 标题为「参数」+ 小图标；`物体 / 环境` tab 使用选中底色 + 2px 琥珀下划线。
- 分组编号（`01 坐标设置`、`02 模拟设置`…）使用等宽小字，组间以 1px 细线分隔。
- 标签到数值之间用点状引线；数值输入右对齐、等宽、带单位，`tabular-nums`。
- 开关、下拉、只读输出统一到 `--panel-2` 与 `--line`；开关打开时使用琥珀色。
- 设置里的「减少动态效果」与「桌面属性宽度」滑杆保留原逻辑，滑杆改为带细刻度的仪器指针样式。

### 6.5 实验卡片

![选择实验方向与模板卡片](./design/chooser.jpg)

- 选择页的三块方向卡：顶部 2px 领域线、衬线标题、单色线稿场景、底部 `进入` 行；不再使用星尘粒子、旋转轨道和彩色光晕。
- 展开的实验列表：每个模板链接是一张小记录卡，左侧 2px 领域色竖线，右侧有 1–2 个难度点（基础 1 点 / 进阶 2 点，`aria-hidden`，不改变链接可访问名称）。搜索与难度筛选保留原逻辑。
- 首页领域卡与选择页卡片共用：`--panel` 填充、`--line` 边框、plate 阴影、hover 1px 位移。

### 6.6 启动自检

![启动自检](./design/startup.jpg)

- 品牌标记使用新的单色轨道几何符号；启动页把三阶段自检、进度条和刻度集中在同一块「仪器面板」内。
- 原有 `startupSteps`、进度 `aria-valuenow`、`aria-valuetext` 与 `sessionStorage` 跳过逻辑保持不变。

---

## 7. 细节清单对照

| 细节 | 落地方式 |
| --- | --- |
| 数字读数带单位，等宽 + tabular-nums | 首页仪器屏、实验台读数、参数面板输入/输出、页面读数条；`--numeric-font` / `--numeric-variant` 保持不变 |
| 刻度 / 标尺母题 | 启动进度条下方刻度、range 轨道刻度、仪器屏坐标轴刻度与 L 形角标 |
| 英文标签大写 + 字距；中文小字重 | `.page-kicker`、`.home-section-kicker`、`.chooser-code`、`.prop-group h3`；中文保持原文 |
| 状态小圆点 | `.status-dot`（实时模拟）、`.sim-status i`（运行，领域色）、`.studio-save::before`（保存状态） |
| 滑杆做成仪器旋钮 / 指针 | `input[type=range]` 自定义 track / thumb（WebKit + Firefox），琥珀拇指与刻度轨道 |
| 画布角标 / 坐标读数 | Hero 仪器屏四角 L 标 + 坐标轴/APEX/速度/时间读数；实验台原坐标 HUD 与显示选项保留 |
| 按钮 hover / focus | hover 1px 位移 + 明度/边框；focus-visible 统一 2px 琥珀焦点环 |
| 图标统一线性 1.5px | 控件内 Lucide 图标统一 `stroke-width: 1.5`；品牌标记自绘 SVG |
| 空状态线性插画 | `EmptyInstrument` 用于实验库空状态、首页最近项目空状态、空画布 |
| 品牌标记 | `BrandMark` 单色轨道几何符号；用于 header、侧边栏、启动页、页脚与 favicon |
| 面板材质 | 1px 线 + 顶部高光 + 深阴影；顶部/底部 token 驱动 |
| 噪点纹理 | `body::after` 静态 SVG 噪点，opacity 0.028；减少动态效果下仍可用 |
| 减少动态效果 | 媒体查询 + `data-quiet`；CSS 关闭非必要动画，HeroSimulation 监听并停止循环 |
| 配色纪律 | 全部颜色从 `:root` token 读取；组件内不新增主题硬编码色（阴影 token 与掩码使用中性 rgba/hex 是材质常量） |
| 响应式 | 原侧边栏折叠、移动抽屉、沉浸模式和断点不变；Hero 在 ≤900px 堆叠、在低高度横屏压缩仪器屏保持首屏 CTA |
| 可访问性 | 文本 token 全部达到 WCAG AA；焦点环 2px；aria-label、aria-valuenow、role 等保持；难度点 aria-hidden |

---

## 8. 实现落点

| 文件 | 变更 |
| --- | --- |
| [`src/instrument.css`](../src/instrument.css) | **全局设计系统**：第 01 节为可直接使用的 CSS 变量（覆盖/扩展现有 `:root`，并给 `.paper` 同名 token 做统一映射）；后续是基础、控件、面板与页面级视觉覆盖。在 `src/main.tsx` 最后加载。 |
| [`src/BrandMark.tsx`](../src/BrandMark.tsx) | 单色轨道几何品牌标记 |
| [`src/EmptyInstrument.tsx`](../src/EmptyInstrument.tsx) | 空状态线性插画 |
| [`src/HeroSimulation.tsx`](../src/HeroSimulation.tsx) | 首页 Canvas2D 仪器屏：坐标轴、刻度、轨迹、质点、速度矢量、APEX；颜色/字体从 CSS token 读取，响应 reduced-motion 与 `data-quiet` |
| [`src/splash/SplashScreen.tsx`](../src/splash/SplashScreen.tsx) | 首页 Hero 结构；启动自检结构；移除星空/行星装饰性媒体渲染，保留原 props 与进度语义 |
| [`src/App.tsx`](../src/App.tsx) | 品牌标记替换、保存状态 `data-state`、空状态插画 |
| [`src/ExperimentChooser.tsx`](../src/ExperimentChooser.tsx) | 实验列表难度点（视觉标记，aria-hidden） |
| [`src/Viewport.tsx`](../src/Viewport.tsx) | 空画布插画替换 |
| [`public/favicon.svg`](../public/favicon.svg) | 新品牌标记与新色板 |
| [`src/main.tsx`](../src/main.tsx) | 最后引入 `instrument.css`，保证在既有样式与 `splash.css` 之后生效 |
| `e2e/splash.spec.ts`, `e2e/studio-home.spec.ts`, `e2e/design-system.spec.ts` | 更新已过时的视觉断言（旧星空 Hero/旧 h1）；新增色板、衬线字体、琥珀主操作与 reduced-motion 断言 |

**主题属性兼容：** `html` 上的 `data-type="software"`、`data-radius="soft"`、`data-buttons="solid"`、`data-motion` 原样保留；`data-quiet` 仍是减少动态效果的唯一运行时开关。

---

## 9. 没有改动的功能点

- **物理与数值：** Planck 力学积分、刚体/斜面/弹簧/绳杆/碰撞、抛体、3D Rapier 工作台、天体/双体/三体/黑洞、静电场与等势线、光学、电路、RC、电磁感应、带电粒子、几何曲线/曲面、数据采样、分析与对比计算均未改动。没有修改任何公式、步长、初始条件或单位换算。
- **存储：** IndexedDB 读写、会话恢复、版本迁移、备份/恢复、页面刷新后的恢复逻辑均未改动；`repository.ts`、`backup.ts` 未改。
- **导入导出：** 实验 JSON、场景 JSON、CSV 导出、历史回放与录制数据的格式和按钮行为未改。
- **路由：** `/`、`/lab`、`/experiments`、`/geometry` 以及 `?new=1&choose=1`、模板、3D、扩展实验、保存 ID 等 URL 规则未改。
- **启动逻辑：** `Startup.tsx` 的模块准备、超时、`sessionStorage` 跳过、`prefers-reduced-motion` 判断均未改；`SplashScreen` 的 `completed/leaving/storageUnavailable/ready` props 与进度 aria 语义保持。
- **交互：** 运行/暂停、单步、重置、保存、撤销/重做、拖拽、绘制、连接工具箱、选择、参数编辑、分析面板、历史回放、方向选择、模板搜索、库内搜索/筛选/排序/重命名/复制/删除/导入导出都没有改处理器与可达性名称。
- **设置：** 全局沉浸模式、减少动态效果、桌面属性宽度、本地工作区策略保留。
- **页面：** 扩展实验、三维工作台、三维自由接线、霍尔元件、静电粒子加速器、几何工作室、天体物理、光学/电路、分析图表、实验库与启动页全部存在；没有隐藏、移除控件或删除入口。
- **部分文案：** 原有中文文案未翻译、未删除。主标语从加载层移到首页 Hero 的 `h1`；原「交互式物理实验室」移入同屏 `PHYSICLAB — 交互式物理实验室` 展签。新增的「实时模拟」「最高点」「滞空时间」「水平射程」等只是仪器屏标签。

---

## 10. 验证与自检

- `npm run test`：**34 个测试文件、237 个用例全部通过。**
- `npm run build`：通过（`tsc --noEmit && vite build`）。
- Playwright：设计系统、启动页与首页相关套件 31 项通过；**完整 E2E 套件 145 项全部通过**（Chromium，生产构建）。
- 回归检查：以 390×844、844×390、768×1024、1366×768、1920×1080 检查首页、实验台、参数面板、实验库、几何、静电场与天体页面，无横向溢出，首次加载后按钮可达。
- 生产视觉审查截图位于 `test-results/visual-review/`（包括 `home-390x844.png`、`chooser-1366x768.png`、`properties-768x1024.png`、`analysis-1366x768.png` 等）。

**遮住品牌自检：** 保留「遮住 PhysicLab」后仍成立的特征：石墨蓝仪器面板、衬线大标语、琥珀主操作、等宽单位读数、领域色状态灯、坐标纸网格、展签式小标签、线性插画与启动自检序列。视觉语言指向「一台被认真设计过的科学仪器」，而不是通用落地页模板。

---

## 11. 取舍说明

1. **没有新增「跳过启动」按钮。** 现有启动层是资源加载反馈，不是固定时长的装饰性 intro；加载完成即进入，正常情况下在 1.2s 内，人为加一个「跳过」会改变启动语义或在应用 chunk 未到时暴露空白页。若未来产品确认要做固定 1.2s 的品牌开场，再在该层增加 skip 更合理。
2. **没有做数字滚动动画。** 已统一 `tabular-nums` 与等宽数字避免抖动；滚动数字需要改数值渲染组件，会触及读数的格式化逻辑与既有测试。本次优先保证数据链路零改动。
3. **不新增浅色主题。** 深色为唯一默认主题；设置里的「减少动态效果」和沉浸模式已接通。旧 `.paper` 命名保留，但 token 已统一映射到深色石墨面。
4. **首页移除星空/行星/星云。** 它们与「精密仪器、天文台控制台、博物馆展签」的方向冲突，也与「禁止满屏粒子、漂浮球体」的反面清单冲突。对应的旧视觉断言已改成新 Hero 的可访问结构，不涉及功能断言。
