# Dae · 个人站设计规范

版本：1.4 · 2026-12-28

本文是个人站的长期维护约定。参考成熟设计系统的交互、信息层级与无障碍原则，不照搬它们的视觉组件。以下区分已经确定的设计基线与后续验收目标，未通过验收的要求不得宣称已实现。

## 1. 方向

- **像进入不同的房间，而不是一张无限下滑的简历。** 每个主要栏目是独立路由、独立画面。宽屏优先一屏一景，窄屏允许自然滚动。
- **插画负责情绪，界面负责信息。** 首页是孤寂、深蓝、安静的夜晚；人物保持仰望星空的姿势。其他三个主要场景同样以深夜色调为主：作品是冷青实验工作台；写作是淡紫夜读灯；近况是暖金日程与手稿。文字、导航和按钮必须是真实可操作的 HTML，不嵌入图片或画布。
- **阅读优先。** 文章详情继续用淡米黄背景，不把动态星空、粒子或全屏展示布局带入正文。
- 避免企业后台风格、层层卡片、过量徽章、强调色泛滥、强制滚动与无意义的动效。未经明确确认，不改变已发布内容、联系方式和原有功能。

## 2. 独立场景与导航

| 页面 | 路由 | 视觉和交互 |
|---|---|---|
| 首页 | `/` | 夜景与人物，三个主要入口，右上角账户菜单。宽屏左文右景，手机独立裁切。 |
| 作品 | `/projects` | 工作台插画＋作品列表。区分源码、可运行作品、详细说明，渐进展开。 |
| 写作 | `/writing` | 书页插画＋文章目录。标题、类型、日期清楚。 |
| 正在做的事 | `/now` | 日程插画＋真实近况，不重复首页介绍。 |
| 文章详情 | `/writing/:slug` | 安静的连续阅读页，左侧悬浮目录、相关内容。 |

- 左上角站名仅显示 Dae；主要入口只保留中文短名称（作品、写作、近况），取消编号、英文前缀与装饰标签。首页主内容不超过 50 字；页脚右对齐，仅保留 GitHub、邮箱（中文链接）。首页仅保留主标题及三个入口，取消身份文字和画面中的动效按钮。
- 顶部菜单跨页面保持位置、顺序、含义；当前栏目有下划线或文字状态，并使用 `aria-current="page"`。站名返回首页，文章返回写作页。兼容原 `/#projects`、`/#writing`、`/#about`。
- 链接必须支持直接访问、刷新、分享和浏览器前进/后退。场景内容超出时允许列表滚动；不为塞进一屏裁切内容。
- 文章目录点击跳到真实锚点，正文滚动时高亮当前小节并保证其可见。移动目录可折叠，点选后收起。禁止强制替用户滚动正文。
- 账户入口保持收敛；鼠标、触屏、键盘均可打开。后续菜单改动应支持 Escape 关闭及焦点恢复。

## 3. Design Token

原则：Fluent 2 的 4px 细节刻度与 Atlassian、Ant、Carbon 的 8px 主节奏结合。采用语义变量，不让每个组件随意发明独立样式。

| 类别 | 基线或维护目标 |
|---|---|
| 间距 | 4、8、12、16、24、32、40、48、64、80px；4/8 用于细节，12/16 组内，24/32 组间，48/64/80 场景留白。 |
| 页面框架 | 场景内容上限 1120px；桌面边距约 24–48px，手机 18px。对齐思想统一，不机械套用 24 栏。 |
| 阅读框架 | 外框 720px；中文正文 17px / 1.75，行宽约 38em（约 35–45 个汉字）；手机行高 1.8，左右边距 18px；英文正文 65ch / 1.75。 |
| 阅读配色 | 底色 `#F7F3E8`，主文 `#152018`。 |
| 夜景配色 | 背景 `#07122D`，主字 `#F5F4F2`、次字浅灰蓝；局部渐变遮罩保持文字可读。 |
| 场景强调 | 深色基底 `#0C1627`；作品青 `#A9DCCB`、写作淡紫 `#CCB9F2`、近况暖金 `#F1C999`，均以深色内容面板及浅色文字呈现。 |
| 文章类型 | 文章详情：技术笔记浅金 `#F4DEAF` / 墨色 `#6F411B`；学习与行动淡紫 `#E9DCF0` / 墨色 `#5B3D75`。写作目录采用对应深色标签底及浅金、淡紫文字。 |
| 圆角 | 控件 4–6px；内容场景 14–17px。仅必要边界使用细线、阴影。 |
| 动效目标 | 控件反馈 100–160ms、展开 180–240ms、若采用场景进入淡入 160–240ms；自然减速，不阻止导航。 |

