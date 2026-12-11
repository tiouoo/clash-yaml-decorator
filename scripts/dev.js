import { serve } from "@hono/node-server";
import app from "../src/index.js";
import { connect } from "../src/database/client.js";
import { readPaths } from "../src/database/entries.js";

const port = Number(process.env.PORT || 3000);

serve(
  { fetch: app.fetch, port, hostname: "127.0.0.1" },
  async ({ port: listeningPort }) => {
    console.log("本地服务：http://localhost:" + listeningPort);

    let client;
    try {
      client = connect(process.env);
      const paths = await readPaths(client);
      const origin = 'http://localhost:' + listeningPort;
      console.log("管理页面：" + origin + "/" + paths.admin);
      console.log("订阅文件：" + origin + "/" + paths.proxy);
    } catch (error) {
      console.error("URL 输出失败：请先运行 pnpm run db:init 初始化数据库。");
    } finally {
      client?.close();
    }
  },
);

