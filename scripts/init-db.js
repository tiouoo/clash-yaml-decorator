import { readPublicOrigin } from '../src/config.js';
import { connect } from '../src/database/client.js';
import { initialize } from '../src/database/initialize.js';

let client;
try {
  const origin = readPublicOrigin(process.env);
  client = connect(process.env);
  const paths = await initialize(client);
  console.log('数据库已就绪');
  console.log('网页入口：' + origin + '/' + paths.admin);
  console.log('代理订阅：' + origin + '/' + paths.proxy);
} catch (error) {
  console.error('数据库初始化失败：' + (error.code || '连接或写入失败'));
  process.exitCode = 1;
} finally {
  client?.close();
}
