# Clash Subscription Manager

在 Vercel 上运行的 Clash 订阅服务。Hono 提供管理页和下载接口，规则、策略组和入口令牌保存在 libSQL 数据库。管理页支持批量导入、启停和排序。订阅始终把 `MATCH` 放在末尾，缺省时使用 `MATCH,DIRECT`。

## 本地运行

使用 Node.js 22 和 pnpm。将 `.env.example` 复制为项目根目录的 `.env`，按需填写数据库连接后执行：

```sh
pnpm install --frozen-lockfile
pnpm run db:init
pnpm dev
```

`db:init` 在新数据库中生成两个随机入口，并在终端显示管理链接和订阅链接。可重复运行以查询当前链接，规则、策略组和已轮换的入口会保留。两个入口的路径均包含访问令牌，可在管理页分别重置。

`pnpm dev` 和 `pnpm run db:init` 都由 Node.js 加载同一个 `.env`。旧的 `.env.local` 可迁移到 `.env`。项目的 `.gitignore` 已排除本地环境变量文件。

打开管理链接，进入 **订阅设置**，填入上游订阅 URL。也可在此修改 User-Agent、节点名前缀、请求超时、每页规则数、下载文件名和 Clash 基础配置。设置保存在数据库，保存后下次请求即生效。节点名前缀用逗号分隔，例如 `Premium,Standard`。

## 环境变量

| 变量 | 用途 |
| --- | --- |
| `DATABASE_URL` | 本地可用 `file:local.db`，Vercel 使用持久化的远程 libSQL / Turso 地址。 |
| `DATABASE_AUTH_TOKEN` | 远程数据库的读写凭证。 |
| `PUBLIC_ORIGIN` | 可选，供 `db:init` 拼接入口链接。默认 `http://localhost:3000`。 |
| `PORT` | 可选，本地开发服务的监听端口，默认 `3000`。修改时可同步设置 `PUBLIC_ORIGIN`。 |

## 部署到 Vercel

1. 在本地 `.env` 填写目标远程数据库连接，运行一次 `pnpm run db:init`。生成生产入口链接时，将 `PUBLIC_ORIGIN` 设为生产域名。
2. 在 Vercel 导入仓库，使用 Hono 框架预设和 Node.js 22。Vercel 直接加载 `src/index.js` 的默认导出。
3. 在 Vercel 的项目设置中配置 `DATABASE_URL` 和 `DATABASE_AUTH_TOKEN`，然后部署。线上应用通过 `process.env` 读取平台注入的配置。
4. 打开管理链接，在 **订阅设置** 中保存该数据库的上游配置。

Clash 基础配置默认关闭局域网访问，混合端口为 `7890`。升级已有部署时，可在管理页保存原上游 URL、User-Agent 和节点名前缀，然后删除旧的上游相关环境变量。

## 项目结构

| 路径 | 职责 |
| --- | --- |
| `src/index.js` | 组装 Hono 应用，供本地开发服务和 Vercel 加载。 |
| `src/api/` | 入口校验、管理 API、管理页响应和订阅下载响应。 |
| `src/admin/` | 可直接编辑的管理页 `index.html`、`styles.css` 和 `script.js`。访问管理页时由 HTTP 返回这三个静态文件。 |
| `src/clash/` | 规则和策略组的查询、验证、导入、排序与更新。 |
| `src/subscription/` | 订阅设置、上游订阅获取、节点命名和 Clash YAML 生成。 |
| `src/database/` | libSQL 连接、事务、数据库初始化和入口令牌。 |
| `src/config.js`、`src/shared/` | 环境变量解析及共用的错误与流读取函数。 |
| `scripts/` | 本地开发服务和数据库初始化命令。 |

管理 API 使用 `/<管理令牌>/api/…`，订阅下载使用 `/<订阅令牌>`。

## 可复用函数

| 函数 | 用途 |
| --- | --- |
| `createApp({ env, database, fetchUpstream })` | 在 `src/index.js` 创建 Hono 应用。数据库工厂和上游 fetch 可按需注入。 |
| `normalizeNodeName(name, prefixes)` | 在 `src/subscription/node-names.js` 去掉节点名开头的 Emoji 和指定前缀。 |
| `readSubscriptionSettings(client)` | 在 `src/subscription/settings.js` 读取订阅设置。 |
| `buildSubscription(client, fetchUpstream)` | 在 `src/subscription/build.js` 合成 Clash YAML，返回 `{ yaml, headers, fileName }`。 |
| `readSubscriptionInfo(client, fetchUpstream)` | 在 `src/subscription/build.js` 获取流量、到期时间和刷新间隔。 |
| `initialize(client)` | 在 `src/database/initialize.js` 初始化数据库并返回两个入口令牌。 |
