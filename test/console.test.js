const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

let passCount = 0;
let failCount = 0;

function assert(cond, name) {
  if (cond) {
    console.log(`  PASS: ${name}`);
    passCount++;
  } else {
    console.error(`  FAIL: ${name}`);
    failCount++;
  }
}

function httpGet(port, urlPath) {
  return new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${port}${urlPath}`, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
    }).on('error', reject);
  });
}

async function runTests() {
  const { startConsole } = require('../console/server');

  // 使用临时 history 文件
  const historyFile = path.join(os.tmpdir(), `rlr-console-test-${Date.now()}.json`);
  fs.writeFileSync(historyFile, '[]', 'utf-8');

  const config = {
    console_port: 0,
    history_file: historyFile,
  };

  const server = startConsole(config);

  // 等待 server 启动
  await new Promise((r) => setTimeout(r, 100));

  // 获取实际端口
  const actualPort = server.address().port;

  // 1. GET /api/history 返回空数组
  try {
    const res = await httpGet(actualPort, '/api/history');
    assert(res.statusCode === 200, 'GET /api/history 状态码 200');
    const data = JSON.parse(res.body);
    assert(Array.isArray(data), '返回数组');
    assert(data.length === 0, '初始为空');
  } catch (err) {
    assert(false, `GET /api/history 请求失败: ${err.message}`);
  }

  // 2. 写入一条记录后 /api/history 有数据
  try {
    const { record } = require('../recorder');
    record({ session_id: 'console_test', request_path: '/v1/messages' }, config);
    const res = await httpGet(actualPort, '/api/history');
    const data = JSON.parse(res.body);
    assert(data.length === 1, '写入后有 1 条');
    assert(data[0].session_id === 'console_test', '数据正确');
  } catch (err) {
    assert(false, `写入后查询失败: ${err.message}`);
  }

  // 3. 未知路径返回 404
  try {
    const res = await httpGet(actualPort, '/nonexistent');
    assert(res.statusCode === 404, '未知路径返回 404');
  } catch (err) {
    assert(false, `404 测试失败: ${err.message}`);
  }

  // 4. GET / 返回 HTML
  try {
    const res = await httpGet(actualPort, '/');
    assert(res.statusCode === 200, 'GET / 状态码 200');
    assert(res.body.includes('<!DOCTYPE html>'), '返回 HTML 页面');
  } catch (err) {
    assert(false, `首页测试失败: ${err.message}`);
  }

  server.close();
  if (fs.existsSync(historyFile)) fs.unlinkSync(historyFile);

  console.log(`\n=== Console Results: ${passCount} passed, ${failCount} failed ===`);
  process.exit(failCount > 0 ? 1 : 0);
}

runTests();
