#!/usr/bin/env node
/**
 * 单元测试 - pattern-matcher & retry-strategies
 */

const { isRateLimitError } = require('../proxy/pattern-matcher');
const { getDelayMs, addJitter } = require('../proxy/retry-strategies');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed++;
    console.log(`  PASS: ${message}`);
  } else {
    failed++;
    console.log(`  FAIL: ${message}`);
  }
}

// --- pattern-matcher tests ---
console.log('\n=== pattern-matcher ===\n');

assert(
  isRateLimitError('模型提供方限流', ['限流']) === true,
  'substring 匹配中文'
);

assert(
  isRateLimitError('RATE LIMIT exceeded', ['rate limit']) === true,
  '大小写不敏感'
);

assert(
  isRateLimitError('Bad Request', ['限流']) === false,
  '非限流 400 不匹配'
);

assert(
  isRateLimitError('', ['限流']) === false,
  '空 body 不匹配'
);

assert(
  isRateLimitError('quota exceeded', ['限流', 'quota']) === true,
  '多关键词匹配'
);

assert(
  isRateLimitError('{"error":"rate limited"}', ['rate limit', 'throttl']) === true,
  'JSON body 中匹配'
);

assert(
  isRateLimitError('RATE LIMIT', ['rate limit'], 'substring') === true,
  'substring 模式大小写不敏感'
);

assert(
  isRateLimitError('rate_limited', ['rate_limited'], 'regex') === true,
  'regex 模式精确匹配'
);

assert(
  isRateLimitError('Rate Limited', ['rate'], 'regex') === true,
  'regex 模式部分匹配'
);

assert(
  isRateLimitError('ok', ['限流'], 'regex') === false,
  'regex 模式不匹配'
);

// --- retry-strategies tests ---
console.log('\n=== retry-strategies ===\n');

// exponential: base=2000 → 2000, 4000, 8000, 16000, 30000 (capped)
const expResults = [];
for (let i = 0; i < 5; i++) {
  expResults.push(getDelayMs(i, 'exponential', 2000, 30000, false));
}
assert(
  expResults[0] === 2000 &&
  expResults[1] === 4000 &&
  expResults[2] === 8000 &&
  expResults[3] === 16000 &&
  expResults[4] === 30000,
  'exponential 序列 (2000,4000,8000,16000,30000 capped)'
);

// linear: base=5000 → 5000, 10000, 15000, 20000, 25000
const linearResults = [];
for (let i = 0; i < 5; i++) {
  linearResults.push(getDelayMs(i, 'linear', 5000, 30000, false));
}
assert(
  linearResults[0] === 5000 &&
  linearResults[1] === 10000 &&
  linearResults[2] === 15000 &&
  linearResults[3] === 20000 &&
  linearResults[4] === 25000,
  'linear 序列 (5000,10000,15000,20000,25000)'
);

// fibonacci: base=1000 → 1000, 1000, 2000, 3000, 5000
const fibResults = [];
for (let i = 0; i < 5; i++) {
  fibResults.push(getDelayMs(i, 'fibonacci', 1000, 30000, false));
}
assert(
  fibResults[0] === 1000 &&
  fibResults[1] === 1000 &&
  fibResults[2] === 2000 &&
  fibResults[3] === 3000 &&
  fibResults[4] === 5000,
  'fibonacci 序列 (1000,1000,2000,3000,5000)'
);

// fixed: base=5000 → 5000, 5000, 5000, 5000, 5000
const fixedResults = [];
for (let i = 0; i < 5; i++) {
  fixedResults.push(getDelayMs(i, 'fixed', 5000, 30000, false));
}
assert(
  fixedResults[0] === 5000 &&
  fixedResults[1] === 5000 &&
  fixedResults[2] === 5000 &&
  fixedResults[3] === 5000 &&
  fixedResults[4] === 5000,
  'fixed 序列 (5000,5000,5000,5000,5000)'
);

// jitter: 结果在 ±25% 范围
for (let i = 0; i < 5; i++) {
  const jittered = addJitter(10000);
  assert(
    jittered >= 7500 && jittered <= 12500,
    `jitter 范围 check: ${jittered} in [7500, 12500]`
  );
}

// --- Summary ---
console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed > 0 ? 1 : 0);
