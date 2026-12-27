# 浏览器检查

从仓库根目录执行。测试工具单独安装，站点构建和运行都不依赖 Playwright。

```sh
npm install --no-package-lock
npm run build:static
npm run lint
npm test --workspace=vercel-app
npm run build
npm install --prefix scripts/audit --no-package-lock --ignore-scripts
npx --prefix scripts/audit playwright install chromium
```

在两个终端分别运行 `node scripts/audit/serve.mjs dist 4210` 和 `cd vercel-app && ../node_modules/.bin/next start -H 127.0.0.1 -p 4211`。先访问两个首页确认服务就绪。Next 在 standalone 输出模式会提示使用独立服务器，本地对比统一用同版本的 `next start` 加载生产构建。每次构建后重启两个进程，避免沿用上次资源。也可用 `NEXT_URL`、`PAGES_URL` 指定其他已构建的本地服务，末尾不加斜杠。

```sh
RESULTS=measurements.json node scripts/audit/measure.mjs
node scripts/audit/csv.mjs measurements.json > results.csv
RESULTS=motion.json node scripts/audit/motion.mjs
node scripts/audit/lifecycle.mjs
```

自备 Chromium 可设置 `CHROMIUM_PATH`，使用 SwiftShader 另设 `SOFTWARE_GL=1`。测量建议串行进行，加载默认 5 轮，动效默认 3 轮，`RUNS` 可覆盖。基线复现可从本分支运行测试脚本，把两条 URL 指向独立的基线构建。

- 1440×900、DPR 1、未限速。390×844、DPR 2、触控、CDP 模拟 150 ms 延迟、下行 200000 B/s、上行 93750 B/s、CPU 四倍降速。
- 每个页面独立新上下文，在 load 后 3 秒读取 Paint、LCP、CLS、Long Tasks 和 Resource Timing。统计 transferSize 大于零的导航及子资源编码后正文，不含传输头。内嵌脚本算在 HTML 里。blocking 是 FCP 后启动的长任务超过 50 ms 的时间和，受观察窗口限制，不能视为 Lighthouse TBT、INP 或真实用户数据。
- 绘制测试单独进行，不叠加网络或 CPU 限速。暖机 600 ms 后连续 4 秒统计 WebGL drawArrays 提交及其间隔，另测暂停 750 ms 新增调用数。画布面积是各缓冲区宽高乘积之和，不能换算成耗电量或真实 GPU 吞吐。

- `lifecycle.mjs` 对两个本地服务各执行 8 组交互与降级检查，包括触屏模拟、键盘、切换减少动效、刷新后记住暂停、模拟页面离开和返回、移出视口、丢失与恢复上下文、图片缺失和无脚本导航。需要支持 WebGL 的 Chromium。没有上下文丢失扩展时会报告跳过。
- `OUT=audit-results node scripts/audit/matrix.mjs` 检查全站路由、窄屏、页面异常和可访问性，默认保存截图。可选 `ENGINE=firefox` 或 `ENGINE=webkit`（需安装对应浏览器），`WIDTHS=1440,390,320`、`PAGES=home,writing,now,projects` 筛选范围，`FULL=1` 对全部宽度跑全量路由，`AXE=0`、`SHOTS=0` 分别关闭扫描与截图。
- `node scripts/audit/reading.mjs` 在两个服务测试长目录定位、历史导航、图片解码前后尺寸、表格和公式。可通过 `OUT` 指定截图目录，或通过 `ENGINE` 切换浏览器。
- `node scripts/pre-render-math.mjs --check` 核对预编译公式与插图尺寸。编辑源文或换图后，运行 `node scripts/pre-render-math.mjs` 更新产物。
- 运行 `node scripts/audit/accounts.mjs` 前先构建 Next，确保本机 4222 端口空闲。脚本启动仅监听本机的独立进程，清空数据库与邮件配置、使用临时密钥和内存存储，只在该进程注册一次性测试账户。测试注册、设置、收藏、退出、登录、重置和失败反馈，不保存账户、验证码或表单截图。请勿将此流程改为针对生产站点运行。
- `node scripts/audit/journeys.mjs` 走首页键盘与触摸导航、作品说明、近况、旧地址、前进后退。关闭 JS 后独立按源文逐项核对链接、锚点、推荐文章、订阅、站点地图和 404。
- `FULL=1 node scripts/audit/reflow.mjs` 在 11 种窗口下，以根字号 100% 和 200% 复查全部文章、公开场景和表单。未设置 `FULL` 时取两篇代表文章。
- `node scripts/audit/contrast.mjs` 使用 Chromium 截取暂停状态下的首页和隐藏字形填充后的同一画面，比较实际字形所在位置背景与 CSS 前景的相对亮度。跳过弹层、隐藏的文本和摸头图标。结果只涵盖采样的窗口与状态。
- `npx --no-install vitest run scripts/audit/storage.test.mjs` 在独立内存 PostgreSQL 中依次加载仓库迁移并调用真实数据访问层。通过 Vitest 将 Neon 客户端替换为本机参数化查询，检查 UUID 关联、资料更新、月度修改限制与两个测试账户间的收藏隔离。无需数据库连接，测试数据随进程销毁。

### Lighthouse 与触控测量

```sh
npm install --prefix scripts/audit --no-save --no-package-lock --ignore-scripts lighthouse@13.9.1
RESULTS=lighthouse.json node scripts/audit/lighthouse.mjs
RESULTS=touch-timing.json node scripts/audit/touch.mjs
```

仅需在测试目录临时安装 Lighthouse。使用上述本地 Next 生产构建。可设置 `NEXT_URL` 指向独立的本地基线，`CHROMIUM_PATH` 指向同一 Chromium。两版分别保存到不同文件。Lighthouse 脚本启用 SwiftShader，以保证无独显的测试机能展示真实动效。默认按仓库工作流的两条路径交替各跑三遍。临时诊断可选 `RUNS=2 ROUTES=home TRACE=1`，时间线仅留在本机。记录移动预设、性能、可访问性和资源，勿与四倍 CPU 实际限速脚本的长任务超额混用。

触控脚本等动画开始后，每轮依次测试摸头、打开和关闭菜单、暂停、恢复、再次摸头。记录 click 事件时间戳至捕获回调和第二次帧回调的差值。该值未覆盖触摸开始到 click 之间的手势处理及屏幕呈现。
