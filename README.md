# 黄毅（Dae）· 个人站

[主站](https://baobaodae.dpdns.org/) 和 [GitHub Pages 备份](https://huang-yi-dae.github.io/) 共用内容、插画和交互。主站还提供登录、注册、个人资料和文章收藏。

| 目标 | 根目录构建命令 | 输出 |
| --- | --- | --- |
| GitHub Pages | `npm run build:static` | `dist/` 由 GitHub Actions 发布，仅需 Node |
| Vercel | `npm run build` | `vercel-app/` 中的 Next.js 应用 |

## 编辑内容

- `content/projects.json` 保存作品名称、介绍、说明、仓库和可选的体验地址。缺少演示地址时，页面提供源码和说明文档。
- `content/about.json` 提供近况与联系信息。公开内容以 `vercel-app/lib/scene-pages.mjs` 和 [设计约定](DESIGN.md) 为准。
- 文章使用 `content/writing/<slug>.md`。从 `_template.md` 开始，在 `content/posts.json` 登记相同的 slug、标题、日期、语言和分类。保留已发布的路径与标题锚点。
- 插图保存到 `vercel-app/public/article-assets/`。更新公式或插图后运行 `node scripts/pre-render-math.mjs`，提交 `content/math-rendered.json` 和 `content/figure-sizes.json` 中的对应变动。正文、目录与公式在构建时生成。

## 本地运行

从仓库根目录运行，建议使用 Node 24，静态发布工作流使用 Node 22。

```sh
npm run build:static
node scripts/audit/serve.mjs dist 4210
```

在浏览器中打开 [静态预览](http://127.0.0.1:4210/)。开发主站前，请先阅读 [运维手册](docs/operations.md)。如需本地账户配置，从根目录 `.env.example` 创建不纳入版本控制的 `vercel-app/.env.local`。不要提交密钥。缺少数据库时使用进程内模拟数据，邮件模拟只适用于隔离的本地测试。

```sh
npm install --no-package-lock
node scripts/pre-render-math.mjs --check
npm run lint
npm test --workspace=vercel-app
npm run build
npm run dev
```

浏览器回归基于生产构建，安装与运行方法见 [测试脚本说明](scripts/audit/README.md)。[双站优化测试报告](docs/qa/REPORT.md) 汇总上线版本的实测数据与已知限制，阶段记录见 [迭代检查点](docs/qa/CHECKPOINT.md)。

## 文档

- [架构说明](docs/architecture.md)：部署边界、认证和数据模型。
- [接口与用户流程](docs/integration-guide.md)：动态路由、API 认证边界与收藏行为。
- [运维手册](docs/operations.md)：环境变量、Neon、QQ SMTP、域名与验收步骤。
- [当前认证设计](docs/superpowers/specs/2026-09-16-self-managed-qq-smtp-auth-design.md) 与 [实施计划](docs/superpowers/plans/2026-09-16-self-managed-qq-smtp-auth-implementation.md)：自管 QQ SMTP 认证的范围和实施决策。
