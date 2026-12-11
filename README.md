# clash-yaml-decorator

整理上游 Clash 订阅，并通过网页管理分流规则、策略组和订阅设置。支持规则导入、排序、启停以及订阅流量信息查看。

## 部署到 Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new?env=DATABASE_URL,DATABASE_AUTH_TOKEN&envDescription=Enter%20your%20database%20connection%20settings.&envLink=https%3A%2F%2Fdocs.turso.tech%2Fquickstart)

部署使用 Turso 数据库。先创建数据库并取得连接 URL 和访问令牌，可参考 [Turso 快速入门](https://docs.turso.tech/quickstart)。点击页面顶部的 Vercel 按钮，导入仓库并填写 `DATABASE_URL`、`DATABASE_AUTH_TOKEN`。

部署后，在本地 `.env` 中填写同一组 Turso 连接信息，将 `PUBLIC_ORIGIN` 设为 Vercel 域名，然后运行 `pnpm run db:init`。打开命令输出的管理页面，设置上游订阅地址。

## 本地开发

需要 Node.js 22 和 pnpm。

```powershell
pnpm install
cp .env.example .env
pnpm run db:init
pnpm dev
```

## 数据库配置

在项目根目录的 `.env` 中设置以下变量，可以使用本地 SQLite。

```dotenv
DATABASE_URL=file:local.db
DATABASE_AUTH_TOKEN=
```