# huang-yi-dae.github.io

Dae（黄毅）的个人作品集与写作站采用两套彼此独立的部署：GitHub Pages 保留静态兜底站，Vercel 承载需要服务器和数据库的账户功能。

| 站点 | 用途 | 构建入口 |
| --- | --- | --- |
| GitHub Pages | 静态主页和文章兜底 | 仓库根目录的 `npm run build`，输出到 `dist/` |
| Vercel | 登录、注册、个人资料和文章收藏 | `vercel-app/` 中的 Next.js 应用 |

生产动态站使用 [baobaodae.dpdns.org](https://baobaodae.dpdns.org)。

## 内容结构

| 文件 | 用途 |
| --- | --- |
| `content/projects.json` | 「作品」列表的数据源：名称、一句话说明、细节、仓库与（可选）在线演示地址、是否出现在首页工作台、`desk` 标记控制便签位置 |
| `content/about.json` | 「我如何做事」区块的正文：自我介绍、正在做的事、技术栈、联系方式 |
| `content/writing/` | 文章 Markdown，复制 `_template.md` 并填写标题、日期和分类即可 |

`content/projects.json` 与 `content/about.json` 同时被静态构建（`scripts/build.mjs`）和 Vercel 应用（`vercel-app/app/page.tsx`）读取，改一处即可两站同步。仓库没有部署在线演示的条目不填 `live`，页面会显示「暂无在线演示」而不是空链接。

## 本地运行

静态站：

```powershell
npm install
npm run build
```

生成结果位于 `dist/`。新文章放在 `content/writing/`；复制 `_template.md` 并填写标题、日期和分类即可。

动态站：

```powershell
Set-Location vercel-app
npm install
Copy-Item .env.example .env.local
npm test
npm run dev
```

在填写 `.env.local` 前先阅读 [运维手册](docs/operations.md)。真实密钥只能保存在 Neon、Vercel 或本机未追踪的 `.env.local`，不能提交到仓库或发送到聊天中。

## 文档

- [架构说明](docs/architecture.md)：部署边界、认证和数据模型。
- [接口与用户流程](docs/integration-guide.md)：动态路由、API 认证边界与收藏行为。
- [运维手册](docs/operations.md)：环境变量、Neon、QQ SMTP、域名与验收步骤。
- [当前认证设计](docs/superpowers/specs/2026-09-16-self-managed-qq-smtp-auth-design.md) 与 [实施计划](docs/superpowers/plans/2026-09-16-self-managed-qq-smtp-auth-implementation.md)：自管 QQ SMTP 认证的范围和实施决策。
