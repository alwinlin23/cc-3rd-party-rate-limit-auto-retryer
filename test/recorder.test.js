const fs = require('fs');
const path = require('path');
const os = require('os');

// 用临时目录隔离每次测试
function makeConfig(historyFile, maxEntries) {
  return {
    history_file: historyFile,
    max_history_entries: maxEntries || 100,
  };
}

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

// ─── 清理 helper ───
function cleanup(filePath) {
  if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

// ─── Tests ───
const { record, getHistory } = require('../recorder');

// 1. 文件不存在时返回空数组
(function testEmptyFile() {
  const filePath = path.join(os.tmpdir(), `rlr-test-empty-${Date.now()}.json`);
  const history = getHistory(makeConfig(filePath));
  assert(Array.isArray(history) && history.length === 0, '文件不存在时返回空数组');
  cleanup(filePath);
})();

// 2. JSON 文件损坏时返回空数组
(function testCorruptJSON() {
  const filePath = path.join(os.tmpdir(), `rlr-test-corrupt-${Date.now()}.json`);
  fs.writeFileSync(filePath, 'not valid json{{{', 'utf-8');
  const history = getHistory(makeConfig(filePath));
  assert(Array.isArray(history) && history.length === 0, 'JSON 损坏时返回空数组');
  cleanup(filePath);
})();

// 3. 首次写入
(function testFirstWrite() {
  const filePath = path.join(os.tmpdir(), `rlr-test-first-${Date.now()}.json`);
  const event = {
    timestamp: '2026-04-16T10:00:00.000Z',
    session_id: 'sess_001',
    request_path: '/v1/messages',
    request_model: 'Qwen3.6-Plus',
    error_body_preview: '{"error":"限流"}',
    retry_strategy: 'exponential',
    retry_attempts: 2,
    wait_times_ms: [2000, 4000],
    final_outcome: 'success',
  };
  record(event, makeConfig(filePath));
  const history = getHistory(makeConfig(filePath));
  assert(history.length === 1, '首次写入有 1 条记录');
  assert(history[0].session_id === 'sess_001', 'session_id 正确');
  cleanup(filePath);
})();

// 4. 追加写入 - 新记录在前
(function testAppendOrder() {
  const filePath = path.join(os.tmpdir(), `rlr-test-append-${Date.now()}.json`);
  record({ timestamp: '2026-04-16T10:00:00.000Z', session_id: 'old' }, makeConfig(filePath));
  record({ timestamp: '2026-04-16T11:00:00.000Z', session_id: 'new' }, makeConfig(filePath));
  const history = getHistory(makeConfig(filePath));
  assert(history.length === 2, '追加后有 2 条记录');
  assert(history[0].session_id === 'new', '新记录在前');
  assert(history[1].session_id === 'old', '旧记录在后');
  cleanup(filePath);
})();

// 5. 超过 max 淘汰
(function testEviction() {
  const filePath = path.join(os.tmpdir(), `rlr-test-evict-${Date.now()}.json`);
  const maxEntries = 5;
  const cfg = makeConfig(filePath, maxEntries);
  for (let i = 0; i < 10; i++) {
    record({ session_id: `entry_${i}` }, cfg);
  }
  const history = getHistory(cfg);
  assert(history.length === maxEntries, '淘汰后保留 5 条');
  assert(history[0].session_id === 'entry_9', '最新的是 entry_9');
  assert(history[4].session_id === 'entry_5', '最旧的是 entry_5');
  cleanup(filePath);
})();

// 6. 写入目录不存在时自动创建
(function testAutoMkdir() {
  const dir = path.join(os.tmpdir(), `rlr-test-mkdir-${Date.now()}`);
  const filePath = path.join(dir, 'history.json');
  record({ session_id: 'auto_mkdir' }, makeConfig(filePath));
  const history = getHistory(makeConfig(filePath));
  assert(history.length === 1, '自动创建目录后写入成功');
  fs.rmSync(dir, { recursive: true, force: true });
})();

// 7. 空历史文件（空数组）
(function testEmptyArrayFile() {
  const filePath = path.join(os.tmpdir(), `rlr-test-empty-arr-${Date.now()}.json`);
  fs.writeFileSync(filePath, '[]', 'utf-8');
  const history = getHistory(makeConfig(filePath));
  assert(Array.isArray(history) && history.length === 0, '空数组文件返回空');
  cleanup(filePath);
})();

console.log(`\n=== Recorder Results: ${passCount} passed, ${failCount} failed ===`);
process.exit(failCount > 0 ? 1 : 0);