逐步整理为 `--space-*`、`--color-text`、`--color-surface`、`--color-accent`、`--motion-fast` 等基础与语义变量。场景只覆盖语义值；不强制一次性重构现有 CSS。上述色板及时间为站点的选择，不是六套设计系统的原样规范。

## 4. 排版与信息层级

- 大标题用衬线保持文学感；正文中文使用系统无衬线，英文正文可用衬线，代码等宽。沿用当前字重、字号体系，避免频繁更换字体。
- 标题主要靠字号、字重和留白建立层级。章节之间距离大于标题与后一段的距离；少用分隔线。标题换行保留语义，不对中文套用英文负字距。
- 正文段间距约 1em，代码与表格可局部横向滚动，图片不溢出；图注从属于正文但清晰。正文链接有颜色之外的可识别提示，例如下划线。
- 每页清楚的 H1，后续 H2/H3 层级合理。不要把日期、分类、简介做成第二个主标题。

参考：[Cuvii · Typography](https://cuvii.dev/notes/typography/)。

## 5. 交互状态

| 状态 | 行为 |
|---|---|
| 默认 | 入口语义清楚，没有动画也能理解用途。 |
| Hover | 仅在支持 hover 的设备使用轻微颜色、下划线或位移。不把必要内容藏在 hover 中。 |
| Focus | `:focus-visible` 清晰描边，约 2px，适当偏移。Tab 可找到每个交互目标，焦点不被浮层遮挡。 |
| Pressed | 即时且短促的回应，不导致布局跳动。 |
| Current / Selected | 明确视觉标记，按语义选用 `aria-current`、`aria-pressed` 或 `aria-expanded`。 |
| Loading | 只在真实请求发生时表示加载，保留原有内容尺寸和可用导航。 |
| Disabled / Error | 不只依赖灰色或图标；说明原因与恢复动作，重要错误不能只显示几秒。 |

导航用链接、操作用按钮、渐进公开用 details/summary 等原生语义。不用 div 模拟交互。优先局部反馈：展开作品不刷新全页，失败可重试，收藏/登录明确展示真实结果。所有主要操作存在键盘和触屏等效路径。

## 6. 人物、流星与 WebGL

- 首页角色保持侧脸和夜色。固定镜头、表情、眼睛和身体，仅松散发丝以八秒周期随风缓动；人物不响应鼠标、触摸、点击或键盘，不跟随指针，不设置互动热点。人物动作与星空、导航彼此独立。
- 画布仅渲染视觉，`aria-hidden`，不拦截导航。纯装饰画面不接受输入；动效减少选项收进右上角已有菜单，保持可访问，不在主画面显示控制按钮。在动效关闭时也保留完整静态插画。
- 遵循 `prefers-reduced-motion: reduce`，关掉持续星点、流星与角色微动。自动持续超过五秒的装饰动效可通过右上角菜单的「减少动效」复选框暂停/恢复，遵循系统减少动效设置。
- 目标：根据设备限制画布分辨率与帧率，优先约 24–30fps。隐藏页面、离开场景或不可见时停止 RAF；不补播离开期间的动效；处理 resize、卸载、context lost。WebGL 不支持、纹理加载失败时回退静态图。
- 只用授权或用户指定的图像与资源。不要自动播放声音，不用突兀闪烁，不宣称模拟微动是完整 Live2D/Cubism 骨骼模型。

## 7. 自适应与无障碍验收

- 至少检查 320、390、768、1024、1440px 与较矮窗口，横向不溢出。支持 200% 文字缩放及 320 CSS px 等效回流；宽代码、表格和公式局部滚动。
- WCAG AA 目标：普通文字对比度至少 4.5:1，大字和重要界面图形至少 3:1。夜景文字需基于实际图像与遮罩测量；色彩不独自传达信息。
- 触屏独立目标优先 44×44 CSS px；至少遵循 WCAG 2.2 AA 24×24 CSS px 及其例外。图标可小，实际点击范围不能小。
- 用 Tab、Shift+Tab、Enter、Space、Escape 验证。保持 landmark、跳至正文入口及合理焦点顺序。有信息价值的图片写 alt；纯装饰图形不进入阅读顺序。
- 检查无 WebGL、减少动效、JS 不运行、图片加载失败。此节是验收目标，不代表所有组合已经通过。

## 8. 工程约定

- Vercel/Next.js 与 GitHub Pages 静态构建共享文章内容、场景与样式：`content/`、`vercel-app/lib/scene-pages.mjs`、`scene-effects.mjs`、`scenes.css`、`typography.css`。新增交互同时支持两套部署。
- 保留文章 slug、标题、分类、图片、公式和锚点，不改变用户账户、联系方式、发布范围。未经允许不恢复暂时隐藏的 Open Source、Agent Infra 能力地图、技术栈区块。
- 发布前执行 `npm run build:static`、`npm run lint`、`npm test --workspace=vercel-app`、`npm run build`。真实检查宽屏和手机视觉、主路由往返、已有文章目录、账户入口和动效降级，再确认两套部署成功。
- 更新说明应给出改动范围、设计依据、可复现的验证，以及尚未实测的功能或性能目标。

## 9. 六套设计系统及站点取舍

1. **Apple HIG**：[Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles)、[Typography](https://developer.apple.com/design/human-interface-guidelines/typography)、[Motion](https://developer.apple.com/design/human-interface-guidelines/motion)、[Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)。采用可预测、易返回的操作、清晰层级、自然动效和减少运动偏好。
2. **Microsoft Fluent 2**：[Layout](https://fluent2.microsoft.design/layout)、[Design tokens](https://fluent2.microsoft.design/design-tokens/)、[Motion](https://fluent2.microsoft.design/motion)、[Accessibility](https://fluent2.microsoft.design/accessibility)。借鉴 4px 刻度、基础与语义 token、焦点顺序与短促过渡。
3. **Ant Design**：[Layout](https://ant.design/docs/spec/layout/)、[React Immediately](https://ant.design/docs/spec/reaction/)、[Feedback](https://ant.design/docs/spec/feedback/)。采用 24 栏的对齐思想、8px 节奏、即时反馈和渐进披露；不用后台模板。
4. **Google Material 3**：[Scaffold](https://m3.material.io/m3/pages/scaffold)、[Navigation bar](https://m3.material.io/components/navigation-bar/guidelines)、[Interaction states](https://m3.material.io/m3/pages/interaction-states)、[Easing and duration](https://m3.material.io/styles/motion/easing-and-duration)。不同窗口灵活布局，导航目的地与状态一致，不强制套用 Android 底栏。
5. **Atlassian Design System**：[Spacing](https://atlassian.design/foundations/spacing)、[Design tokens](https://atlassian.design/foundations/design-tokens)、[Accessibility](https://atlassian.design/foundations/accessibility/)。采用 8px 主节奏、语义变量及同类交互的一致性。
6. **IBM Carbon**：[2x Grid](https://www.carbondesignsystem.com/building-blocks/foundations/2x-grid/guidelines)、[Spacing](https://www.carbondesignsystem.com/building-blocks/foundations/spacing/overview)、[Keyboard accessibility](https://carbondesignsystem.com/guidelines/accessibility/keyboard/)。借鉴几何网格、留白和明确的键盘焦点；阅读视图保持宽松。

补充：[WCAG 2.2](https://www.w3.org/TR/WCAG22/)；[Minimum contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)、[Minimum target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)、[Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)。
